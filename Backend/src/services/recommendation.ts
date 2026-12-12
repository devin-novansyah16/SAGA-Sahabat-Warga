/**
 * Sistem rekomendasi booking SAGA.
 *
 * Dipanggil saat slot yang diminta warga sudah terisi. Cara kerjanya dua tahap:
 *
 * 1. FILTER KETAT (aturan keras). Kandidat hanya lolos jika
 *      - fasilitasnya SEJENIS dengan yang diminta (kategori yang sama),
 *      - fasilitasnya sedang tersedia (bukan perbaikan),
 *      - tanggalnya bukan masa lalu,
 *      - slotnya benar-benar kosong (tidak ada booking MENUNGGU/DIKONFIRMASI).
 *    Tahap ini murni aturan, tanpa tebakan, sehingga rekomendasi tidak mungkin
 *    "salah jenis" (misalnya badminton dialihkan ke futsal).
 *
 * 2. PERINGKAT (skor). Kandidat yang lolos diurutkan dengan biaya perubahan:
 *    makin sedikit yang diubah dari permintaan awal, makin atas. Riwayat booking
 *    warga memberi bonus kecil (personalisasi) pada fasilitas dan jam yang biasa
 *    ia pakai.
 */

export const TIME_SLOTS = ['09:00-12:00', '13:00-16:00', '17:00-20:00'] as const;

/** Bobot biaya. Nilai lebih kecil = lebih diutamakan. Boleh disetel. */
export const WEIGHTS = {
  facilityChange: 1, // pindah ke fasilitas sejenis yang lain
  slotStep: 2, // tiap geser satu slot jam
  dayStep: 4, // tiap geser satu hari
  historySlotBonus: 0.5, // warga pernah booking jam ini di jenis fasilitas sama
  historyFacilityBonus: 0.3, // warga pernah booking fasilitas ini
} as const;

export const SEARCH_RADIUS_DAYS = 7;
export const MAX_RESULTS = 5;

export interface FacilityInfo {
  name: string;
  category?: string | null;
  available: boolean;
}

export interface RecommendationInput {
  requested: { facilityName: string; date: string; timeSlot: string };
  /** Semua fasilitas (fungsi ini sendiri yang menyaring yang sejenis). */
  facilities: FacilityInfo[];
  /** Slot yang sudah terisi: "namaFasilitas|YYYY-MM-DD|slot". */
  bookedKeys: Set<string>;
  /** Riwayat booking warga (untuk personalisasi). */
  history: { facilityName: string; timeSlot: string }[];
  /** Hari ini dalam format YYYY-MM-DD. */
  today: string;
}

export type RecommendationKind = 'FASILITAS_LAIN' | 'JAM_LAIN' | 'HARI_LAIN' | 'KOMBINASI';

export interface Recommendation {
  facilityName: string;
  date: string;
  timeSlot: string;
  kind: RecommendationKind;
  reason: string;
  cost: number;
}

