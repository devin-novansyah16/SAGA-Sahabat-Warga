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
function requireSuperAdmin(req, res, next) {
    const authorization = req.headers.authorization;
    const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
    const secret = process.env.JWT_SECRET;
    if (!token) {
        res.status(401).json({ message: 'Silakan login sebagai Super Admin.' });
        return;
    }
    if (!secret) {
        res.status(500).json({ message: 'JWT_SECRET belum dikonfigurasi di backend.' });
        return;
    }
    try {
        const payload = jsonwebtoken_1.default.verify(token, secret);
        if (typeof payload === 'string' || payload.role !== 'SUPER_ADMIN') {
            res.status(403).json({ message: 'Akses hanya untuk Super Admin.' });
            return;
        }
        if (typeof payload.id === 'number')
            res.locals.superAdminId = payload.id;
        next();
    }
    catch {
        res.status(401).json({ message: 'Sesi login berakhir. Silakan login kembali.' });
    }
}
router.use(requireSuperAdmin);
router.get('/overview', async (_req, res) => {
    try {
        const [residents, regionalAdmins, superAdmins, bookings, memberships, umkm] = await prisma.$transaction([
            prisma.user.count(),
            prisma.adminRtRw.count(),
            prisma.superAdmin.count(),
            prisma.booking.count(),
            prisma.communityMembership.count(),
            prisma.umkmProfile.count(),
        ]);
        res.json({
            residents,
            regionalAdmins,
            superAdmins,
            bookings,
            memberships,
            umkm,
            total: residents + regionalAdmins + superAdmins,
        });
    }
    catch (error) {
        console.error('Gagal mengambil ringkasan dashboard:', error);
        res.status(500).json({ message: 'Ringkasan dashboard gagal dimuat.' });
    }
});
router.get('/bookings', async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const pageValue = Number(req.query.page ?? 1);
    const pageSizeValue = Number(req.query.pageSize ?? 10);
    const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
    const pageSize = Number.isInteger(pageSizeValue) && pageSizeValue > 0 ? Math.min(pageSizeValue, 50) : 10;
    const skip = (page - 1) * pageSize;
    const where = search
        ? {
            OR: [
                { facilityName: { contains: search } },
                { status: { contains: search } },
                { user: { is: { namaLengkap: { contains: search } } } },
                { user: { is: { email: { contains: search } } } },
            ],
        }
        : {};
    try {
        const [total, rows] = await prisma.$transaction([
            prisma.booking.count({ where }),
            prisma.booking.findMany({
                where,
                include: { user: { select: { namaLengkap: true, email: true, nomorHp: true } } },
                orderBy: { createdAt: 'desc' },
                skip,
                take: pageSize,
            }),
        ]);
        res.json({
            items: rows.map((row) => ({
                id: row.id,
                name: row.user.namaLengkap,
                email: row.user.email,
                phone: row.user.nomorHp,
                detail: `${row.facilityName} · ${row.bookingDate.toISOString().slice(0, 10)} · ${row.timeSlot}`,
                type: 'Booking fasilitas',
                status: row.status,
                createdAt: row.createdAt,
            })),
            total,
            page,
            pageSize,
        });
    }
    catch (error) {
        console.error('Gagal mengambil daftar booking:', error);
        res.status(500).json({ message: 'Daftar booking gagal dimuat.' });
    }
});
router.patch('/bookings/:id/status', async (req, res) => {
    const id = Number(req.params.id);
    const status = req.body?.status;
    if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ message: 'ID booking tidak valid.' });
        return;
    }
    if (status !== 'DIKONFIRMASI' && status !== 'DITOLAK') {
        res.status(400).json({ message: 'Status booking harus Dikonfirmasi atau Ditolak.' });
        return;
    }
    try {
        const booking = await prisma.$transaction(async (tx) => {
            const result = await tx.booking.updateMany({
                where: { id, status: 'MENUNGGU' },
                data: { status, ...(status === 'DITOLAK' ? { activeSlotKey: null } : {}) },
            });
            if (!result.count)
                return null;
            const changedBooking = await tx.booking.findUniqueOrThrow({ where: { id }, select: { id: true, userId: true, facilityName: true, bookingDate: true, timeSlot: true, status: true } });
            await tx.notification.create({ data: {
                    userId: changedBooking.userId,
                    title: changedBooking.status === 'DIKONFIRMASI' ? 'Booking dikonfirmasi' : 'Booking ditolak',
                    message: `Booking ${changedBooking.facilityName} tanggal ${changedBooking.bookingDate.toISOString().slice(0, 10)} (${changedBooking.timeSlot}) ${changedBooking.status === 'DIKONFIRMASI' ? 'telah dikonfirmasi' : 'ditolak'} oleh admin.`,
                    type: 'BOOKING_STATUS',
                } });
            return changedBooking;
        });
        if (!booking) {
            const current = await prisma.booking.findUnique({ where: { id }, select: { id: true, status: true } });
            if (!current) {
                res.status(404).json({ message: 'Booking tidak ditemukan.' });
                return;
            }
            res.status(409).json({ message: `Booking ini sudah berstatus ${current.status}. Muat ulang daftar booking.` });
            return;
        }
        res.json({ message: status === 'DIKONFIRMASI' ? 'Booking berhasil dikonfirmasi.' : 'Booking ditolak dan slot waktunya tersedia kembali.', booking });
    }
    catch (error) {
        console.error('Gagal mengubah status booking:', error);
        res.status(500).json({ message: 'Status booking gagal diubah.' });
    }
});
router.get('/memberships', async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const pageValue = Number(req.query.page ?? 1);
    const pageSizeValue = Number(req.query.pageSize ?? 10);
    const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
    const pageSize = Number.isInteger(pageSizeValue) && pageSizeValue > 0 ? Math.min(pageSizeValue, 50) : 10;
    const skip = (page - 1) * pageSize;
    const where = search
        ? {
            OR: [
                { communityName: { contains: search } },
                { status: { contains: search } },
                { user: { is: { namaLengkap: { contains: search } } } },
                { user: { is: { email: { contains: search } } } },
            ],
        }
        : {};
    try {
        const [total, rows] = await prisma.$transaction([
            prisma.communityMembership.count({ where }),
            prisma.communityMembership.findMany({
                where,
                include: { user: { select: { namaLengkap: true, email: true, nomorHp: true } } },
                orderBy: { joinedAt: 'desc' },
                skip,
                take: pageSize,
            }),
        ]);
        res.json({
            items: rows.map((row) => ({
                id: row.id,
                name: row.user.namaLengkap,
                email: row.user.email,
                phone: row.user.nomorHp,
                detail: row.communityName,
                type: 'Anggota komunitas',
                status: row.status,
                createdAt: row.joinedAt,
            })),
            total,
            page,
            pageSize,
        });
    }
    catch (error) {
        console.error('Gagal mengambil daftar anggota komunitas:', error);
        res.status(500).json({ message: 'Daftar anggota komunitas gagal dimuat.' });
    }
});
router.get('/umkm', async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const pageValue = Number(req.query.page ?? 1);
    const pageSizeValue = Number(req.query.pageSize ?? 10);
    const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
    const pageSize = Number.isInteger(pageSizeValue) && pageSizeValue > 0 ? Math.min(pageSizeValue, 50) : 10;
    const skip = (page - 1) * pageSize;
    const where = search ? { OR: [
            { name: { contains: search } }, { category: { contains: search } },
            { user: { is: { namaLengkap: { contains: search } } } },
            { user: { is: { email: { contains: search } } } },
        ] } : {};
    try {
        const [total, rows] = await prisma.$transaction([
            prisma.umkmProfile.count({ where }),
            prisma.umkmProfile.findMany({ where, include: { user: { select: { namaLengkap: true, email: true, nomorHp: true } } }, orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
        ]);
        res.json({ items: rows.map((row) => ({ id: row.id, name: row.user.namaLengkap, email: row.user.email, phone: row.user.nomorHp, detail: `${row.category} · ${row.location} · Usaha: ${row.name}`, type: 'Profil UMKM', status: 'TERDAFTAR', createdAt: row.createdAt })), total, page, pageSize });
    }
    catch (error) {
        console.error('Gagal mengambil daftar UMKM:', error);
        res.status(500).json({ message: 'Daftar UMKM gagal dimuat.' });
    }
});
router.get('/accounts', async (req, res) => {
    const type = typeof req.query.type === 'string' ? req.query.type : 'warga';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const pageValue = Number(req.query.page ?? 1);
    const pageSizeValue = Number(req.query.pageSize ?? 10);
    const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
    const pageSize = Number.isInteger(pageSizeValue) && pageSizeValue > 0
        ? Math.min(pageSizeValue, 50)
        : 10;
    const skip = (page - 1) * pageSize;
    try {
        if (type === 'warga') {
            const where = search
                ? { OR: [
                        { namaLengkap: { contains: search } },
                        { email: { contains: search } },
                        { nomorHp: { contains: search } },
                        { nik: { contains: search } },
                    ] }
                : {};
            const [total, rows] = await prisma.$transaction([
                prisma.user.count({ where }),
                prisma.user.findMany({
                    where,
                    select: { id: true, namaLengkap: true, email: true, nomorHp: true, nik: true, createdAt: true },
                    orderBy: { createdAt: 'desc' },
                    skip,
                    take: pageSize,
                }),
            ]);
            res.json({
                items: rows.map((row) => ({
                    id: row.id,
                    name: row.namaLengkap,
                    email: row.email,
                    phone: row.nomorHp,
                    detail: `NIK ${row.nik}`,
                    type: 'Warga',
                    status: 'TERDAFTAR',
                    createdAt: row.createdAt,
                })),
                total,
                page,
                pageSize,
            });
            return;
        }
        if (type === 'admin') {
            const where = search
                ? { OR: [
                        { namaLengkap: { contains: search } },
                        { email: { contains: search } },
                        { nomorHp: { contains: search } },
                        { wilayahRt: { contains: search } },
                        { jabatan: { contains: search } },
                    ] }
                : {};
            const [total, rows] = await prisma.$transaction([
                prisma.adminRtRw.count({ where }),
                prisma.adminRtRw.findMany({
                    where,
                    select: { id: true, namaLengkap: true, email: true, nomorHp: true, jabatan: true, wilayahRt: true, createdAt: true },
                    orderBy: { createdAt: 'desc' },
                    skip,
                    take: pageSize,
                }),
            ]);
            res.json({
                items: rows.map((row) => ({
                    id: row.id,
                    name: row.namaLengkap,
                    email: row.email,
                    phone: row.nomorHp,
                    detail: `${row.jabatan} · ${row.wilayahRt}`,
                    type: `Admin ${row.jabatan}`,
                    status: 'TERDAFTAR',
                    createdAt: row.createdAt,
                })),
                total,
                page,
                pageSize,
            });
            return;
        }
        if (type === 'superadmin') {
            const where = search
                ? { OR: [
                        { namaLengkap: { contains: search } },
                        { email: { contains: search } },
                        { username: { contains: search } },
                        { nomorHp: { contains: search } },
                    ] }
                : {};
            const [total, rows] = await prisma.$transaction([
                prisma.superAdmin.count({ where }),
                prisma.superAdmin.findMany({
                    where,
                    select: { id: true, namaLengkap: true, email: true, nomorHp: true, username: true, createdAt: true },
                    orderBy: { createdAt: 'desc' },
                    skip,
                    take: pageSize,
                }),
            ]);
            res.json({
                items: rows.map((row) => ({
                    id: row.id,
                    name: row.namaLengkap,
                    email: row.email,
                    phone: row.nomorHp,
                    detail: `@${row.username}`,
                    type: 'Super Admin',
                    status: 'TERDAFTAR',
                    createdAt: row.createdAt,
                })),
                total,
                page,
                pageSize,
            });
            return;
        }
        res.status(400).json({ message: 'Jenis akun tidak dikenal.' });
    }
    catch (error) {
        console.error('Gagal mengambil daftar akun:', error);
        res.status(500).json({ message: 'Daftar akun gagal dimuat.' });
    }
});
router.delete('/accounts/:type/:id', async (req, res) => {
    const type = req.params.type;
    const id = Number(req.params.id);
    if (!['warga', 'admin', 'superadmin'].includes(type) || !Number.isInteger(id) || id < 1) {
        res.status(400).json({ message: 'Jenis atau ID akun tidak valid.' });
        return;
    }
    if (type === 'superadmin' && id === res.locals.superAdminId) {
        res.status(409).json({ message: 'Super Admin tidak dapat menghapus akunnya sendiri.' });
        return;
    }
    try {
        const result = await prisma.$transaction(async (tx) => {
            if (type === 'warga') {
                await tx.authActionToken.deleteMany({ where: { accountType: 'WARGA', accountId: id } });
                const deleted = await tx.user.deleteMany({ where: { id } });
                return deleted.count ? 'DELETED' : 'NOT_FOUND';
            }
            if (type === 'admin') {
                await tx.authActionToken.deleteMany({ where: { accountType: 'ADMIN_RT_RW', accountId: id } });
                const deleted = await tx.adminRtRw.deleteMany({ where: { id } });
                return deleted.count ? 'DELETED' : 'NOT_FOUND';
            }
            const target = await tx.superAdmin.findUnique({ where: { id }, select: { id: true } });
            if (!target)
                return 'NOT_FOUND';
            if (await tx.superAdmin.count() <= 1)
                return 'LAST_SUPER_ADMIN';
            await tx.authActionToken.deleteMany({ where: { accountType: 'SUPER_ADMIN', accountId: id } });
            await tx.superAdmin.delete({ where: { id } });
            return 'DELETED';
        });
        if (result === 'NOT_FOUND') {
            res.status(404).json({ message: 'Akun tidak ditemukan.' });
            return;
        }
        if (result === 'LAST_SUPER_ADMIN') {
            res.status(409).json({ message: 'Super Admin terakhir tidak dapat dihapus.' });
            return;
        }
        res.json({ message: type === 'warga' ? 'Akun warga beserta data terkait berhasil dihapus.' : 'Akun berhasil dihapus.' });
    }
    catch (error) {
        console.error('Gagal menghapus akun:', error);
        res.status(500).json({ message: 'Akun gagal dihapus.' });
    }
});
router.get('/moderation/posts', async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const pageValue = Number(req.query.page ?? 1);
    const pageSizeValue = Number(req.query.pageSize ?? 10);
    const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
    const pageSize = Number.isInteger(pageSizeValue) && pageSizeValue > 0 ? Math.min(pageSizeValue, 50) : 10;
    const skip = (page - 1) * pageSize;
    const where = search ? { OR: [
            { title: { contains: search } }, { content: { contains: search } }, { category: { contains: search } },
            { user: { is: { namaLengkap: { contains: search } } } }, { user: { is: { email: { contains: search } } } },
        ] } : {};
    try {
        const [total, rows] = await prisma.$transaction([
            prisma.forumPost.count({ where }),
            prisma.forumPost.findMany({ where, include: { user: { select: { namaLengkap: true, email: true } }, _count: { select: { comments: true, likes: true } } }, orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
        ]);
        res.json({ items: rows.map((row) => ({ id: row.id, name: row.user.namaLengkap, email: row.user.email, phone: '', detail: `${row.category} · ${row.title} · ${row.content.slice(0, 280)}${row.content.length > 280 ? '…' : ''} · ${row._count.comments} komentar · ${row._count.likes} suka`, type: 'Postingan forum', status: 'TERPUBLIKASI', createdAt: row.createdAt })), total, page, pageSize });
    }
    catch (error) {
        console.error('Gagal memuat antrean moderasi postingan:', error);
        res.status(500).json({ message: 'Postingan forum gagal dimuat.' });
    }
});
router.get('/moderation/comments', async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const pageValue = Number(req.query.page ?? 1);
    const pageSizeValue = Number(req.query.pageSize ?? 10);
    const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
    const pageSize = Number.isInteger(pageSizeValue) && pageSizeValue > 0 ? Math.min(pageSizeValue, 50) : 10;
    const skip = (page - 1) * pageSize;
    const where = search ? { OR: [
            { content: { contains: search } }, { user: { is: { namaLengkap: { contains: search } } } },
            { user: { is: { email: { contains: search } } } }, { post: { is: { title: { contains: search } } } },
        ] } : {};
    try {
        const [total, rows] = await prisma.$transaction([
            prisma.forumComment.count({ where }),
            prisma.forumComment.findMany({ where, include: { user: { select: { namaLengkap: true, email: true } }, post: { select: { title: true } } }, orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
        ]);
        res.json({ items: rows.map((row) => ({ id: row.id, name: row.user.namaLengkap, email: row.user.email, phone: '', detail: `Pada “${row.post.title}” · ${row.content.slice(0, 280)}${row.content.length > 280 ? '…' : ''}`, type: 'Komentar forum', status: 'TERPUBLIKASI', createdAt: row.createdAt })), total, page, pageSize });
    }
    catch (error) {
        console.error('Gagal memuat antrean moderasi komentar:', error);
        res.status(500).json({ message: 'Komentar forum gagal dimuat.' });
    }
});
router.delete('/moderation/posts/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        res.status(400).json({ message: 'ID postingan tidak valid.' });
        return;
    }
    try {
        await prisma.forumPost.delete({ where: { id } });
        res.json({ message: 'Postingan dan komentar terkait berhasil dihapus.' });
    }
    catch {
        res.status(404).json({ message: 'Postingan tidak ditemukan.' });
    }
});
router.delete('/moderation/comments/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        res.status(400).json({ message: 'ID komentar tidak valid.' });
        return;
    }
    try {
        await prisma.forumComment.delete({ where: { id } });
        res.json({ message: 'Komentar berhasil dihapus.' });
    }
    catch {
        res.status(404).json({ message: 'Komentar tidak ditemukan.' });
    }
});
exports.default = router;
//# sourceMappingURL=admin.js.map