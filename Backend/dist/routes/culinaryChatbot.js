"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
const stopWords = new Set([
    'ada', 'aku', 'apa', 'buat', 'dan', 'dari', 'deh', 'di', 'dong', 'dengan', 'ga', 'gak', 'gue',
    'ingin', 'ini', 'itu', 'kak', 'kalo', 'kalau', 'karena', 'ke', 'kok', 'lagi', 'maunya', 'mau',
    'mencari', 'minta', 'mohon', 'nya', 'pengen', 'pengin', 'per', 'saya', 'sih', 'suka', 'tolong',
    'untuk', 'ya', 'yang', 'aja', 'juga', 'rekomendasi', 'rekomendasikan', 'carikan', 'cari', 'maksimal',
    'maks', 'budget', 'harga', 'rp', 'ribu', 'rb', 'rupiah', 'dibawah', 'bawah', 'kurang', 'lebih',
]);
router.get('/shops', async (_req, res) => {
    try {
        const shops = await prisma.kulinerUmkm.findMany({
            include: { _count: { select: { menus: true } }, menus: { orderBy: { price: 'asc' }, take: 8 } },
            orderBy: { name: 'asc' },
            take: 1000,
        });
        res.json({ items: shops.map((shop) => ({
                id: shop.id, name: shop.name, source: shop.source, verified: shop.verified,
                menuCount: shop._count.menus,
                menus: shop.menus.map((menu) => ({ id: menu.id, name: menu.name, category: menu.category, description: menu.description, price: menu.price })),
            })) });
    }
    catch (error) {
        console.error('Gagal mengambil katalog toko kuliner:', error);
        res.status(500).json({ message: 'Katalog UMKM kuliner gagal dimuat.' });
    }
});
router.get('/shops/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        res.status(400).json({ message: 'ID toko tidak valid.' });
        return;
    }
    try {
        const shop = await prisma.kulinerUmkm.findUnique({
            where: { id },
            include: { menus: { orderBy: [{ category: 'asc' }, { name: 'asc' }] } },
        });
        if (!shop) {
            res.status(404).json({ message: 'Toko tidak ditemukan di katalog.' });
            return;
        }
        res.json({ item: {
                id: shop.id, name: shop.name, source: shop.source, verified: shop.verified,
                menuCount: shop.menus.length,
                menus: shop.menus.map((menu) => ({ id: menu.id, name: menu.name, category: menu.category, description: menu.description, price: menu.price })),
            } });
    }
    catch (error) {
        console.error('Gagal mengambil detail toko kuliner:', error);
        res.status(500).json({ message: 'Detail toko gagal dimuat.' });
    }
});
function tokenize(text) {
    return text.toLocaleLowerCase('id-ID').normalize('NFKC')
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter((term) => term.length >= 2 && !stopWords.has(term) && !/^\d+$/.test(term));
}
function termCounts(tokens) {
    const counts = new Map();
    for (const token of tokens)
        counts.set(token, (counts.get(token) ?? 0) + 1);
    return counts;
}
function tfidfVector(tokens, documentFrequency, documentCount) {
    const counts = termCounts(tokens);
    const vector = new Map();
    for (const [term, count] of counts) {
        const idf = Math.log((documentCount + 1) / ((documentFrequency.get(term) ?? 0) + 1)) + 1;
        vector.set(term, (1 + Math.log(count)) * idf);
    }
    const norm = Math.sqrt([...vector.values()].reduce((sum, value) => sum + value * value, 0));
    if (norm > 0)
        for (const [term, value] of vector)
            vector.set(term, value / norm);
    return vector;
}
function cosineSimilarity(left, right) {
    let dotProduct = 0;
    for (const [term, weight] of left)
        dotProduct += weight * (right.get(term) ?? 0);
    return dotProduct;
}
function getLlmConfig() {
    const baseUrl = process.env.LLM_BASE_URL?.trim().replace(/\/+$/, '');
    const apiKey = process.env.LLM_API_KEY?.trim();
    const model = process.env.LLM_MODEL?.trim();
    if (!baseUrl || !apiKey || !model)
        return null;
    return { endpoint: `${baseUrl}/chat/completions`, apiKey, model };
}
async function callLlm(config, body) {
    const response = await fetch(config.endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: config.model, ...body }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok)
        throw new Error(data.error?.message || `LLM API merespons dengan status ${response.status}.`);
    return data.choices?.[0]?.message;
}
function validateFilters(value) {
    if (!value || typeof value !== 'object')
        throw new Error('Model tidak mengirim filter pencarian yang valid.');
    const input = value;
    const allowedCategories = ['Makanan', 'Minuman', 'Camilan', 'Semua'];
    const category = allowedCategories.includes(String(input.category)) ? input.category : 'Semua';
    const maxPrice = Number(input.maxPrice);
    const keywords = Array.isArray(input.keywords)
        ? input.keywords.filter((word) => typeof word === 'string').map((word) => word.trim().slice(0, 60)).filter(Boolean).slice(0, 8)
        : [];
    return {
        keywords,
        category,
        maxPrice: Number.isFinite(maxPrice) && maxPrice > 0 ? Math.min(Math.floor(maxPrice), 10000000) : 10000000,
    };
}
async function searchMenu(filters) {
    const menus = await prisma.kulinerMenu.findMany({
        include: { umkm: { select: { name: true, verified: true, source: true } } },
        take: 5000,
    });
    const documents = menus.map((menu) => tokenize(`${menu.name} ${menu.category} ${menu.description}`));
    const documentFrequency = new Map();
    for (const terms of documents) {
        for (const term of new Set(terms))
            documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
    const queryVector = tfidfVector(tokenize(filters.keywords.join(' ')), documentFrequency, documents.length);
    return menus.map((menu, index) => ({
        menu,
        similarity: cosineSimilarity(queryVector, tfidfVector(documents[index], documentFrequency, documents.length)),
    })).filter(({ menu, similarity }) => menu.price <= filters.maxPrice &&
        (filters.category === 'Semua' || menu.category.toLocaleLowerCase('id-ID') === filters.category.toLocaleLowerCase('id-ID')) &&
        (filters.keywords.length === 0 || similarity > 0)).sort((a, b) => b.similarity - a.similarity || a.menu.price - b.menu.price)
        .slice(0, 8);
}
router.post('/culinary', async (req, res) => {
    const message = req.body?.message;
    if (typeof message !== 'string' || message.trim().length < 2 || message.length > 500) {
        res.status(400).json({ message: 'Tulis kebutuhan makanan atau minuman (2–500 karakter).' });
        return;
    }
    const config = getLlmConfig();
    if (!config) {
        res.status(503).json({ message: 'Chatbot AI belum dikonfigurasi. Lengkapi LLM_BASE_URL, LLM_API_KEY, dan LLM_MODEL di Backend/.env.' });
        return;
    }
    try {
        const firstResponse = await callLlm(config, {
            temperature: 0,
            messages: [
                {
                    role: 'system',
                    content: 'Kamu adalah asisten pencari menu kuliner UMKM berbahasa Indonesia. Pahami makanan/minuman/camilan, kata kunci menu, dan batas anggaran dari pesan pengguna. Selalu gunakan fungsi search_culinary_menu untuk mencari katalog. Jangan menjawab rekomendasi tanpa hasil fungsi.',
                },
                { role: 'user', content: message.trim() },
            ],
            tools: [{
                    type: 'function',
                    function: {
                        name: 'search_culinary_menu',
                        description: 'Cari menu yang ada di katalog database berdasarkan kata kunci, kategori, dan harga maksimal.',
                        parameters: {
                            type: 'object', additionalProperties: false,
                            properties: {
                                keywords: { type: 'array', items: { type: 'string' }, description: 'Kata kunci inti menu, misalnya ayam, pedas, atau teh. Kosongkan jika pengguna tidak menyebutkan jenis menu.' },
                                category: { type: 'string', enum: ['Makanan', 'Minuman', 'Camilan', 'Semua'] },
                                maxPrice: { type: 'integer', minimum: 1, description: 'Batas harga rupiah. Jika tidak disebutkan, isi 10000000.' },
                            },
                            required: ['keywords', 'category', 'maxPrice'],
                        },
                    },
                }],
            tool_choice: { type: 'function', function: { name: 'search_culinary_menu' } },
        });
        const toolCall = firstResponse?.tool_calls?.find((call) => call.function.name === 'search_culinary_menu');
        if (!toolCall)
            throw new Error('Model tidak memberikan permintaan pencarian menu. Coba kirim ulang pertanyaan.');
        let parsedArguments;
        try {
            parsedArguments = JSON.parse(toolCall.function.arguments);
        }
        catch {
            throw new Error('Format filter pencarian dari model tidak valid.');
        }
        const filters = validateFilters(parsedArguments);
        const scoredItems = await searchMenu(filters);
        const items = scoredItems.map(({ menu }) => menu);
        const finalResponse = await callLlm(config, {
            temperature: 0.2,
            messages: [
                {
                    role: 'system',
                    content: 'Jawab ramah dalam 1–2 kalimat bahasa Indonesia, teks biasa saja. Jangan gunakan tabel Markdown, daftar berpoin, atau mengulang nama menu, toko, dan harga karena frontend sudah menampilkan setiap menu sebagai kartu. Rekomendasi hanya boleh berdasarkan hasil tool search_culinary_menu. Jangan membuat data baru atau mengubah harga. Jika hasil kosong, katakan tidak ada menu yang cocok dan sarankan mengganti kata kunci atau anggaran.',
                },
                { role: 'user', content: message.trim() },
                { role: 'assistant', content: null, tool_calls: [{ id: toolCall.id, type: 'function', function: toolCall.function }] },
                { role: 'tool', tool_call_id: toolCall.id, name: 'search_culinary_menu', content: JSON.stringify(items.map((item) => ({ name: item.name, shopName: item.umkm.name, category: item.category, description: item.description, price: item.price, verified: item.umkm.verified }))) },
            ],
        });
        const plainAnswer = (finalResponse?.content ?? '')
            .split(/\r?\n/)
            .filter((line) => !/^\s*\|.*\|\s*$/.test(line) && !/^\s*\|?[-:| ]+\|?\s*$/.test(line))
            .join('\n')
            .replace(/\*\*(.*?)\*\*/g, '$1')
            .replace(/\*(.*?)\*/g, '$1')
            .trim();
        const answer = plainAnswer || (items.length
            ? `Saya menemukan ${items.length} menu yang cocok. Silakan lihat daftar rekomendasinya.`
            : 'Belum ada menu yang cocok. Coba ganti kata kunci atau batas anggaran.');
        res.json({ answer, items: scoredItems.map(({ menu: item, similarity }) => ({
                id: item.id, shopId: item.umkmId, name: item.name, category: item.category, description: item.description,
                price: item.price, shopName: item.umkm.name, verified: item.umkm.verified, source: item.umkm.source,
                similarity: Number(similarity.toFixed(4)),
            })), filters });
    }
    catch (error) {
        console.error('Gagal meminta rekomendasi kuliner:', error);
        res.status(502).json({ message: error instanceof Error ? `Chatbot AI gagal menjawab: ${error.message}` : 'Chatbot AI gagal menjawab.' });
    }
});
exports.default = router;
//# sourceMappingURL=culinaryChatbot.js.map