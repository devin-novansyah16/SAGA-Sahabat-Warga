"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const client_1 = require("@prisma/client");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
function readWargaToken(req) {
    const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : undefined;
    if (!token || !process.env.JWT_SECRET)
        return null;
    try {
        const payload = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
        return typeof payload !== 'string' && payload.role === 'WARGA' && typeof payload.id === 'number' ? payload.id : null;
    }
    catch {
        return null;
    }
}
function requireWarga(req, res, next) {
    const userId = readWargaToken(req);
    if (!userId) {
        res.status(401).json({ message: 'Silakan login sebagai warga untuk melanjutkan.' });
        return;
    }
    res.locals.userId = userId;
    next();
}
router.get('/posts', async (req, res) => {
    try {
        const currentUserId = readWargaToken(req);
        const rows = await prisma.forumPost.findMany({
            include: {
                user: { select: { namaLengkap: true } },
                _count: { select: { likes: true, comments: true } },
                comments: { take: 3, orderBy: { createdAt: 'desc' }, include: { user: { select: { namaLengkap: true } } } },
                likes: { where: { userId: currentUserId ?? -1 }, select: { id: true } },
            },
            orderBy: { createdAt: 'desc' },
        });
        res.json({ items: rows.map((post) => ({
                id: post.id, title: post.title, content: post.content, category: post.category,
                author: post.user.namaLengkap, createdAt: post.createdAt, likes: post._count.likes,
                commentsCount: post._count.comments, likedByMe: currentUserId ? post.likes.length > 0 : false,
                comments: post.comments.map((comment) => ({ id: comment.id, author: comment.user.namaLengkap, content: comment.content, createdAt: comment.createdAt })),
            })) });
    }
    catch (error) {
        console.error('Gagal mengambil diskusi:', error);
        res.status(500).json({ message: 'Daftar diskusi gagal dimuat.' });
    }
});
router.post('/posts', requireWarga, async (req, res) => {
    const { title, content, category } = req.body ?? {};
    if (typeof title !== 'string' || title.trim().length < 4 || title.length > 180 || typeof content !== 'string' || content.trim().length < 10 || content.length > 5000 || typeof category !== 'string' || category.trim().length < 2 || category.length > 60) {
        res.status(400).json({ message: 'Judul minimal 4 karakter, isi 10–5.000 karakter, dan pilih kategori.' });
        return;
    }
    try {
        const post = await prisma.forumPost.create({ data: { userId: res.locals.userId, title: title.trim(), content: content.trim(), category: category.trim() }, include: { user: { select: { namaLengkap: true } }, _count: { select: { likes: true, comments: true } } } });
        res.status(201).json({ message: 'Diskusi berhasil dipublikasikan.', item: { id: post.id, title: post.title, content: post.content, category: post.category, author: post.user.namaLengkap, createdAt: post.createdAt, likes: post._count.likes, commentsCount: post._count.comments, likedByMe: false, comments: [] } });
    }
    catch (error) {
        console.error('Gagal menyimpan diskusi:', error);
        res.status(500).json({ message: 'Diskusi gagal disimpan.' });
    }
});
router.post('/posts/:id/like', requireWarga, async (req, res) => {
    const postId = Number(req.params.id);
    const userId = res.locals.userId;
    if (!Number.isInteger(postId) || postId < 1) {
        res.status(400).json({ message: 'ID diskusi tidak valid.' });
        return;
    }
    try {
        const existing = await prisma.forumPostLike.findUnique({ where: { postId_userId: { postId, userId } } });
        if (existing)
            await prisma.forumPostLike.delete({ where: { id: existing.id } });
        else
            await prisma.forumPostLike.create({ data: { postId, userId } });
        const likes = await prisma.forumPostLike.count({ where: { postId } });
        res.json({ liked: !existing, likes });
    }
    catch (error) {
        console.error('Gagal mengubah suka diskusi:', error);
        res.status(404).json({ message: 'Diskusi tidak ditemukan.' });
    }
});
router.post('/posts/:id/comments', requireWarga, async (req, res) => {
    const postId = Number(req.params.id);
    const content = req.body?.content;
    if (!Number.isInteger(postId) || postId < 1 || typeof content !== 'string' || content.trim().length < 2 || content.length > 1500) {
        res.status(400).json({ message: 'Komentar harus berisi 2–1.500 karakter.' });
        return;
    }
    try {
        const comment = await prisma.forumComment.create({ data: { postId, userId: res.locals.userId, content: content.trim() }, include: { user: { select: { namaLengkap: true } } } });
        res.status(201).json({ item: { id: comment.id, author: comment.user.namaLengkap, content: comment.content, createdAt: comment.createdAt } });
    }
    catch (error) {
        console.error('Gagal menyimpan komentar:', error);
        res.status(404).json({ message: 'Diskusi tidak ditemukan atau komentar gagal disimpan.' });
    }
});
router.get('/umkm', async (req, res) => {
    try {
        const currentUserId = readWargaToken(req);
        const items = await prisma.umkmProfile.findMany({ where: { category: 'Kuliner' }, include: { user: { select: { namaLengkap: true, email: true, nomorHp: true } } }, orderBy: { createdAt: 'desc' } });
        res.json({ items: items.map((item) => ({ id: item.id, name: item.name, category: item.category, description: item.description, owner: item.user.namaLengkap, email: item.user.email, phone: item.user.nomorHp, location: item.location, products: item.products.split(',').map((value) => value.trim()).filter(Boolean), image: item.image, joinedDate: item.createdAt, isMine: currentUserId === item.userId })) });
    }
    catch (error) {
        console.error('Gagal mengambil daftar UMKM:', error);
        res.status(500).json({ message: 'Daftar UMKM gagal dimuat.' });
    }
});
exports.default = router;
//# sourceMappingURL=community.js.map