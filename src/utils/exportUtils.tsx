import { IPlace, Point } from "../backend/utils/models"

interface PrettyRoute {
    totalDistance: string
    totalDuration: string
    startAddress: string
    endAddress: string
    stops: any[]
}

export function makePrettyRoute(route: any) {
    const innerRoute = route.routes[0]
    const prettyRoute: PrettyRoute = {
        startAddress: innerRoute.legs ? innerRoute.legs[0].start_address : "error",
        endAddress: innerRoute.legs ? innerRoute.legs[innerRoute.legs.length - 1].end_address : "error",
        totalDistance: route.totalDistance,
        totalDuration: route.totalDuration,
        stops: []
    };

    for(let POI of route.pois) {
        prettyRoute.stops.push(
            {
                name: POI.name,
                address: POI.formatted_address,
                summary: POI.editorial_summary ? POI.editorial_summary.overview : "No description.",
                types: POI.types,
                rating: POI.rating,
            }
        )
    }

    

    return prettyRoute;
}

export function directionsToGpx(directionsResult: any, waypoints:IPlace[], options: any={}) {
    const { name = "New Route", includeWaypoints = true} = options

    if (!directionsResult || !directionsResult.routes || directionsResult.routes.length === 0) {
        throw new Error("Invalid directions result");
    }

    const route = directionsResult.routes[0]; 
    const leg = route.legs[0];
    
    let gpx = '<?xml version="1.0" encoding="UTF-8"?>\n';
    gpx += '<gpx version="1.1" creator="DirectionsToGPX" xmlns="http://www.topografix.com/GPX/1/1">\n';

    gpx += '  <metadata>\n';
    gpx += `    <name>${name}</name>\n`;
    gpx += `    <desc>Generated route with waypoints</desc>\n`;
    gpx += '  </metadata>\n';

    
    const startPt = route.legs[0].start_location;

    gpx += `  <wpt lat="${startPt.lat}" lon="${startPt.lng}">\n`;
    gpx += `    <name>Route Start</name>\n`;
    gpx += '  </wpt>\n';

    for (let i = 0; i < waypoints.length; i++) {
        
        const waypoint = waypoints[i];
        if (waypoint&& waypoint.location) {
            const lat = Math.round(Number(waypoint.location?.latitude) * 1000000) / 1000000;
            const lng = Math.round(Number(waypoint.location?.longitude) * 1000000) / 1000000;
            
            gpx += `  <wpt lat="${lat}" lon="${lng}">\n`;
            const escapedName = (waypoint.displayName?.text || 'Waypoint').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            gpx += `    <name>${escapedName}</name>\n`;
            gpx += '  </wpt>\n';
        }
         
        

    }
    const endPt = route.legs[route.legs.length - 1].end_location;

    gpx += `  <wpt lat="${endPt.lat}" lon="${endPt.lng}">\n`;
    gpx += `    <name>Route End</name>\n`;
    gpx += '  </wpt>\n';

    
    gpx += '  <trk>\n';
    gpx += `    <name>${name}</name>\n`;
    gpx += `    <desc>Main route track</desc>\n`;
    gpx += '    <trkseg>\n';
    

    const points = extractPointsFromRoute(route.overview_polyline.points)

    for (const point of points) {
        gpx += `      <trkpt lat="${point.lat}" lon="${point.lng}">\n`;
        gpx += '      </trkpt>\n';
    }
    gpx += '    </trkseg>\n';
    gpx += '  </trk>\n';

    gpx += '</gpx>';
    return gpx;
            
}

export function extractPointsFromRoute(line: String) {
    var index = 0,
    lat = 0,
    lng = 0,
    coordinates = [],
    shift = 0,
    result = 0,
    byte = null,
    latitude_change,
    longitude_change,
    factor = Math.pow(10, 5);

    while (index < line.length) {

        // Reset shift, result, and byte
        byte = null;
        shift = 0;
        result = 0;

        do {
        byte = line.charCodeAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
        } while (byte >= 0x20);

        latitude_change = ((result & 1) ? ~(result >> 1) : (result >> 1));

        shift = result = 0;

        do {
        byte = line.charCodeAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
        } while (byte >= 0x20);

        longitude_change = ((result & 1) ? ~(result >> 1) : (result >> 1));

        lat += latitude_change;
        lng += longitude_change;

        coordinates.push({"lat":lat / factor, "lng":lng / factor});
    }

    return coordinates;
}