import {
  FaArrowLeft,
  FaArrowRight,
  FaClock,
  FaDownload,
  FaFileDownload,
  FaPlus,
  FaRoute,
  FaSave,
} from "react-icons/fa";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFilePen } from "@fortawesome/free-solid-svg-icons";

import Map from "../components/Map";
import Navbar from "../components/Navbar";
import POICard from "../components/POICard";
import { useLocation, useNavigate } from "react-router-dom";
import type { Key } from "react";
import * as Places from "@googlemaps/places";
import loadingGif from "../assets/loading.gif";

import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../stores/Store";
import {
  getPlaceCategory,
  mapAddressTypesToPlaceTypes,
  placeTypesToCategories,
  toPlaceType,
} from "../backend/utils/utils";
import { IPlace, Point, priceMap } from "../backend/utils/models";
import { directionsToGpx, makePrettyRoute } from "../utils/exportUtils";
import backgroundImage from "../assets/background.png";

import { updateRoute } from "../stores/slices/RouteSlice";

import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { setRouteId } from "../stores/slices/RouteIdSlice";
import { setRouteName } from "../stores/slices/RouteNameSlice";
import { Place } from "@googlemaps/google-maps-services-js";
import EnhancedAddressField from "../components/ExpandedAddressField";
import { MapRef } from "../components/Map";
import { interceptor } from "../utils/fetchInterceptor";
import { toast } from "react-toastify";
import { sanitizeSearchInput } from "../utils/inputSanitizer";

