import { assert, expect } from 'chai';
import 'mocha';
import {
    getPointAlongPath,
    getPolylinePathAndDistanceRemaining,
    getStepAlongRouteAndDistanceTravelled,
    calculateUsefulDistancesFromStart,
    getPointAlongRoute,
    getPOIsAlongPath,
} from '../../../src/backend/pathing/makePath.js';
import { PlaceType, Point } from "../../../src/backend/utils/models.js"
import { calculateHaversineDistance } from '../../../src/backend/pathing/geoUtils.js';
import { routeLegs } from './mockPathData.js';

const TOLERANCE = 0.001;

describe('MakePath', () => {
    describe('getStepAlongRouteAndDistanceTravelled', () => {
        const legs: any = [
            {
                distance: { value: 12345 },
                steps: [
                    {
                        distance: { value: 345 }
                    },
                    {
                        distance: { value: 12000 }
                    }
                ]
            },
            {
                distance: { value: 54321 },
                steps: [
                    {
                        distance: { value: 21 }
                    },
                    {
                        distance: { value: 300 }
                    },
                    {
                        distance: { value: 4000 }
                    },
                    {
                        distance: { value: 50000 }
                    }
                ]
            },
            {
                distance: { value: 11111 },
                steps: [
                    {
                        distance: { value: 111 }
                    },
                    {
                        distance: { value: 11000 }
                    }
                ]
            },

        ];
        const totalDistance = 12345 + 54321 + 11111;

        it('should return the step with distance travelled', () => {
            const remainingPath = getStepAlongRouteAndDistanceTravelled(legs, 12400);
            expect(remainingPath.step).to.be.equal(legs[1].steps[1]);
            expect(remainingPath.distTravelled).to.be.equal(12366);
        });

        it('should return the step with distance travelled decimal', () => {
            const remainingPath = getStepAlongRouteAndDistanceTravelled(legs, 345.5);
            expect(remainingPath.step).to.be.equal(legs[0].steps[1]);
            expect(remainingPath.distTravelled).to.be.equal(345);
        });

        it('should return first step if distance to move is equal to 0', () => {
            const remainingPath = getStepAlongRouteAndDistanceTravelled(legs, 0);
            expect(remainingPath.step).to.be.equal(legs[0].steps[0]);
            expect(remainingPath.distTravelled).to.be.equal(0);
        });

        it('should return the step with distance travelled, case where distance to move is equal to subset of steps', () => {
            const remainingPath = getStepAlongRouteAndDistanceTravelled(legs, 66777);
            expect(remainingPath.step).to.be.equal(legs[2].steps[0]);
            expect(remainingPath.distTravelled).to.be.equal(66666);
        });

        it('should return last step if distance to move is equal to trip', () => {
            const remainingPath = getStepAlongRouteAndDistanceTravelled(legs, totalDistance);
            expect(remainingPath.step).to.be.equal(legs[2].steps[1]);
            expect(remainingPath.distTravelled).to.be.equal(66777);
        });

        it('should error if distance to move is longer than trip', () => {
            assert.throws(() => { getStepAlongRouteAndDistanceTravelled(legs, totalDistance + 10) });
        });
    });

    describe('getPointAlongPath', () => {
        const startPoint: Point = { latitude: 49.26748324994616, longitude: -123.24829630924546 };
        const endPoint: Point = { latitude: 49.279505023520244, longitude: -122.9201365871811 };
        it('should return start point if distance is 0', () => {
            const distanceToMove = 0;
            const newPoint = getPointAlongPath(startPoint, endPoint, distanceToMove, false);

            expect(newPoint.latitude).to.be.closeTo(startPoint.latitude, TOLERANCE);
            expect(newPoint.longitude).to.be.closeTo(startPoint.longitude, TOLERANCE);
        });

        it('should return end point if distance is the distance between the endpoints', () => {
            const distanceToMove = calculateHaversineDistance(startPoint, endPoint) * 1000;
            const newPoint = getPointAlongPath(startPoint, endPoint, distanceToMove, false);

            expect(newPoint.latitude).to.be.closeTo(endPoint.latitude, TOLERANCE);
            expect(newPoint.longitude).to.be.closeTo(endPoint.longitude, TOLERANCE);
        });

        it('should return end point if on ferry', () => {
            const distanceToMove = calculateHaversineDistance(startPoint, endPoint) * 1000 / 2;
            const newPoint = getPointAlongPath(startPoint, endPoint, distanceToMove, true);

            expect(newPoint.latitude).to.be.closeTo(endPoint.latitude, TOLERANCE);
            expect(newPoint.longitude).to.be.closeTo(endPoint.longitude, TOLERANCE);
        });

        it('should return end point if distance is greater than the distance between the endpoints', () => {
            const distanceToMove = calculateHaversineDistance(startPoint, endPoint) * 1000 + 5;
            const newPoint = getPointAlongPath(startPoint, endPoint, distanceToMove, false);

            expect(newPoint.latitude).to.be.closeTo(endPoint.latitude, TOLERANCE);
            expect(newPoint.longitude).to.be.closeTo(endPoint.longitude, TOLERANCE);
        });

        it('should return midpoint', () => {
            const distanceToMove = calculateHaversineDistance(startPoint, endPoint) * 1000 / 2;
            const newPoint = getPointAlongPath(startPoint, endPoint, distanceToMove, false);

            const midpoint = { latitude: 49.273317, longitude: -123.084427 };

            expect(newPoint.latitude).to.be.closeTo(midpoint.latitude, TOLERANCE);
            expect(newPoint.longitude).to.be.closeTo(midpoint.longitude, TOLERANCE);
        });

        it('should return 25% of way', () => {
            const distanceToMove = calculateHaversineDistance(startPoint, endPoint) * 1000 / 4;
            const newPoint = getPointAlongPath(startPoint, endPoint, distanceToMove, false);

            const expectedPoint = { latitude: 49.270199, longitude: -123.166505 };

            expect(newPoint.latitude).to.be.closeTo(expectedPoint.latitude, TOLERANCE);
            expect(newPoint.longitude).to.be.closeTo(expectedPoint.longitude, TOLERANCE);
        });

        it('should return 75% of way', () => {
            const distanceToMove = (calculateHaversineDistance(startPoint, endPoint) * 1000 * 3) / 4;
            const newPoint = getPointAlongPath(startPoint, endPoint, distanceToMove, false);

            const expectedPoint = { latitude: 49.27644, longitude: -123.002287 };

            expect(newPoint.latitude).to.be.closeTo(expectedPoint.latitude, TOLERANCE);
            expect(newPoint.longitude).to.be.closeTo(expectedPoint.longitude, TOLERANCE);
        });
    });
    describe('getPolylinePathAndDistanceTravelled', () => {
        const polyline = "kvskH|r_nV@sFAg@?oB@_C?e@@gB@a@?kH@_BIa@@W?c@AyE?cC@u@A}B?uD?m@AiA?q@J[AgH?iB?c@?k@?o@?_@?{@?oA@G?gAAwC@o@?}@?o@?S?Q?A@S?s@?G@[?w@?S?S?m@?mB?kA?a@?c@?g@Ai@?c@AcA?_@?G?Y?aB?i@?K?oB?o@?sBCeF@y@?]?wH?W?u@";
        it('should return start point and 0 distance if distance remaining is 0', () => {
            const distanceToMove = 0;
            const result = getPolylinePathAndDistanceRemaining(polyline, distanceToMove);

            expect(result.startCoordinate.latitude).to.be.closeTo(49.25814, TOLERANCE);
            expect(result.startCoordinate.longitude).to.be.closeTo(-123.04703, TOLERANCE);
            expect(result.nextCoordinate.latitude).to.be.closeTo(49.25814, TOLERANCE);
            expect(result.nextCoordinate.longitude).to.be.closeTo(-123.04703, TOLERANCE);
            expect(result.distanceRemaining).to.be.closeTo(0, TOLERANCE);
        });

        it('should return last strip and its distance if distance remaining is the distance of polyline', () => {
            const distanceToMove = 1835.72;
            const result = getPolylinePathAndDistanceRemaining(polyline, distanceToMove);

            expect(result.startCoordinate.latitude).to.be.closeTo(49.25811, TOLERANCE);
            expect(result.startCoordinate.longitude).to.be.closeTo(-123.02167, TOLERANCE);
            expect(result.nextCoordinate.latitude).to.be.closeTo(49.25811, TOLERANCE);
            expect(result.nextCoordinate.longitude).to.be.closeTo(-123.0214, TOLERANCE);
            expect(result.distanceRemaining).to.be.closeTo(0, TOLERANCE);
        });

        it('should return last strip and a distance greater than last strip if distance remaining is greater than the distance of polyline', () => {
            const distanceToMove = 1864;
            const result = getPolylinePathAndDistanceRemaining(polyline, distanceToMove);

            expect(result.startCoordinate.latitude).to.be.closeTo(49.25811, TOLERANCE);
            expect(result.startCoordinate.longitude).to.be.closeTo(-123.02167, TOLERANCE);
            expect(result.nextCoordinate.latitude).to.be.closeTo(49.25811, TOLERANCE);
            expect(result.nextCoordinate.longitude).to.be.closeTo(-123.0214, TOLERANCE);
            expect(result.distanceRemaining).to.be.closeTo(19.57206, TOLERANCE);
        });

        it('should return valid outputs', () => {
            const distanceToMove = 790.5;
            const result = getPolylinePathAndDistanceRemaining(polyline, distanceToMove);

            expect(result.startCoordinate.latitude).to.be.closeTo(49.2581, TOLERANCE);
            expect(result.startCoordinate.longitude).to.be.closeTo(-123.03653, TOLERANCE);
            expect(result.nextCoordinate.latitude).to.be.closeTo(49.25811, TOLERANCE);
            expect(result.nextCoordinate.longitude).to.be.closeTo(-123.03505, TOLERANCE);
            expect(result.distanceRemaining).to.be.closeTo(25.01495, TOLERANCE);
        });
    });
    describe('calculateUsefulDistancesFromStart', () => {
        it('calculatedUnqueryableDistance is 50 km', () => {
            const result = calculateUsefulDistancesFromStart( 1000000, 0, 4 );

            expect(result.calculateUnqueryableDistance).equal(50000);
            expect(result.distFromStart).equal(230000);
        });

        it('calculatedUnqueryableDistance is total distance / 10', () => {
            const result = calculateUsefulDistancesFromStart( 100000, 0, 4 );

            expect(result.calculateUnqueryableDistance).equal(10000);
            expect(result.distFromStart).equal(26000);
        });

        it('numPois is 0', () => {
            const result = calculateUsefulDistancesFromStart( 100000, 0, 0 );

            expect(result.calculateUnqueryableDistance).equal(10000);
            expect(result.distFromStart).equal(90000);
        });

        it('distanceFromStart not on first pass', () => {
            const result = calculateUsefulDistancesFromStart( 74000, 10000, 3 );

            expect(result.calculateUnqueryableDistance).equal(10000);
            expect(result.distFromStart).equal(16000);
        });
    });
    describe('getPointAlongRoute', () => {
        it('should return point between start and end point', () => {
            const distanceToMove = 6000;
            const result = getPointAlongRoute( routeLegs as any[], distanceToMove, false);

            expect(result[0].latitude).to.be.closeTo(49.25782, TOLERANCE); // calculated point
            expect(result[0].longitude).to.be.closeTo(-123.17250, TOLERANCE);
            expect(result[1].latitude).to.be.closeTo(49.25782, TOLERANCE); // start point
            expect(result[1].longitude).to.be.closeTo(-123.17246, TOLERANCE);
            expect(result[2].latitude).to.be.closeTo(49.25783, TOLERANCE); // end point
            expect(result[2].longitude).to.be.closeTo(-123.17285, TOLERANCE);
        });

        it('should return start point if distance is 0', () => {
            const distanceToMove = 0;
            const result = getPointAlongRoute( routeLegs as any[], distanceToMove, false);

            expect(result[0].latitude).to.be.closeTo(49.2830332, TOLERANCE); // calculated point
            expect(result[0].longitude).to.be.closeTo(-123.1212115, TOLERANCE);
            expect(result[1].latitude).to.be.closeTo(49.2830332, TOLERANCE); // start point
            expect(result[1].longitude).to.be.closeTo(-123.1212115, TOLERANCE);
            expect(result[2].latitude).to.be.closeTo(49.28303, TOLERANCE); // end point
            expect(result[2].longitude).to.be.closeTo(-123.12121, TOLERANCE);
        });

        it('should return end point if distance is the distance between the endpoints', () => {
            const distanceToMove = 12000;
            const result = getPointAlongRoute( routeLegs as any[], distanceToMove, false);

            expect(result[0].latitude).to.be.closeTo(49.2593529, TOLERANCE); // calculated point
            expect(result[0].longitude).to.be.closeTo(-123.2473795, TOLERANCE);
            expect(result[1].latitude).to.be.closeTo(49.25954, TOLERANCE); // start point
            expect(result[1].longitude).to.be.closeTo(-123.24753, TOLERANCE);
            expect(result[2].latitude).to.be.closeTo(49.2593529, TOLERANCE); // end point
            expect(result[2].longitude).to.be.closeTo(-123.2473795, TOLERANCE);
        });

        it('should return end point if distance is greater than the distance between the endpoints', () => {
            const distanceToMove = 12000 + 5;
            const result = getPointAlongRoute( routeLegs as any[], distanceToMove, false);

            expect(result[0].latitude).to.be.closeTo(49.2593529, TOLERANCE); // calculated point
            expect(result[0].longitude).to.be.closeTo(-123.2473795, TOLERANCE);
            expect(result[1].latitude).to.be.closeTo(49.25954, TOLERANCE); // start point
            expect(result[1].longitude).to.be.closeTo(-123.24753, TOLERANCE);
            expect(result[2].latitude).to.be.closeTo(49.2593529, TOLERANCE); // end point
            expect(result[2].longitude).to.be.closeTo(-123.2473795, TOLERANCE);
        });
    });
    describe('getPOIsAlongPath', () => {
        

        it('should return at most 2 points for numStops as 2', async function () {
            const getPOIs = { 
                "startPoint": { 
                    "latitude": 49.2827291, 
                    "longitude": -123.1207375 
                }, 
                "endPoint": { 
                    "latitude": 47.6061389, 
                    "longitude": -122.3328481 
                }, 
                "userPreferences": { 
                    "detourRadius": 15, 
                    "budget": 1, 
                    "poiTypes": [PlaceType.PARK], 
                    "numStops": 2, 
                    "tripDateTime": "2025-07-04T04:18" 
                } 
            }
            const result = await getPOIsAlongPath( getPOIs.startPoint, getPOIs.endPoint, getPOIs.userPreferences );

            expect(result.length).lessThanOrEqual(2);
        });

        it('should return no points for numStops as 0', async function () {
            const getPOIs = { 
                "startPoint": { 
                    "latitude": 49.2827291, 
                    "longitude": -123.1207375 
                }, 
                "endPoint": { 
                    "latitude": 47.6061389, 
                    "longitude": -122.3328481 
                }, 
                "userPreferences": { 
                    "detourRadius": 15, 
                    "budget": 1, 
                    "poiTypes": [PlaceType.PARK], 
                    "numStops": 0, 
                    "tripDateTime": "2025-07-04T04:18" 
                } 
            }
            const result = await getPOIsAlongPath( getPOIs.startPoint, getPOIs.endPoint, getPOIs.userPreferences );

            expect(result.length).equal(0);
        });
    });
});