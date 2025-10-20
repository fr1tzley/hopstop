import { OpeningHours, OpeningPeriod, Place } from "@googlemaps/google-maps-services-js";
import * as Places from '@googlemaps/places';
export type IPlace = Places.protos.google.maps.places.v1.IPlace;

export interface Point {
  latitude: number;
  longitude: number;
}

export const priceMap = {
  "PRICE_LEVEL_UNSPECIFIED": -1,
  'PRICE_LEVEL_FREE': 0,
  'PRICE_LEVEL_INEXPENSIVE': 1,
  'PRICE_LEVEL_MODERATE': 2,
  'PRICE_LEVEL_EXPENSIVE': 3,
  'PRICE_LEVEL_VERY_EXPENSIVE': 4,
};

export enum PlaceType {
  AMUSEMENT_CENTER = 'amusement_center',
  AMUSEMENT_PARK = 'amusement_park',
  AQUARIUM = 'aquarium',
  ART_GALLERY = 'art_gallery',
  ART_STUDIO = 'art_studio',
  AUDITORIUM = 'auditorium',
  BAKERY = 'bakery',
  BEACH = 'beach',
  BOOK_STORE = 'book_store',
  BOTANICAL_GARDEN = 'botanical_garden', 
  CAFE = 'cafe',
  CULTURAL_LANDMARK = 'cultural_landmark',
  FERRIS_WHEEL = 'ferris_wheel', 
  FLORIST = 'florist',
  GARDEN = 'garden',
  HIKING_AREA = 'hiking_area',
  HISTORICAL_PLACE = 'historical_place', 
  HISTROICAL_LANDMARK = 'historical_landmark',
  INTERNET_CAFE = 'internet_cafe', 
  LIBRARY = 'library',
  MARKET = 'market',
  MONUMENT = 'monument',
  MUSEUM = 'museum',
  MARINA = 'marina',
  NATIONAL_PARK = 'national_park',
  OPERA_HOUSE = 'opera_house', 
  PARK = 'park',
  PERFORMING_ARTS_THEATER = 'performing_arts_theater',
  PLANETARIUM = 'planetarium', 
  RESTAURANT = 'restaurant',
  ROLLER_COASTER = 'roller_coaster', 
  SCULPTURE = 'sculpture',
  SHOPPING_MALL = 'shopping_mall',
  STADIUM = 'stadium',
  STATE_PARK = 'state_park', 
  TOURIST_ATTRACTION = 'tourist_attraction',
  UNIVERSITY = 'university',
  VIDEO_ARCADE = 'video_arcade',
  WATER_PARK = 'water_park',
  ZOO = 'zoo'
}

export enum PlaceCategories {
  FOOD = "food",
  CULTURE = "culture",
  ZOO_AQUARIUM = "zoo_aquarium",
  SHOPPING = "shopping", 
  TOURISM = "tourism"
}

export const PlaceCategorization = {
  [PlaceCategories.FOOD]: [
    PlaceType.RESTAURANT,
    PlaceType.CAFE,
    PlaceType.BAKERY,
    PlaceType.INTERNET_CAFE
  ],
  [PlaceCategories.CULTURE]: [
    PlaceType.ART_GALLERY,
    PlaceType.ART_STUDIO,
    PlaceType.AUDITORIUM,
    PlaceType.CULTURAL_LANDMARK,
    PlaceType.MUSEUM,
    PlaceType.OPERA_HOUSE,
    PlaceType.PERFORMING_ARTS_THEATER,
    PlaceType.LIBRARY,
    PlaceType.SCULPTURE,
    PlaceType.UNIVERSITY,
    PlaceType.PLANETARIUM
  ],
  [PlaceCategories.ZOO_AQUARIUM]: [
    PlaceType.ZOO,
    PlaceType.AQUARIUM
  ],
  [PlaceCategories.SHOPPING]: [
    PlaceType.SHOPPING_MALL,
    PlaceType.BOOK_STORE,
    PlaceType.FLORIST,
    PlaceType.MARKET
  ],
  [PlaceCategories.TOURISM]: [
    PlaceType.AMUSEMENT_PARK,
    PlaceType.AMUSEMENT_CENTER,
    PlaceType.PARK,
    PlaceType.BEACH,
    PlaceType.BOTANICAL_GARDEN,
    PlaceType.FERRIS_WHEEL,
    PlaceType.GARDEN,
    PlaceType.HIKING_AREA,
    PlaceType.HISTORICAL_PLACE,
    PlaceType.HISTROICAL_LANDMARK,
    PlaceType.MONUMENT,
    PlaceType.NATIONAL_PARK,
    PlaceType.STADIUM,
    PlaceType.STATE_PARK,
    PlaceType.ROLLER_COASTER,
    PlaceType.VIDEO_ARCADE,
    PlaceType.WATER_PARK,
    PlaceType.TOURIST_ATTRACTION,
    PlaceType.MARINA
  ]
};


export interface FullRouteResult {
    routes: any[]; 
    totalDistance: string;
    totalDuration: string;
    waypoints: any[];
    places: IPlace[];
    status: string;
    pois?: (Place | null)[]; 
    poi_categories?: ((PlaceCategories | null)[] | undefined)[];
}

export enum Hour{
  Midnight = 0,
    OneAM = 1,
    TwoAM = 2,
    ThreeAM = 3,
    FourAM = 4,
    FiveAM = 5,
    SixAM = 6,
    SevenAM = 7,
    EightAM = 8,
    NineAM = 9,
    TenAM = 10,
    ElevenAM = 11,
    Noon = 12,
    OnePM = 13,
    TwoPM = 14,
    ThreePM = 15,
    FourPM = 16,
    FivePM = 17,
    SixPM = 18,
    SevenPM = 19,
    EightPM = 20,
    NinePM = 21,
    TenPM = 22,
    ElevenPM = 23
}

export interface TimePref{
  periods: OpeningPeriod[]
}

export interface TimeInterval{
  start: number,
  end: number
}

export interface UserPreferences {
  budget: number,
  detourDistance?: number,
  poiTypes?: PlaceType[],
  poiTypesRanked?: boolean,
  timePreference?: OpeningHours;
  departureTime?: Date
  numStops: number
}

export interface UserAccount {
  id: string,
  verificationUuid: string,
  name: string
} 