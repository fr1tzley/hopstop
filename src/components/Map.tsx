import {
  useCallback,
  useState,
  useEffect,
  forwardRef,
  useImperativeHandle,
} from "react";
import {
  GoogleMap,
  DirectionsService,
  DirectionsRenderer,
  Marker,
} from "@react-google-maps/api";
import { useLocation } from "react-router-dom";
import destIcon from "../assets/frogMarkerOriginal.svg";
import poiIcon from "../assets/frogMarkerBlue.svg";
import redIcon from "../assets/redFrog.svg";
import orangeIcon from "../assets/orangeFrog.svg";
import yellowIcon from "../assets/yellowFrog.svg";
import purpleIcon from "../assets/purpleFrog.svg";
import {
  FullRouteResult,
  IPlace,
  PlaceCategories,
} from "../backend/utils/models";
import React from "react";
import { useSelector } from "react-redux";
import { RootState } from "../stores/Store";
import {
  mapAddressTypesToPlaceTypes,
  placeTypesToCategories,
} from "../backend/utils/utils";

const center = {
  lat: 49.2827,
  lng: -123.1207,
};

interface MapProps {
  poiList: (IPlace | null)[];
  route: FullRouteResult;
  setSelectedPoi: (address: string) => void;
}

export interface MapRef {
  fitBoundsToRoute: () => void;
}

function formatWaypoints(waypoints: any[]) {
  const formattedWaypoints = [];

  let Location: {
    lat: number;
    lng: number;
  };

  let Waypoint: {
    location: typeof Location;
  };

  for (let wp of waypoints) {
    let location: typeof Location = {
      lat: wp.location?.latitude,
      lng: wp.location?.longitude,
    };

    let waypoint: typeof Waypoint = {
      location: location,
    };

    formattedWaypoints.push(waypoint);
  }

  return formattedWaypoints;
}

function getMarkerColour(types: string[] | null | undefined): string {
  const categories = new Set(
    placeTypesToCategories(mapAddressTypesToPlaceTypes(types || []))
  );
  if (categories && categories.size === 0) {
    // POI has unrecognized/unknown type (usually shouldn't happen)
    return poiIcon; // default to blue frog?
  } else  {
    // POI has a one or more types
    const category = categories.values().next().value;
    if (category === PlaceCategories.FOOD) {
      return redIcon; // red frog
    } else if (category === PlaceCategories.TOURISM) {
      return poiIcon; // blue frog (current colour is good)
    } else if (category === PlaceCategories.CULTURE) {
      return purpleIcon; // purple frog
    } else if (category === PlaceCategories.SHOPPING) {
      return yellowIcon; // yellow frog
    } else if (category === PlaceCategories.ZOO_AQUARIUM) {
      return orangeIcon; // orange frog
    } else {
      return poiIcon; // impossible to reach, keep as default blue frog
    }
  }
}

const Map = forwardRef<MapRef, MapProps>(
  ({ poiList, route, setSelectedPoi }, ref) => {
    const location = useLocation();

    const dest = useSelector((state: RootState) => {
      return state.destination;
    });
    const from = dest.startDest;
    const to = dest.endDest;

    const [directionsResponse, setDirectionsResponse] =
      useState<google.maps.DirectionsResult | null>(null);
    const [mapInstance, setMapInstance] = useState<google.maps.Map | null>(
      null
    );

    useEffect(() => {
      setDirectionsResponse(null);
    }, [route]);

    const directionsCallback = useCallback(
      (
        result: google.maps.DirectionsResult | null,
        status: google.maps.DirectionsStatus
      ) => {
        if (status === "OK" && result) {
          setDirectionsResponse(result);
        } else {
          console.warn("No route rendered due to status:", status);
        }
      },
      []
    );

    const onMapLoad = useCallback((map: google.maps.Map) => {
      setMapInstance(map);
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        fitBoundsToRoute: () => {
          if (mapInstance && dest.startCoord && dest.endCoord) {
            const bounds = new google.maps.LatLngBounds();

            // Add start and end points to bounds
            bounds.extend(
              new google.maps.LatLng(
                dest.startCoord.latitude,
                dest.startCoord.longitude
              )
            );
            bounds.extend(
              new google.maps.LatLng(
                dest.endCoord.latitude,
                dest.endCoord.longitude
              )
            );

            // Add all POI locations to bounds
            poiList.forEach((poi) => {
              if (poi?.location) {
                bounds.extend(
                  new google.maps.LatLng(
                    poi.location.latitude!,
                    poi.location.longitude
                  )
                );
              }
            });

            // Fit the map to show all points with some padding
            mapInstance.fitBounds(bounds, {
              top: 50,
              right: 50,
              bottom: 50,
              left: 50,
            });
          }
        },
      }),
      [mapInstance, dest.startCoord, dest.endCoord, poiList]
    );

    const shouldRenderRoute = from && to;
    const waypoints = formatWaypoints(poiList);

    return (
      <GoogleMap
        mapContainerClassName="google-map"
        center={center}
        zoom={10}
        onLoad={onMapLoad}
      >
        {shouldRenderRoute && !directionsResponse && (
          <DirectionsService
            options={{
              origin: from!,
              destination: to!,
              travelMode: google.maps.TravelMode.DRIVING,
              waypoints: waypoints,
            }}
            callback={directionsCallback}
          />
        )}

        {shouldRenderRoute && directionsResponse && (
          <>
            <DirectionsRenderer
              options={{
                directions: directionsResponse,
                suppressMarkers: true,
              }}
            />

            {(() => {
              const route = directionsResponse.routes[0];
              if (!route || route.legs.length === 0) return null;

              const firstLeg = route.legs[0];
              const lastLeg = route.legs[route.legs.length - 1];

              return (
                <>
                  <Marker
                    position={firstLeg.start_location}
                    icon={{
                      url: destIcon, // start icon (keep as green)
                      scaledSize: new window.google.maps.Size(30, 30),
                    }}
                  />
                  <Marker
                    position={lastLeg.end_location}
                    icon={{
                      url: destIcon, // end icon (keep as green)
                      scaledSize: new window.google.maps.Size(30, 30),
                    }}
                  />
                </>
              );
            })()}
          </>
        )}

        {poiList.map((poi: IPlace | null) => (
          <Marker
            key={poi?.id}
            position={{
              lat: poi?.location?.latitude || 0,
              lng: poi?.location?.longitude || 0,
            }}
            title={poi?.displayName?.text || "No title"}
            icon={{
              // you can customize POI markers here
              url: getMarkerColour(poi?.types),
              scaledSize: new window.google.maps.Size(30, 30),
            }}
            onClick={() => {
              setSelectedPoi(poi?.id || "");
            }}
          />
        ))}
      </GoogleMap>
    );
  }
);

Map.displayName = "Map";
export default Map;
