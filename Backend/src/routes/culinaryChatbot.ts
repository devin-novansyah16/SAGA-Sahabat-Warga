import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

type CulinaryFilters = { keywords: string[]; category: 'Makanan' | 'Minuman' | 'Camilan' | 'Semua'; maxPrice: number; priceMode: 'any' | 'exact' | 'max' | 'min' };
type MenuRow = {
  id: number; name: string; category: string; description: string; price: number;
  umkmId: number;
  umkm: { name: string; verified: boolean; source: string; location: string; description: string; image: string };
};
type ScoredMenu = { menu: MenuRow; similarity: number };

const stopWords = new Set([
  'ada', 'aku', 'apa', 'buat', 'dan', 'dari', 'deh', 'di', 'dong', 'dengan', 'ga', 'gak', 'gue',
  'ingin', 'ini', 'itu', 'kak', 'kalo', 'kalau', 'karena', 'ke', 'kok', 'lagi', 'maunya', 'mau',
  'mencari', 'minta', 'mohon', 'nya', 'pengen', 'pengin', 'per', 'saya', 'sih', 'suka', 'tolong',
  'untuk', 'ya', 'yang', 'aja', 'juga', 'rekomendasi', 'rekomendasikan', 'carikan', 'cari', 'maksimal',
  'maks', 'budget', 'harga', 'rp', 'ribu', 'rb', 'rupiah', 'dibawah', 'bawah', 'kurang', 'lebih',
]);

router.get('/shops', async (_req: Request, res: Response): Promise<void> => {
  try {
    const shops = await prisma.kulinerUmkm.findMany({
      include: { _count: { select: { menus: true } }, menus: { orderBy: { price: 'asc' }, take: 8 } },
      orderBy: { name: 'asc' },
      take: 1000,
    });
    res.json({ items: shops.map((shop) => ({
      id: shop.id, name: shop.name, source: shop.source, verified: shop.verified, location: shop.location, orderContact: shop.orderContact, openingHours: shop.openingHours, description: shop.description, image: shop.image,
      menuCount: shop._count.menus,
      menus: shop.menus.map((menu) => ({ id: menu.id, name: menu.name, category: menu.category, description: menu.description, price: menu.price })),
    })) });
  } catch (error) { console.error('Gagal mengambil katalog toko kuliner:', error); res.status(500).json({ message: 'Katalog UMKM kuliner gagal dimuat.' }); }
});

router.get('/shops/:id', async (req: Request, res: Response): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) { res.status(400).json({ message: 'ID toko tidak valid.' }); return; }
  try {
    const shop = await prisma.kulinerUmkm.findUnique({
      where: { id },
      include: { menus: { orderBy: [{ category: 'asc' }, { name: 'asc' }] } },
    });
    if (!shop) { res.status(404).json({ message: 'Toko tidak ditemukan di katalog.' }); return; }
    res.json({ item: {
      id: shop.id, name: shop.name, source: shop.source, verified: shop.verified, location: shop.location, orderContact: shop.orderContact, openingHours: shop.openingHours, description: shop.description, image: shop.image,
      menuCount: shop.menus.length,
      menus: shop.menus.map((menu) => ({ id: menu.id, name: menu.name, category: menu.category, description: menu.description, price: menu.price })),
    } });
  } catch (error) { console.error('Gagal mengambil detail toko kuliner:', error); res.status(500).json({ message: 'Detail toko gagal dimuat.' }); }
});

function tokenize(text: string): string[] {
  return text.toLocaleLowerCase('id-ID').normalize('NFKC')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((term) => term.length >= 2 && !stopWords.has(term) && !/^\d+$/.test(term));
}

function termCounts(tokens: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  return counts;
}

function tfidfVector(tokens: string[], documentFrequency: Map<string, number>, documentCount: number): Map<string, number> {
  const counts = termCounts(tokens);
  const vector = new Map<string, number>();
  for (const [term, count] of counts) {
    const idf = Math.log((documentCount + 1) / ((documentFrequency.get(term) ?? 0) + 1)) + 1;
    vector.set(term, (1 + Math.log(count)) * idf);
  }
  const norm = Math.sqrt([...vector.values()].reduce((sum, value) => sum + value * value, 0));
  if (norm > 0) for (const [term, value] of vector) vector.set(term, value / norm);
  return vector;
}

