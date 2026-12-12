"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const client_1 = require("@prisma/client");
const recommendation_1 = require("../services/recommendation");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
const COMMUNITY_NAME = 'Komunitas UMKM Warga';
const TIME_SLOTS = new Set(['09:00-12:00', '13:00-16:00', '17:00-20:00']);
function requireWarga(req, res, next) {
    const authorization = req.headers.authorization;
    const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
    const secret = process.env.JWT_SECRET;
    if (!token) {
        res.status(401).json({ message: 'Silakan login untuk melanjutkan.' });
        return;
    }
    if (!secret) {
        res.status(500).json({ message: 'JWT_SECRET belum dikonfigurasi di backend.' });
        return;
    }
    try {
        const payload = jsonwebtoken_1.default.verify(token, secret);
        if (typeof payload === 'string' || payload.role !== 'WARGA' || typeof payload.id !== 'number') {
            res.status(403).json({ message: 'Fitur ini hanya tersedia untuk akun warga.' });
            return;
        }
        res.locals.userId = payload.id;
        next();
    }
    catch {
        res.status(401).json({ message: 'Sesi login berakhir. Silakan login kembali.' });
    }
}
router.use(requireWarga);
router.get('/notifications', async (_req, res) => {
    try {
        const userId = res.locals.userId;
        const [items, unread] = await prisma.$transaction([
            prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50 }),
            prisma.notification.count({ where: { userId, isRead: false } }),
        ]);
        res.json({ items, unread });
    }
    catch (error) {
        console.error('Gagal memuat notifikasi:', error);
        res.status(500).json({ message: 'Notifikasi gagal dimuat.' });
    }
});
router.patch('/notifications/read-all', async (_req, res) => {
    try {
        await prisma.notification.updateMany({ where: { userId: res.locals.userId, isRead: false }, data: { isRead: true } });
        res.json({ message: 'Semua notifikasi ditandai sudah dibaca.' });
    }
    catch (error) {
        console.error('Gagal menandai notifikasi:', error);
        res.status(500).json({ message: 'Status notifikasi gagal diperbarui.' });
    }
});
router.get('/bookings', async (_req, res) => {
    try {
        const rows = await prisma.booking.findMany({
            where: { userId: res.locals.userId },
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                facilityName: true,
                bookingDate: true,
                timeSlot: true,
                status: true,
                createdAt: true,
            },
        });
        res.json({ items: rows });
    }
    catch (error) {
        console.error('Gagal mengambil riwayat booking warga:', error);
        res.status(500).json({ message: 'Riwayat booking gagal dimuat.' });
    }
});
router.get('/bookings/recommendations', async (req, res) => {
    const { facilityName, date, timeSlot } = req.query;
    if (typeof facilityName !== 'string' || !facilityName.trim() || facilityName.trim().length > 120) {
        res.status(400).json({ message: 'Nama fasilitas tidak valid.' });
        return;
    }
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00.000Z`))) {
        res.status(400).json({ message: 'Tanggal tidak valid.' });
        return;
    }
    if (typeof timeSlot !== 'string' || !TIME_SLOTS.has(timeSlot)) {
        res.status(400).json({ message: 'Slot waktu tidak valid.' });
        return;
    }
    try {
        const name = facilityName.trim();
        const facilities = await prisma.facility.findMany({ select: { name: true, category: true, available: true } });
        const requested = facilities.find((item) => item.name === name);
        if (!requested) {
            res.status(404).json({ message: 'Fasilitas tidak ditemukan.' });
            return;
        }
        const group = (0, recommendation_1.facilityGroup)(requested);
        const sameKind = facilities.filter((item) => (0, recommendation_1.facilityGroup)(item) === group).map((item) => item.name);
        const from = new Date(`${(0, recommendation_1.addDays)(date, -recommendation_1.SEARCH_RADIUS_DAYS)}T00:00:00.000Z`);
        const to = new Date(`${(0, recommendation_1.addDays)(date, recommendation_1.SEARCH_RADIUS_DAYS)}T00:00:00.000Z`);
        const [booked, history] = await Promise.all([
            prisma.booking.findMany({
                where: { facilityName: { in: sameKind }, bookingDate: { gte: from, lte: to }, status: { in: ['MENUNGGU', 'DIKONFIRMASI'] } },
                select: { facilityName: true, bookingDate: true, timeSlot: true },
            }),
            prisma.booking.findMany({
                where: { userId: res.locals.userId, status: { in: ['MENUNGGU', 'DIKONFIRMASI'] } },
                orderBy: { createdAt: 'desc' }, take: 50,
                select: { facilityName: true, timeSlot: true },
            }),
        ]);
        const bookedKeys = new Set(booked.map((item) => `${item.facilityName}|${item.bookingDate.toISOString().slice(0, 10)}|${item.timeSlot}`));
        const requestedFree = requested.available && !bookedKeys.has(`${name}|${date}|${timeSlot}`);
        if (requestedFree) {
            res.json({ requestedAvailable: true, items: [] });
            return;
        }
        const items = (0, recommendation_1.buildRecommendations)({
            requested: { facilityName: name, date, timeSlot },
            facilities, bookedKeys, history,
            today: new Date().toISOString().slice(0, 10),
        });
        res.json({ requestedAvailable: false, items });
    }
    catch (error) {
        console.error('Gagal membuat rekomendasi booking:', error);
        res.status(500).json({ message: 'Rekomendasi gagal dimuat.' });
    }
});
router.patch('/bookings/:id/cancel', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        res.status(400).json({ message: 'ID booking tidak valid.' });
        return;
    }
    try {
        const result = await prisma.booking.updateMany({
            where: { id, userId: res.locals.userId, status: 'MENUNGGU' },
            data: { status: 'DIBATALKAN', activeSlotKey: null },
        });
        if (!result.count) {
            res.status(409).json({ message: 'Hanya booking berstatus menunggu milik akun ini yang dapat dibatalkan.' });
            return;
        }
        res.json({ message: 'Booking berhasil dibatalkan dan slot tersedia kembali.' });
    }
    catch (error) {
        console.error('Gagal membatalkan booking:', error);
        res.status(500).json({ message: 'Booking gagal dibatalkan.' });
    }
});
router.post('/bookings', async (req, res) => {
    const { facilityName, date, timeSlot } = req.body;
    if (typeof facilityName !== 'string' || !facilityName.trim() || facilityName.trim().length > 120) {
        res.status(400).json({ message: 'Nama fasilitas tidak valid.' });
        return;
    }
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        res.status(400).json({ message: 'Pilih tanggal booking yang valid.' });
        return;
    }
    const bookingDate = new Date(`${date}T00:00:00.000Z`);
    if (Number.isNaN(bookingDate.getTime()) || bookingDate.toISOString().slice(0, 10) !== date) {
        res.status(400).json({ message: 'Tanggal booking tidak valid.' });
        return;
    }
    if (bookingDate.getTime() < new Date(new Date().toISOString().slice(0, 10)).getTime()) {
        res.status(400).json({ message: 'Tanggal booking tidak boleh di masa lalu.' });
        return;
    }
    if (typeof timeSlot !== 'string' || !TIME_SLOTS.has(timeSlot)) {
        res.status(400).json({ message: 'Pilih salah satu slot waktu yang tersedia.' });
        return;
    }
    try {
        const facility = await prisma.facility.findUnique({ where: { name: facilityName.trim() }, select: { available: true } });
        if (!facility || !facility.available) {
            res.status(409).json({ message: 'Fasilitas tidak ditemukan atau sedang tidak tersedia untuk dibooking.' });
            return;
        }
        const activeSlotKey = `${facilityName.trim()}|${date}|${timeSlot}`;
        const currentBooking = await prisma.booking.findFirst({
            where: {
                facilityName: facilityName.trim(),
                bookingDate,
                timeSlot,
                status: { in: ['MENUNGGU', 'DIKONFIRMASI'] },
            },
            select: { id: true },
        });
        if (currentBooking) {
            res.status(409).json({ message: 'Slot ini sudah dipesan. Silakan pilih tanggal atau waktu lain.' });
            return;
        }
        const booking = await prisma.booking.create({
            data: {
                userId: res.locals.userId,
                facilityName: facilityName.trim(),
                bookingDate,
                timeSlot,
                activeSlotKey,
            },
            select: { id: true, facilityName: true, bookingDate: true, timeSlot: true, status: true, createdAt: true },
        });
        res.status(201).json({ message: 'Pengajuan booking tersimpan dan menunggu konfirmasi admin.', booking });
    }
    catch (error) {
        if (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            res.status(409).json({ message: 'Slot ini sudah dibooking. Silakan pilih tanggal atau waktu lain.' });
            return;
        }
        console.error('Gagal menyimpan booking:', error);
        res.status(500).json({ message: 'Booking gagal disimpan.' });
    }
});
router.get('/community/membership', async (_req, res) => {
    try {
        const membership = await prisma.communityMembership.findUnique({
            where: {
                userId_communityName: {
                    userId: res.locals.userId,
                    communityName: COMMUNITY_NAME,
                },
            },
            select: { id: true, communityName: true, status: true, joinedAt: true },
        });
        res.json({ membership });
    }
    catch (error) {
        console.error('Gagal mengambil status keanggotaan:', error);
        res.status(500).json({ message: 'Status keanggotaan gagal dimuat.' });
    }
});
router.post('/community/join', async (_req, res) => {
    const userId = res.locals.userId;
    try {
        const existing = await prisma.communityMembership.findUnique({
            where: { userId_communityName: { userId, communityName: COMMUNITY_NAME } },
            select: { id: true, communityName: true, status: true, joinedAt: true },
        });
        if (existing) {
            res.json({ message: 'Kamu sudah bergabung dengan komunitas ini.', membership: existing });
            return;
        }
        const membership = await prisma.communityMembership.create({
            data: { userId, communityName: COMMUNITY_NAME },
            select: { id: true, communityName: true, status: true, joinedAt: true },
        });
        res.status(201).json({ message: 'Berhasil bergabung dengan Komunitas UMKM Warga.', membership });
    }
    catch (error) {
        if (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            res.status(409).json({ message: 'Keanggotaan komunitas sudah tercatat.' });
            return;
        }
        console.error('Gagal menyimpan keanggotaan komunitas:', error);
        res.status(500).json({ message: 'Keanggotaan komunitas gagal disimpan.' });
    }
});
exports.default = router;
//# sourceMappingURL=warga.js.map