import * as chai from 'chai'
import 'mocha';
import {
  calculateHaversineDistance,
  calculateBearing,
  getNextPoint,
  calculateCrossTrackDistance,
  calculateMinimumDetourDistance,
  calculatePointAlongPath
} from '../../../src/backend/pathing/geoUtils.js'; 
import { Point } from "../../../src/backend/utils/models.js"

const TOLERANCE = 0.00001; 
const DISTANCE_TOLERANCE_KM = 0.05;
const EARTH_RADIUS_KM = 6371; 

const expect = chai.expect;
describe('Geospatial Utilities', () => {
  const paris: Point = { latitude: 48.8566, longitude: 2.3522 }; 
  const london: Point = { latitude: 51.5074, longitude: -0.1278 }; 
   const newYork: Point = { latitude: 40.7128, longitude: -74.0060 };
  const losAngeles: Point = { latitude: 34.0522, longitude: -118.2437 };
  const chicago: Point = { latitude: 41.8781, longitude: -87.6298 };
  const miami: Point = { latitude: 25.7617, longitude: -80.1918 };
  const denver: Point = { latitude: 39.7392, longitude: -104.9903 };
  describe('getNextPoint', () => {

    it('should return a point 50km from Paris towards London', () => {
      const distanceToMove = 50;
      const newPoint = getNextPoint(paris, london, distanceToMove);

      expect(newPoint.latitude).to.not.be.closeTo(paris.latitude, TOLERANCE);
      expect(newPoint.longitude).to.not.be.closeTo(paris.longitude, TOLERANCE);

      const calculatedDistance = calculateHaversineDistance(paris, newPoint);
      expect(calculatedDistance).to.be.closeTo(distanceToMove, DISTANCE_TOLERANCE_KM);

      expect(newPoint.latitude).to.be.closeTo(49.24, 0.01); 
      expect(newPoint.longitude).to.be.closeTo(2.008, 0.01);
    });

    it('should return the start point if distance is 0', () => {
      const newPoint = getNextPoint(paris, london, 0);
      expect(newPoint.latitude).to.be.closeTo(paris.latitude, TOLERANCE);
      expect(newPoint.longitude).to.be.closeTo(paris.longitude, TOLERANCE);
    });

    it('should handle moving directly North', () => {
      const startEquator: Point = { latitude: 0, longitude: 0 };
      const endNorthPole: Point = { latitude: 90, longitude: 0 };
      const distanceToMove = 100; 
      const newPoint = getNextPoint(startEquator, endNorthPole, distanceToMove);

      expect(newPoint.latitude).to.be.closeTo(0.89932, TOLERANCE);
      expect(newPoint.longitude).to.be.closeTo(0, TOLERANCE);
      expect(calculateHaversineDistance(startEquator, newPoint)).to.be.closeTo(distanceToMove, DISTANCE_TOLERANCE_KM);
    });

    it('should handle moving directly East along the Equator', () => {
        const startEquator: Point = { latitude: 0, longitude: 0 };
        const endEast: Point = { latitude: 0, longitude: 90 }; 
        const distanceToMove = 100; 
        const newPoint = getNextPoint(startEquator, endEast, distanceToMove);

        expect(newPoint.latitude).to.be.closeTo(0, TOLERANCE);
        expect(newPoint.longitude).to.be.closeTo(0.89932, TOLERANCE);
        expect(calculateHaversineDistance(startEquator, newPoint)).to.be.closeTo(distanceToMove, DISTANCE_TOLERANCE_KM);
    });

    it('should return the start point if start and end points are the same', () => {
        const point: Point = { latitude: 10, longitude: 10 };
        const newPoint = getNextPoint(point, point, 50);
        expect(newPoint.latitude).to.be.closeTo(point.latitude, TOLERANCE);
        expect(newPoint.longitude).to.be.closeTo(point.longitude, TOLERANCE);
    });

    it('should return the start point if start and end points are the same and distance is 0', () => {
        const point: Point = { latitude: 10, longitude: 10 };
        const newPoint = getNextPoint(point, point, 0);
        expect(newPoint.latitude).to.be.closeTo(point.latitude, TOLERANCE);
        expect(newPoint.longitude).to.be.closeTo(point.longitude, TOLERANCE);
    });
  });

  describe('calculateHaversineDistance', () => {
    it('should return 0 for identical points', () => {
      const pointA: Point = { latitude: 45, longitude: 45 };
      expect(calculateHaversineDistance(pointA, pointA)).to.equal(0);
    });

    it('should calculate known distance (Paris to London)', () => {
      expect(calculateHaversineDistance(paris, london)).to.be.closeTo(343.7, 1); 
    });
  });

  describe('calculateBearing', () => {
    it('should return 0 for identical points', () => {
      const pointA: Point = { latitude: 45, longitude: 45 };
      expect(calculateBearing(pointA, pointA)).to.equal(0);
    });

    it('should calculate known bearing (Paris to London)', () => {
      expect(calculateBearing(paris, london)).to.be.closeTo(329.04, 1); 
    });
  })

  describe('calculateCrossTrackDistance', () => {
    it('should return 0 when POI is exactly on the start point', () => {
      const detourDistance = calculateCrossTrackDistance(newYork, losAngeles, newYork);
      expect(detourDistance).to.be.closeTo(0, 1);
    });

    it('should return 0 when POI is exactly on the end point', () => {
      const detourDistance = calculateCrossTrackDistance(newYork, losAngeles, losAngeles);
      expect(detourDistance).to.be.closeTo(0, 1);
    });

    it('should calculate detour for Chicago on NY-LA route', () => {
      const detourDistance = calculateCrossTrackDistance(newYork, losAngeles, chicago);
      expect(detourDistance).to.be.greaterThan(100);
      expect(detourDistance).to.be.lessThan(600);
    });

    it('should return positive values', () => {
      const detourDistance = calculateCrossTrackDistance(newYork, losAngeles, miami);
      expect(detourDistance).to.be.greaterThan(0);
    });

    it('should be consistent regardless of start/end order for perpendicular POIs', () => {
      const detour1 = calculateCrossTrackDistance(newYork, chicago, denver);
      const detour2 = calculateCrossTrackDistance(chicago, newYork, denver);
      expect(Math.abs(detour1 - detour2) / Math.max(detour1, detour2)).to.be.lessThan(0.1);
    });

    it('should handle very short routes', () => {
      const shortEnd: Point = { latitude: 40.7138, longitude: -74.0050 };
      const detourDistance = calculateCrossTrackDistance(newYork, shortEnd, chicago);
      expect(detourDistance).to.be.greaterThan(0);
      expect(detourDistance).to.be.lessThan(10000); 
    });

    it('should handle equatorial coordinates', () => {
      const equatorStart: Point = { latitude: 0, longitude: 0 };
      const equatorEnd: Point = { latitude: 0, longitude: 10 };
      const northPOI: Point = { latitude: 5, longitude: 5 };
      
      const detourDistance = calculateCrossTrackDistance(equatorStart, equatorEnd, northPOI);
      expect(detourDistance).to.be.greaterThan(0);
      expect(detourDistance).to.be.lessThan(1000);
    });
  });

  describe('calculateMinimumDetourDistance', () => {
    it('should return cross-track distance for POI close to direct path', () => {
      const closeToPath: Point = { latitude: 39.0, longitude: -100.0 };
      const detourDistance = calculateMinimumDetourDistance(newYork, losAngeles, closeToPath);
      const crossTrackDistance = calculateCrossTrackDistance(newYork, losAngeles, closeToPath);
      
      expect(detourDistance).to.be.closeTo(crossTrackDistance, 10);
    });

    it('should return minimum distance to start/end for POI far from path', () => {
      const farFromPath: Point = { latitude: 60.0, longitude: -150.0 }; 
      const detourDistance = calculateMinimumDetourDistance(newYork, losAngeles, farFromPath);
      const distToStart = calculateHaversineDistance(newYork, farFromPath);
      const distToEnd = calculateHaversineDistance(losAngeles, farFromPath);
      
      expect(detourDistance).to.be.closeTo(Math.min(distToStart, distToEnd), 1);
    });

    it('should return 0 when POI is at start point', () => {
      const detourDistance = calculateMinimumDetourDistance(newYork, losAngeles, newYork);
      expect(detourDistance).to.be.closeTo(0, 0.01);
    });

    it('should return 0 when POI is at end point', () => {
      const detourDistance = calculateMinimumDetourDistance(newYork, losAngeles, losAngeles);
      expect(detourDistance).to.be.closeTo(0, 0.01);
    });

    it('should handle very short routes', () => {
      const shortEnd: Point = { latitude: 40.7138, longitude: -74.0050 };
      const detourDistance = calculateMinimumDetourDistance(newYork, shortEnd, chicago);
      expect(detourDistance).to.be.greaterThan(0);
    });

    it('should be consistent with known geographic relationships', () => {
      const detourDistance = calculateMinimumDetourDistance(newYork, losAngeles, chicago);
      expect(detourDistance).to.be.greaterThan(100);
      expect(detourDistance).to.be.lessThan(1200);
    });
  });

  describe('calculatePointAlongPath', () => {
    const origin: Point = { latitude: 0, longitude: 0 };
    
    it('should return start point when distance is 0', () => {
      const result = calculatePointAlongPath(origin, 0, 0);
      expect(result.latitude).to.be.closeTo(0, TOLERANCE);
      expect(result.longitude).to.be.closeTo(0, TOLERANCE);
    });

    it('should move correctly along bearing 0 (North)', () => {
      const distance = 111.32;
      const result = calculatePointAlongPath(origin, 0, distance);
      expect(result.latitude).to.be.closeTo(1, 0.01);
      expect(result.longitude).to.be.closeTo(0, TOLERANCE);
    });

    it('should move correctly along bearing 90 (East)', () => {
      const distance = 111.32; 
      const result = calculatePointAlongPath(origin, 90, distance);
      expect(result.latitude).to.be.closeTo(0, TOLERANCE);
      expect(result.longitude).to.be.closeTo(1, 0.01);
    });

    it('should move correctly along bearing 180 (South)', () => {
      const distance = 111.32;
      const result = calculatePointAlongPath(origin, 180, distance);
      expect(result.latitude).to.be.closeTo(-1, 0.01);
      expect(result.longitude).to.be.closeTo(0, TOLERANCE);
    });

    it('should move correctly along bearing 270 (West)', () => {
      const distance = 111.32;
      const result = calculatePointAlongPath(origin, 270, distance);
      expect(result.latitude).to.be.closeTo(0, TOLERANCE);
      expect(result.longitude).to.be.closeTo(-1, 0.01);
    });

    it('should handle diagonal bearings correctly', () => {
      const distance = 100;
      const result = calculatePointAlongPath(origin, 45, distance); 
      expect(result.latitude).to.be.greaterThan(0);
      expect(result.longitude).to.be.greaterThan(0);
      
      const actualDistance = calculateHaversineDistance(origin, result);
      expect(actualDistance).to.be.closeTo(distance, 1);
    });

    it('should handle large distances', () => {
      const distance = 10000;
      const result = calculatePointAlongPath(origin, 0, distance);
      expect(result.latitude).to.be.greaterThan(80); 
      
      const actualDistance = calculateHaversineDistance(origin, result);
      expect(actualDistance).to.be.closeTo(distance, 50);
    });

    it('should handle bearings > 360 degrees', () => {
      const result1 = calculatePointAlongPath(origin, 45, 100);
      const result2 = calculatePointAlongPath(origin, 405, 100); 
      
      expect(result1.latitude).to.be.closeTo(result2.latitude, TOLERANCE);
      expect(result1.longitude).to.be.closeTo(result2.longitude, TOLERANCE);
    });

    it('should handle negative bearings', () => {
      const result1 = calculatePointAlongPath(origin, 270, 100);
      const result2 = calculatePointAlongPath(origin, -90, 100);
      
      expect(result1.latitude).to.be.closeTo(result2.latitude, 0.01);
      expect(result1.longitude).to.be.closeTo(result2.longitude, 0.01);
    });
  });

  describe('calculateHaversineDistance', () => {
    it('should handle antipodal points (opposite sides of Earth)', () => {
      const north: Point = { latitude: 90, longitude: 0 };
      const south: Point = { latitude: -90, longitude: 0 };
      const distance = calculateHaversineDistance(north, south);
      expect(distance).to.be.closeTo(20015, 100); 
    });

    it('should handle points across International Date Line', () => {
      const west: Point = { latitude: 0, longitude: 179 };
      const east: Point = { latitude: 0, longitude: -179 };
      const distance = calculateHaversineDistance(west, east);
      expect(distance).to.be.closeTo(222.4, 10); 
    });

    it('should handle extreme latitudes', () => {
      const nearNorthPole: Point = { latitude: 89.9, longitude: 0 };
      const nearSouthPole: Point = { latitude: -89.9, longitude: 0 };
      const distance = calculateHaversineDistance(nearNorthPole, nearSouthPole);
      expect(distance).to.be.greaterThan(19000);
    });

    it('should be symmetric', () => {
      const dist1 = calculateHaversineDistance(paris, london);
      const dist2 = calculateHaversineDistance(london, paris);
      expect(dist1).to.equal(dist2);
    });
  });

  describe('calculateBearing', () => {
    it('should handle bearing to North Pole', () => {
      const northPole: Point = { latitude: 90, longitude: 0 };
      const origin: Point = {latitude: 45, longitude: 0};
      const bearing = calculateBearing(origin, northPole);
      expect(bearing).to.be.closeTo(0, 1);
    });

    it('should handle bearing to South Pole', () => {
      const southPole: Point = { latitude: -90, longitude: 0 };
      const origin: Point = {latitude: 45, longitude: 0};
      const bearing = calculateBearing(origin, southPole);
      expect(bearing).to.be.closeTo(180, 1);
    });

    it('should handle bearing across International Date Line', () => {
      const west: Point = { latitude: 0, longitude: 179 };
      const east: Point = { latitude: 0, longitude: -179 };
      const bearing = calculateBearing(west, east);
      expect(bearing).to.be.closeTo(90, 5);
    });

    it('should return bearing in range [0, 360)', () => {
      const bearing = calculateBearing(london, paris);
      expect(bearing).to.be.at.least(0);
      expect(bearing).to.be.lessThan(360);
    });

    it('should handle bearing with returnAsDegrees=false', () => {
      const bearingRad = calculateBearing(paris, london, false);
      const bearingDeg = calculateBearing(paris, london, true);
      expect((bearingRad * 180 / Math.PI + 360) % 360).to.be.closeTo(bearingDeg, 0.1);
    });
  });

  describe('getNextPoint', () => {
    it('should not exceed halfway point when distance is large', () => {
      const veryLargeDistance = 10000;
      const result = getNextPoint(paris, london, veryLargeDistance);
      
      const distanceToResult = calculateHaversineDistance(paris, result);
      const totalDistance = calculateHaversineDistance(paris, london);
      
      expect(distanceToResult).to.be.closeTo(totalDistance / 2, 0.1);
    });

    it('should maintain correct bearing to destination', () => {
      const result = getNextPoint(paris, london, 50);
      const expectedBearing = calculateBearing(paris, london);
      const actualBearing = calculateBearing(paris, result);
      
      expect(actualBearing).to.be.closeTo(expectedBearing, 1);
    });

    it('should handle very small distances', () => {
      const smallDistance = 0.001;
      const result = getNextPoint(paris, london, smallDistance);
      
      expect(result.latitude).to.be.closeTo(paris.latitude, 0.0001);
      expect(result.longitude).to.be.closeTo(paris.longitude, 0.0001);
    });
  });

  describe('calculateCrossTrackDistance', () => {
    it('should handle POI at start point correctly', () => {
      const distance = calculateCrossTrackDistance(paris, london, paris);
      expect(distance).to.be.closeTo(0, 0.1);
    });

    it('should handle POI at end point correctly', () => {
      const distance = calculateCrossTrackDistance(paris, london, london);
      expect(distance).to.be.closeTo(0, 0.1);
    });

    it('should handle POI on the great circle path', () => {
      const midpoint = getNextPoint(paris, london, calculateHaversineDistance(paris, london) / 2);
      const distance = calculateCrossTrackDistance(paris, london, midpoint);
      expect(distance).to.be.closeTo(0, 5); 
    });

    it('should handle extreme cases with antipodal points', () => {
      const north: Point = { latitude: 90, longitude: 0 };
      const south: Point = { latitude: -90, longitude: 0 };
      const poi: Point = { latitude: 0, longitude: 90 };
      
      const distance = calculateCrossTrackDistance(north, south, poi);
      expect(distance).to.be.greaterThan(0);
      expect(distance).to.be.lessThan(EARTH_RADIUS_KM * Math.PI);
    });
  });

});