/** Normalisasi teks: huruf kecil, spasi tunggal. */
function norm(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Kunci "jenis fasilitas". Dua fasilitas dianggap sejenis HANYA jika kuncinya sama.
 * - Jika kategori diisi admin, dipakai kategori itu.
 * - Jika kosong, dipakai nama tanpa nomor di belakangnya
 *   ("Lapangan Badminton 1" dan "Lapangan Badminton 2" -> sejenis).
 * Fasilitas tanpa kecocokan hanya sejenis dengan dirinya sendiri, jadi tidak
 * pernah ada rekomendasi lintas jenis.
 */
export function facilityGroup(facility: { name: string; category?: string | null }): string {
  const category = norm(facility.category ?? '');
  if (category) return `kategori:${category}`;
  const base = norm(facility.name).replace(/[\s\-_]*(no\.?|nomor|#)?\s*\d+\s*$/i, '').trim();
  return `nama:${base || norm(facility.name)}`;
}

function parseDay(date: string): number {
  return Date.parse(`${date}T00:00:00.000Z`) / 86_400_000;
}

export function addDays(date: string, days: number): string {
  return new Date((parseDay(date) + days) * 86_400_000).toISOString().slice(0, 10);
}

const DATE_FORMAT = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
});

function describeDate(date: string): string {
  return DATE_FORMAT.format(new Date(`${date}T00:00:00.000Z`));
}

function describe(
  facilityChanged: boolean,
  slotChanged: boolean,
  dayChanged: boolean,
  candidate: { facilityName: string; date: string; timeSlot: string },
): { kind: RecommendationKind; reason: string } {
  const changes = [facilityChanged, slotChanged, dayChanged].filter(Boolean).length;
  const kind: RecommendationKind = changes > 1
    ? 'KOMBINASI'
    : facilityChanged ? 'FASILITAS_LAIN' : slotChanged ? 'JAM_LAIN' : 'HARI_LAIN';

  if (kind === 'FASILITAS_LAIN') {
    return { kind, reason: `${candidate.facilityName} masih kosong di tanggal dan jam yang sama.` };
  }
  if (kind === 'JAM_LAIN') {
    return { kind, reason: 'Fasilitas yang sama masih kosong di hari yang sama, hanya jamnya berbeda.' };
  }
  if (kind === 'HARI_LAIN') {
    return { kind, reason: `Fasilitas dan jam yang sama masih kosong pada ${describeDate(candidate.date)}.` };
  }
  const parts: string[] = [];
  if (facilityChanged) parts.push(`pindah ke ${candidate.facilityName}`);
  if (dayChanged) parts.push(`pada ${describeDate(candidate.date)}`);
  if (slotChanged) parts.push(`jam ${candidate.timeSlot.replace('-', ' – ')}`);
  return { kind, reason: `Opsi kosong: ${parts.join(', ')}.` };
}

/** Hitung rekomendasi. Mengembalikan daftar kosong jika tidak ada pengganti yang valid. */
export function buildRecommendations(input: RecommendationInput): Recommendation[] {
  const { requested, facilities, bookedKeys, history, today } = input;

  const requestedFacility = facilities.find((item) => item.name === requested.facilityName);
  if (!requestedFacility) return [];
  const group = facilityGroup(requestedFacility);
  const sameGroup = facilities.filter((item) => item.available && facilityGroup(item) === group);

  const requestedSlotIndex = TIME_SLOTS.indexOf(requested.timeSlot as (typeof TIME_SLOTS)[number]);
  if (requestedSlotIndex < 0) return [];
  const requestedDay = parseDay(requested.date);

  const historyNames = new Set(history.map((item) => item.facilityName));
  const historySlots = new Set(
    history
      .filter((item) => sameGroup.some((facility) => facility.name === item.facilityName))
      .map((item) => item.timeSlot),
  );

  const candidates: Recommendation[] = [];
  for (let offset = -SEARCH_RADIUS_DAYS; offset <= SEARCH_RADIUS_DAYS; offset += 1) {
    const date = addDays(requested.date, offset);
    if (date < today) continue; // aturan keras: bukan masa lalu

    for (const facility of sameGroup) { // aturan keras: hanya fasilitas sejenis & tersedia
      for (const [slotIndex, timeSlot] of TIME_SLOTS.entries()) {
        const isRequested = facility.name === requested.facilityName && offset === 0 && slotIndex === requestedSlotIndex;
        if (isRequested) continue;
        if (bookedKeys.has(`${facility.name}|${date}|${timeSlot}`)) continue; // aturan keras: slot harus kosong

        const facilityChanged = facility.name !== requested.facilityName;
        const slotChanged = slotIndex !== requestedSlotIndex;
        const dayChanged = offset !== 0;

        let cost = (facilityChanged ? WEIGHTS.facilityChange : 0)
          + Math.abs(slotIndex - requestedSlotIndex) * WEIGHTS.slotStep
          + Math.abs(parseDay(date) - requestedDay) * WEIGHTS.dayStep;
        if (historySlots.has(timeSlot)) cost -= WEIGHTS.historySlotBonus;
        if (historyNames.has(facility.name)) cost -= WEIGHTS.historyFacilityBonus;

        candidates.push({
          facilityName: facility.name,
          date,
          timeSlot,
          cost: Math.round(cost * 100) / 100,
          ...describe(facilityChanged, slotChanged, dayChanged, { facilityName: facility.name, date, timeSlot }),
        });
      }
    }
  }

  const byCost = (a: Recommendation, b: Recommendation) =>
    a.cost - b.cost
    || a.date.localeCompare(b.date)
    || a.facilityName.localeCompare(b.facilityName)
    || a.timeSlot.localeCompare(b.timeSlot);
  candidates.sort(byCost);

  // Beragam: ambil yang terbaik dari tiap jenis perubahan dulu, lalu isi sisanya.
  const picked: Recommendation[] = [];
  const seenKinds = new Set<RecommendationKind>();
  for (const item of candidates) {
    if (!seenKinds.has(item.kind)) { seenKinds.add(item.kind); picked.push(item); }
  }
  for (const item of candidates) {
    if (picked.length >= MAX_RESULTS) break;
    if (!picked.includes(item)) picked.push(item);
  }
  return picked.slice(0, MAX_RESULTS).sort(byCost);
}
