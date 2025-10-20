import {Point} from "../utils/models.js";


const startLat = 49.08528726500607;
const startLon = -123.04988422066302;

const endLat = 47.624244971436084
const endLon = -122.34913089356137

const startPoint: Point = {
  latitude: startLat,
  longitude: startLon
}

const endPoint: Point = {
  latitude: endLat,
  longitude: endLon
}

const EARTH_RADIUS_KM = 6371; 


function toRadians(degrees: number) {
  return degrees * Math.PI / 180;
};
 
function toDegrees(radians: number) {
  return radians * 180 / Math.PI;
}

/*
Function to calculate the Haversine distance between two points. 
Haversine distance is the distance between two points on a sphere.
In KM
*/
export function calculateHaversineDistance(
  startPoint: Point,
  endPoint: Point,
) {
  let startLat = toRadians(startPoint.latitude);
  let startLon = toRadians(startPoint.longitude);

  let endLat = toRadians(endPoint.latitude);
  let endLon = toRadians(endPoint.longitude);

  let deltaLat = endLat - startLat;
  let deltaLon = endLon - startLon;

  const a = Math.sin(deltaLat / 2) * Math.sin(deltaLat/2) + Math.cos(startLat) * Math.cos(endLat) * Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const d = EARTH_RADIUS_KM * c
  return d;
}

/*
Function to calculate the cross-track distance between a given POI and the ideal path formed by a start and end point.
Necessary to score the fitness of a POI.
*/
export function calculateCrossTrackDistance(
  startPoint: Point,
  endPoint: Point,
  poi: Point
): number {
  const startLat = toRadians(startPoint.latitude);
  const startLon = toRadians(startPoint.longitude);
  const poiLat = toRadians(poi.latitude);
  const poiLon = toRadians(poi.longitude);


  const bearingStartEnd = calculateBearing(startPoint, endPoint, false)
  const bearingStartPoi = calculateBearing(startPoint, poi, false)

  const deltaLat = poiLat - startLat
  const deltaLon = poiLon - startLon
  const aStartPoi = 2 * Math.asin(Math.sqrt(
    Math.sin(deltaLat / 2) ** 2 + 
    Math.cos(startLat) * Math.cos(poiLat) * Math.sin(deltaLon / 2) ** 2
  ))

  const crossTrackDistance = Math.asin(Math.sin(aStartPoi) * Math.sin(bearingStartPoi - bearingStartEnd))
  return Math.abs(crossTrackDistance * EARTH_RADIUS_KM)
}

export function calculateMinimumDetourDistance(
  startPoint: Point,
  endPoint: Point,
  poi: Point
): number {
  const distStartEnd = calculateHaversineDistance(startPoint, endPoint)
  const distStartPoi = calculateHaversineDistance(startPoint, poi)
  const distPoiEnd = calculateHaversineDistance(poi, endPoint)

  if (distStartPoi + distPoiEnd <= distStartEnd + 0.1) {
    return calculateCrossTrackDistance(startPoint, endPoint, poi)
  }

  return Math.min(distStartPoi, distPoiEnd);
}

export function calculateBearing(
  startPoint: Point,
  endPoint: Point,
  returnAsDegrees: boolean = true
): number {
    let startLat = toRadians(startPoint.latitude);
    let startLon = toRadians(startPoint.longitude);

    let endLat = toRadians(endPoint.latitude);
    let endLon = toRadians(endPoint.longitude);


    let x = Math.sin(endLon - startLon) * Math.cos(endLat);
    let y = Math.cos(startLat) * Math.sin(endLat) - Math.sin(startLat) * Math.cos(endLat) * Math.cos(endLon- startLon);

    let bearing = Math.atan2(x,y);
    if (returnAsDegrees) {  
      bearing = toDegrees(bearing);
      return (bearing + 360) % 360;
    } else {
      return bearing
    }
     
}

export function calculateMidpoint(startPoint: Point, endPoint:Point){
  const bearing = calculateBearing(startPoint, endPoint)

  
}


export function calculatePointAlongPath(startPoint: Point, bearing: number, distance: number): Point {
  let startLat = toRadians(startPoint.latitude);
  let startLon = toRadians(startPoint.longitude);
  let bearingRad = toRadians(bearing); 

  let sigma = distance / EARTH_RADIUS_KM;

  let midpointLat = Math.asin(
    Math.sin(startLat) * Math.cos(sigma) +
    Math.cos(startLat) * Math.sin(sigma) * Math.cos(bearingRad)
  );

  let midpointLon = startLon + Math.atan2(
    Math.sin(bearingRad) * Math.sin(sigma) * Math.cos(startLat),
    Math.cos(sigma) - Math.sin(startLat) * Math.sin(midpointLat)
  );

  return {
    latitude: toDegrees(midpointLat),
    longitude: toDegrees(midpointLon)
  };
}

export function getNextPoint(
  startPoint: Point,
  endPoint: Point,
  distance: number=50
): Point {
  const haversine = calculateHaversineDistance(startPoint, endPoint);
  if (haversine === 0) {
    return startPoint;
  }
  distance = Math.min(distance, haversine / 2);

  const bearing = calculateBearing(startPoint, endPoint);
  const nextPoint = calculatePointAlongPath(
    startPoint, bearing, distance
  );
  return nextPoint;
}