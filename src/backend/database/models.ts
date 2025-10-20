import { PlaceCategories, Point } from "../utils/models"

export interface PlaceDatabaseData {
    placeId: string,
    formattedAddress: string,
    displayName: {
        text: string,
        languageCode: string
    },
    rating: number,
    editorialSummary: {
        text: string,
        languageCode: string
    },
    location: {
        lat: number,
        lng: number
    },
    googleMapsUri: string,
    category: PlaceCategories,
    priceLevel: any,
    generativeSummary: {
        overview: {
            text: string,
            languageCode: string
        },
        disclosureText: {
            text: string,
            languageCode: string
        },
        [x: string]: unknown
    },
    regularOpeningHours: {
        periods: [{
            open: {
                day: number,
                hour: number,
                minute: number,
                [x: string]: unknown
            },
            close: {
                day: number,
                hour: number,
                minute: number,
                [x: string]: unknown
            },
            [x: string]: unknown
        }],
        [x: string]: unknown
    },
    [x: string]: unknown
}

export function isPlaceDatabaseData( placeData: any ): placeData is PlaceDatabaseData {
    return placeData != null && typeof placeData == 'object' &&
        typeof placeData.id == 'string'
        // typeof placeData.formattedAddress == 'string' &&
        // typeof placeData.googleMapsUri == 'string' &&
        // typeof placeData.rating == 'number' &&
        // placeData.location != null && typeof placeData.location == 'object' &&
        // typeof placeData.location.lat == 'number' &&
        // typeof placeData.location.lng == 'number' &&
        // placeData.displayName != null && typeof placeData.displayName == 'object' &&
        // typeof placeData.displayName.text == 'string' &&
        // typeof placeData.displayName.languageCode == 'string' &&
        // placeData.editorialSummary != null && typeof placeData.editorialSummary == 'object' &&
        // typeof placeData.editorialSummary.text == 'string' &&
        // typeof placeData.editorialSummary.languageCode == 'string' &&
        // typeof placeData.category == 'string' &&
        // typeof placeData.priceLevel == 'number' &&
        // placeData.generativeSummary != null && typeof placeData.generativeSummary == 'object' &&
        // placeData.generativeSummary.overview != null && typeof placeData.generativeSummary.overview == 'object' &&
        // typeof placeData.generativeSummary.overview.text == 'string' &&
        // typeof placeData.generativeSummary.overview.languageCode == 'string' &&
        // placeData.generativeSummary.disclosureText != null && typeof placeData.generativeSummary.disclosureText == 'object' &&
        // typeof placeData.generativeSummary.disclosureText.text == 'string' &&
        // typeof placeData.generativeSummary.disclosureText.languageCode == 'string' &&
        // placeData.regularOpeningHours != null && typeof placeData.regularOpeningHours == 'object' &&
        // placeData.regularOpeningHours.periods != null && Array.isArray( placeData.regularOpeningHours.periods ) &&
        // arePeriods( placeData.regularOpeningHours.periods )
}

function arePeriods( periods: any ): boolean {
    let value = true;
    for ( let p of periods ) {
        value = value && p.open != null && typeof p.open == 'object' && typeof p.open.day == 'number' && typeof p.open.hour == 'number' && typeof p.open.minute == 'number';
        value = value && p.close != null && typeof p.close == 'object' && typeof p.close.day == 'number' && typeof p.close.hour == 'number' && typeof p.close.minute == 'number';
    }
    return value;
}
  
export function isPlaceDatabaseDataArray( poiArray: any ): poiArray is PlaceDatabaseData[] {
    let value = poiArray != null && Array.isArray( poiArray );
    if ( !value ) {
        return value;
    }
    for( let poi of poiArray ) {
        value = isPlaceDatabaseData( poi );
        if ( !value ) {
            return value;
        }
    }
    return value;
}
  
export function isPoint( point: any ): point is Point {
    return point != null && typeof point == 'object' &&
        typeof point.latitude == 'number' &&
        typeof point.longitude == 'number'
  }

function areWaypoints( waypoints: any ): boolean {
    let value = true;
    for ( let wp of waypoints ) {
        value = value && wp != null && typeof wp == 'object' && typeof wp.latitude == 'number' && typeof wp.longitude == 'number'
    }
    return value;
}
  
export function isFullRouteResultDatabase( route: any ): route is FullRouteResultDatabase {
    return (
        route !== null &&
        typeof route === 'object' &&
        route.routes !== null &&
        Array.isArray( route.routes ) &&
        typeof route.totalDistance === 'string' &&
        typeof route.totalDuration === 'string' &&
        typeof route.status === 'string' 
    );
}

export interface FullRouteResultDatabase {
    routes: any[],
    totalDistance: string,
    totalDuration: string,
    waypoints: any[],
    status: string,
    [x: string]: unknown
}