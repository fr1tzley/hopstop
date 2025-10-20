import { Client, DirectionsRequest, TravelMode, Place, RouteLeg, Maneuver } from "@googlemaps/google-maps-services-js";
import { FullRouteResult, PlaceType, Point, UserPreferences } from "../utils/models.js";
import { calculateHaversineDistance, calculatePointAlongPath, calculateBearing } from "./geoUtils.js";
import { getNearbyPOI } from "./getPOIs.js";
import { formatDistance, formatDuration } from "../utils/utils.js"
import { polylineDecodeNext } from "./polylineDecoder.js";
import { IPlace } from "../utils/models.js";


import * as dotenv from 'dotenv';
import { start } from "repl";
dotenv.config();

const client = new Client({});
const API_KEY = String(process.env.GMAPS_API_KEY);

const startLat = 49.08528726500607;
const startLon = -123.04988422066302;

const endLat = 47.624244971436084
const endLon = -122.34913089356137

const startPoint = {
    latitude: startLat,
    longitude: startLon,
}

const endPoint = {
    latitude: endLat,
    longitude: endLon
}

const preferences: UserPreferences = {
        budget: 2,      // 2 mean "Moderate", refer to Google Place Details
        poiTypes: [PlaceType.RESTAURANT],
        numStops: 5,
        detourDistance: 50,
        departureTime: new Date()
    }


export interface RouteOptions {
    avoidHighways?: boolean;
    avoidTolls?: boolean;
    avoidFerries?: boolean;
    optimizeWaypoints?: boolean;
    departureTime?: Date;
    trafficModel?: 'best_guess' | 'pessimistic' | 'optimistic';
}

function formatPoint(point: any)  {
    return `${point.latitude},${point.longitude}`;
}

// Given a start and end point, get a coordinate based on the ratio of the distance to move and the distance between
// the start and end point
// If the distanceToMove is further than the distance between the start and end point, it returns the end point
export function getPointAlongPath(startPoint: Point, endPoint: Point, distanceToMove: number, onFerry: boolean) {
    console.log( "Running getPointAlongPath: ", startPoint, endPoint, distanceToMove );

    // Avoid possible errors with a point on water
    if ( onFerry ) {
        console.log( "Returning end point due to being on ferry: " );
        console.log( "Start of Step: ", formatPoint( startPoint ) );
        console.log( "End of Step: ", formatPoint( endPoint ) ); 
        return endPoint;
    }
    
    let bearing = calculateBearing( startPoint, endPoint );
    // distanceToMove is in meters, calculateHaversineDistance is in km
    if ( calculateHaversineDistance( startPoint, endPoint ) * 1000 < distanceToMove ) { 
        return endPoint;
    }
    // recall that distanceToMove is in meters, must convert to km
    return calculatePointAlongPath( startPoint, bearing, distanceToMove / 1000 );
}

// Function for finding the step in which we anticipate the next point to be in given a distance we are required to travel
// Returns the step and the distance travelled so far
export function getStepAlongRouteAndDistanceTravelled(routeLegs: RouteLeg[], distanceToMove: number, verbose: boolean = false) {
    console.log( "Running getStepAlongRouteAndDistanceTravelled" );

    let distSoFar = 0;

    // Loop through leg to find which leg our querying point should be located at
    for( let leg of routeLegs ) {
        if (verbose) {
            console.log( "Leg: ", leg );
            console.log( "Distance of Leg: ", leg.distance.value );
            console.log( "Distance So Far: ", distSoFar );
        }
       
        
        if ( distSoFar + leg.distance.value < distanceToMove ) {
            // Distance too short, not in correct leg
            distSoFar += leg.distance.value;
        } else {
            // Distance too long, point should lie somewhere within this leg
            // Drill down into the steps
            for ( let step of leg.steps ) {
                if (verbose) {
                    console.log( "Step: ", step );
                    console.log( "Distance of Step: ", step.distance.value );
                    console.log( "Distance So Far: ", distSoFar );
                }
                
                
                if ( distSoFar + step.distance.value < distanceToMove ) {
                    // Distance too short, not in correct leg
                    distSoFar += step.distance.value;

                } else {
                    // return the step and the distance that was travelled so far
                    return {
                        step: step,
                        distTravelled: distSoFar
                    };
                }
                
            }
        }
    }
    throw Error( "Reached bad state, distanceToMove should be less than totalDistance travelled." );
}

