import { OpeningHours, OpeningHoursTime, OpeningPeriod } from "@googlemaps/google-maps-services-js";
import { intersection, union } from "./setUtils.js"
import { calculateBearing, calculateCrossTrackDistance, calculateHaversineDistance, calculatePointAlongPath } from "../pathing/geoUtils.js";
import { DEFAULT_DETOUR_DISTANCE } from "../pathing/getPOIs.js";
import { PlaceType, Point, TimeInterval, UserPreferences, IPlace, priceMap } from "../utils/models.js";

const MINUTES_IN_DAY = 24 * 60;
const MINUTES_IN_WEEK = 7 * MINUTES_IN_DAY;

const budgetWeight = 1;
const detourWeight = 1;
const ratingWeight = 1;
const typeWeight = 1;
const hoursWeight = 1;
const clusteringWeight = 2.5;


function score(
    POI: IPlace, 
    userPref: UserPreferences, 
    scanStart: Point, 
    scanEnd: Point,
    existingPoints: Point[],
    scanPoint: Point) {
    let score = 0; 

    if (POI.priceLevel) { // Score on the price level
        if ( typeof POI.priceLevel == 'string' && priceMap[POI.priceLevel] >= 0 ) {
            score -= budgetWeight * Math.max(0, Math.abs(priceMap[POI.priceLevel] - userPref.budget));
        } else if ( typeof POI.priceLevel == 'number' && POI.priceLevel >= 0 ) {
            score -= budgetWeight * Math.max(0, Math.abs(POI.priceLevel - userPref.budget));
        } else {
            score -= budgetWeight * 1
        }     
    } else {
        score -= budgetWeight * 1  // If there is no score attribute, penalize slightly
    }
    const poiAsPoint: Point = {latitude: POI.location?.latitude as number, longitude: POI.location?.longitude as number};
    const crossTrackDistance = calculateCrossTrackDistance(scanStart, scanEnd, poiAsPoint); // Score on the detour from path
    const detourDistance = userPref.detourDistance ? userPref.detourDistance : DEFAULT_DETOUR_DISTANCE
    
    score -= detourWeight * (Math.min(crossTrackDistance,detourDistance) /  detourDistance);

    score -= clusteringWeight * calculateClusteringPenalty(poiAsPoint, scanPoint,existingPoints, userPref)

    if (POI.rating && POI.userRatingCount) { // Score on the rating of the location
        // score -= ratingWeight * (5 - POI.rating) / 5;
        const m = 100; // minimum amount of ratings to be considered reliable
        const C = 4.1; // average rating of POIs
        const v = POI.userRatingCount;
        const R = POI.rating;
        const weightedRating = (v * R) / (v + m) + (m * C) / (v + m) // bayesian average weighting 
        score -= ratingWeight * (5 - weightedRating) / 5
    } else{
        score -= 1; 
    }

    if (userPref.poiTypesRanked === true) { // Score by the type, if users specify a priority or not 
        score -= typeWeight * scorePlaceTypeRanked( POI.types as unknown as PlaceType[], userPref.poiTypes as PlaceType[])
    } else {
        score -= typeWeight * scorePlaceTypeUnranked( POI.types as unknown as PlaceType[], userPref.poiTypes as PlaceType[])
    }

    if (userPref.timePreference) {
        score -= hoursWeight * scoreTimeOverlap(POI.regularOpeningHours as OpeningHours, userPref.timePreference)
    }
    // console.log("POI: ", POI.displayName?.text, "score: ", score);

    (POI as any).score = score;
}

function filterPOIs(POIs: IPlace[], userPref: UserPreferences, scanStart: Point, scanEnd: Point): IPlace[] {
    POIs = POIs.filter(poi => {
        if (!poi.location) {
            return false; 
        }
        const poiAsPoint: Point = {latitude: poi.location.latitude as number, longitude: poi.location.longitude as number};
        const crossTrackDistance = calculateCrossTrackDistance(scanStart, scanEnd, poiAsPoint);
        const detourDistance = userPref.detourDistance ? userPref.detourDistance : DEFAULT_DETOUR_DISTANCE;
        return crossTrackDistance <= detourDistance;
    })

    return POIs;
}


export function getMaxScoringPOI(
    newPOIs: IPlace[], 
    userPref: UserPreferences, 
    scanStart: Point, 
    scanEnd: Point,
    existingPoints: Point[],
    scanPoint: Point) {
    newPOIs = filterPOIs(newPOIs, userPref, scanStart, scanEnd)

    for (const POI of newPOIs) {
        score(POI, userPref, scanStart, scanEnd, existingPoints, scanPoint);
    }
    
    const sorted = [...newPOIs].sort((a, b) => (b as any).score - (a as any).score); 
    const top5 = sorted.slice(0, 5);
    
    const weights = top5.map(poi => {
        const score = (poi as any).score;
        return Math.abs(score) > 0 ? 1 / Math.abs(score) : 1;
    });
    
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    const random = Math.random() * totalWeight;
    
    let cumulativeWeight = 0;
    let selectedIndex = 0;
    
    for (let i = 0; i < weights.length; i++) {
        cumulativeWeight += weights[i];
        if (random <= cumulativeWeight) {
            selectedIndex = i;
            break;
        }
    }
    
    const selected = top5[selectedIndex];
    (selected as any).orginalScanPoint = scanPoint // save original scan point for swapping
    console.log("Weighted random selection from top 5:", selected.displayName?.text, "score:", (selected as any).score);
    return selected;
}


