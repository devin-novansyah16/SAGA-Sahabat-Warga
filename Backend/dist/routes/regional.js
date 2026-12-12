"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const client_1 = require("@prisma/client");
const regions_1 = require("../utils/regions");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
function requireRegionalAdmin(req, res, next) {
    const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : undefined;
    const secret = process.env.JWT_SECRET;
    if (!token || !secret) {
        res.status(401).json({ message: 'Silakan login sebagai Admin RT/RW.' });
        return;
    }
    try {
        const payload = jsonwebtoken_1.default.verify(token, secret);
        if (typeof payload === 'string' || !['ADMIN_RT', 'ADMIN_RW'].includes(String(payload.role)) || typeof payload.id !== 'number') {
            res.status(403).json({ message: 'Fitur ini hanya tersedia untuk Admin RT/RW.' });
            return;
        }
        res.locals.adminId = payload.id;
        next();
    }
    catch {
        res.status(401).json({ message: 'Sesi login berakhir. Silakan login kembali.' });
    }
}
router.use(requireRegionalAdmin);
async function getScope(adminId) {
    const admin = await prisma.adminRtRw.findUnique({ where: { id: adminId }, select: { wilayahRt: true, jabatan: true, namaLengkap: true } });
    if (!admin)
        throw new Error('Akun admin tidak ditemukan.');
    const adminRegion = (0, regions_1.parseRegion)(admin.wilayahRt);
    if (!adminRegion)
        throw new Error('Wilayah akun admin belum memiliki format yang dikenali.');
    const users = await prisma.user.findMany({ select: { id: true, wilayahRt: true } });
    const userIds = users.filter((user) => {
        const userRegion = (0, regions_1.parseRegion)(user.wilayahRt);
        if (!userRegion || userRegion.rw !== adminRegion.rw)
            return false;
        return admin.jabatan === 'RW' || userRegion.rt === adminRegion.rt;
    }).map((user) => user.id);
    return { admin, userIds };
}
router.get('/overview', async (_req, res) => {
    try {
        const { admin, userIds } = await getScope(res.locals.adminId);
        const [residents, bookings, memberships, pendingBookings] = await prisma.$transaction([
            prisma.user.count({ where: { id: { in: userIds } } }),
            prisma.booking.count({ where: { userId: { in: userIds } } }),
            prisma.communityMembership.count({ where: { userId: { in: userIds } } }),
            prisma.booking.count({ where: { status: 'MENUNGGU', userId: { in: userIds } } }),
        ]);
        res.json({ admin: { name: admin.namaLengkap, role: admin.jabatan, region: admin.wilayahRt }, residents, bookings, memberships, pendingBookings });
    }
    catch (error) {
        console.error('Gagal mengambil ringkasan wilayah:', error);
        res.status(500).json({ message: 'Ringkasan wilayah gagal dimuat.' });
    }
});
router.get('/residents', async (_req, res) => {
    try {
        const { userIds } = await getScope(res.locals.adminId);
        const items = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, namaLengkap: true, email: true, nomorHp: true, alamat: true, wilayahRt: true, createdAt: true }, orderBy: { namaLengkap: 'asc' } });
        res.json({ items });
    }
    catch (error) {
        console.error('Gagal mengambil warga wilayah:', error);
        res.status(500).json({ message: 'Daftar warga gagal dimuat.' });
    }
});
router.get('/bookings', async (_req, res) => {
    try {
        const { userIds } = await getScope(res.locals.adminId);
        const items = await prisma.booking.findMany({
            where: { userId: { in: userIds } },
            include: { user: { select: { namaLengkap: true, email: true, nomorHp: true } } },
            orderBy: { createdAt: 'desc' },
        });
        res.json({ items: items.map((item) => ({ id: item.id, name: item.user.namaLengkap, email: item.user.email, phone: item.user.nomorHp, facilityName: item.facilityName, bookingDate: item.bookingDate, timeSlot: item.timeSlot, status: item.status, createdAt: item.createdAt })) });
    }
    catch (error) {
        console.error('Gagal mengambil booking wilayah:', error);
        res.status(500).json({ message: 'Daftar booking wilayah gagal dimuat.' });
    }
});
router.patch('/bookings/:id/status', async (req, res) => {
    const id = Number(req.params.id);
    const status = req.body?.status;
    if (!Number.isInteger(id) || id < 1 || !['DIKONFIRMASI', 'DITOLAK'].includes(status)) {
        res.status(400).json({ message: 'ID atau status booking tidak valid.' });
        return;
    }
    try {
        const { userIds } = await getScope(res.locals.adminId);
        const booking = await prisma.$transaction(async (tx) => {
            const result = await tx.booking.updateMany({
                where: { id, status: 'MENUNGGU', userId: { in: userIds } },
                data: { status, ...(status === 'DITOLAK' ? { activeSlotKey: null } : {}) },
            });
            if (!result.count)
                return null;
            const changedBooking = await tx.booking.findUniqueOrThrow({ where: { id }, select: { userId: true, facilityName: true, bookingDate: true, timeSlot: true, status: true } });
            await tx.notification.create({ data: {
                    userId: changedBooking.userId,
                    title: changedBooking.status === 'DIKONFIRMASI' ? 'Booking dikonfirmasi' : 'Booking ditolak',
                    message: `Booking ${changedBooking.facilityName} tanggal ${changedBooking.bookingDate.toISOString().slice(0, 10)} (${changedBooking.timeSlot}) ${changedBooking.status === 'DIKONFIRMASI' ? 'telah dikonfirmasi' : 'ditolak'} oleh Admin RT/RW.`,
                    type: 'BOOKING_STATUS',
                } });
            return changedBooking;
        });
        if (!booking) {
            res.status(404).json({ message: 'Booking menunggu tidak ditemukan dalam wilayah akun ini.' });
            return;
        }
        res.json({ message: status === 'DIKONFIRMASI' ? 'Booking dikonfirmasi.' : 'Booking ditolak.' });
    }
    catch (error) {
        console.error('Gagal mengubah status booking wilayah:', error);
        res.status(500).json({ message: 'Status booking gagal diubah.' });
    }
});
router.get('/memberships', async (_req, res) => {
    try {
        const { userIds } = await getScope(res.locals.adminId);
        const items = await prisma.communityMembership.findMany({
            where: { userId: { in: userIds } },
            include: { user: { select: { namaLengkap: true, email: true, nomorHp: true } } },
            orderBy: { joinedAt: 'desc' },
        });
        res.json({ items: items.map((item) => ({ id: item.id, name: item.user.namaLengkap, email: item.user.email, phone: item.user.nomorHp, communityName: item.communityName, status: item.status, joinedAt: item.joinedAt })) });
    }
    catch (error) {
        console.error('Gagal mengambil anggota wilayah:', error);
        res.status(500).json({ message: 'Daftar anggota wilayah gagal dimuat.' });
    }
});
router.get('/umkm', async (_req, res) => {
    try {
        const { userIds } = await getScope(res.locals.adminId);
        const items = await prisma.umkmProfile.findMany({
            where: { userId: { in: userIds }, category: 'Kuliner' },
            include: { user: { select: { namaLengkap: true, email: true, nomorHp: true, wilayahRt: true } } },
            orderBy: { updatedAt: 'desc' },
        });
        res.json({ items: items.map((item) => ({ id: item.id, userId: item.userId, name: item.name, category: 'Kuliner', description: item.description, owner: item.user.namaLengkap, email: item.user.email, phone: item.user.nomorHp, location: item.location, wilayahRt: item.user.wilayahRt, products: item.products.split(',').map((value) => value.trim()).filter(Boolean), image: item.image, joinedDate: item.createdAt })) });
    }
    catch (error) {
        console.error('Gagal mengambil UMKM kuliner wilayah:', error);
        res.status(500).json({ message: 'Daftar UMKM wilayah gagal dimuat.' });
    }
});
router.put('/umkm/:userId', async (req, res) => {
    const userId = Number(req.params.userId);
    const { name, description, location, products, image = '' } = req.body ?? {};
    if (!Number.isInteger(userId) || userId < 1 || typeof name !== 'string' || name.trim().length < 2 || name.length > 120 || typeof description !== 'string' || description.trim().length < 10 || typeof location !== 'string' || location.trim().length < 3 || !Array.isArray(products) || !products.some((value) => typeof value === 'string' && value.trim()) || typeof image !== 'string' || image.length > 2000) {
        res.status(400).json({ message: 'Lengkapi pemilik, nama usaha, lokasi, deskripsi, dan minimal satu menu kuliner.' });
        return;
    }
    try {
        const { userIds } = await getScope(res.locals.adminId);
        if (!userIds.includes(userId)) {
            res.status(403).json({ message: 'Warga yang dipilih berada di luar wilayah akun admin ini.' });
            return;
        }
        const productList = products.filter((value) => typeof value === 'string').map((value) => value.trim()).filter(Boolean).join(',');
        const item = await prisma.umkmProfile.upsert({
            where: { userId },
            create: { userId, name: name.trim(), category: 'Kuliner', description: description.trim(), location: location.trim(), products: productList, image: image.trim() },
            update: { name: name.trim(), category: 'Kuliner', description: description.trim(), location: location.trim(), products: productList, image: image.trim() },
        });
        res.json({ message: 'Profil UMKM kuliner warga berhasil disimpan.', item });
    }
    catch (error) {
        console.error('Gagal menyimpan UMKM kuliner wilayah:', error);
        res.status(500).json({ message: 'Profil UMKM gagal disimpan.' });
    }
});
exports.default = router;
//# sourceMappingURL=regional.js.map