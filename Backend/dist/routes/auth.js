"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const client_1 = require("@prisma/client");
const crypto_1 = require("crypto");
const regions_1 = require("../utils/regions");
const email_1 = require("../services/email");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET;
const isEmail = (value) => typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
if (!JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is not set');
}
async function issueActionToken(accountType, accountId, email, purpose) {
    const recent = await prisma.authActionToken.findFirst({ where: { accountType, accountId, purpose }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } });
    if (recent && Date.now() - recent.createdAt.getTime() < 60000)
        throw new Error('Tautan baru dapat diminta satu menit kemudian.');
    const rawToken = (0, crypto_1.randomBytes)(32).toString('hex');
    const tokenHash = (0, crypto_1.createHash)('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await prisma.authActionToken.deleteMany({ where: { accountType, accountId, purpose } });
    await prisma.authActionToken.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    await prisma.authActionToken.create({ data: { accountType, accountId, purpose, tokenHash, expiresAt } });
    const baseUrl = (accountType === 'SUPER_ADMIN' ? process.env.SUPERADMIN_URL : process.env.FRONTEND_URL)
        || (accountType === 'SUPER_ADMIN' ? 'http://localhost:5173' : 'http://localhost:5174');
    const link = `${baseUrl.replace(/\/$/, '')}/reset-password?token=${rawToken}`;
    await (0, email_1.sendSystemEmail)({
        to: email,
        subject: 'Atur ulang password Sahabat Warga',
        text: `Klik tautan berikut untuk mengatur ulang password: ${link}\nTautan berlaku 30 menit. Jika Anda tidak meminta ini, abaikan email ini.`,
        html: `<p>Klik tautan berikut untuk mengatur ulang password:</p><p><a href="${link}">Atur ulang password</a></p><p>Tautan berlaku 30 menit. Jika Anda tidak meminta ini, abaikan email ini.</p>`,
    });
}
async function findAccount(type, email) {
    if (type === 'WARGA')
        return prisma.user.findUnique({ where: { email }, select: { id: true, email: true } });
    if (type === 'ADMIN_RT_RW')
        return prisma.adminRtRw.findUnique({ where: { email }, select: { id: true, email: true } });
    return prisma.superAdmin.findUnique({ where: { email }, select: { id: true, email: true } });
}
router.post('/register/warga', async (req, res) => {
    const { namaLengkap, nik, umur, nomorHP, alamat, wilayahRT, email, password } = req.body ?? {};
    const canonicalRegion = (0, regions_1.canonicalizeWargaRegion)(wilayahRT);
    if (typeof namaLengkap !== 'string' || namaLengkap.trim().length < 2 || namaLengkap.length > 120 || typeof nik !== 'string' || !/^\d{8,24}$/.test(nik) || !Number.isInteger(Number(umur)) || Number(umur) < 1 || Number(umur) > 120 || typeof nomorHP !== 'string' || nomorHP.trim().length < 8 || typeof alamat !== 'string' || alamat.trim().length < 5 || !canonicalRegion || !isEmail(email) || typeof password !== 'string' || password.length < 8 || password.length > 100) {
        res.status(400).json({ message: 'Data pendaftaran tidak valid. Periksa NIK, umur, kontak, wilayah, email, dan password minimal 8 karakter.' });
        return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    try {
        const hashedPassword = await bcryptjs_1.default.hash(password, 10);
        const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
        if (existingUser) {
            res.status(400).json({ message: 'Email sudah terdaftar' });
            return;
        }
        const user = await prisma.user.create({
            data: {
                namaLengkap: namaLengkap.trim(),
                nik,
                umur,
                nomorHp: nomorHP,
                alamat,
                wilayahRt: canonicalRegion,
                email: normalizedEmail,
                password: hashedPassword,
            },
        });
        res.status(201).json({
            message: 'Akun berhasil dibuat. Silakan login menggunakan email dan password yang didaftarkan.',
            user: {
                id: user.id,
                namaLengkap: user.namaLengkap,
                nik: user.nik,
                umur: user.umur,
                nomorHp: user.nomorHp,
                alamat: user.alamat,
                email: user.email,
                createdAt: user.createdAt,
            },
        });
        return;
    }
    catch (error) {
        if (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            res.status(409).json({ message: 'Email atau NIK sudah terdaftar.' });
            return;
        }
        console.error(error);
        res.status(500).json({ message: 'Terjadi kesalahan saat registrasi' });
        return;
    }
});
router.post('/register/admin', async (req, res) => {
    const { namaLengkap, nik, umur, nomorHP, alamat, email, password, jabatan, wilayahRT } = req.body ?? {};
    const canonicalRegion = (0, regions_1.canonicalizeAdminRegion)(wilayahRT, jabatan);
    try {
        const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : undefined;
        const payload = token ? jsonwebtoken_1.default.verify(token, JWT_SECRET) : null;
        if (!payload || typeof payload === 'string' || payload.role !== 'SUPER_ADMIN') {
            res.status(403).json({ message: 'Pembuatan akun Admin RT/RW hanya dapat dilakukan Super Admin.' });
            return;
        }
        if (typeof namaLengkap !== 'string' || namaLengkap.trim().length < 2 || typeof nik !== 'string' || !/^\d{8,24}$/.test(nik) || !Number.isInteger(Number(umur)) || Number(umur) < 18 || Number(umur) > 100 || typeof nomorHP !== 'string' || nomorHP.trim().length < 8 || typeof alamat !== 'string' || alamat.trim().length < 5 || !isEmail(email) || typeof password !== 'string' || password.length < 8 || password.length > 100 || !canonicalRegion) {
            res.status(400).json({ message: 'Lengkapi data admin dengan valid, gunakan password minimal 8 karakter, jabatan RT/RW, dan wilayah.' });
            return;
        }
        const normalizedEmail = email.trim().toLowerCase();
        const hashedPassword = await bcryptjs_1.default.hash(password, 10);
        const existingAdmin = await prisma.adminRtRw.findUnique({ where: { email: normalizedEmail } });
        if (existingAdmin) {
            res.status(400).json({ message: 'Email sudah terdaftar' });
            return;
        }
        const admin = await prisma.adminRtRw.create({
            data: {
                namaLengkap: namaLengkap.trim(),
                nik,
                umur,
                nomorHp: nomorHP,
                alamat: alamat.trim(),
                email: normalizedEmail,
                password: hashedPassword,
                jabatan,
                wilayahRt: canonicalRegion,
            },
        });
        res.status(201).json({ message: 'Registrasi ADMIN berhasil', admin: { id: admin.id, namaLengkap: admin.namaLengkap, email: admin.email, jabatan: admin.jabatan, wilayahRt: admin.wilayahRt } });
        return;
    }
    catch (error) {
        if (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            res.status(409).json({ message: 'Email atau NIK sudah terdaftar.' });
            return;
        }
        console.error(error);
        res.status(500).json({ message: 'Terjadi kesalahan saat registrasi' });
        return;
    }
});
router.post('/register/superadmin', async (req, res) => {
    const { namaLengkap, nomorHP, username, email, password } = req.body ?? {};
    try {
        if (await prisma.superAdmin.count() > 0) {
            res.status(403).json({ message: 'Super Admin sudah tersedia. Pendaftaran publik dinonaktifkan.' });
            return;
        }
        if (typeof namaLengkap !== 'string' || namaLengkap.trim().length < 2 || typeof nomorHP !== 'string' || nomorHP.trim().length < 8 || typeof username !== 'string' || username.trim().length < 3 || !isEmail(email) || typeof password !== 'string' || password.length < 8 || password.length > 100) {
            res.status(400).json({ message: 'Lengkapi nama, email, username, dan password minimal 8 karakter.' });
            return;
        }
        const normalizedEmail = email.trim().toLowerCase();
        const hashedPassword = await bcryptjs_1.default.hash(password, 10);
        const existingSuperAdmin = await prisma.superAdmin.findUnique({ where: { email: normalizedEmail } });
        if (existingSuperAdmin) {
            res.status(400).json({ message: 'Email sudah terdaftar' });
            return;
        }
        const superAdmin = await prisma.superAdmin.create({
            data: {
                namaLengkap: namaLengkap.trim(),
                nomorHp: nomorHP,
                username: username.trim(),
                email: normalizedEmail,
                password: hashedPassword,
            },
        });
        res.status(201).json({ message: 'Registrasi SUPER_ADMIN berhasil', superAdmin: { id: superAdmin.id, namaLengkap: superAdmin.namaLengkap, email: superAdmin.email, username: superAdmin.username } });
        return;
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Terjadi kesalahan saat registrasi' });
        return;
    }
});
router.post('/login/warga', async (req, res) => {
    const { email, password } = req.body;
    try {
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
            res.status(401).json({ message: 'Email tidak ditemukan' });
            return;
        }
        const isPasswordValid = await bcryptjs_1.default.compare(password, user.password);
        if (!isPasswordValid) {
            res.status(401).json({ message: 'Password salah' });
            return;
        }
        const token = jsonwebtoken_1.default.sign({ id: user.id, email: user.email, role: 'WARGA' }, JWT_SECRET, { expiresIn: '1h' });
        res.json({ message: 'Login berhasil', token, role: 'WARGA' });
        return;
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Terjadi kesalahan saat login' });
        return;
    }
});
router.post('/login/admin', async (req, res) => {
    const { email, password } = req.body;
    try {
        const user = await prisma.adminRtRw.findUnique({ where: { email } });
        if (!user) {
            res.status(401).json({ message: 'Email tidak ditemukan' });
            return;
        }
        const isPasswordValid = await bcryptjs_1.default.compare(password, user.password);
        if (!isPasswordValid) {
            res.status(401).json({ message: 'Password salah' });
            return;
        }
        const role = user.jabatan === 'RT' ? 'ADMIN_RT' : 'ADMIN_RW';
        const token = jsonwebtoken_1.default.sign({ id: user.id, email: user.email, role }, JWT_SECRET, { expiresIn: '1h' });
        res.json({ message: 'Login berhasil', token, role });
        return;
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Terjadi kesalahan saat login' });
        return;
    }
});
router.post('/login/superadmin', async (req, res) => {
    const { email, password } = req.body;
    try {
        const user = await prisma.superAdmin.findUnique({ where: { email } });
        if (!user) {
            res.status(401).json({ message: 'Email tidak ditemukan' });
            return;
        }
        const isPasswordValid = await bcryptjs_1.default.compare(password, user.password);
        if (!isPasswordValid) {
            res.status(401).json({ message: 'Password salah' });
            return;
        }
        const token = jsonwebtoken_1.default.sign({ id: user.id, email: user.email, role: 'SUPER_ADMIN' }, JWT_SECRET, { expiresIn: '1h' });
        res.json({ message: 'Login berhasil', token, role: 'SUPER_ADMIN' });
        return;
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Terjadi kesalahan saat login' });
        return;
    }
});
router.post('/password-reset/request', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const accountType = req.body?.accountType;
    if (!isEmail(email) || !['WARGA', 'ADMIN_RT_RW', 'SUPER_ADMIN'].includes(accountType)) {
        res.status(400).json({ message: 'Masukkan email dan jenis akun yang valid.' });
        return;
    }
    try {
        const account = await findAccount(accountType, email);
        if (account) {
            try {
                await issueActionToken(accountType, account.id, account.email, 'RESET_PASSWORD');
            }
            catch (error) {
                console.error('Gagal mengirim email reset password:', error);
            }
        }
        res.json({ message: 'Jika akun ditemukan, tautan untuk mengatur ulang password akan dikirim ke email tersebut.' });
    }
    catch (error) {
        console.error('Permintaan reset password gagal:', error);
        res.status(500).json({ message: 'Permintaan reset password gagal diproses.' });
    }
});
router.post('/password-reset/complete', async (req, res) => {
    const token = typeof req.body?.token === 'string' ? req.body.token : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!/^[a-f0-9]{64}$/.test(token) || password.length < 8 || password.length > 100) {
        res.status(400).json({ message: 'Tautan reset tidak valid atau password kurang dari 8 karakter.' });
        return;
    }
    try {
        const tokenHash = (0, crypto_1.createHash)('sha256').update(token).digest('hex');
        const action = await prisma.authActionToken.findUnique({ where: { tokenHash } });
        if (!action || action.purpose !== 'RESET_PASSWORD' || !['WARGA', 'ADMIN_RT_RW', 'SUPER_ADMIN'].includes(action.accountType) || action.expiresAt <= new Date()) {
            res.status(400).json({ message: 'Tautan reset tidak valid atau sudah kedaluwarsa. Minta tautan baru.' });
            return;
        }
        const hashedPassword = await bcryptjs_1.default.hash(password, 10);
        await prisma.$transaction(async (tx) => {
            if (action.accountType === 'WARGA')
                await tx.user.update({ where: { id: action.accountId }, data: { password: hashedPassword } });
            else if (action.accountType === 'ADMIN_RT_RW')
                await tx.adminRtRw.update({ where: { id: action.accountId }, data: { password: hashedPassword } });
            else
                await tx.superAdmin.update({ where: { id: action.accountId }, data: { password: hashedPassword } });
            await tx.authActionToken.delete({ where: { id: action.id } });
            await tx.authActionToken.deleteMany({ where: { accountType: action.accountType, accountId: action.accountId, purpose: 'RESET_PASSWORD' } });
        });
        res.json({ message: 'Password berhasil diubah. Silakan login dengan password baru.' });
    }
    catch (error) {
        console.error('Reset password gagal:', error);
        res.status(500).json({ message: 'Password gagal diubah.' });
    }
});
router.get('/profile', async (req, res) => {
    const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : undefined;
    if (!token) {
        res.status(401).json({ message: 'Token tidak ditemukan.' });
        return;
    }
    try {
        const decoded = jsonwebtoken_1.default.verify(token, JWT_SECRET);
        if (typeof decoded === 'string' || decoded.role !== 'WARGA' || typeof decoded.id !== 'number') {
            res.status(403).json({ message: 'Profil ini hanya tersedia untuk akun warga.' });
            return;
        }
        const user = await prisma.user.findUnique({ where: { id: decoded.id }, select: { id: true, namaLengkap: true, nik: true, umur: true, nomorHp: true, alamat: true, wilayahRt: true, email: true, createdAt: true } });
        if (!user) {
            res.status(404).json({ message: 'User tidak ditemukan.' });
            return;
        }
        res.json(user);
    }
    catch {
        res.status(401).json({ message: 'Token tidak valid atau sudah kedaluwarsa.' });
    }
});
router.patch('/profile', async (req, res) => {
    const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : undefined;
    if (!token) {
        res.status(401).json({ message: 'Token tidak ditemukan.' });
        return;
    }
    try {
        const decoded = jsonwebtoken_1.default.verify(token, JWT_SECRET);
        if (typeof decoded === 'string' || decoded.role !== 'WARGA' || typeof decoded.id !== 'number') {
            res.status(403).json({ message: 'Profil ini hanya dapat diubah pemilik akun warga.' });
            return;
        }
        const { namaLengkap, umur, nomorHp, alamat, wilayahRt } = req.body ?? {};
        const canonicalRegion = (0, regions_1.canonicalizeWargaRegion)(wilayahRt);
        if (typeof namaLengkap !== 'string' || namaLengkap.trim().length < 2 || namaLengkap.length > 120 || !Number.isInteger(Number(umur)) || Number(umur) < 1 || Number(umur) > 120 || typeof nomorHp !== 'string' || nomorHp.trim().length < 8 || typeof alamat !== 'string' || alamat.trim().length < 5 || !canonicalRegion) {
            res.status(400).json({ message: 'Periksa kembali nama, umur, nomor HP, alamat, dan wilayah RT/RW.' });
            return;
        }
        const user = await prisma.user.update({
            where: { id: decoded.id },
            data: { namaLengkap: namaLengkap.trim(), umur: Number(umur), nomorHp: nomorHp.trim(), alamat: alamat.trim(), wilayahRt: canonicalRegion },
            select: { id: true, namaLengkap: true, nik: true, umur: true, nomorHp: true, alamat: true, wilayahRt: true, email: true, createdAt: true },
        });
        res.json({ message: 'Profil berhasil diperbarui.', user });
    }
    catch {
        res.status(401).json({ message: 'Token tidak valid atau sudah kedaluwarsa.' });
    }
});
exports.default = router;
//# sourceMappingURL=auth.js.map