export function scorePlaceTypeUnranked(
    types: PlaceType[], 
    typeRanking: PlaceType[]) {
        var setRanking = new Set(typeRanking)
        var setTypes = new Set(types);

        return 1 - (intersection(setRanking, setTypes).size / union(setRanking, setTypes).size)
}

export function scorePlaceTypeRanked(
    types: PlaceType[], 
    typeRanking: PlaceType[]) {
        var set = new Set(typeRanking)
        if (!types.some((t) => set.has(t))) {
            return 999; //Return arbitrarily large value if there is no overlap. We only query for types the user has requested, so practically, this should never happen, but always good to be safe
        }
        return types.map(type => {
                return typeRanking.indexOf(type) >= 0 ? typeRanking.indexOf(type) / typeRanking.length : 1
            }).reduce((accum, curr) => accum += curr, 0) / types.length
}

export function calculateClusteringPenalty(
    currentPoint: Point,
    scanPoint: Point,
    existingPoints: Point[],
    userPref: UserPreferences
) {
    //What is the furthest distance a POI could conceivably be from another POI on our path?
    const maxPossibleDistance = Math.min(
        ...existingPoints.map((point) => {
            return calculateHaversineDistance(
                point, 
                calculatePointAlongPath(
                    scanPoint,
                    calculateBearing(point, scanPoint, true),
                    userPref.detourDistance ? userPref.detourDistance : DEFAULT_DETOUR_DISTANCE
                )
            )
            
        })
    )
    // What is the closest our current POI is to an existing POI?
    const distanceToNearestPOI = Math.min(
        ...existingPoints.map((point) => {
            return calculateHaversineDistance(point, currentPoint)
        })
    )

    //if we are sufficiently far enough away, just return 0
    if (distanceToNearestPOI > (userPref.detourDistance ? userPref.detourDistance : DEFAULT_DETOUR_DISTANCE)) {
        return 0
    } else {
        // scale penalty relative to the maximum distance possible
        return 1 - (distanceToNearestPOI / maxPossibleDistance)
    }
}

function timeToMinutes(timePoint: OpeningHoursTime): number {
    if (!timePoint) return 0;
    
    const timeStr = timePoint.time || '0000';
    if (timeStr.length !== 4) return -1; 

    const hours = parseInt(timeStr.substring(0, 2), 10);
    const minutes = parseInt(timeStr.substring(2, 4), 10);

    if (isNaN(hours) || isNaN(minutes) || isNaN(timePoint.day)) {
        return 0;
    }

    return timePoint.day * MINUTES_IN_DAY + hours * 60 + minutes;
}

function periodToInterval(period: OpeningPeriod): TimeInterval[] {
    if (!period.close) {
        return [{start:0, end: MINUTES_IN_WEEK}]
    }

    if (!period.open.time) {
        period.open.time = String(period.open.day * MINUTES_IN_DAY)
    }

    if (!period.close.time) {
        period.close.time = String((period.close.day + 1) * MINUTES_IN_DAY - 1)
    }


    var start = timeToMinutes(period.open)
    var end = timeToMinutes(period.close)

    if (start === -1 || end === -1) {
        return [
            {
                start:0,
                end:0
            }
        ]
    }
    if (start < end) {
        return [{
            start: start,
            end: end
        }]
    } else {
        // If end is greater than start, then we wrap around the week, so we split into two intervals
        // one goes up to the end of the week, the other starts from the beginning 
        return [
            {start: start, end: MINUTES_IN_WEEK},
            {start:0, end:end}
        ]
    }
}

export function scoreTimeOverlap(
    poiOpeningHours: OpeningHours,
    userTimePreference: OpeningHours
) {
    try {
        var poiIntervals = poiOpeningHours.periods.map(periodToInterval).flat();
        var preferenceIntervals = userTimePreference.periods.map(periodToInterval).flat();

        var totalDuration = preferenceIntervals.reduce((total: number, interval) => total + (interval.end - interval.start), 0)
        var overlappingTime = 0;

        for (const interval1 of preferenceIntervals) {
            for (const interval2 of poiIntervals) {
                if (interval1.start >= interval2.start && interval1.end <= interval2.end) {
                    overlappingTime += interval1.end - interval1.start
                } else {
                    const overlapStart = Math.max(interval1.start, interval2.start);
                    const overlapEnd = Math.min(interval1.end, interval2.end);

                    if (overlapStart < overlapEnd) {
                        overlappingTime += (overlapEnd - overlapStart);
                    }
                }
            }
            
        }

        if (overlappingTime === 0) {
            return 999 //Arbitrarily large value if the POI has no open time within the user time preferences
        }

        return 1 - Math.min((overlappingTime / totalDuration),1)
    } catch  (e) {
        return 1
    }
    
}

