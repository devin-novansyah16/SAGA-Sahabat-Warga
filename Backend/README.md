# Backend SAGA Sahabat Warga

Backend adalah REST API untuk aplikasi SAGA Sahabat Warga. Teknologi utama: Node.js, Express, TypeScript, Prisma ORM, dan MySQL/MariaDB. Backend melayani autentikasi, data warga/admin, booking fasilitas, komunitas, UMKM, dan chatbot rekomendasi kuliner.

## Kebutuhan

- Node.js dan npm.
- MySQL atau MariaDB yang berjalan lokal, misalnya melalui XAMPP atau Laragon.
- Database project yang masih kosong, misalnya saga_warga.
- API key LLM untuk memakai chatbot kuliner.

## Menyiapkan Backend

Jalankan perintah dari terminal PowerShell VS Code.

1. Nyalakan MySQL/MariaDB. Buat database melalui phpMyAdmin atau klien database lain:

       CREATE DATABASE saga_warga CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

2. Dari folder utama project, siapkan environment Backend:

       cd Backend
       Copy-Item .env.example .env

3. Buka Backend/.env dan sesuaikan DATABASE_URL. Contoh XAMPP dengan user root tanpa password:

       DATABASE_URL="mysql://root@127.0.0.1:3306/saga_warga"

   Jika MySQL memakai password, gunakan format berikut dan ganti PASSWORD_MYSQL:

       DATABASE_URL="mysql://root:PASSWORD_MYSQL@127.0.0.1:3306/saga_warga"

   Nama database pada URL harus sudah dibuat. Jika password mengandung karakter khusus seperti @, #, atau :, URL-encode karakter tersebut.

4. Pastikan pengaturan port dan JWT_SECRET sesuai untuk lokal:

       PORT=3001
       FRONTEND_URL="http://localhost:5174"
       SUPERADMIN_URL="http://localhost:5173"
       PUBLIC_API_URL="http://localhost:3001"
       JWT_SECRET="ganti-dengan-secret-acak-yang-panjang"

5. Agar chatbot bekerja, isi konfigurasi LLM berikut di .env menggunakan URL API dan nama model yang aktif pada provider pilihanmu:

       LLM_BASE_URL="URL_BASE_API_PROVIDER"
       LLM_API_KEY="API_KEY_MILIKMU"
       LLM_MODEL="NAMA_MODEL_AKTIF"

   Backend menambahkan /chat/completions ke LLM_BASE_URL. Jangan membagikan API key. SMTP opsional dan hanya dibutuhkan untuk pengiriman email seperti reset password.

6. Pasang dependency, buat Prisma Client, dan sinkronkan schema ke database:

       npm install
       npx prisma generate
       npx prisma db push

7. Jalankan API dan biarkan terminal tetap terbuka:

       npm run dev

   Backend berjalan di http://localhost:3001. Buka alamat tersebut untuk memastikan API merespons.

## Perintah

- npm run dev — jalankan server pengembangan dengan nodemon.
- npm run build — kompilasi TypeScript ke folder dist.
- npm start — jalankan hasil build produksi.
- npx prisma generate — buat/perbarui Prisma Client.
- npx prisma db push — sinkronkan schema Prisma ke database pada DATABASE_URL.
- npx prisma studio — buka antarmuka untuk melihat dan mengelola isi database.
- npm run import:kuliner -- "C:\path\menu_umkm_bersih.csv" — impor katalog dari CSV.
- npm run evaluate:kuliner — uji query chatbot dari CSV evaluasi.

Jalankan perintah Prisma dari folder Backend. db push dapat mengubah struktur database; backup dahulu jika database sudah berisi data penting.

## Impor Dataset Kuliner

Skrip import:kuliner membutuhkan kolom nama_toko, kategori_menu, nama_menu, dan harga_rp. Kolom deskripsi_menu opsional.

    npm run import:kuliner -- "C:\Users\nama\Downloads\menu_umkm_bersih.csv"