// Looks through polyline and returns the stretch containing the point that we want to query on as well as the remaining distance to travel
export function getPolylinePathAndDistanceRemaining(polyline: string, distanceRemaining: number, verbose: boolean = false) {
    console.log( `Running getPolylinePathAndDistanceRemaining: \nPolyline: ${ verbose ? polyline : "" }, \nDistance Remaining: ${ distanceRemaining }` );

    // Get the first point
    let decodedPolylineData = polylineDecodeNext( polyline, 0 );

    // Initialize state
    let startCoordinate = decodedPolylineData.coordinates;
    let changeInCoordinates;
    let nextCoordinate = decodedPolylineData.coordinates;
    let distanceOfPath = 0;

    // Exits loop if the distance remaining is less than the path from this mini-step decoded by the polyline OR we are at the end of the polyline
    while( distanceRemaining > distanceOfPath && decodedPolylineData.nextIndex < polyline.length ) {
        if ( verbose ) {
            console.log( decodedPolylineData.coordinates );
        }

        // Calculate new distance remaining for the next stretch of path
        distanceRemaining -= distanceOfPath;

        // The next coordinate becomes the start point
        startCoordinate = nextCoordinate;

        // Get the next point
        decodedPolylineData = polylineDecodeNext( polyline, decodedPolylineData.nextIndex );
        changeInCoordinates = decodedPolylineData.coordinates;
        nextCoordinate = {
            latitude: startCoordinate.latitude + changeInCoordinates.latitude,
            longitude: startCoordinate.longitude + changeInCoordinates.longitude
        };

        // Calculate the distance of stretch of path
        distanceOfPath = calculateHaversineDistance( startCoordinate, nextCoordinate ) * 1000; // calculateHaversineDistance is in km, turn into meters
    }

    return {
        startCoordinate,
        nextCoordinate,
        distanceRemaining
    };
}

// Returns the coordinate in which the query for POIs will be centered around
export function getPointAlongRoute(routeLegs: RouteLeg[], distanceToMove: number, verbose: boolean = false) {
    console.log( "Running getPointAlongRoute" );
    //console.log(JSON.stringify(routeLegs));

    // Loop through leg and step to get the step (small section of the route) where the coordinate we want to query on is
    // Also returns the remaining distance needed to travel in meters
    let remainingPath = getStepAlongRouteAndDistanceTravelled( routeLegs, distanceToMove, verbose );
    
    if ( verbose ) {
        console.log("Desired Step Start: ", remainingPath.step.start_location);
        console.log("Desired Step End: ", remainingPath.step.end_location);
        console.log("DistanceTravelled: ", remainingPath.step.distance);
    }

    // Get polyline used for relatively precise pathing
    let polyline = remainingPath.step.polyline.points;
    let distanceRemaining = distanceToMove - remainingPath.distTravelled;

    // Get small section of polyline where the coordinate we want to query on is
    // Also returns the remaining distance needed to travel in meters
    let result = getPolylinePathAndDistanceRemaining( polyline, distanceRemaining, verbose );
    let startCoordinate = result.startCoordinate;
    let endCoordinate = result.nextCoordinate;
    distanceRemaining = result.distanceRemaining;

    // Get exact point that we want to query from
    let calculatedPoint = getPointAlongPath( startCoordinate, endCoordinate, distanceRemaining, remainingPath.step.maneuver == Maneuver.ferry );

    if ( verbose ) {
        console.log( "Calculated Distance Travelled: ", distanceToMove - distanceRemaining + calculateHaversineDistance( startCoordinate, calculatedPoint ) * 1000 ); // calculateHaversineDistance is in km
        console.log( "Expected Distance Along Route: ", distanceToMove );
        console.log( "Calculated Point: ", calculatedPoint );
    }

    return [ calculatedPoint, startCoordinate, endCoordinate ]
}

