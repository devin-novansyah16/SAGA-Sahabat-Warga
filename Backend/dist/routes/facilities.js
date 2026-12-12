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
const defaults = [
    { name: 'Aula Serbaguna Kelurahan', description: 'Ruang serbaguna untuk acara warga, pertemuan komunitas, dan kegiatan sosial.', capacity: '150 orang', rate: 'Gratis untuk warga', location: 'Gedung Utama Kelurahan', image: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=800&q=80', features: 'AC,Sound System,Proyektor,Kursi 150,Panggung', available: true },
    { name: 'Lapangan Olahraga', description: 'Lapangan multifungsi untuk futsal, basket, voli, dan kegiatan olahraga warga.', capacity: '40 orang', rate: 'Gratis', location: 'Kompleks Olahraga RW 03', image: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=800&q=80', features: 'Lapangan futsal,Ring basket,Pencahayaan,Toilet', available: true },
    { name: 'Ruang Komunitas RPTRA', description: 'Ruang kegiatan Posyandu, pelatihan, bimbingan belajar, dan kegiatan sosial.', capacity: '80 orang', rate: 'Gratis', location: 'RPTRA Bahagia', image: 'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?auto=format&fit=crop&w=800&q=80', features: 'Ruang terbuka,Taman bermain,Area baca,Wifi', available: true },
    { name: 'Perpustakaan Digital', description: 'Ruang baca dan belajar dengan koleksi buku serta akses internet.', capacity: '50 orang', rate: 'Gratis', location: 'Gedung Pendidikan', image: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=800&q=80', features: 'Wifi,Komputer,Koleksi buku,Ruang tenang,AC', available: true },
    { name: 'Studio Musik & Seni', description: 'Ruang latihan musik, seni, dan budaya bagi kelompok kesenian warga.', capacity: '20 orang', rate: 'Rp 50.000/jam', location: 'Gedung Kesenian', image: 'https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=800&q=80', features: 'Alat musik,Soundproof,AC', available: true },
    { name: 'Kolam Renang Komunitas', description: 'Kolam renang untuk latihan dan rekreasi keluarga warga.', capacity: '30 orang', rate: 'Rp 15.000/orang', location: 'Area Olahraga', image: 'https://images.unsplash.com/photo-1575429198097-0414ec08e8cd?auto=format&fit=crop&w=800&q=80', features: 'Dewasa & anak,Lifeguard,Toilet,Loker', available: false },
];
async function seedFacilities() {
    if (await prisma.facility.count() === 0) {
        await prisma.facility.createMany({ data: defaults, skipDuplicates: true });
    }
}
function requireSuperAdmin(req, res, next) {
    const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : undefined;
    const secret = process.env.JWT_SECRET;
    if (!token || !secret) {
        res.status(401).json({ message: 'Silakan login sebagai Super Admin.' });
        return;
    }
    try {
        const payload = jsonwebtoken_1.default.verify(token, secret);
        if (typeof payload === 'string' || payload.role !== 'SUPER_ADMIN') {
            res.status(403).json({ message: 'Akses hanya untuk Super Admin.' });
            return;
        }
        next();
    }
    catch {
        res.status(401).json({ message: 'Sesi login berakhir. Silakan login kembali.' });
    }
}
router.get('/', async (_req, res) => {
    try {
        await seedFacilities();
        const items = await prisma.facility.findMany({ orderBy: { name: 'asc' } });
        res.json({ items: items.map((item) => ({ ...item, features: item.features.split(',').map((value) => value.trim()).filter(Boolean) })) });
    }
    catch (error) {
        console.error('Gagal mengambil fasilitas:', error);
        res.status(500).json({ message: 'Daftar fasilitas gagal dimuat.' });
    }
});
router.post('/', requireSuperAdmin, async (req, res) => {
    const { name, category = '', description, capacity, rate, location, image = '', features = [], available = true } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 3 || typeof description !== 'string' || !description.trim() || typeof capacity !== 'string' || !capacity.trim() || typeof rate !== 'string' || !rate.trim() || typeof location !== 'string' || !location.trim() || !Array.isArray(features)) {
        res.status(400).json({ message: 'Lengkapi nama, deskripsi, kapasitas, biaya, lokasi, dan fitur fasilitas.' });
        return;
    }
    try {
        const item = await prisma.facility.create({ data: { name: name.trim(), category: typeof category === 'string' ? category.trim().slice(0, 60) : '', description: description.trim(), capacity: capacity.trim(), rate: rate.trim(), location: location.trim(), image: typeof image === 'string' ? image.trim() : '', features: features.filter((value) => typeof value === 'string').map((value) => value.trim()).filter(Boolean).join(','), available: Boolean(available) } });
        res.status(201).json({ message: 'Fasilitas berhasil ditambahkan.', item: { ...item, features: item.features.split(',').filter(Boolean) } });
    }
    catch (error) {
        console.error('Gagal menambah fasilitas:', error);
        res.status(409).json({ message: 'Fasilitas gagal ditambahkan. Nama fasilitas mungkin sudah digunakan.' });
    }
});
router.patch('/:id', requireSuperAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        res.status(400).json({ message: 'ID fasilitas tidak valid.' });
        return;
    }
    const { name, category, description, capacity, rate, location, image, features, available } = req.body ?? {};
    try {
        const current = await prisma.facility.findUnique({ where: { id } });
        if (!current) {
            res.status(404).json({ message: 'Fasilitas tidak ditemukan.' });
            return;
        }
        const item = await prisma.facility.update({ where: { id }, data: {
                ...(typeof name === 'string' ? { name: name.trim() } : {}),
                ...(typeof category === 'string' ? { category: category.trim().slice(0, 60) } : {}),
                ...(typeof description === 'string' ? { description: description.trim() } : {}),
                ...(typeof capacity === 'string' ? { capacity: capacity.trim() } : {}),
                ...(typeof rate === 'string' ? { rate: rate.trim() } : {}),
                ...(typeof location === 'string' ? { location: location.trim() } : {}),
                ...(typeof image === 'string' ? { image: image.trim() } : {}),
                ...(Array.isArray(features) ? { features: features.filter((value) => typeof value === 'string').map((value) => value.trim()).filter(Boolean).join(',') } : {}),
                ...(typeof available === 'boolean' ? { available } : {}),
            } });
        res.json({ message: 'Fasilitas berhasil diperbarui.', item: { ...item, features: item.features.split(',').filter(Boolean) } });
    }
    catch (error) {
        console.error('Gagal mengubah fasilitas:', error);
        res.status(409).json({ message: 'Fasilitas gagal diperbarui.' });
    }
});
router.delete('/:id', requireSuperAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        res.status(400).json({ message: 'ID fasilitas tidak valid.' });
        return;
    }
    try {
        await prisma.facility.delete({ where: { id } });
        res.json({ message: 'Fasilitas berhasil dihapus.' });
    }
    catch {
        res.status(404).json({ message: 'Fasilitas tidak ditemukan.' });
    }
});
exports.default = router;
//# sourceMappingURL=facilities.js.map