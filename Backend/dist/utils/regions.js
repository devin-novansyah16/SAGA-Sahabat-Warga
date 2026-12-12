"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RW_AREA = exports.RT_RW_AREAS = void 0;
exports.parseRegion = parseRegion;
exports.canonicalizeWargaRegion = canonicalizeWargaRegion;
exports.canonicalizeAdminRegion = canonicalizeAdminRegion;
exports.RT_RW_AREAS = Array.from({ length: 5 }, (_, index) => `RT ${String(index + 1).padStart(2, '0')} / RW 04`);
exports.RW_AREA = 'RW 04';
function parseRegion(value) {
    const rtText = value.match(/RT\s*0*(\d+)/i)?.[1];
    const rwText = value.match(/RW\s*0*(\d+)/i)?.[1];
    if (!rwText)
        return null;
    const rt = rtText === undefined ? null : Number(rtText);
    const rw = Number(rwText);
    if (!Number.isInteger(rw) || (rt !== null && !Number.isInteger(rt)))
        return null;
    return { rt, rw };
}
function canonicalizeWargaRegion(value) {
    if (typeof value !== 'string')
        return null;
    const parsed = parseRegion(value);
    if (!parsed || parsed.rw !== 4 || parsed.rt === null || parsed.rt < 1 || parsed.rt > exports.RT_RW_AREAS.length)
        return null;
    return exports.RT_RW_AREAS[parsed.rt - 1];
}
function canonicalizeAdminRegion(value, jabatan) {
    if (typeof value !== 'string')
        return null;
    const parsed = parseRegion(value);
    if (!parsed || parsed.rw !== 4)
        return null;
    if (jabatan === 'RW')
        return parsed.rt === null ? exports.RW_AREA : null;
    if (jabatan === 'RT' && parsed.rt !== null && parsed.rt >= 1 && parsed.rt <= exports.RT_RW_AREAS.length) {
        return exports.RT_RW_AREAS[parsed.rt - 1];
    }
    return null;
}
//# sourceMappingURL=regions.js.map