function cosineSimilarity(left: Map<string, number>, right: Map<string, number>): number {
  let dotProduct = 0;
  for (const [term, weight] of left) dotProduct += weight * (right.get(term) ?? 0);
  return dotProduct;
}

function getLlmConfig(): { endpoint: string; apiKey: string; model: string } | null {
  const baseUrl = process.env.LLM_BASE_URL?.trim().replace(/\/+$/, '');
  const apiKey = process.env.LLM_API_KEY?.trim();
  const model = process.env.LLM_MODEL?.trim();
  if (!baseUrl || !apiKey || !model) return null;
  return { endpoint: `${baseUrl}/chat/completions`, apiKey, model };
}

async function callLlm(config: NonNullable<ReturnType<typeof getLlmConfig>>, body: Record<string, unknown>) {
  const response = await fetch(config.endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: config.model, ...body }),
  });
  const data = await response.json().catch(() => ({})) as {
    error?: { message?: string };
    choices?: { message?: { content?: string | null; tool_calls?: { id: string; type?: 'function'; function: { name: string; arguments: string } }[] } }[];
  };
  if (!response.ok) throw new Error(data.error?.message || `LLM API merespons dengan status ${response.status}.`);
  return data.choices?.[0]?.message;
}

function validateFilters(value: unknown): CulinaryFilters {
  if (!value || typeof value !== 'object') throw new Error('Model tidak mengirim filter pencarian yang valid.');
  const input = value as Record<string, unknown>;
  const allowedCategories = ['Makanan', 'Minuman', 'Camilan', 'Semua'];
  const category = allowedCategories.includes(String(input.category)) ? input.category as CulinaryFilters['category'] : 'Semua';
  const maxPrice = Number(input.maxPrice);
  const allowedPriceModes: CulinaryFilters['priceMode'][] = ['any', 'exact', 'max', 'min'];
  const priceMode = allowedPriceModes.includes(String(input.priceMode) as CulinaryFilters['priceMode'])
    ? input.priceMode as CulinaryFilters['priceMode'] : 'any';
  const keywords = Array.isArray(input.keywords)
    ? input.keywords.filter((word): word is string => typeof word === 'string').map((word) => word.trim().slice(0, 60)).filter(Boolean).slice(0, 8)
    : [];
  return {
    keywords,
    category,
    maxPrice: Number.isFinite(maxPrice) && maxPrice > 0 ? Math.min(Math.floor(maxPrice), 10000000) : 10000000,
    priceMode,
  };
}

function inferPriceMode(message: string, filters: CulinaryFilters): CulinaryFilters['priceMode'] {
  const normalized = message.toLocaleLowerCase('id-ID').replace(/[,;]/g, ' ');
  const hasPrice = /\b(?:harga|seharga|senilai|rp|budget|anggaran)\b/.test(normalized)
    || /\b\d{4,}\b/.test(normalized)
    || /\b\d{1,3}(?:[.,]\d{3})+\b/.test(normalized)
    || /\b\d+\s*(?:ribu|rb|k)\b/.test(normalized);
  if (!hasPrice || filters.maxPrice >= 10000000) return 'any';

  if (/\b(?:maksimal|maks|maximum|max|budget|anggaran|di bawah|dibawah|kurang dari|kurang|paling banyak|sampai|hingga)\b|<=|</.test(normalized)) return 'max';
  if (/\b(?:minimal|min|minimum|di atas|diatas|lebih dari|lebih|paling sedikit|mulai dari)\b|>=|>/.test(normalized)) return 'min';

  // A price stated without a comparison (for example, "harga 20000") means an exact price.
  return 'exact';
}

async function searchMenu(filters: CulinaryFilters): Promise<ScoredMenu[]> {
  const menus = await prisma.kulinerMenu.findMany({
    include: { umkm: { select: { name: true, verified: true, source: true, location: true, description: true, image: true } } },
    take: 5000,
  }) as MenuRow[];
  const documents = menus.map((menu) => tokenize(`${menu.name} ${menu.category} ${menu.description}`));
  const documentFrequency = new Map<string, number>();
  for (const terms of documents) {
    for (const term of new Set(terms)) documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
  }
  const queryVector = tfidfVector(tokenize(filters.keywords.join(' ')), documentFrequency, documents.length);

  return menus.map((menu, index) => ({
    menu,
    similarity: cosineSimilarity(queryVector, tfidfVector(documents[index], documentFrequency, documents.length)),
  })).filter(({ menu, similarity }) =>
    (filters.priceMode === 'any'
      || (filters.priceMode === 'exact' && menu.price === filters.maxPrice)
      || (filters.priceMode === 'max' && menu.price <= filters.maxPrice)
      || (filters.priceMode === 'min' && menu.price >= filters.maxPrice)) &&
    (filters.category === 'Semua' || menu.category.toLocaleLowerCase('id-ID') === filters.category.toLocaleLowerCase('id-ID')) &&
    (filters.keywords.length === 0 || similarity > 0),
  ).sort((a, b) => b.similarity - a.similarity || a.menu.price - b.menu.price)
    .slice(0, 8);
}

