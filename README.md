# Panduan Menjalankan SAGA Sahabat Warga di Windows

Panduan ini untuk anggota kelompok yang menerima ZIP proyek SAGA Sahabat Warga dan ingin menjalankannya di komputer sendiri menggunakan VS Code, Node.js, dan MySQL/MariaDB (XAMPP atau Laragon).

## 1. Isi proyek

Proyek terdiri dari tiga aplikasi yang dijalankan bersamaan:

- `Backend`: API Node.js/Express, Prisma, dan koneksi database.
- `frontend`: aplikasi web untuk warga.
- `superadmin-panel`: halaman pengelolaan Admin RT/RW dan Super Admin.

Alamat lokal bawaan:

- Warga: `http://localhost:5174`
- Admin/Super Admin: `http://localhost:5173`
- Backend API: `http://localhost:3001`

## 2. Siapkan program yang diperlukan

1. Pasang **Node.js LTS**. Setelah selesai, buka PowerShell dan pastikan kedua perintah ini menampilkan nomor versi:

   ```powershell
   node -v
   npm -v
   ```

2. Pasang **XAMPP** atau **Laragon**. Keduanya bisa dipakai; proyek ini membutuhkan layanan MySQL/MariaDB. Jangan jalankan dua server database sekaligus pada port yang sama.
3. Pasang **Visual Studio Code**.
4. Opsional tetapi membantu: pasang Postman jika perlu membuat akun Super Admin pertama lewat API.

## 3. Ekstrak ZIP dan buka folder yang benar

1. Ekstrak ZIP ke lokasi yang mudah dicari, misalnya `C:\Capstone\SAGA-Sahabat-Warga`.
2. Buka VS Code, pilih **File → Open Folder**, lalu pilih folder proyek yang di dalamnya langsung terlihat folder `Backend`, `frontend`, dan `superadmin-panel`.
3. Di VS Code pilih **Terminal → New Terminal**. Perintah-perintah berikut menggunakan terminal PowerShell.

> Jangan buka folder ZIP tanpa mengekstraknya terlebih dahulu.

## 4. Nyalakan database dan buat database proyek

1. Buka XAMPP Control Panel atau Laragon.
2. Jalankan **MySQL**. Apache tidak diperlukan untuk aplikasi ini, kecuali kamu ingin membuka phpMyAdmin lewat XAMPP.
3. Buka phpMyAdmin, biasanya di `http://localhost/phpmyadmin`, atau gunakan klien database pilihanmu.
4. Buat database bernama `saga_warga`, dengan collation `utf8mb4_unicode_ci` jika diminta.

Jika menggunakan tab SQL di phpMyAdmin, perintahnya:

```sql
CREATE DATABASE saga_warga CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Gunakan username dan password MySQL milik komputermu. Pada sebagian instalasi XAMPP, user lokalnya `root` tanpa password; instalasi lain mungkin berbeda.

## 5. Siapkan konfigurasi Backend

Buka terminal VS Code, lalu jalankan:

```powershell
cd Backend
Copy-Item .env.example .env
```

Buka `Backend/.env` di VS Code. Sesuaikan `DATABASE_URL` dengan akun MySQL milikmu:

```env
DATABASE_URL="mysql://root@127.0.0.1:3306/saga_warga"
```

Contoh itu untuk MySQL lokal dengan user `root` tanpa password. Jika MySQL-mu memakai password, formatnya:

```env
DATABASE_URL="mysql://root:PASSWORD_MU@127.0.0.1:3306/saga_warga"
```

Ganti `PASSWORD_MU` dengan password MySQL lokal. Jika password berisi karakter khusus seperti `@`, `#`, atau `:`, karakter tersebut perlu di-URL-encode.

Pastikan nilai berikut tetap sesuai untuk setup lokal standar:

```env
PORT=3001
FRONTEND_URL="http://localhost:5174"
SUPERADMIN_URL="http://localhost:5173"
PUBLIC_API_URL="http://localhost:3001"
```

`JWT_SECRET` juga harus memiliki nilai acak yang cukup panjang. SMTP hanya diperlukan jika ingin mengirim tautan reset password melalui email. Setelah mengedit file, pasang dependensi dan siapkan tabel database:

```powershell
npm install
npx prisma db push
npx prisma generate
```

Jalankan Backend dan biarkan terminal ini tetap terbuka:

```powershell
npm run dev
```

Kalau berhasil, terminal akan menunjukkan bahwa server berjalan pada port `3001`. Untuk memastikan API hidup, buka `http://localhost:3001` di browser; halaman akan menampilkan pesan API SAGA.

> `npx prisma db push` ditujukan untuk database lokal baru/khusus proyek. Jangan arahkan ke database berisi data penting tanpa backup.

## 6. Siapkan dan jalankan aplikasi warga

Buka terminal VS Code baru dari menu **Terminal → New Terminal**, pastikan posisi terminal berada di folder utama proyek, lalu jalankan:

