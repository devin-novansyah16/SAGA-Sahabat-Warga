export const RT_RW_AREAS = Array.from({ length: 5 }, (_, index) =>
  `RT ${String(index + 1).padStart(2, '0')} / RW 04`,
);

export const RW_AREA = 'RW 04';

export function formatWargaRegion(value: string): string {
  const rt = value.match(/RT\s*0*(\d+)/i)?.[1];
  const rw = value.match(/RW\s*0*(\d+)/i)?.[1];
  if (!rt || !rw) return 'Wilayah belum diisi';
  return `Warga RT ${rt.padStart(2, '0')} · RW ${rw.padStart(2, '0')}`;
}

/** Convert older free-text values such as `rt01/rw04` to the current label. */
export function canonicalRegion(value: string): string {
  const rt = value.match(/RT\s*0*(\d+)/i)?.[1];
  const rw = value.match(/RW\s*0*(\d+)/i)?.[1];
  if (!rw) return '';
  if (!rt) return Number(rw) === 4 ? RW_AREA : '';
  if (Number(rw) !== 4 || Number(rt) < 1 || Number(rt) > RT_RW_AREAS.length) return '';
  return RT_RW_AREAS[Number(rt) - 1];
}
