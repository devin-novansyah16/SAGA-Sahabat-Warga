import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function parseCsv(contents: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < contents.length; index += 1) {
    const char = contents[index];
    if (char === '"') {
      if (quoted && contents[index + 1] === '"') { field += '"'; index += 1; }
      else quoted = !quoted;
    } else if (char === ',' && !quoted) {
      row.push(field); field = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && contents[index + 1] === '\n') index += 1;
      row.push(field); field = '';
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
    } else field += char;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

async function main() {
  const csvPath = process.argv[2];
  if (!csvPath) throw new Error('Cara pakai: npm run import:kuliner -- "C:\\path\\menu_umkm_bersih.csv"');
  const fullPath = path.resolve(csvPath);
  if (!fs.existsSync(fullPath)) throw new Error(`File CSV tidak ditemukan: ${fullPath}`);

  const rows = parseCsv(fs.readFileSync(fullPath, 'utf8').replace(/^\uFEFF/, ''));
  const headers = rows.shift()?.map((header) => header.trim().toLowerCase()) ?? [];
  const column = (names: string[]) => headers.findIndex((header) => names.includes(header));
  const storeIndex = column(['nama_toko', 'nama toko']);
  const categoryIndex = column(['kategori_menu', 'kategori menu', 'kategori']);
  const nameIndex = column(['nama_menu', 'nama menu']);
  const descriptionIndex = column(['deskripsi_menu', 'deskripsi menu', 'deskripsi']);
  const priceIndex = column(['harga_rp', 'harga', 'harga_menu']);
  if ([storeIndex, categoryIndex, nameIndex, priceIndex].some((index) => index < 0)) {
    throw new Error('Kolom wajib harus tersedia: nama_toko, kategori_menu, nama_menu, harga_rp. Kolom deskripsi_menu opsional.');
  }

  const imported = rows.map((row) => ({
    store: row[storeIndex]?.trim() ?? '',
    category: row[categoryIndex]?.trim() || 'Makanan',
    name: row[nameIndex]?.trim() ?? '',
    description: descriptionIndex < 0 ? '' : row[descriptionIndex]?.trim() ?? '',
    price: Number((row[priceIndex] ?? '').replace(/[^\d]/g, '')),
  })).filter((item) => item.store && item.name && Number.isInteger(item.price) && item.price > 0);

  if (imported.length === 0) throw new Error('Tidak ada baris menu valid dengan harga lebih dari nol.');
  const storeNames = [...new Set(imported.map((item) => item.store))];

  await prisma.$transaction(async (tx) => {
    await tx.kulinerMenu.deleteMany({ where: { umkm: { source: 'DATASET' } } });
    for (const name of storeNames) {
      const existing = await tx.kulinerUmkm.findUnique({ where: { name }, select: { registeredByUserId: true } });
      if (existing?.registeredByUserId) {
        throw new Error(`Nama toko "${name}" sudah digunakan oleh UMKM warga yang didaftarkan Admin RT/RW. Gunakan nama katalog dataset yang berbeda.`);
      }
      const shop = await tx.kulinerUmkm.upsert({
        where: { name },
        create: { name, source: 'DATASET', verified: false },
        update: { source: 'DATASET', verified: false },
      });
      const shopMenus = imported.filter((item) => item.store === name);
      await tx.kulinerMenu.createMany({ data: shopMenus.map((item) => ({ umkmId: shop.id, category: item.category, name: item.name, description: item.description, price: item.price })) });
    }
  });
  console.log(`Impor selesai: ${imported.length} menu dari ${storeNames.length} toko. Toko ditandai sebagai data prototipe, belum terverifikasi.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
