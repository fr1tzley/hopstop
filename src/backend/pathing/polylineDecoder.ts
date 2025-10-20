interface PolylineDecoder {
    coordinate: number,
    nextCoordIndex: number
}

/**
 * 
 * Polyline Decoding Algorithm
 * 
 * Each latitiude/longitude is a string of characters. 
 * 
 * To identify the set of characters for the first lat/lng from the polyline, 
 * loop through from the start of the polyline until the following property is found:
 *      After converting the character from ASCII to binary (int32), substract 63, and 
 *      check that bit 5 (0x20) is 0. If true, this is the last char for this lat/lng.
 * 
 * After finding the set of characters:
 *      1. Convert character from ASCII to binary (int32)
 *      2. Substract 63
 *      3. Represent the characters as 5-bit integers (remove most significant bit)
 *      4. Concatenate them backwards
 *         10000 01000 00100 00010 00001 becomes 00001 00010 00100 01000 10000
 *      5. Represent the concatenation as int32
 *      6. Check if bit 0 is 0 or 1 (0 = positive, 1 = negative). Negate int32 if negative.
 *      7. Right shift
 *      8. Convert to decimal, divide by 1e5
 * 
 */

// Decodes the next change in latitude and longitude with respect to the previously decoded point
// First set of coordinates in the polyline is the start point.
export function polylineDecodeNext( polyline: string, index: number ) {
    let coords = {
        latitude: 0,
        longitude: 0
    };

    // Get latitude
    let result = polylineDecodeAxis( polyline, index );
    coords.latitude = result.coordinate;
    index = result.nextCoordIndex

    // Get longitude
    result = polylineDecodeAxis( polyline, index );
    coords.longitude = result.coordinate;

    return {
        coordinates: coords,
        nextIndex: result.nextCoordIndex,
    };
}

// Decodes change in latitude or longitude
function polylineDecodeAxis( polyline: string, index: number ) {
    let polylineLen = polyline.length;
    let isLastChar = false;
    let coordPieces = [];

    // while loop, check each value, push to array the integers (integers are now backwards)
    while( index < polylineLen && !isLastChar ) {
        // Step 1
        let charNum = polyline[ index ].charCodeAt( 0 );
        // Step 2
        charNum -= 63

        isLastChar = ( charNum & 0x20 ) !== 0x20;
        coordPieces.push( charNum );
        index++;
    }

    if ( !isLastChar ) {
        throw Error('Incomplete polyline');
    }

    let coord = polylineAssembleCoordPieces( coordPieces );

    let result = {
        coordinate: coord,
        nextCoordIndex: index
    }

    return result;
}

// Take array of 6-bit integers and concatenate them to return change in latitude or longitude
function polylineAssembleCoordPieces( coordPieces: number[] ) {
    let num = 0;
    // Step 3, 4, and 5
    for ( let i = coordPieces.length - 1; i >= 0; i-- ) {
        num = num << 5;
        num = num | ( coordPieces[i] & 0x1f );
    }

    // Step 6
    let isNegative = num & 0x1;
    if ( isNegative ) {
        num = ~num;
    }

    // Step 7
    num = num >> 1;

    // Step 8
    return num / 100000;
}

function testPolyline( polyline: string ) {
    let i = 0;
    let coordArray = [];
    while(i < polyline.length) {
        let result = polylineDecodeNext(polyline, i);
        coordArray.push( result.coordinates );
        i = result.nextIndex;
    }
}
//testPolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@');