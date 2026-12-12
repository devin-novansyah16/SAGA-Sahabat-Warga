# Panel Super Admin SAGA Sahabat Warga

Folder ini berisi panel Super Admin berbasis React, TypeScript, Vite, dan Tailwind CSS. Panel mengakses REST API dari Backend untuk mengelola data aplikasi.

Panel ini berbeda dari dashboard Admin RT/RW. Super Admin login di aplikasi ini; Admin RT/RW login melalui pilihan Admin RT/RW pada aplikasi warga di frontend.

## Fitur Panel

- Ringkasan dashboard dan daftar akun warga, Admin RT/RW, serta Super Admin.
- Melihat booking fasilitas dan mengubah status booking.
- Melihat anggota komunitas dan profil UMKM.
- Moderasi postingan dan komentar forum.
- Mengelola fasilitas.
- Membuat akun Admin RT/RW dengan pilihan wilayah yang tersedia pada project.
- Mengelola akun Super Admin yang terdaftar.

## Menjalankan di Komputer Lokal

Pastikan Backend sudah aktif dan database sudah disiapkan. Panduan Backend, termasuk cara membuat Super Admin pertama, ada di ../Backend/README.md.

Buka terminal PowerShell baru dari folder utama project:

    cd superadmin-panel

Buat atau perbarui file superadmin-panel/.env:

    SUPERADMIN_PORT=5173
    VITE_BACKEND_PORT=3001

Jika file .env sudah ada, periksa isinya terlebih dahulu agar konfigurasi khusus laptop tidak terhapus.

Pasang dependency dan jalankan Vite:

    npm install
    npm run dev

Buka http://localhost:5173. Biarkan terminal tetap terbuka selama panel digunakan. Backend harus aktif pada port yang disetel oleh VITE_BACKEND_PORT, biasanya 3001.

## Login

Login menggunakan email dan password akun Super Admin. Akun Super Admin pertama dibuat melalui endpoint bootstrap satu kali pada Backend. Setelah akun pertama terdaftar, endpoint tersebut menolak pendaftaran Super Admin berikutnya.

Lihat ../Backend/README.md pada bagian Membuat Super Admin Pertama untuk langkah PowerShell. Super Admin dapat membuat akun Admin RT/RW dari menu Kelola Admin RT/RW. Admin RT/RW masuk melalui halaman login Admin RT/RW pada aplikasi warga, bukan lewat form login Super Admin.

## Perintah

- npm run dev — jalankan panel untuk pengembangan.
- npm run build — jalankan pemeriksaan TypeScript dan buat build produksi ke dist.
- npm run preview — tampilkan build produksi secara lokal.
- npm run lint — jalankan ESLint.

## Koneksi ke Backend

Panel membaca VITE_BACKEND_PORT dari .env dan secara default menghubungi Backend pada port 3001. CORS Backend harus mengizinkan alamat panel. Pengaturan lokal bawaan:

    SUPERADMIN_URL="http://localhost:5173"
    PORT=3001

Jika port panel atau Backend berubah, samakan konfigurasi tersebut di superadmin-panel/.env dan Backend/.env, lalu restart kedua server.

## Kendala Umum

- Login gagal: pastikan akun Super Admin sudah dibuat dan gunakan email/password yang benar.
- 401 atau 403: sesi/token tidak valid atau akun tidak memiliki izin; login kembali dengan akun Super Admin.
- Gagal mengambil data/CORS: pastikan Backend berjalan dan SUPERADMIN_URL di Backend/.env cocok dengan alamat panel.
- EADDRINUSE port 5173: hentikan Vite lama dengan Ctrl+C atau ubah SUPERADMIN_PORT dan SUPERADMIN_URL.
- Perubahan .env tidak terbaca: hentikan Vite dengan Ctrl+C, lalu jalankan npm run dev lagi.

## Catatan Keamanan

- Jangan membagikan file superadmin-panel/.env jika memuat konfigurasi lokal.
- Jangan masukkan password akun atau API key ke README maupun repository.
- Folder node_modules dapat dibuat ulang dengan npm install; tidak perlu disertakan dalam ZIP project.
