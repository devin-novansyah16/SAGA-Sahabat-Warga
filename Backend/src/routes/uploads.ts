import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import jwt from 'jsonwebtoken';
import path from 'path';
import fs from 'fs';
import { randomUUID } from 'crypto';
import { put } from '@vercel/blob';

const router = Router();
const uploadDirectory = path.resolve(process.cwd(), 'uploads');

const extensions: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1 },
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
      res.status(413).json({ message: 'Ukuran gambar maksimal 4 MB.' }); return;
    }
    res.status(400).json({ message: error instanceof Error ? error.message : 'Gambar gagal diunggah.' });
  });
}, async (req: Request, res: Response): Promise<void> => {
  if (!req.file) { res.status(400).json({ message: 'Pilih file gambar terlebih dahulu.' }); return; }
  const filename = `${randomUUID()}${extensions[req.file.mimetype] || ''}`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const blob = await put(filename, req.file.buffer, {
        access: 'public',
        contentType: req.file.mimetype,
        addRandomSuffix: false,
      });
      res.status(201).json({ message: 'Gambar berhasil diunggah.', url: blob.url });
    } catch {
      res.status(500).json({ message: 'Gambar gagal disimpan.' });
    }
    return;
  }

  fs.mkdirSync(uploadDirectory, { recursive: true });
  fs.writeFileSync(path.join(uploadDirectory, filename), req.file.buffer);
  const baseUrl = process.env.PUBLIC_API_URL || `http://localhost:${process.env.PORT || 3001}`;
  res.status(201).json({ message: 'Gambar berhasil diunggah.', url: `${baseUrl.replace(/\/$/, '')}/uploads/${filename}` });
});

export default router;
