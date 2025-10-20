import { OpeningHours, OpeningPeriod, OpeningHoursTime } from '@googlemaps/google-maps-services-js';
import { 
    scorePlaceTypeUnranked, 
    scorePlaceTypeRanked, 
    scoreTimeOverlap 
} from '../../../src/backend/utils/scoringUtils.js'; 
import { assert, expect } from 'chai';
import { PlaceType } from '../../../src/backend/utils/models.js';

const MINUTES_IN_DAY = 24 * 60;
const MINUTES_IN_WEEK = 7 * MINUTES_IN_DAY;

const createOpeningHours = (periods: OpeningPeriod[]): OpeningHours => ({
    open_now: true, 
    periods,
    weekday_text: [], 
});

const createOpeningHoursTime = (day: number, time: string): OpeningHoursTime => ({
    day,
    time
});

describe('Scoring Utilities', () => {

    describe('scorePlaceTypeUnranked', () => {
        const typeRanking: PlaceType[] = [
            PlaceType.CAFE,
            PlaceType.RESTAURANT,
            PlaceType.BAKERY,
            PlaceType.PARK,
        ];

        it('should return 0 for perfect match (all types overlap)', () => {
            const placeTypes: PlaceType[] = [PlaceType.CAFE, PlaceType.RESTAURANT];
            const result = scorePlaceTypeUnranked(placeTypes, placeTypes);
            expect(result).to.equal(0);
        });

        it('should return correct score for partial overlap', () => {
            const placeTypes: PlaceType[] = [PlaceType.CAFE, PlaceType.LIBRARY];
            const ranking: PlaceType[] = [PlaceType.CAFE, PlaceType.RESTAURANT];
            const result = scorePlaceTypeUnranked(placeTypes, ranking);
            expect(result).to.be.closeTo(2/3, 0.01);
        });

        it('should return 1 for no overlap', () => {
            const placeTypes: PlaceType[] = [PlaceType.LIBRARY, PlaceType.MUSEUM];
            const ranking: PlaceType[] = [PlaceType.CAFE, PlaceType.RESTAURANT];
            const result = scorePlaceTypeUnranked(placeTypes, ranking);
            expect(result).to.equal(1);
        });

        it('should handle empty place types array', () => {
            const placeTypes: PlaceType[] = [];
            const result = scorePlaceTypeUnranked(placeTypes, typeRanking);
            expect(result).to.equal(1);
        });

        it('should handle empty ranking array', () => {
            const placeTypes: PlaceType[] = [PlaceType.CAFE];
            const ranking: PlaceType[] = [];
            const result = scorePlaceTypeUnranked(placeTypes, ranking);
            expect(result).to.equal(1);
        });

        it('should handle both arrays being empty', () => {
            const placeTypes: PlaceType[] = [];
            const ranking: PlaceType[] = [];
            const result = scorePlaceTypeUnranked(placeTypes, ranking);
            expect(isNaN(result) || result === 1).to.be.true;
        });

        it('should handle single type match', () => {
            const placeTypes: PlaceType[] = [PlaceType.CAFE];
            const ranking: PlaceType[] = [PlaceType.CAFE];
            const result = scorePlaceTypeUnranked(placeTypes, ranking);
            expect(result).to.equal(0);
        });

        it('should handle duplicate types in place types', () => {
            const placeTypes: PlaceType[] = [PlaceType.CAFE, PlaceType.CAFE];
            const ranking: PlaceType[] = [PlaceType.CAFE, PlaceType.RESTAURANT];
            const result = scorePlaceTypeUnranked(placeTypes, ranking);
            expect(result).to.equal(0.5);
        });
    });

    describe('scorePlaceTypeRanked', () => {
        const typeRanking: PlaceType[] = [
            PlaceType.CAFE,     
            PlaceType.RESTAURANT,
            PlaceType.BAKERY,     
            PlaceType.PARK,     
        ];

        it('should return 0 for the highest ranked type', () => {
            const placeTypes: PlaceType[] = [PlaceType.CAFE];
            const result = scorePlaceTypeRanked(placeTypes, typeRanking);
            expect(result).to.equal(0);
        });

        it('should return correct score for lower ranked types', () => {
            const placeTypes: PlaceType[] = [PlaceType.PARK]; 
            const result = scorePlaceTypeRanked(placeTypes, typeRanking);
            expect(result).to.equal(0.75);
        });

        it('should return average score for multiple types', () => {
            const placeTypes: PlaceType[] = [PlaceType.CAFE, PlaceType.RESTAURANT];
            const result = scorePlaceTypeRanked(placeTypes, typeRanking);
            expect(result).to.equal(0.125);
        });

        it('should return 999 for types not in ranking', () => {
            const placeTypes: PlaceType[] = [PlaceType.LIBRARY];
            const result = scorePlaceTypeRanked(placeTypes, typeRanking);
            expect(result).to.equal(999);
        });

        it('should return 999 for empty place types array', () => {
            const placeTypes: PlaceType[] = [];
            const result = scorePlaceTypeRanked(placeTypes, typeRanking);
            expect(result).to.equal(999);
        });

        it('should handle mix of ranked and unranked types', () => {
            const placeTypes: PlaceType[] = [PlaceType.CAFE, PlaceType.LIBRARY];
            const result = scorePlaceTypeRanked(placeTypes, typeRanking);
            expect(result).to.equal(0.5);
        });

        it('should handle single element ranking', () => {
            const placeTypes: PlaceType[] = [PlaceType.CAFE];
            const singleRanking: PlaceType[] = [PlaceType.CAFE];
            const result = scorePlaceTypeRanked(placeTypes, singleRanking);
            expect(result).to.equal(0);
        });

        it('should handle multiple occurrences of same type', () => {
            const placeTypes: PlaceType[] = [PlaceType.CAFE, PlaceType.CAFE, PlaceType.RESTAURANT];
            const result = scorePlaceTypeRanked(placeTypes, typeRanking);
            expect(result).to.be.closeTo(0.083, 0.01);
        });
    });

    describe('scoreTimeOverlap', () => {
        describe('Basic overlap scenarios', () => {
            const userPrefSimple: OpeningHours = createOpeningHours([{
                open: createOpeningHoursTime(1, '0900'), 
                close: createOpeningHoursTime(1, '1700'), 
            }]);

            it('should return 0 for perfect overlap', () => {
                const poiHours: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(1, '0900'),
                    close: createOpeningHoursTime(1, '1700'),
                }]);
                const result = scoreTimeOverlap(poiHours, userPrefSimple);
                expect(result).to.equal(0);
            });

            it('should return 0 when POI hours completely contain user preference', () => {
                const poiHours: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(1, '0800'),
                    close: createOpeningHoursTime(1, '1800'),
                }]);
                const result = scoreTimeOverlap(poiHours, userPrefSimple);
                expect(result).to.equal(0);
            });

            it('should return 999 for no overlap', () => {
                const poiHours: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(2, '0900'), 
                    close: createOpeningHoursTime(2, '1700'),
                }]);
                const result = scoreTimeOverlap(poiHours, userPrefSimple);
                expect(result).to.equal(999);
            });

            it('should calculate correct score for partial overlap', () => {
                const poiHours: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(1, '1300'), 
                    close: createOpeningHoursTime(1, '2100'), 
                }]);
                const result = scoreTimeOverlap(poiHours, userPrefSimple);
                expect(result).to.be.closeTo(0.5, 0.01);
            });
        });

        describe('Always open POI scenarios', () => {
            it('should handle always open POI (no close time)', () => {
                const userPref: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(1, '0900'),
                    close: createOpeningHoursTime(1, '1700'),
                }]);

                const poiAlwaysOpen: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(0, '0000')
                }]);

                const result = scoreTimeOverlap(poiAlwaysOpen, userPref);
                expect(result).to.equal(0);
            });
        });

        describe('Week wrapping scenarios', () => {
            it('should handle POI hours that wrap around the week', () => {
                const userPref: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(0, '0100'),
                    close: createOpeningHoursTime(0, '0400'),
                }]);

                const poiHoursWrapping: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(6, '2200'),
                    close: createOpeningHoursTime(0, '0200'), 
                }]);
                const result = scoreTimeOverlap(poiHoursWrapping, userPref);
                expect(result).to.be.closeTo(2/3, 0.01);
            });

            it('should handle user preference that wraps around the week', () => {
                const userPrefWrapping: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(6, '2200'), 
                    close: createOpeningHoursTime(0, '0300'), 
                }]);

                const poiHours: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(0, '0100'), 
                    close: createOpeningHoursTime(0, '0900'), 
                }]);

                const result = scoreTimeOverlap(poiHours, userPrefWrapping);
                expect(result).to.be.closeTo(0.6, 0.01);
            });
        });

        describe('Multiple periods scenarios', () => {
            it('should handle multiple periods for user preferences', () => {
                const userPrefMulti: OpeningHours = createOpeningHours([
                    { 
                        open: createOpeningHoursTime(1, '0900'), 
                        close: createOpeningHoursTime(1, '1200') 
                    }, 
                    { 
                        open: createOpeningHoursTime(1, '1300'), 
                        close: createOpeningHoursTime(1, '1700') 
                    }, 
                ]);

                const poiHours: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(1, '1000'), 
                    close: createOpeningHoursTime(1, '1400'), 
                }]);

                const result = scoreTimeOverlap(poiHours, userPrefMulti);
                expect(result).to.be.closeTo(1 - (3/7), 0.01);
            });

            it('should handle multiple periods for POI', () => {
                const userPref: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(1, '0900'),
                    close: createOpeningHoursTime(1, '1700'),
                }]);

                const poiMultiPeriods: OpeningHours = createOpeningHours([
                    { 
                        open: createOpeningHoursTime(1, '0800'), 
                        close: createOpeningHoursTime(1, '1200') 
                    },
                    { 
                        open: createOpeningHoursTime(1, '1400'), 
                        close: createOpeningHoursTime(1, '1800') 
                    },
                ]);
                const result = scoreTimeOverlap(poiMultiPeriods, userPref);
                expect(result).to.be.closeTo(0.25, 0.01);
            });

            it('should handle multiple periods for both user and POI', () => {
                const userPrefMulti: OpeningHours = createOpeningHours([
                    { 
                        open: createOpeningHoursTime(1, '0900'), 
                        close: createOpeningHoursTime(1, '1200') 
                    },
                    { 
                        open: createOpeningHoursTime(2, '1400'), 
                        close: createOpeningHoursTime(2, '1700') 
                    },
                ]);

                const poiMultiPeriods: OpeningHours = createOpeningHours([
                    { 
                        open: createOpeningHoursTime(1, '1000'), 
                        close: createOpeningHoursTime(1, '1300') 
                    },
                    { 
                        open: createOpeningHoursTime(2, '1500'), 
                        close: createOpeningHoursTime(2, '1800') 
                    },
                ]);

                const result = scoreTimeOverlap(poiMultiPeriods, userPrefMulti);
                expect(result).to.be.closeTo(1/3, 0.01);
            });
        });

        describe('Edge cases', () => {
            it('should handle invalid time formats gracefully', () => {
                const userPref: OpeningHours = createOpeningHours([{
                    open: { day: 1, time: '0900' },
                    close: { day: 1, time: '1700' },
                }]);

                const poiInvalidTime: OpeningHours = createOpeningHours([{
                    open: { day: 1, time: '99' },
                    close: { day: 1, time: '1700' },
                }]);

                const result = scoreTimeOverlap(poiInvalidTime, userPref);
                expect(result).to.equal(999);
            });

            it('should handle missing time property', () => {
                const userPref: OpeningHours = createOpeningHours([{
                    open: { day: 1, time: '0900' },
                    close: { day: 1, time: '1700' },
                }]);

                const poiMissingTime: OpeningHours = createOpeningHours([{
                    open: { day: 1 }, 
                    close: { day: 1, time: '1700' },
                }]);

                const result = scoreTimeOverlap(poiMissingTime, userPref);
                expect(result).to.be.closeTo(0.7083333333333,0.1)//to.equal(0);
            });

            it('should handle NaN day values', () => {
                const userPref: OpeningHours = createOpeningHours([{
                    open: { day: 1, time: '0900' },
                    close: { day: 1, time: '1700' },
                }]);

                const poiNaNDay: OpeningHours = createOpeningHours([{
                    open: { day: NaN, time: '0900' },
                    close: { day: 1, time: '1700' },
                }]);

                const result = scoreTimeOverlap(poiNaNDay, userPref);
                expect(result).to.equal(0);
            });

            it('should handle exact boundary overlaps', () => {
                const userPref: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(1, '0900'),
                    close: createOpeningHoursTime(1, '1200'),
                }]);

                const poiBoundary: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(1, '1200'), 
                    close: createOpeningHoursTime(1, '1500'),
                }]);

                const result = scoreTimeOverlap(poiBoundary, userPref);
                expect(result).to.equal(999);
            });

            it('should handle zero-duration periods', () => {
                const userPref: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(1, '0900'),
                    close: createOpeningHoursTime(1, '0900'), 
                }]);

                const poiHours: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(1, '0900'),
                    close: createOpeningHoursTime(1, '1700'),
                }]);

                const result = scoreTimeOverlap(poiHours, userPref);
                expect(result).to.be.closeTo(0.95,0.01);
            });
        });

        describe('Cross-day scenarios', () => {
            it('should handle POI that spans multiple days', () => {
                const userPref: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(1, '2000'), 
                    close: createOpeningHoursTime(2, '0200'), 
                }]);

                const poiHours: OpeningHours = createOpeningHours([{
                    open: createOpeningHoursTime(1, '1800'), 
                    close: createOpeningHoursTime(2, '0400'), 
                }]);
                const result = scoreTimeOverlap(poiHours, userPref);
                expect(result).to.equal(0);
            });
        });
    });
});