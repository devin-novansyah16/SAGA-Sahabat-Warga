# Setup chatbot rekomendasi kuliner

Fitur chatbot membaca menu dan harga dari tabel `KulinerUmkm` dan `KulinerMenu`. Tabel ini terpisah dari profil UMKM warga. Data dari hasil scraping akan diberi status belum terverifikasi.

## 1. Pastikan database salinan digunakan

Jalankan MySQL/XAMPP. Di phpMyAdmin, buat database kosong bernama `saga_warga_copy` jika belum ada. Periksa `Backend/.env` dan pastikan `DATABASE_URL` mengarah ke database salinan itu, bukan database project utama. Jangan mengganti atau membagikan password database lewat chat.

## 2. Perbarui struktur database

Buka terminal VS Code di folder `Backend`, lalu jalankan:

```bash
npx prisma db push
```

Perintah ini menyelaraskan schema terbaru dan membuat tabel katalog kuliner di database `saga_warga_copy`.

## 3. Impor dataset CSV

Pastikan file CSV bersih tersedia di laptop. Di terminal `Backend`, jalankan perintah ini dengan lokasi file milikmu:

```bash
npm run import:kuliner -- "C:\Users\NAMA_USER\Downloads\menu_umkm_bersih.csv"
```

Skrip memerlukan kolom `nama_toko`, `kategori_menu`, `nama_menu`, dan `harga_rp`; `deskripsi_menu` bersifat opsional. Impor mengganti menu yang sumbernya `DATASET` di database salinan, jadi aman dijalankan ulang untuk memperbarui data prototipe.

## 4. Atur API LLM

Chatbot memakai API yang kompatibel dengan format OpenAI Chat Completions dan function/tool calling. Tambahkan konfigurasi berikut ke `Backend/.env`:

```env
LLM_BASE_URL="https://api.groq.com/openai/v1"
LLM_API_KEY="ISI_API_KEY_MILIKMU"
LLM_MODEL="ISI_ID_MODEL_DARI_PROVIDER"
```

Untuk OpenAI, gunakan `LLM_BASE_URL="https://api.openai.com/v1"`, API key dari akun OpenAI, dan ID model yang tersedia di akun tersebut. Pilih salah satu provider. Simpan API key hanya di `Backend/.env`, jangan di frontend atau repositori yang dibagikan. Restart backend setelah mengubah `.env`.

## 5. Jalankan aplikasi

Terminal pertama, di `Backend`:

```bash
npm run dev
```

Terminal kedua, di `frontend`:

```bash
npm run dev
```

Buka alamat localhost yang ditampilkan Vite, lalu pilih **Chatbot Kuliner** di navigasi. Contoh pertanyaan: `Saya ingin makan ayam dengan budget maksimal 20 ribu`.

## Cara kerja prototipe

LLM menafsirkan maksud pengguna dan meminta backend menjalankan fungsi pencarian menu. Backend memvalidasi kategori, kata kunci, dan batas harga, lalu mengambil menu dari database. LLM menyusun balasan menggunakan hasil tersebut. API key dibutuhkan agar chatbot dapat menjawab; tanpa konfigurasi itu backend akan memberi pesan bahwa chatbot belum disiapkan. Nama toko dari hasil scraping ditampilkan sebagai data prototipe yang belum diverifikasi.
