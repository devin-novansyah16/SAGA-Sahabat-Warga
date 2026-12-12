# Evaluasi chatbot rekomendasi kuliner

Evaluator memanggil endpoint chatbot yang sedang berjalan, jadi setiap pertanyaan melewati tahap pemahaman LLM dan pencarian menu di database.

## Isi data acuan

Edit `evaluasi_chatbot.csv`. Kolomnya:

- `query`: pertanyaan pengguna yang diuji.
- `expected_category`: kategori yang seharusnya dipahami (`Makanan`, `Minuman`, atau `Camilan`). Kosongkan jika kategori tidak diuji.
- `expected_max_price`: batas rupiah yang seharusnya dipahami. Kosongkan jika pertanyaan tidak menyebut anggaran.
- `relevant_menu_ids`: ID menu yang dinilai relevan sebagai jawaban acuan. Pisahkan beberapa ID dengan titik koma, misalnya `12;18;27`.

Contoh di CSV sudah berisi tiga pertanyaan, tetapi kolom `relevant_menu_ids` sengaja kosong. Isi dengan ID menu yang benar setelah menilai katalog. Jika ID acuan belum diisi, metrik Precision@5, Recall@5, dan F1@5 untuk baris itu dilewati; evaluasi kategori atau anggaran masih dapat dihitung.

## Jalankan evaluator

1. Pastikan XAMPP/MySQL aktif dan `Backend/.env` menunjuk ke database `saga_warga_copy`.
2. Jalankan `npx prisma db push` jika schema chatbot belum disinkronkan.
3. Pastikan API LLM di `Backend/.env` telah diisi.
4. Jalankan backend dengan `npm run dev` dan biarkan terminalnya tetap aktif.
5. Buka terminal baru di folder `Backend`, lalu jalankan:

   ```bash
   npm run evaluate:kuliner
   ```

Jika file evaluasi berada di lokasi lain, jalankan dengan path file sebagai argumen:

```bash
npm run evaluate:kuliner -- "C:\path\ke\evaluasi_chatbot.csv"
```

Evaluator menampilkan ringkasan metrik di terminal dan menyimpan detail setiap pertanyaan ke `dataset/hasil_evaluasi_chatbot.csv`.

## Arti metrik

- **Akurasi kategori**: proporsi pertanyaan berlabel yang kategori hasil LLM-nya sama dengan acuan.
- **Akurasi anggaran**: proporsi pertanyaan beranggaran yang nilai maksimum hasil LLM-nya sama persis dengan acuan.
- **Precision@5**: jumlah menu relevan di lima rekomendasi teratas dibagi 5.
- **Recall@5**: jumlah menu relevan yang ditemukan di lima rekomendasi teratas dibagi seluruh ID menu relevan pada acuan.
- **F1@5**: rata-rata harmonik Precision@5 dan Recall@5 untuk setiap pertanyaan; ringkasan menampilkan rata-rata antarpertanyaan.

Nilai `similarity` adalah skor pengurutan, bukan akurasi. ID menu relevan harus ditentukan manusia berdasarkan isi katalog dan pertanyaan; jangan mengisi semua menu hanya karena harganya memenuhi anggaran.