export function calculateUsefulDistancesFromStart( totalDistance: number, minDistanceAway: number, numPOIsLeft: number ) {
    // Removing the minimum between 50km and 10% of the total distance twice.
        // This is to eliminate some distance from the start and end destinations. 
        // Avoid suggesting things too close to the two endpoints.
        let calculateUnqueryableDistance = minDistanceAway;
        let distFromStart;
        let distanceQueryable;
        if ( minDistanceAway == 0 ) {
            calculateUnqueryableDistance = Math.min(totalDistance / 10, 50000);
            distanceQueryable = totalDistance - ( calculateUnqueryableDistance * 2 );
            console.log("Minimum Distance Away from end required: ", calculateUnqueryableDistance);
            console.log("Ratio between distanceQueryable and totalDistance: ", distanceQueryable / totalDistance)
        } else {
            distanceQueryable = totalDistance - calculateUnqueryableDistance;
            console.log("Ratio between distanceQueryable and totalDistance: ", distanceQueryable / totalDistance)
        }

        // Calculate distance from start to first scanning point, using the total distance we want to query on
        // Intuition: If the # POI is 5, we expect 5 points along the route (marked in x)
        // o ----- x ----- x ----- x ----- x ----- x ----- o
        // 0       1       2       3       4       5       6
        // Given total distance, dividing it by one more than the POI would get us the distance to the first x.
        distFromStart = distanceQueryable / ( numPOIsLeft + 1 );
        if ( minDistanceAway == 0 ) {
            distFromStart += calculateUnqueryableDistance;
        }
        return {
            distFromStart: distFromStart,
            calculateUnqueryableDistance: calculateUnqueryableDistance
        }
}

// Calculates the next location along route that we use to scan for POIs
async function getNextScanPoint(startPoint: Point, endPoint: Point, numPOIsLeft: number, minDistanceAway: number = 0) {
    let nextPoint;
    
    // Start and end points
    const origin = formatPoint( startPoint );
    const destination = formatPoint( endPoint );

    console.log( `getNextScanPoint, start point: ${ origin }, end point: ${ destination }, number of POIs left: ${ numPOIsLeft }` );

    const requestParams: DirectionsRequest["params"] = {
        origin, 
        destination,
        key: API_KEY,
        optimize: false,
        mode: TravelMode.driving
    }; 

    // Get route from start to end
    const response = await client.directions({ params: requestParams });

    if ( response.data.status === "OK" && response.data.routes.length > 0 ) {
        const route = response.data.routes[0];
        const legs = route.legs;

        console.log( "Generated fastest route: ", response.data.status );

        let totalDistance = 0;

        // Calculate total distance
        route.legs.forEach( leg => {
            totalDistance += leg.distance.value; // in meters
        });

        console.log( "Total Distance: ", totalDistance ); 
        
        let result = calculateUsefulDistancesFromStart( totalDistance, minDistanceAway, numPOIsLeft);
        
        console.log("Calculated Minimum Distance Away: ", result.calculateUnqueryableDistance);
        console.log("Calculated Distance From Start: ", result.distFromStart);

        // Get the coordinate for where we intend to query from
        let [ nextPoint, startLocation, endLocation ] = getPointAlongRoute( legs, result.distFromStart, false );

        // Prints for debugging
        console.log( "Start of Polyline Strip: ", formatPoint( startLocation ) );
        console.log( "End of Polyline Strip: ", formatPoint( endLocation ) );
        console.log( "Next Point: ", formatPoint( nextPoint ) );

        return {
            nextPoint,
            startLocation,
            endLocation,
            calculateUnqueryableDistance: result.calculateUnqueryableDistance
        };
    } else {
        // TODO: Fix error
        console.error( 'Failed to get route:', response.data.status );
        console.error( 'Error message:', response.data.error_message );
        throw Error( "No valid route." );
    }
}