```powershell
cd frontend
```

Buat `frontend/.env` dengan isi:

```env
FRONTEND_PORT=5174
VITE_BACKEND_PORT=3001
```

Lalu pasang dependensi dan jalankan aplikasi:

```powershell
npm install
npm run dev
```

Buka alamat yang ditampilkan Vite, biasanya `http://localhost:5174`.

## 7. Siapkan dan jalankan panel Admin

Buka terminal VS Code ketiga dari folder utama proyek:

```powershell
cd superadmin-panel
```

Buat `superadmin-panel/.env` dengan isi:

```env
SUPERADMIN_PORT=5173
VITE_BACKEND_PORT=3001
```

Lalu jalankan:

```powershell
npm install
npm run dev
```

Buka alamat yang ditampilkan Vite, biasanya `http://localhost:5173`.

Ketiga terminal—Backend, warga, dan Admin—harus tetap berjalan selama aplikasi dipakai.

## 8. Buat akun untuk mencoba aplikasi

### Akun warga

Daftar melalui halaman warga. Setelah pendaftaran berhasil, warga dapat langsung login dengan email dan password yang dibuat.

### Super Admin pertama

Pada kode proyek ini, halaman login Super Admin belum memiliki tombol pendaftaran Super Admin. Database lokal yang baru juga belum memiliki akun tersebut. Untuk membuat Super Admin pertama:

1. Pastikan Backend berjalan dan database proyek sudah disiapkan.
2. Buka Postman.
3. Buat request `POST` ke:

   ```text
   http://localhost:3001/auth/register/superadmin
   ```

4. Pilih **Body → raw → JSON**, lalu kirim data seperti ini dengan identitas milikmu sendiri:

   ```json
   {
     "namaLengkap": "Nama Anggota",
     "nomorHP": "081234567890",
     "username": "superadmin1",
     "email": "anggota@example.com",
     "password": "GantiPassword123"
   }
   ```

5. Jika berhasil, masuk ke panel Admin di `http://localhost:5173` menggunakan email dan password yang baru dibuat.

Endpoint pendaftaran ini hanya mengizinkan pembuatan Super Admin jika database belum memiliki Super Admin. Setelah akun pertama dibuat, pendaftaran publik dinonaktifkan.

Setelah Super Admin masuk, akun Admin RT/RW dapat dibuat dari panel Super Admin. Warga membuat akun dari halaman aplikasi warga.

## 9. Alur demo sederhana

1. Daftarkan akun warga dan login.
2. Login sebagai warga dan buat booking fasilitas.
3. Login sebagai Admin RT/RW yang wilayahnya sesuai, lalu ubah status booking.
4. Login kembali sebagai warga dan cek status serta notifikasi.
5. Coba komunitas/forum, upload gambar, lalu moderasi postingan/komentar dari Super Admin.

Gunakan data uji, bukan NIK atau informasi pribadi warga sungguhan.

## 10. Jika ada kendala

- **P1000 / autentikasi database gagal:** cocokkan username/password MySQL di `Backend/.env` dengan kredensial lokal, lalu pastikan MySQL aktif.
- **P1003 / database tidak ditemukan:** pastikan database bernama `saga_warga` sudah dibuat.
- **Alamat/port bentrok:** periksa port `3001`, `5174`, dan `5173`. Jika port frontend berubah, samakan `FRONTEND_URL` atau `SUPERADMIN_URL` di `Backend/.env`, lalu restart Backend.
- **Prisma Client atau tabel belum cocok:** dari folder `Backend`, jalankan lagi `npx prisma db push` dan `npx prisma generate`, lalu restart Backend.
- **Halaman tidak terhubung ke API:** pastikan Backend berjalan di port `3001` dan file `.env` frontend/admin memiliki `VITE_BACKEND_PORT=3001`; restart Vite setelah mengubah `.env`.
- **Perubahan file `.env` tidak terasa:** hentikan proses server dengan `Ctrl+C`, kemudian jalankan lagi.

## 11. Aturan berbagi file proyek

- Jangan sertakan `Backend/.env`, `frontend/.env`, atau `superadmin-panel/.env` dalam ZIP yang dibagikan.
- Sertakan `Backend/.env.example`; teman membuat file `.env` miliknya sendiri dan mengisi kredensial database lokalnya.
- Jangan sertakan `node_modules` atau dump database. Teman dapat menginstal dependensi dengan `npm install` di masing-masing folder.
- Periksa `Backend/uploads` sebelum membuat ZIP; jangan bagikan foto atau file pribadi.
- `.gitignore` membantu Git mengabaikan file, tetapi ZIP manual masih bisa memasukkan file yang sama jika tidak dikecualikan.
- Jangan memakai database atau kredensial produksi untuk latihan lokal.

Setiap anggota memiliki database dan file `.env` lokal masing-masing. Kode proyek dibagikan bersama; password MySQL lokal tidak perlu sama.
