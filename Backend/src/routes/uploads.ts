import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import jwt from 'jsonwebtoken';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

const router = Router();
const uploadDirectory = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(uploadDirectory, { recursive: true });

const extensions: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, uploadDirectory),
    filename: (_req, file, callback) => callback(null, `${uuidv4()}${extensions[file.mimetype] || ''}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!extensions[file.mimetype]) { callback(new Error('Format gambar yang didukung: JPG, PNG, WEBP, atau GIF.')); return; }
    callback(null, true);
  },
});

function requireUploader(req: Request, res: Response, next: NextFunction): void {
  const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : undefined;
  const secret = process.env.JWT_SECRET;
  if (!token || !secret) { res.status(401).json({ message: 'Silakan login untuk mengunggah gambar.' }); return; }
  try {
    const payload = jwt.verify(token, secret);
    if (typeof payload === 'string' || !['WARGA', 'ADMIN_RT', 'ADMIN_RW', 'SUPER_ADMIN'].includes(String(payload.role))) {
      res.status(403).json({ message: 'Akun ini tidak diizinkan mengunggah gambar.' }); return;
    }
    next();
  } catch { res.status(401).json({ message: 'Sesi login berakhir. Silakan login kembali.' }); }
}

router.post('/image', requireUploader, (req: Request, res: Response, next: NextFunction) => {
  upload.single('image')(req, res, (error: unknown) => {
    if (!error) { next(); return; }
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ message: 'Ukuran gambar maksimal 5 MB.' }); return;
    }
    res.status(400).json({ message: error instanceof Error ? error.message : 'Gambar gagal diunggah.' });
  });
}, (req: Request, res: Response): void => {
  if (!req.file) { res.status(400).json({ message: 'Pilih file gambar terlebih dahulu.' }); return; }
  const baseUrl = process.env.PUBLIC_API_URL || `http://localhost:${process.env.PORT || 3001}`;
  res.status(201).json({ message: 'Gambar berhasil diunggah.', url: `${baseUrl.replace(/\/$/, '')}/uploads/${req.file.filename}` });
});

export default router;