export async function getPOIsAlongPath(
    startPoint: Point, 
    endPoint: Point, 
    userPref: UserPreferences,
    existingPOIs: IPlace[] = []
    ) {
    let placesAlongPath: IPlace[] = []
    let numStops = userPref.numStops; 
    let minDistanceAway = 0;
    // Loop until all POIs are selected
    while ( calculateHaversineDistance(startPoint, endPoint) * 1000 > minDistanceAway && placesAlongPath.length < numStops ) {
        let results = await getNextScanPoint(startPoint, endPoint, numStops - placesAlongPath.length, minDistanceAway);
        let nextPoint = results.nextPoint;
        let scanStart = results.startLocation;
        let scanEnd = results.endLocation;
        minDistanceAway = results.calculateUnqueryableDistance;
        let nextPOI = await getNearbyPOI(nextPoint, userPref, scanStart, scanEnd, existingPOIs.concat(
            placesAlongPath.concat([
                {
                    location: {
                        latitude: startPoint.latitude,
                        longitude: startPoint.longitude
                    }
                }
            ])
        )); 
        // Check if POI exists
        if (nextPOI && nextPOI.location && nextPOI.location.latitude && nextPOI.location.longitude) {
            placesAlongPath.push(nextPOI);

            // Let remaining path start on this POI that is visited
            startPoint = {
                latitude: nextPOI.location.latitude,
                longitude: nextPOI.location.longitude
            };
        // Use the point along path for querying POIs as the start point and retry
        } else {
            startPoint = nextPoint;
        }
    }

    return placesAlongPath;
}   

export async function getFullRoute(
    startPoint: Point,
    endPoint: Point,
    places: IPlace[],
    departureTime: Date,
) {
    console.log("Starting getFullRoute")
    try {
        const waypoints = places.filter(place => place && place.location && place.location.latitude && place.location.longitude).map(place => ({
                name: place.name,
                place_id: place.id,
                types: place.types,
                latitude: place.location?.latitude,
                longitude: place.location?.longitude
            }))

        if (waypoints.length == 0) {
            throw Error("No valid waypoints.")
        }

        const origin = formatPoint(startPoint);
        const destination = formatPoint(endPoint);
        const waypointsFormatted = waypoints.map(wp => { // Format the POIs found for query
           return formatPoint(wp)
        })
        const requestParams: DirectionsRequest["params"] = {
            origin, 
            destination, 
            waypoints: waypointsFormatted,
            key: API_KEY,
            optimize: false,
            mode: TravelMode.driving,
            departure_time: departureTime 
        }

        const response = await client.directions({ params: requestParams});

        if (response.data.status === "OK" && response.data.routes.length > 0) {
            const route = response.data.routes[0];

            let totalDistance = 0;
            let totalDuration = 0;

            route.legs.forEach(leg => {
                totalDistance += leg.distance.value; // in meters
                totalDuration += leg.duration.value; // in seconds
            });

            const result: FullRouteResult = {
                routes: response.data.routes,
                totalDistance: formatDistance(totalDistance),
                totalDuration: formatDuration(totalDuration),
                waypoints: waypoints,
                places: places,
                status: response.data.status,
            };

            console.log(`Route created successfully:`);
            console.log(`- Total distance: ${result.totalDistance}`);
            console.log(`- Total duration: ${result.totalDuration}`);
            console.log(`- Waypoints: ${waypoints.length}`);
            
            return result;
        } else {
            console.error('Failed to get route:', response.data.status);
            console.error('Error message:', response.data.error_message);
            return null;
        }

    } catch (error) {
        console.error('Error creating full route:', error);
        throw error;
    }
    
}