const Results = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const dest = useSelector((state: RootState) => {
    return state.destination;
  });
  const from = dest.startDest;
  const to = dest.endDest;
  const [selectedRoute, setSelectedRoute] = useState(1);

  let { route: routes } = useSelector((state: RootState) => {
    return state.route;
  });

  // Check if we're displaying a saved route (single route) or generated routes (array of 3)
  const isSavedRoute = routes && !Array.isArray(routes);
  const isGeneratedRoutes =
    routes && Array.isArray(routes) && routes.length > 0;

  const currentRouteData = isGeneratedRoutes
    ? routes[selectedRoute - 1]
    : routes;
  const route = currentRouteData?.route || currentRouteData;

  let { routeId } = useSelector((state: RootState) => {
    return state.routeId;
  });

  let { routeName } = useSelector((state: RootState) => {
    return state.routeName;
  });

  const user = useSelector((state: RootState) => {
    return state.user.activeAccount;
  });

  const userPreferences = useSelector((state: RootState) => {
    return state.preferences;
  });
  const [routeNames, setRouteNames] = useState<{ [key: number]: string }>({
    1: routeName || "",
    2: routeName || "",
    3: routeName || "",
  });

  const [routeIds, setRouteIds] = useState<{ [key: number]: string }>({
    1: routeId || "",
    2: "",
    3: "",
  });

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<{
    [key: number]: boolean;
  }>({
    1: false,
    2: false,
    3: false,
  });

  // For saved routes, use the single route data; for generated routes, use selectedRoute index
  const tempRouteName = isSavedRoute
    ? routeName || ""
    : routeNames[selectedRoute] || "";
  const currentRouteId = isSavedRoute
    ? routeId || ""
    : routeIds[selectedRoute] || "";
  const [currentHasUnsavedChanges, setCurrentHasUnsavedChanges] = useState(
    isSavedRoute ? false : hasUnsavedChanges[selectedRoute] || false
  );
  const [loading, setLoading] = useState(false);

  let pois = currentRouteData?.pois || route?.places || [];

  let normalizedPois = pois.map(
    (poi: { priceLevel: string; formattedAddress: any[] }) => {
      if (poi?.priceLevel) {
        return {
          ...poi,
          priceLevel: priceMap[poi.priceLevel as keyof typeof priceMap] ?? -1,
          formattedAddress: Array.isArray(poi?.formattedAddress)
            ? poi.formattedAddress[0]
            : poi.formattedAddress,
        };
      }
      return poi;
    }
  );

  const [selectedPoi, setSelectedPoi] = useState<string | null>(null);
  const poiRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const mapRef = useRef<MapRef>(null);
  useEffect(() => {
    if (selectedPoi && poiRefs.current[selectedPoi]) {
      poiRefs.current[selectedPoi]?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [selectedPoi]);

  const [newAddresses, setNewAddresses] = useState<{ [key: number]: string }>({
    1: "",
    2: "",
    3: "",
  });
  const [newPOIInfos, setNewPOIInfos] = useState<{
    [key: number]: IPlace | null;
  }>({
    1: null,
    2: null,
    3: null,
  });

  // For the current route context
  const currentNewAddress = isSavedRoute
    ? ""
    : newAddresses[selectedRoute] || "";
  const currentNewPOIInfo = isSavedRoute
    ? null
    : newPOIInfos[selectedRoute] || null;
  const [savedRouteNewAddress, setSavedRouteNewAddress] = useState("");
  const [savedRouteNewPOIInfo, setSavedRouteNewPOIInfo] =
    useState<IPlace | null>(null);

  const [likedPOIs, setLikedPOIs] = useState<IPlace[]>([]);

  // if user is logged in, we check for their likedPOIs
  useEffect(() => {
    if (user.id) {
      const fetchLikedPOIs = async () => {
        try {
          const res = await interceptor.updatedFetch(`/api/user/pois/liked`, {
            method: "GET",
            headers: { "Content-Type": "application/json" },
          });

          const data = await res.json();

          if (!res.ok) {
            if (res.status == 401) {
              navigate("/login");
              toast.error("Unauthorized");
              return;
            }
            throw new Error(data.error || "Failed to get POIs");
          }

          setLikedPOIs(data.likedPOIs);
        } catch (error: any) {
          console.error("Error getting POIs:", error);
          toast.error(error);
        }
      };

      fetchLikedPOIs();
    }
  }, [user.id]);

  const handleNewPOI = async (event: React.MouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget;
    button.disabled = true;
    setLoading(true);
    const activeNewAddress = isSavedRoute
      ? savedRouteNewAddress
      : currentNewAddress;
    const activeNewPOIInfo = isSavedRoute
      ? savedRouteNewPOIInfo
      : currentNewPOIInfo;

    if (!activeNewAddress.trim()) {
      button.disabled = false;
      setLoading(false);
      toast.error("Please enter an address.");
      return;
    }

    if (!activeNewPOIInfo) {
      button.disabled = false;
      setLoading(false);
      toast.error(
        "Please select a valid address from the autocomplete dropdown."
      );
      return;
    }

    const newPOIID = (activeNewPOIInfo as unknown as any)?.id ?? (activeNewPOIInfo as unknown as Place)?.place_id

    const samePOI = pois.filter(
      (p: IPlace) => {
        return p.id == newPOIID
      }
    )

    if (samePOI.length > 0){
      toast.error("That POI is already part of the route!")
      if (isSavedRoute) {
        setSavedRouteNewPOIInfo(null);
        setSavedRouteNewAddress("");
      } else {
        setNewPOIInfos(prev => ({
          ...prev,
          [selectedRoute]: null
        }));
        setNewAddresses(prev => ({
          ...prev,
          [selectedRoute]: ""
        }));
      }

      setLoading(false);
      button.disabled = false;
      return
    }

    try {
      // POST request to backend route API
      console.log(activeNewPOIInfo);
      const response = await fetch("http://localhost:3000/api/getNewRoute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startPoint: dest.startCoord,
          endPoint: dest.endCoord,
          newPOIId: (activeNewPOIInfo as unknown as Place)?.place_id,
          existingPOIs: pois,
          userPreferences: {},
        }),
      });

      if (!response.ok) {
        button.disabled = false;
        throw new Error("Failed to fetch route");
      }

      pois = [...pois, activeNewPOIInfo as unknown as IPlace];
      const routeData = await response.json();
      console.log("NEW POI ADDED");
      console.log(routeData);

      if (isGeneratedRoutes) {
        // Update only the current selected route
        const updatedRoutes = [...routes];
        updatedRoutes[selectedRoute - 1] = {
          route: routeData,
          pois: routeData.places,
        };
        dispatch(updateRoute(updatedRoutes));

        setHasUnsavedChanges((prev) => ({
          ...prev,
          [selectedRoute]: true,
        }));
      } else {
        // For saved routes, update the single route
        dispatch(updateRoute(routeData));
        setCurrentHasUnsavedChanges(true);
      }

      pois = routeData.places;
      normalizedPois = pois.map(
        (poi: { priceLevel: string; formattedAddress: any[] }) => {
          if (poi?.priceLevel) {
            return {
              ...poi,
              priceLevel:
                priceMap[poi.priceLevel as keyof typeof priceMap] ?? -1,
              formattedAddress: Array.isArray(poi?.formattedAddress)
                ? poi.formattedAddress[0]
                : poi.formattedAddress,
            };
          }
          return poi;
        }
      );
    } catch (error) {
      console.error("Error fetching route:", error);
      toast.error("Sorry, something went wrong fetching the route.");
    } finally {
      button.disabled = false;
      if (isSavedRoute) {
        setSavedRouteNewPOIInfo(null);
        setSavedRouteNewAddress("");
      } else {
        setNewPOIInfos((prev) => ({
          ...prev,
          [selectedRoute]: null,
        }));
        setNewAddresses((prev) => ({
          ...prev,
          [selectedRoute]: "",
        }));
      }
      setLoading(false);
    }
  };
  const handleRemovePOI = async (id: any) => {
    setLoading(true);
    console.log("target id", id);
    for (let poi of pois) {
      console.log(poi.id);
    }
    const test = pois.filter((p: { id: any }) => p.id !== id);
    console.log(test);
    if (pois.length <= 1) {
      toast.error("You can't have a route with 0 POIs!");
      return;
    }
    try {
      // POST request to backend route API
      const response = await fetch("http://localhost:3000/api/getNewRoute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startPoint: dest.startCoord,
          endPoint: dest.endCoord,
          existingPOIs: pois.filter((p: { id: any }) => p.id !== id),
          userPreferences: {},
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to fetch route");
      }

      const routeData = await response.json();
      console.log("POI REMOVED");
      console.log(routeData);

      if (isGeneratedRoutes) {
        // Update only the current selected route
        const updatedRoutes = [...routes];
        updatedRoutes[selectedRoute - 1] = {
          route: routeData,
          pois: routeData.places,
        };
        dispatch(updateRoute(updatedRoutes));

        setHasUnsavedChanges((prev) => ({
          ...prev,
          [selectedRoute]: true,
        }));
      } else {
        // For saved routes, update the single route
        dispatch(updateRoute(routeData));
        setCurrentHasUnsavedChanges(true);
      }

      pois = routeData.places;
      normalizedPois = pois.map(
        (poi: { priceLevel: string; formattedAddress: any[] }) => {
          if (poi?.priceLevel) {
            return {
              ...poi,
              priceLevel:
                priceMap[poi.priceLevel as keyof typeof priceMap] ?? -1,
              formattedAddress: Array.isArray(poi?.formattedAddress)
                ? poi.formattedAddress[0]
                : poi.formattedAddress,
            };
          }
          return poi;
        }
      );
    } catch (error) {
      console.error("Error fetching route:", error);
      toast.error("Sorry, something went wrong fetching the route.");
    } finally {
      setLoading(false);
    }
  };

  const handleSwapPOI = async (poi: IPlace) => {
    const scanPoint = (poi as any).originalScanPoint || poi.location;

    setLoading(true);

    try {
      const response = await fetch("http://localhost:3000/api/getNewPOI", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scanPoint: scanPoint,
          userPref: userPreferences,
          scanStart: poi.location,
          scanEnd: poi.location,
          POIsSoFar: pois,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to get new poi");
      }

      const newPOI = await response.json();
      console.log(newPOI);

      pois = pois.map((item: { id: string | null | undefined }) =>
        item.id === poi.id ? { ...newPOI, originalScanPoint: scanPoint } : item
      );

      const response2 = await fetch("http://localhost:3000/api/getNewRoute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startPoint: dest.startCoord,
          endPoint: dest.endCoord,
          existingPOIs: pois,
          userPreferences: {},
        }),
      });

      if (!response2.ok) {
        throw new Error("Failed to fetch route");
      }

      const routeData = await response2.json();
      console.log("POI Swapped");
      console.log(routeData);

      if (isGeneratedRoutes) {
        // Update only the current selected route
        const updatedRoutes = [...routes];
        updatedRoutes[selectedRoute - 1] = {
          route: routeData,
          pois: routeData.places,
        };
        dispatch(updateRoute(updatedRoutes));

        setHasUnsavedChanges((prev) => ({
          ...prev,
          [selectedRoute]: true,
        }));
      } else {
        // For saved routes, update the single route
        dispatch(updateRoute(routeData));
        setCurrentHasUnsavedChanges(true);
      }

      pois = routeData.places;
      normalizedPois = pois.map(
        (poi: { priceLevel: string; formattedAddress: any[] }) => {
          if (poi?.priceLevel) {
            return {
              ...poi,
              priceLevel:
                priceMap[poi.priceLevel as keyof typeof priceMap] ?? -1,
              formattedAddress: Array.isArray(poi?.formattedAddress)
                ? poi.formattedAddress[0]
                : poi.formattedAddress,
            };
          }
          return poi;
        }
      );
    } catch (error: any) {
      console.error("Error fetching route:", error);
      toast.error(error);
    } finally {
      setLoading(false);
    }
  };
