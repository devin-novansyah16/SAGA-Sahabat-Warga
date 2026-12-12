import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';

type EvaluationCase = {
  query: string;
  expectedCategory: string;
  expectedMaxPrice?: number;
  relevantMenuIds: number[];
};
type ChatbotResponse = {
  message?: string;
  answer?: string;
  filters?: { category?: string; maxPrice?: number };
  items?: { id: number; name: string; price: number; shopName: string; similarity: number }[];
};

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

function csvCell(value: unknown): string {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function normalizeCategory(value: string): string {
  const normalized = value.trim().toLocaleLowerCase('id-ID');
  if (['makanan', 'food'].includes(normalized)) return 'Makanan';
  if (['minuman', 'drink', 'beverage'].includes(normalized)) return 'Minuman';
  if (['camilan', 'snack', 'cemilan'].includes(normalized)) return 'Camilan';
  if (['semua', 'all'].includes(normalized)) return 'Semua';
  return value.trim();
}

function loadCases(filePath: string): EvaluationCase[] {
  const rows = parseCsv(fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
  const headers = rows.shift()?.map((value) => value.trim().toLowerCase()) ?? [];
  const index = (name: string) => headers.indexOf(name);
  const queryIndex = index('query');
  const categoryIndex = index('expected_category');
  const budgetIndex = index('expected_max_price');
  const idsIndex = index('relevant_menu_ids');
  if ([queryIndex, categoryIndex, budgetIndex, idsIndex].some((value) => value < 0)) {
    throw new Error('Header CSV wajib: query,expected_category,expected_max_price,relevant_menu_ids');
  }
  return rows.map((row, rowIndex) => {
    const rawBudget = row[budgetIndex]?.trim() ?? '';
    const expectedMaxPrice = rawBudget ? Number(rawBudget.replace(/[^\d]/g, '')) : undefined;
    const relevantMenuIds = (row[idsIndex] ?? '').split(/[;|]/).map((value) => Number(value.trim())).filter((value) => Number.isInteger(value) && value > 0);
    const query = row[queryIndex]?.trim() ?? '';
    if (!query) throw new Error(`Baris ${rowIndex + 2}: kolom query kosong.`);
    if (rawBudget && (!expectedMaxPrice || !Number.isFinite(expectedMaxPrice))) throw new Error(`Baris ${rowIndex + 2}: expected_max_price harus angka rupiah, misalnya 20000.`);
    return { query, expectedCategory: row[categoryIndex]?.trim() ?? '', expectedMaxPrice, relevantMenuIds };
  });
}

async function evaluateCase(testCase: EvaluationCase, endpoint: string) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: testCase.query }),
    signal: AbortSignal.timeout(90000),
  });
  const data = await response.json().catch(() => ({})) as ChatbotResponse;
  if (!response.ok) throw new Error(data.message || `Chatbot merespons HTTP ${response.status}.`);

  const recommendedIds = (data.items ?? []).slice(0, 5).map((item) => item.id);
  const hits = recommendedIds.filter((id) => testCase.relevantMenuIds.includes(id)).length;
  const precisionAt5 = testCase.relevantMenuIds.length ? hits / 5 : null;
  const recallAt5 = testCase.relevantMenuIds.length ? hits / testCase.relevantMenuIds.length : null;
  const f1At5 = precisionAt5 === null || recallAt5 === null
    ? null
    : precisionAt5 + recallAt5 > 0 ? 2 * precisionAt5 * recallAt5 / (precisionAt5 + recallAt5) : 0;
  const actualCategory = data.filters?.category ? normalizeCategory(data.filters.category) : '';
  const categoryCorrect = testCase.expectedCategory ? actualCategory === normalizeCategory(testCase.expectedCategory) : null;
  const actualMaxPrice = Number(data.filters?.maxPrice);
  const budgetCorrect = testCase.expectedMaxPrice !== undefined ? actualMaxPrice === testCase.expectedMaxPrice : null;

  return {
    query: testCase.query,
    expectedCategory: testCase.expectedCategory,
    actualCategory,
    categoryCorrect,
    expectedMaxPrice: testCase.expectedMaxPrice ?? '',
    actualMaxPrice: Number.isFinite(actualMaxPrice) ? actualMaxPrice : '',
    budgetCorrect,
    relevantMenuIds: testCase.relevantMenuIds.join(';'),
    recommendedMenuIds: recommendedIds.join(';'),
    precisionAt5,
    recallAt5,
    f1At5,
    error: '',
  };
}

