"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const uuid_1 = require("uuid");
const router = (0, express_1.Router)();
const uploadDirectory = path_1.default.resolve(process.cwd(), 'uploads');
fs_1.default.mkdirSync(uploadDirectory, { recursive: true });
const extensions = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif',
};
const upload = (0, multer_1.default)({
    storage: multer_1.default.diskStorage({
        destination: (_req, _file, callback) => callback(null, uploadDirectory),
        filename: (_req, file, callback) => callback(null, `${(0, uuid_1.v4)()}${extensions[file.mimetype] || ''}`),
    }),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, callback) => {
        if (!extensions[file.mimetype]) {
            callback(new Error('Format gambar yang didukung: JPG, PNG, WEBP, atau GIF.'));
            return;
        }
        callback(null, true);
    },
});
function requireUploader(req, res, next) {
    const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : undefined;
    const secret = process.env.JWT_SECRET;
    if (!token || !secret) {
        res.status(401).json({ message: 'Silakan login untuk mengunggah gambar.' });
        return;
    }
    try {
        const payload = jsonwebtoken_1.default.verify(token, secret);
        if (typeof payload === 'string' || !['WARGA', 'ADMIN_RT', 'ADMIN_RW', 'SUPER_ADMIN'].includes(String(payload.role))) {
            res.status(403).json({ message: 'Akun ini tidak diizinkan mengunggah gambar.' });
            return;
        }
        next();
    }
    catch {
        res.status(401).json({ message: 'Sesi login berakhir. Silakan login kembali.' });
    }
}
router.post('/image', requireUploader, (req, res, next) => {
    upload.single('image')(req, res, (error) => {
        if (!error) {
            next();
            return;
        }
        if (error instanceof multer_1.default.MulterError && error.code === 'LIMIT_FILE_SIZE') {
            res.status(413).json({ message: 'Ukuran gambar maksimal 5 MB.' });
            return;
        }
        res.status(400).json({ message: error instanceof Error ? error.message : 'Gambar gagal diunggah.' });
    });
}, (req, res) => {
    if (!req.file) {
        res.status(400).json({ message: 'Pilih file gambar terlebih dahulu.' });
        return;
    }
    const baseUrl = process.env.PUBLIC_API_URL || `http://localhost:${process.env.PORT || 3001}`;
    res.status(201).json({ message: 'Gambar berhasil diunggah.', url: `${baseUrl.replace(/\/$/, '')}/uploads/${req.file.filename}` });
});
exports.default = router;
//# sourceMappingURL=uploads.js.map