router.post('/culinary', async (req: Request, res: Response): Promise<void> => {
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
          content: 'Kamu adalah asisten pencari menu kuliner UMKM berbahasa Indonesia. Pahami makanan/minuman/camilan, kata kunci menu, dan maksud harga pengguna. Jika pengguna menyebut harga tanpa kata pembanding (contoh: "minuman harga 20000"), gunakan priceMode exact. Gunakan max untuk batas seperti maksimal, di bawah, atau budget; min untuk minimal atau di atas; any jika tidak menyebut harga. Selalu gunakan fungsi search_culinary_menu untuk mencari katalog. Jangan menjawab rekomendasi tanpa hasil fungsi.',
        },
        { role: 'user', content: message.trim() },
      ],
      tools: [{
        type: 'function',
        function: {
          name: 'search_culinary_menu',
          description: 'Cari menu yang ada di katalog database berdasarkan kata kunci, kategori, dan maksud batas harga.',
          parameters: {
            type: 'object', additionalProperties: false,
            properties: {
              keywords: { type: 'array', items: { type: 'string' }, description: 'Kata kunci inti menu, misalnya ayam, pedas, atau teh. Kosongkan jika pengguna tidak menyebutkan jenis menu.' },
              category: { type: 'string', enum: ['Makanan', 'Minuman', 'Camilan', 'Semua'] },
              maxPrice: { type: 'integer', minimum: 1, description: 'Harga acuan dalam rupiah. Isi 10000000 jika pengguna tidak menyebut harga.' },
              priceMode: { type: 'string', enum: ['any', 'exact', 'max', 'min'], description: 'exact untuk harga pas; max untuk maksimal/di bawah/budget; min untuk minimal/di atas; any bila harga tidak disebut.' },
            },
            required: ['keywords', 'category', 'maxPrice', 'priceMode'],
          },
        },
      }],
      tool_choice: { type: 'function', function: { name: 'search_culinary_menu' } },
    });

    const toolCall = firstResponse?.tool_calls?.find((call) => call.function.name === 'search_culinary_menu');
    if (!toolCall) throw new Error('Model tidak memberikan permintaan pencarian menu. Coba kirim ulang pertanyaan.');
    let parsedArguments: unknown;
    try { parsedArguments = JSON.parse(toolCall.function.arguments); }
    catch { throw new Error('Format filter pencarian dari model tidak valid.'); }
    const filters = validateFilters(parsedArguments);
    // Resolve comparison wording from the user's original message so a model's guess
    // cannot turn an exact-price request into a maximum-budget request.
    filters.priceMode = inferPriceMode(message.trim(), filters);
    const scoredItems = await searchMenu(filters);
    const items = scoredItems.map(({ menu }) => menu);

    // The LLM is only needed to interpret the request. Build the short status
    // message locally so every chat uses one API call and avoids another tool turn.
    const answer = items.length
      ? `Saya menemukan ${items.length} menu yang sesuai. Pilih menu di bawah untuk melihat detailnya di katalog toko.`
      : 'Belum ada menu yang cocok. Coba ubah kata kunci atau kriteria harga.';
    res.json({ answer, items: scoredItems.map(({ menu: item, similarity }) => ({
      id: item.id, shopId: item.umkmId, name: item.name, category: item.category, description: item.description,
      price: item.price, shopName: item.umkm.name, verified: item.umkm.verified, source: item.umkm.source, location: item.umkm.location,
      similarity: Number(similarity.toFixed(4)),
    })), filters });
  } catch (error) {
    console.error('Gagal meminta rekomendasi kuliner:', error);
    res.status(502).json({ message: error instanceof Error ? `Chatbot AI gagal menjawab: ${error.message}` : 'Chatbot AI gagal menjawab.' });
  }
});

export default router;
