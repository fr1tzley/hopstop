import { Point, PlaceType, UserPreferences, IPlace, FullRouteResult } from "../utils/models";

export function fullRouteResultToJSON(route:FullRouteResult) {
    const jsonString = JSON.stringify(route)

    const blob = new Blob([jsonString], { type: "application/json"})

    
}