likedPOIs
 const handleUpdateLikedPois = async (
    poiData: IPlace,
    add: Boolean
 ) => {
    if (add) {
      setLikedPOIs(
        [
          ...likedPOIs,
          poiData
        ]
      )
    } else {
      setLikedPOIs(
        likedPOIs.filter((p) => {
          p.id != poiData.id
        })
      )
    }
 }

  const handleGPXExport = async (
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    const button = event.currentTarget;
    button.disabled = true;
    setLoading(true);
    try {
      const GPXContent = directionsToGpx(route as any, pois, {
        name: routeName ? routeName : "Unnamed Route",
      });

      const textBlob = new Blob([GPXContent], { type: "text/plain" });

      const blobUrl = URL.createObjectURL(textBlob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `${tempRouteName ? tempRouteName : "unnamed route"}.gpx`;
      link.textContent = "Download Text File";
      link.click();
    } catch (error) {
      toast.error("Failed GPX export");
    } finally {
      button.disabled = false;
      setLoading(false);
    }
  };

  const handlePDFExport = async () => {
    setLoading(true);

    try {
      const mapElement = document.querySelector(".map .gm-style");
      const poiElement = document.getElementById("poi-cards-only");

      const googleMap = document.querySelector(".google-map") as any;
      //googleMap.fitBounds()

      if (!mapElement || !poiElement) {
        console.error("Map or POI element not found");
        return;
      }

      const poiButtons = document.querySelectorAll(
        ".poi-card .dropdown-trigger"
      );
      poiButtons.forEach((button) => {
        (button as HTMLElement).style.display = "none";
      });

      const googleControls = document.querySelectorAll(
        `.gm-style-mtc, .gm-style button, .gmnoprint .gm-style-mtc-bbw, .gm-control-active`
      );
      googleControls.forEach((control) => {
        (control as HTMLElement).style.display = "none";
      });

      if (mapRef.current) {
        mapRef.current.fitBoundsToRoute();
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }

      // Store original styles
      const originalMapStyles = {
        width: (mapElement as HTMLElement).style.width,
        height: (mapElement as HTMLElement).style.height,
        minWidth: (mapElement as HTMLElement).style.minWidth,
        minHeight: (mapElement as HTMLElement).style.minHeight,
      };

      const originalPoiStyles = {
        width: (poiElement as HTMLElement).style.width,
        minWidth: (poiElement as HTMLElement).style.minWidth,
      };

      // Set fixed dimensions for consistent PDF export
      (mapElement as HTMLElement).style.width = "900px";
      (mapElement as HTMLElement).style.height = "600px";
      (mapElement as HTMLElement).style.minWidth = "900px";
      (mapElement as HTMLElement).style.minHeight = "600px";

      (poiElement as HTMLElement).style.width = "800px";
      (poiElement as HTMLElement).style.minWidth = "800px";

      // Wait for elements to resize
      await new Promise((resolve) => setTimeout(resolve, 500));

      const mapCanvas = await html2canvas(mapElement as HTMLElement, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        logging: false,
        backgroundColor: "#f8f9fa",
        width: 900,
        height: 600,
      });

      const poiCanvas = await html2canvas(poiElement, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        logging: false,
        backgroundColor: "#f8f9fa",
        width: 800,
        height: poiElement.scrollHeight,
      });

      // Restore original styles
      (mapElement as HTMLElement).style.width = originalMapStyles.width;
      (mapElement as HTMLElement).style.height = originalMapStyles.height;
      (mapElement as HTMLElement).style.minWidth = originalMapStyles.minWidth;
      (mapElement as HTMLElement).style.minHeight = originalMapStyles.minHeight;

      (poiElement as HTMLElement).style.width = originalPoiStyles.width;
      (poiElement as HTMLElement).style.minWidth = originalPoiStyles.minWidth;

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      // Add background image to each page
      const addBackgroundToPage = () => {
        pdf.addImage(backgroundImage, "PNG", 0, 0, pageWidth, pageHeight);
      };

      const margin = 15;
      const pageWidth = 210;
      const pageHeight = 297;
      const maxWidth = pageWidth - margin * 2;
      const headerHeight = 35;
      const footerHeight = 20;
      const availableHeight = pageHeight - headerHeight - footerHeight;

      // Add background to first page
      addBackgroundToPage();

      pdf.setFontSize(20);
      pdf.setFont("helvetica", "bold");
      const routeTitle = `${from?.split(",")[0]} to ${to?.split(",")[0]}`;
      pdf.text(routeTitle, pageWidth / 2, 20, { align: "center" });

      pdf.setFontSize(12);
      pdf.setFont("helvetica");

      const routeDurationAndDistance = `${route?.totalDistance || "N/A"}, ${
        route?.totalDuration || "N/A"
      }`;

      pdf.text(routeDurationAndDistance, pageWidth / 2, 25, {
        align: "center",
      });

      let currentY = headerHeight;

      const mapAspectRatio = mapCanvas.width / mapCanvas.height;
      let mapWidth = maxWidth;
      let mapHeight = maxWidth / mapAspectRatio;

      const maxMapHeight = availableHeight * 0.5;
      if (mapHeight > maxMapHeight) {
        mapHeight = maxMapHeight;
        mapWidth = maxMapHeight * mapAspectRatio;
      }

      const mapImgData = mapCanvas.toDataURL("image/png", 0.8);
      pdf.addImage(mapImgData, "PNG", margin, currentY, mapWidth, mapHeight);
      currentY += mapHeight + 10;

      const poiAspectRatio = poiCanvas.width / poiCanvas.height;
      let poiWidth = maxWidth;
      let poiHeight = maxWidth / poiAspectRatio;

      const poiImgData = poiCanvas.toDataURL("image/png", 0.8);
      let remainingHeight = pageHeight - currentY - footerHeight;

      if (poiHeight <= remainingHeight) {
        pdf.addImage(poiImgData, "PNG", margin, currentY, poiWidth, poiHeight);
      } else {
        let remainingPoiHeight = poiHeight;
        let sourceY = 0;

        while (remainingPoiHeight > 0) {
          const availableSpace =
            remainingHeight > 0 ? remainingHeight : availableHeight;
          const segmentHeight = Math.min(remainingPoiHeight, availableSpace);

          // Calculate the source height in canvas pixels
          const sourceHeight = (segmentHeight / poiHeight) * poiCanvas.height;

          const tempCanvas = document.createElement("canvas");
          const tempCtx = tempCanvas.getContext("2d");
          tempCanvas.width = poiCanvas.width;
          tempCanvas.height = sourceHeight;

          if (tempCtx) {
            tempCtx.drawImage(
              poiCanvas,
              0,
              sourceY,
              poiCanvas.width,
              sourceHeight,
              0,
              0,
              tempCanvas.width,
              tempCanvas.height
            );

            const segmentImgData = tempCanvas.toDataURL("image/png", 0.8);
            pdf.addImage(
              segmentImgData,
              "PNG",
              margin,
              currentY,
              poiWidth,
              segmentHeight
            );
          }

          remainingPoiHeight -= segmentHeight;
          sourceY += sourceHeight;
          remainingHeight = 0; // Reset for subsequent pages

          if (remainingPoiHeight > 0) {
            pdf.addPage();
            addBackgroundToPage();
            currentY = headerHeight;
          }
        }
      }

      const pageCount = pdf.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        pdf.setPage(i);
        pdf.setFontSize(10);
        pdf.setFont("helvetica", "normal");
        pdf.text(
          `Generated on ${new Date().toLocaleDateString()} - Page ${i} of ${pageCount}`,
          pageWidth / 2,
          pageHeight - 10,
          { align: "center" }
        );
      }

      const pdfName = `${
        tempRouteName ? tempRouteName : "unnamed route"
      } itinerary.pdf`;

      pdf.save(`${pdfName}`);
    } catch (error) {
      console.error("Error generating PDF:", error);

      toast.error("Failed to generate PDF. Please try again.");
    } finally {
      const poiButtons = document.querySelectorAll(
        ".poi-card .dropdown-trigger"
      );
      poiButtons.forEach((button) => {
        (button as HTMLElement).style.display = "";
      });

      const googleControls = document.querySelectorAll(
        `.gm-style-mtc, .gm-style button, .gmnoprint .gm-style-mtc-bbw, .gm-control-active`
      );
      googleControls.forEach((control) => {
        (control as HTMLElement).style.display = "";
      });

      setLoading(false);
    }
  };

  const handleNameChange = (e: any) => {
    const sanitizedValue = sanitizeSearchInput(e.target.value);
    if (isSavedRoute) {
      // For saved routes, update the route name via Redux and mark as having unsaved changes
      dispatch(setRouteName(sanitizedValue));
      setCurrentHasUnsavedChanges(true);
      return;
    }
    setRouteNames((prev) => ({
      ...prev,
      [selectedRoute]: sanitizedValue,
    }));
    setHasUnsavedChanges((prev) => ({
      ...prev,
      [selectedRoute]: true,
    }));
  };

  const saveRoute = async () => {
    setLoading(true);
    const currentRouteName = isSavedRoute
      ? tempRouteName
      : routeNames[selectedRoute];
    if (currentRouteName == "") {
      toast.error("Route name can't be blank!");
      console.log("PLS");
      return;
    }
    try {
      const body = {
        startDest: dest.startDest,
        startCoord: dest.startCoord,
        endDest: dest.endDest,
        endCoord: dest.endCoord,
        pois: normalizedPois.map((poi: { id: any }) => {
          return poi.id;
        }),
        routeData: {
          routes: route.routes,
          totalDistance: route.totalDistance,
          totalDuration: route.totalDuration,
          waypoints: [],
          status: route.status,
        },
        userPreferences: userPreferences,
        name: currentRouteName,
      };
      console.log(body);
      const res = await interceptor.updatedFetch(`/api/user/routes/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      res.json().then((data) => {
        if (!res.ok) {
          if (res.status == 401) {
            navigate("/login");
            toast.error("Unauthorized");
            return;
          }
          throw new Error(data.error || "Failed to save route");
        }
        dispatch(setRouteId(data));

        if (isGeneratedRoutes) {
          setRouteIds((prev) => ({
            ...prev,
            [selectedRoute]: data,
          }));

          setHasUnsavedChanges((prev) => ({
            ...prev,
            [selectedRoute]: false,
          }));
        } else {
          setCurrentHasUnsavedChanges(false);
          dispatch(setRouteId(data));
        }

        toast.success("Route saved!");
      });
      setRouteName(routeName);
    } catch (error: any) {
      console.error("Error saving route:", error);
      toast.error(error);
    } finally {
      setLoading(false);
    }
  };

  const updateSavedRoute = async () => {
    setLoading(true);
    const currentRouteName = isSavedRoute
      ? tempRouteName
      : routeNames[selectedRoute];
    if (currentRouteName == "") {
      toast.error("Route name can't be blank!");
      setLoading(false);
      return;
    }
    try {
      const body = {
        routeId: currentRouteId,
        startDest: dest.startDest,
        startCoord: dest.startCoord,
        endDest: dest.endDest,
        endCoord: dest.endCoord,
        pois: normalizedPois.map((poi: { id: any }) => {
          return poi.id;
        }),
        routeData: {
          routes: route.routes,
          totalDistance: route.totalDistance,
          totalDuration: route.totalDuration,
          waypoints: [],
          status: route.status,
        },
        userPreferences: userPreferences,
        name: currentRouteName,
      };
      console.log(body);
      const res = await interceptor.updatedFetch(
        `/api/user/routes/route/update`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );

      if (!res.ok) {
        if (res.status == 401) {
          navigate("/login");
          toast.error("Unauthorized");
          return;
        }
        console.log(res);
        throw new Error("Failed to update route");
      }

      toast.success("Route updated!");

      if (isGeneratedRoutes) {
        setHasUnsavedChanges((prev) => ({
          ...prev,
          [selectedRoute]: false,
        }));
      } else {
        // For saved routes, reset the unsaved changes flag
        setCurrentHasUnsavedChanges(false);
      }
    } catch (error) {
      console.error("Error updating route:", error);
      toast.error(String(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="background-gradient">
      {loading && (
        <div className="loading-overlay">
          <img
            src={loadingGif} // use the copied image address
            alt="Loading..."
            width={300}
            height={300}
          />
        </div>
      )}
      <Navbar />
      <div className="results">
        <div className="map">
          {isGeneratedRoutes && (
            <div className="options">
              {[1, 2, 3].map((routeNum) => (
                <button
                  key={routeNum}
                  onClick={() => setSelectedRoute(routeNum)}
                  className={selectedRoute === routeNum ? "selected" : ""}
                  disabled={!routes[routeNum - 1]}
                >
                  Route {routeNum}
                </button>
              ))}
            </div>
          )}
          <div className="top-bar">
            <button onClick={() => navigate(-1)}>
              <FaArrowLeft />
            </button>
            <div className="big-text">
              <p>
                <strong>{from?.split(",")[0]}</strong>{" "}
                <FaArrowRight style={{ margin: "0 50px" }} />{" "}
                <strong>{to?.split(",")[0]}</strong>
              </p>
            </div>
            
          </div>
          <Map
            ref={mapRef}
            poiList={normalizedPois || []}
            route={route}
            setSelectedPoi={setSelectedPoi}
          />
          <div className="big-text" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <p>
                  <FaRoute /><strong>{route?.totalDistance ?? "N/A"}</strong>{" "}
                  <FaClock /><strong>{route?.totalDuration ?? "N/A"}</strong>{" "}

                </p>
              </div>
        </div>
        <div></div>
        <div className="poi frosted" id="pois">
          <div id="inner-pois">
            <div className="big-text">
              <strong>Itinerary</strong>
              <div>
                <button
                  className="exportButton"
                  onClick={handleGPXExport}
                  title="Download as GPX"
                >
                  <FaDownload />
                </button>
                <button
                  className="exportButton"
                  onClick={handlePDFExport}
                  title="Download as PDF"
                >
                  <FaFileDownload />
                </button>
              </div>
            </div>
            {user.id && (
              <div className="input-field-component">
                <div style={{ width: "100%" }}>
                  <p>Save Route</p>
                  <div className="inputs">
                    <input
                      type="text"
                      placeholder="Start typing your route name"
                      value={tempRouteName ? tempRouteName : ""}
                      onChange={handleNameChange}
                    ></input>
                  </div>
                </div>

                {currentRouteId !== "" ? (
                  <button
                    className="icon-button"
                    onClick={updateSavedRoute}
                    disabled={
                      isSavedRoute
                        ? !currentHasUnsavedChanges
                        : !hasUnsavedChanges[selectedRoute]
                    }
                    style={{
                      opacity: (
                        isSavedRoute
                          ? currentHasUnsavedChanges
                          : hasUnsavedChanges[selectedRoute]
                      )
                        ? 1
                        : 0.5,
                      cursor: (
                        isSavedRoute
                          ? currentHasUnsavedChanges
                          : hasUnsavedChanges[selectedRoute]
                      )
                        ? "pointer"
                        : "not-allowed",
                    }}
                  >
                    <FontAwesomeIcon icon={faFilePen} />
                  </button>
                ) : (
                  <button className="icon-button" onClick={saveRoute}>
                    <FaSave />
                  </button>
                )}
              </div>
            )}
            <div className="add-stop">
              <div className="text-input ">
                <p>Add Stop</p>
                <EnhancedAddressField
                  address={isSavedRoute ? savedRouteNewAddress : currentNewAddress}
                  setAddress={isSavedRoute ? setSavedRouteNewAddress as any : ((address: string) => {
                    setNewAddresses(prev => ({
                      ...prev,
                      [selectedRoute]: address
                    }));
                  })}
                  setNewPOIInfo={isSavedRoute ? setSavedRouteNewPOIInfo : ((poiInfo: IPlace | null) => {
                    setNewPOIInfos(prev => ({
                      ...prev,
                      [selectedRoute]: poiInfo
                    }));
                  })}
                />
              </div>
              <button onClick={handleNewPOI}>
                <FaPlus />
              </button>
            </div>

            <div id="poi-cards-only">
              {normalizedPois?.map(
                (poi: IPlace | null, index: Key | null | undefined) => (
                  <POICard
                    key={poi?.id}
                    id={poi?.id || String(index)}
                    ref={(el) => {
                      poiRefs.current[poi?.id ?? 0] = el;
                    }}
                    name={poi?.displayName?.text || "No name"}
                    rating={poi?.rating ? String(poi?.rating) : "N/A"}
                    description={
                      poi?.editorialSummary?.text ||
                      poi?.generativeSummary?.overview?.text ||
                      "This POI has no description!"
                    }
                    address={poi?.shortFormattedAddress || "None"}
                    url={poi?.googleMapsUri || ""}
                    type={
                      new Set(
                        placeTypesToCategories(
                          mapAddressTypesToPlaceTypes(poi?.types || [])
                        )
                      )
                    }
                    selected={selectedPoi === poi?.id}
                    liked={likedPOIs.some(
                      (likedPOI) =>
                        String((likedPOI as any).placeId) === String(poi?.id) || String(likedPOI.id) === String(poi?.id)
                    )}
                    removeFunc={handleRemovePOI}
                    swapFunc={handleSwapPOI}
                    updateLikedPOIsFunc={handleUpdateLikedPois}
                    poiObject={poi}
                  />
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Results;
