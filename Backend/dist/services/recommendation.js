"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_RESULTS = exports.SEARCH_RADIUS_DAYS = exports.WEIGHTS = exports.TIME_SLOTS = void 0;
exports.facilityGroup = facilityGroup;
exports.addDays = addDays;
exports.buildRecommendations = buildRecommendations;
exports.TIME_SLOTS = ['09:00-12:00', '13:00-16:00', '17:00-20:00'];
exports.WEIGHTS = {
    facilityChange: 1,
    slotStep: 2,
    dayStep: 4,
    historySlotBonus: 0.5,
    historyFacilityBonus: 0.3,
};
exports.SEARCH_RADIUS_DAYS = 7;
exports.MAX_RESULTS = 5;
function norm(value) {
    return value.toLowerCase().replace(/\s+/g, ' ').trim();
}
function facilityGroup(facility) {
    const category = norm(facility.category ?? '');
    if (category)
        return `kategori:${category}`;
    const base = norm(facility.name).replace(/[\s\-_]*(no\.?|nomor|#)?\s*\d+\s*$/i, '').trim();
    return `nama:${base || norm(facility.name)}`;
}
function parseDay(date) {
    return Date.parse(`${date}T00:00:00.000Z`) / 86400000;
}
function addDays(date, days) {
    return new Date((parseDay(date) + days) * 86400000).toISOString().slice(0, 10);
}
const DATE_FORMAT = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
});
function describeDate(date) {
    return DATE_FORMAT.format(new Date(`${date}T00:00:00.000Z`));
}
function describe(facilityChanged, slotChanged, dayChanged, candidate) {
    const changes = [facilityChanged, slotChanged, dayChanged].filter(Boolean).length;
    const kind = changes > 1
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
    const parts = [];
    if (facilityChanged)
        parts.push(`pindah ke ${candidate.facilityName}`);
    if (dayChanged)
        parts.push(`pada ${describeDate(candidate.date)}`);
    if (slotChanged)
        parts.push(`jam ${candidate.timeSlot.replace('-', ' – ')}`);
    return { kind, reason: `Opsi kosong: ${parts.join(', ')}.` };
}
function buildRecommendations(input) {
    const { requested, facilities, bookedKeys, history, today } = input;
    const requestedFacility = facilities.find((item) => item.name === requested.facilityName);
    if (!requestedFacility)
        return [];
    const group = facilityGroup(requestedFacility);
    const sameGroup = facilities.filter((item) => item.available && facilityGroup(item) === group);
    const requestedSlotIndex = exports.TIME_SLOTS.indexOf(requested.timeSlot);
    if (requestedSlotIndex < 0)
        return [];
    const requestedDay = parseDay(requested.date);
    const historyNames = new Set(history.map((item) => item.facilityName));
    const historySlots = new Set(history
        .filter((item) => sameGroup.some((facility) => facility.name === item.facilityName))
        .map((item) => item.timeSlot));
    const candidates = [];
    for (let offset = -exports.SEARCH_RADIUS_DAYS; offset <= exports.SEARCH_RADIUS_DAYS; offset += 1) {
        const date = addDays(requested.date, offset);
        if (date < today)
            continue;
        for (const facility of sameGroup) {
            for (const [slotIndex, timeSlot] of exports.TIME_SLOTS.entries()) {
                const isRequested = facility.name === requested.facilityName && offset === 0 && slotIndex === requestedSlotIndex;
                if (isRequested)
                    continue;
                if (bookedKeys.has(`${facility.name}|${date}|${timeSlot}`))
                    continue;
                const facilityChanged = facility.name !== requested.facilityName;
                const slotChanged = slotIndex !== requestedSlotIndex;
                const dayChanged = offset !== 0;
                let cost = (facilityChanged ? exports.WEIGHTS.facilityChange : 0)
                    + Math.abs(slotIndex - requestedSlotIndex) * exports.WEIGHTS.slotStep
                    + Math.abs(parseDay(date) - requestedDay) * exports.WEIGHTS.dayStep;
                if (historySlots.has(timeSlot))
                    cost -= exports.WEIGHTS.historySlotBonus;
                if (historyNames.has(facility.name))
                    cost -= exports.WEIGHTS.historyFacilityBonus;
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
    const byCost = (a, b) => a.cost - b.cost
        || a.date.localeCompare(b.date)
        || a.facilityName.localeCompare(b.facilityName)
        || a.timeSlot.localeCompare(b.timeSlot);
    candidates.sort(byCost);
    const picked = [];
    const seenKinds = new Set();
    for (const item of candidates) {
        if (!seenKinds.has(item.kind)) {
            seenKinds.add(item.kind);
            picked.push(item);
        }
    }
    for (const item of candidates) {
        if (picked.length >= exports.MAX_RESULTS)
            break;
        if (!picked.includes(item))
            picked.push(item);
    }
    return picked.slice(0, exports.MAX_RESULTS).sort(byCost);
}
//# sourceMappingURL=recommendation.js.map