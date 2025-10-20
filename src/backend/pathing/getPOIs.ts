import * as Places from '@googlemaps/places';
import Place from '@googlemaps/places';
import { PlaceType, Point, UserPreferences, IPlace, priceMap } from "../utils/models";
import * as dotenv from 'dotenv';
import { calculateBearing, calculateCrossTrackDistance, calculateHaversineDistance, calculatePointAlongPath } from './geoUtils';
import { use } from 'chai';
import { calculateClusteringPenalty, scorePlaceTypeRanked, scorePlaceTypeUnranked, scoreTimeOverlap, getMaxScoringPOI } from '../utils/scoringUtils';
import { start } from 'repl';
dotenv.config();
const PlacesClient = Places.v1.PlacesClient;
const placesClient = new PlacesClient({
    apiKey: process.env.GMAPS_API_KEY
});

export const DEFAULT_DETOUR_DISTANCE = 50;

const DEFAULT_FIELD_MASK =  [
                            "places.displayName", 
                            "places.id", 
                            "places.location", 
                            "places.types", 
                            "places.priceLevel", 
                            "places.regularOpeningHours",
                            "places.rating",
                            "places.userRatingCount",
                            "places.formattedAddress",
                            "places.shortFormattedAddress",
                            "places.primaryType",
                            "places.editorialSummary",
                            "places.generativeSummary",
                            "places.googleMapsUri"
                        ]

const EXCLUDED_TYPES = ["fast_food_restaurant", "food_court", "inn", "hotel", "motel", "auto_parts_store", 
    "food_store", "grocery_store", "supermarket", "warehouse_store", "wholesaler", 
    "convenience_store", "department_store", "hardware_store", "bicycle_store", "butcher_shop", "cell_phone_store", 
    "furniture_store", "liquor_store", "shoe_store", "sporting_goods_store", "airport", "airstrip", "bus_station", 
    "bus_stop", "ferry_terminal", "subway_station", "taxi_stand", "train_station", "transit_station", 
    "truck_stop", "cemetery", "funeral_home", "government_office", "park_and_ride", "parking", "courier_service",
    "storage", "gas_station"]

function POIToPoint(
    poi: IPlace
): Point {
    return (poi.location?.latitude && poi.location?.latitude ? 
    {latitude: poi.location?.latitude as number, longitude: poi.location?.longitude as number} :
    {latitude: (poi as any).location?.lat as number, longitude: (poi as any).location?.lng as number})
}

export async function getPOIFromID(
    id: string
) {
    const request: Places.protos.google.maps.places.v1.IGetPlaceRequest = {
        name: `places/${id}`,
    }
    try {
        const placesClientResponse = await placesClient.getPlace(request, 
            {
                otherArgs: {
                    headers: {
                        "X-Goog-FieldMask": 
                        DEFAULT_FIELD_MASK.map(
                            (s) => {return s.replace("places.","")}
                        )
                    },
                },
            });

    if (placesClientResponse[0]) {
        const newPlace = placesClientResponse[0];   
        console.log("New place is:")
        console.log(newPlace)
        
        return newPlace;
      } else {
        console.log(placesClientResponse)
        throw new Error("Failed to fetch new POI")
      }
    } catch (error) {
        console.log("Failed to fetch new POI")
        console.log("Error is", error)
        return null
    }
    
    
}
export function sortByDistanceFromPoint(
    startPoint: Point,
    POIs: IPlace[]
) {
     POIs.sort(
        (a,b) => {
            const aDist = calculateHaversineDistance(startPoint, POIToPoint(a));
            const bDist = calculateHaversineDistance(startPoint, POIToPoint(b));
            if (aDist <= bDist) {
                return -1
            } else{
                return 1
            }
        }
    )
    return POIs;
}
export async function getPOIFromCoordsAndAddress(
    POICoords: Point,
    POIAddress: string,
) {
    const request: Places.protos.google.maps.places.v1.ISearchTextRequest = {
        textQuery: POIAddress,
        locationBias: { 
        rectangle: {high: {
          latitude: POICoords.latitude + 0.1, 
          longitude: POICoords.longitude + 0.1
        },
        low: {
          latitude: POICoords.latitude - 0.1, 
          longitude: POICoords.longitude - 0.1
        },}
          } ,
        languageCode: "en-US",
        rankPreference: 2,
        maxResultCount: 8, 
        minRating: 1,
        regionCode: "us",
    };

    const placesClientResponse = await placesClient.searchText(request, 
       {
                otherArgs: {
                    headers: {
                        "X-Goog-FieldMask": 
                        DEFAULT_FIELD_MASK
                    },
                },
            }
    )

    if (placesClientResponse[0].places && placesClientResponse[0].places.length > 0) {
        const newPlace = placesClientResponse[0].places[0];   
        return newPlace;
      } else {
        console.log(placesClientResponse)
        console.log("Failed to fetch new POI")
        throw new Error("Failed to fetch new POI")
      }
}
export async function getNearbyPOI(
    scanPoint: Point, 
    userPref: UserPreferences, 
    scanStart: Point, 
    scanEnd: Point,
    POIsSoFar: IPlace[]): Promise<IPlace | null> {
    const allResults = [];

    //included

    const request: Places.protos.google.maps.places.v1.ISearchNearbyRequest = {
        includedTypes: userPref.poiTypes,
        excludedTypes: EXCLUDED_TYPES,
        locationRestriction: {
            circle: {
                center: {
                    latitude: scanPoint.latitude,
                    longitude: scanPoint.longitude,
                },
                radius: userPref.detourDistance? userPref.detourDistance * 1000 : 50000, // multiply to convert kilometers to meters
            },
        },
        languageCode: "en-US",
        
    };

    try {
        const response = await placesClient.searchNearby(request, 
            {
                otherArgs: {
                    headers: {
                        "X-Goog-FieldMask": 
                        DEFAULT_FIELD_MASK
                    },
                },
            });
        const responseJSON: Places.protos.google.maps.places.v1.ISearchNearbyResponse = response[0];
        if ( responseJSON.places && responseJSON.places.length > 0 ) {
            allResults.push(...responseJSON.places);
            console.log(`Found ${responseJSON.places.length} results for types: ${[userPref.poiTypes]}`);
        }
    } catch (error) {
        console.error(`Error fetching places for types ${userPref.poiTypes}:`, error);
    }

    const uniqueResults = allResults.filter((place, index, self) => 
        index === self.findIndex(p => p.id === place.id)
    );

    const allowedTypes = new Set<string>(Object.values(PlaceType));

    const filteredResults = uniqueResults.filter((place) =>
        place.types?.some((type) => allowedTypes.has(type))
    );

    const existingIDs = POIsSoFar.map(
        (p) => (p.id ? p.id : "")
    )

    const nonOverlappingResults = filteredResults.filter(
        (p) => !existingIDs.includes(p.id as string)
    )

    
    let existingPoints = POIsSoFar.map(
        (poi) => {
           return POIToPoint(poi);
        }
    )

    
    if (nonOverlappingResults.length > 0) {
        console.log(`Found ${nonOverlappingResults.length} unique, non-overlapping places total`);
        return getMaxScoringPOI(nonOverlappingResults, userPref, scanStart, scanEnd, existingPoints, scanPoint); // get POI with highest score
    } else {
        console.log("No results found for any of the specified types");
        return null;
    }
}