async function main() {
  const defaultInput = path.join(__dirname, '..', 'dataset', 'evaluasi_chatbot.csv');
  const inputPath = path.resolve(process.argv[2] ?? defaultInput);
  if (!fs.existsSync(inputPath)) throw new Error(`File evaluasi tidak ditemukan: ${inputPath}`);
  const cases = loadCases(inputPath);
  if (cases.length === 0) throw new Error('File evaluasi belum berisi baris pertanyaan.');

  const port = process.env.PORT || '3001';
  const endpoint = process.env.EVAL_CHATBOT_URL || `http://localhost:${port}/recommendations/culinary`;
  const results: Awaited<ReturnType<typeof evaluateCase>>[] = [];
  console.log(`Evaluasi ${cases.length} pertanyaan melalui ${endpoint}`);
  console.log('Pastikan backend aktif, API LLM terkonfigurasi, dan DB berisi katalog kuliner.');

  for (const [index, testCase] of cases.entries()) {
    try {
      const result = await evaluateCase(testCase, endpoint);
      results.push(result);
      const precision = result.precisionAt5 === null ? 'lewati (ID acuan kosong)' : `${(result.precisionAt5 * 100).toFixed(1)}%`;
      const recall = result.recallAt5 === null ? 'lewati (ID acuan kosong)' : `${(result.recallAt5 * 100).toFixed(1)}%`;
      console.log(`[${index + 1}/${cases.length}] ${testCase.query} | P@5 ${precision} | R@5 ${recall}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[${index + 1}/${cases.length}] GAGAL: ${testCase.query} | ${message}`);
      results.push({
        query: testCase.query, expectedCategory: testCase.expectedCategory, actualCategory: '', categoryCorrect: null,
        expectedMaxPrice: testCase.expectedMaxPrice ?? '', actualMaxPrice: '', budgetCorrect: null,
        relevantMenuIds: testCase.relevantMenuIds.join(';'), recommendedMenuIds: '',
        precisionAt5: null, recallAt5: null, f1At5: null, error: message,
      });
    }
  }

  const average = (values: (number | null)[]) => {
    const valid = values.filter((value): value is number => value !== null);
    return valid.length ? valid.reduce((sum, value) => sum + value, 0) / valid.length : null;
  };
  const percentage = (value: number | null) => value === null ? 'belum bisa dihitung' : `${(value * 100).toFixed(2)}%`;
  const categoryResults = results.map((result) => result.categoryCorrect).filter((value): value is boolean => value !== null);
  const budgetResults = results.map((result) => result.budgetCorrect).filter((value): value is boolean => value !== null);
  const retrievalResults = results.filter((result) => result.precisionAt5 !== null);
  const categoryAccuracy = categoryResults.length ? categoryResults.filter(Boolean).length / categoryResults.length : null;
  const budgetAccuracy = budgetResults.length ? budgetResults.filter(Boolean).length / budgetResults.length : null;
  const meanPrecision = average(retrievalResults.map((result) => result.precisionAt5));
  const meanRecall = average(retrievalResults.map((result) => result.recallAt5));
  const meanF1 = average(retrievalResults.map((result) => result.f1At5));

  console.log('\n=== RINGKASAN EVALUASI ===');
  console.log(`Akurasi kategori: ${percentage(categoryAccuracy)} (${categoryResults.length} pertanyaan berlabel)`);
  console.log(`Akurasi anggaran: ${percentage(budgetAccuracy)} (${budgetResults.length} pertanyaan beranggaran)`);
  console.log(`Precision@5: ${percentage(meanPrecision)} | Recall@5: ${percentage(meanRecall)} | F1@5: ${percentage(meanF1)} (${retrievalResults.length} pertanyaan memiliki ID acuan)`);
  console.log('Metrik rekomendasi hanya dihitung untuk baris yang kolom relevant_menu_ids-nya sudah diisi.');

  const outputPath = path.join(path.dirname(inputPath), 'hasil_evaluasi_chatbot.csv');
  const outputHeaders = ['query', 'expectedCategory', 'actualCategory', 'categoryCorrect', 'expectedMaxPrice', 'actualMaxPrice', 'budgetCorrect', 'relevantMenuIds', 'recommendedMenuIds', 'precisionAt5', 'recallAt5', 'f1At5', 'error'];
  const outputRows = results.map((result) => outputHeaders.map((header) => csvCell(result[header as keyof typeof result] ?? '')).join(','));
  fs.writeFileSync(outputPath, [outputHeaders.join(','), ...outputRows].join('\r\n'), 'utf8');
  console.log(`Detail hasil disimpan di: ${outputPath}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
