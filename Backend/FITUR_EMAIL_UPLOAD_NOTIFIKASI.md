# Menyiapkan notifikasi, reset password, dan unggah gambar

## 1. Perbarui database

Dari terminal VS Code, buka folder `Backend`, lalu jalankan:

```bash
npx prisma db push
```

Perintah ini menyinkronkan tabel notifikasi dan token reset password ke database `saga_warga`, lalu membuat ulang Prisma Client. Perubahan schema ini bersifat penambahan.

## 2. Reset password lewat email

SMTP diperlukan jika ingin mengirim tautan reset password melalui email.

Untuk mengirim email sungguhan, salin `Backend/.env.example` sebagai panduan dan isi di `Backend/.env`:

- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`
- `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`
- `FRONTEND_URL` dan `SUPERADMIN_URL` harus sesuai port aplikasi yang sedang dijalankan

Jangan unggah file `.env` ke Git. Gunakan app password/credential SMTP, bukan password akun email biasa.

## 3. Unggah gambar

Panel fasilitas dan form UMKM menerima JPG, PNG, WEBP, dan GIF hingga 5 MB. File lokal tersimpan di `Backend/uploads` dan tidak masuk Git. Untuk server produksi, gunakan penyimpanan permanen atau object storage karena folder lokal bisa hilang saat server dipindah/dideploy ulang.