Skrip ini mengganti menu yang sumbernya DATASET dengan isi CSV yang sedang diimpor. Backup database sebelum impor ulang jika ingin menyimpan isi sebelumnya. Data UMKM yang didaftarkan melalui pengelola tidak termasuk data impor tersebut.

## Evaluasi Chatbot

File masukan: dataset/evaluasi_chatbot.csv.

- query: chat uji yang dikirim ke chatbot.
- expected_category: kategori acuan seperti Makanan, Minuman, atau Camilan.
- expected_max_price: angka harga/batas harga yang diharapkan; kosongkan jika tidak ada harga dalam query.
- relevant_menu_ids: ID menu yang dinilai relevan sebagai acuan. Pisahkan beberapa ID dengan titik koma, misalnya 12;18;27.

Untuk menjalankan:

1. Pastikan MySQL, backend, dan katalog kuliner aktif/tersedia.
2. Pastikan LLM_BASE_URL, LLM_API_KEY, dan LLM_MODEL sudah benar.
3. Dari folder Backend, jalankan:

       npm run evaluate:kuliner

Hasil ditulis ke dataset/hasil_evaluasi_chatbot.csv dan file tersebut ditimpa saat evaluasi berikutnya. Salin hasil lama jika ingin membandingkan.

Skrip menampilkan akurasi kategori, akurasi nilai harga yang dikenali, serta Precision@5, Recall@5, dan F1@5. Metrik rekomendasi hanya dihitung jika relevant_menu_ids diisi. Skrip saat ini belum menghitung akurasi pemahaman operator harga exact, max, atau min secara terpisah. Tentukan ID acuan berdasarkan isi katalog dan query, bukan sekadar menyalin ID dari rekomendasi chatbot.

## Endpoint Utama

Backend tidak menggunakan prefix /api.

- /auth — pendaftaran, login, profil, reset password.
- /warga — booking, notifikasi, dan keanggotaan komunitas.
- /regional — pengelolaan wilayah Admin RT/RW.
- /admin — dashboard, akun, booking, dan moderasi Super Admin.
- /facilities — data fasilitas.
- /community — forum dan UMKM.
- /recommendations — chatbot kuliner dan katalog menu.

Contoh chatbot: POST ke http://localhost:3001/recommendations/culinary dengan JSON {"message":"Mau minuman harga 20000"}.

## Membuat Super Admin Pertama

Pendaftaran ini hanya tersedia saat database belum memiliki Super Admin. Pastikan backend aktif, lalu jalankan PowerShell berikut dengan data sendiri:

    $body = @{
      namaLengkap = "Nama Super Admin"
      nomorHP = "081234567890"
      username = "superadmin1"
      email = "superadmin@example.com"
      password = "PasswordMinimal8"
    } | ConvertTo-Json

    Invoke-RestMethod -Method Post -Uri "http://localhost:3001/auth/register/superadmin" -ContentType "application/json" -Body $body

Setelah akun pertama dibuat, pendaftaran publik ditolak. Akun warga dibuat dari aplikasi warga; akun Admin RT/RW dibuat oleh Super Admin dari panel.

## Kendala Umum

- P1000: periksa username dan password MySQL di DATABASE_URL.
- P1003: buat database sesuai nama yang tertulis di DATABASE_URL.
- EADDRINUSE port 3001: hentikan backend lama dengan Ctrl+C; jalankan satu backend saja.
- Chatbot 503/gagal: cek konfigurasi LLM dan pastikan model masih tersedia dari provider.
- Prisma Client tidak cocok: jalankan npx prisma generate. Jalankan npx prisma db push hanya jika schema database memang perlu disinkronkan.

## File Lokal dan Keamanan

- Jangan bagikan atau commit Backend/.env; file tersebut berisi kredensial database dan API key.
- Backend/.env.example adalah template. Setiap anggota membuat .env lokal sendiri.
- Jangan sertakan node_modules, dump database, atau file pribadi di folder uploads ketika membagikan ZIP.
