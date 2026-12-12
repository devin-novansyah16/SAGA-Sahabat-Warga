# Frontend Warga SAGA Sahabat Warga

Folder ini berisi aplikasi web untuk warga. Dibangun dengan React, TypeScript, Vite, dan Tailwind CSS. Data aplikasi diambil dari REST API pada folder Backend.

## Fitur Warga

- Daftar akun dan login warga.
- Melihat dan memesan fasilitas, lalu memantau status booking.
- Melihat komunitas dan aktivitas warga.
- Melihat notifikasi dan mengelola profil.
- Menjelajahi katalog UMKM kuliner.
- Bertanya kepada chatbot untuk mendapatkan rekomendasi menu berdasarkan kategori dan harga.

Login Admin RT/RW tersedia melalui pilihan login, tetapi dashboard Admin RT/RW tetap menggunakan aplikasi ini. Panel Super Admin adalah aplikasi terpisah di folder superadmin-panel.

## Menjalankan di Komputer Lokal

Pastikan Backend sudah disiapkan dan database MySQL/MariaDB menyala. Lihat Backend/README.md untuk panduan database dan API.

Buka terminal PowerShell baru dari folder utama project:

    cd frontend

Buat atau perbarui file frontend/.env dengan pengaturan berikut:

    FRONTEND_PORT=5174
    VITE_BACKEND_PORT=3001

Jika file .env sudah ada, periksa isinya dan pertahankan variabel lain yang mungkin digunakan; jangan menimpa konfigurasi lokal secara tidak sengaja.

Pasang dependency dan jalankan Vite:

    npm install
    npm run dev

Buka alamat yang ditampilkan Vite, biasanya http://localhost:5174. Biarkan terminal tetap berjalan selama aplikasi digunakan. Backend harus aktif di port 3001.

## Perintah

- npm run dev — jalankan server pengembangan Vite.
- npm run build — jalankan pemeriksaan TypeScript dan buat build produksi ke dist.
- npm run preview — tampilkan build produksi secara lokal.
- npm run lint — jalankan ESLint.

## Alur Login

- Warga membuka http://localhost:5174, lalu daftar atau login sebagai Warga.
- Admin RT/RW memilih opsi login Admin RT/RW. Akunnya dibuat oleh Super Admin.
- Super Admin login melalui aplikasi superadmin-panel, bukan dari pilihan login warga/admin ini.

## API

Frontend membaca VITE_BACKEND_PORT dari .env dan secara default mengirim request ke backend lokal pada port 3001. Jika port Backend berubah, samakan VITE_BACKEND_PORT dan pengaturan CORS di Backend/.env, lalu restart kedua server.

## Kendala Umum

- Halaman tidak dapat memuat data: pastikan Backend berjalan dan database terhubung.
- Error koneksi atau CORS: pastikan VITE_BACKEND_PORT cocok dengan PORT Backend dan FRONTEND_URL Backend mencantumkan http://localhost:5174.
- Port 5174 sudah digunakan: hentikan Vite lama dengan Ctrl+C atau gunakan port lain, kemudian sesuaikan FRONTEND_URL di Backend/.env.
- Perubahan .env tidak terbaca: hentikan Vite dengan Ctrl+C lalu jalankan npm run dev lagi.

## Catatan

- File .env berisi konfigurasi khusus laptop. Jangan bagikan password, secret, atau API key.
- Folder node_modules tidak perlu dikirim ketika membagikan project; dependency dapat dipasang ulang dengan npm install.
