export const RT_RW_AREAS = Array.from({ length: 5 }, (_, index) =>
  `RT ${String(index + 1).padStart(2, '0')} / RW 04`,
);

export const RW_AREA = 'RW 04';

export interface ParsedRegion {
  rt: number | null;
  rw: number;
}

export function parseRegion(value: string): ParsedRegion | null {
  const rtText = value.match(/RT\s*0*(\d+)/i)?.[1];
  const rwText = value.match(/RW\s*0*(\d+)/i)?.[1];
  if (!rwText) return null;
  const rt = rtText === undefined ? null : Number(rtText);
  const rw = Number(rwText);
  if (!Number.isInteger(rw) || (rt !== null && !Number.isInteger(rt))) return null;
  return { rt, rw };
}

export function canonicalizeWargaRegion(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const parsed = parseRegion(value);
  if (!parsed || parsed.rw !== 4 || parsed.rt === null || parsed.rt < 1 || parsed.rt > RT_RW_AREAS.length) return null;
  return RT_RW_AREAS[parsed.rt - 1];
}

export function canonicalizeAdminRegion(value: unknown, jabatan: unknown): string | null {
  if (typeof value !== 'string') return null;
  const parsed = parseRegion(value);
  if (!parsed || parsed.rw !== 4) return null;
  if (jabatan === 'RW') return parsed.rt === null ? RW_AREA : null;
  if (jabatan === 'RT' && parsed.rt !== null && parsed.rt >= 1 && parsed.rt <= RT_RW_AREAS.length) {
    return RT_RW_AREAS[parsed.rt - 1];
  }
  return null;
}
