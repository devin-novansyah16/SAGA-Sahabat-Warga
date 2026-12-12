export declare const TIME_SLOTS: readonly ["09:00-12:00", "13:00-16:00", "17:00-20:00"];
export declare const WEIGHTS: {
    readonly facilityChange: 1;
    readonly slotStep: 2;
    readonly dayStep: 4;
    readonly historySlotBonus: 0.5;
    readonly historyFacilityBonus: 0.3;
};
export declare const SEARCH_RADIUS_DAYS = 7;
export declare const MAX_RESULTS = 5;
export interface FacilityInfo {
    name: string;
    category?: string | null;
    available: boolean;
}
export interface RecommendationInput {
    requested: {
        facilityName: string;
        date: string;
        timeSlot: string;
    };
    facilities: FacilityInfo[];
    bookedKeys: Set<string>;
    history: {
        facilityName: string;
        timeSlot: string;
    }[];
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
export declare function facilityGroup(facility: {
    name: string;
    category?: string | null;
}): string;
export declare function addDays(date: string, days: number): string;
export declare function buildRecommendations(input: RecommendationInput): Recommendation[];
//# sourceMappingURL=recommendation.d.ts.map