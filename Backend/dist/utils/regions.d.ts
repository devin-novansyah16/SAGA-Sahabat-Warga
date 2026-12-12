export declare const RT_RW_AREAS: string[];
export declare const RW_AREA = "RW 04";
export interface ParsedRegion {
    rt: number | null;
    rw: number;
}
export declare function parseRegion(value: string): ParsedRegion | null;
export declare function canonicalizeWargaRegion(value: unknown): string | null;
export declare function canonicalizeAdminRegion(value: unknown, jabatan: unknown): string | null;
//# sourceMappingURL=regions.d.ts.map