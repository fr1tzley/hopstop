import { FaArrowRight } from "react-icons/fa";
import Navbar from "../components/Navbar";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import AddressField from "../components/AddressField";
import React from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  changeEndDestination,
  changeStartDestination,
} from "../stores/slices/DestinationSlice";
import { updateRoute } from "../stores/slices/RouteSlice";
import { categoriesToPlaceTypes } from "../backend/utils/utils";
import { PlaceCategories } from "../backend/utils/models";
import { RootState } from "../stores/Store";
import { changeUserPreference } from "../stores/slices/UserPreferenceSlice";
import loadingGif from "../assets/loading.gif";
import { setRouteName } from "../stores/slices/RouteNameSlice";
import { setRouteId } from "../stores/slices/RouteIdSlice";
import { toast } from "react-toastify";
import { dateToTimePreference } from "../utils/dateToTimePreference";

const Home = () => {
  const navigate = useNavigate();

  const preferences = useSelector((state: RootState) => {
    return state.preferences;
  });

  // State for user preferences
  const [detourRadius, setDetourRadius] = useState(preferences.detour); // should formally decide on default states and put them in here?
  const [budget, setBudget] = useState(preferences.budget);
  const [poiCategories, setPoiCategories] = useState(preferences.types);
  const [numStops, setNumStops] = useState(preferences.stopNumber);
  const [tripDateTime, setTripDateTime] = useState(preferences.time);

  const destination = useSelector((state: RootState) => {
    return state.destination;
  });

  // State for addresses and coords
  const [fromAddress, setFromAddress] = useState(destination.startDest);
  const [fromCoords, setFromCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(destination.startCoord);

  const [toAddress, setToAddress] = useState(destination.endDest);
  const [toCoords, setToCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(destination.endCoord);

  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const dispatch = useDispatch();

  const categoryOptions = [
    { label: "Food", value: "food" },
    { label: "Tourism", value: "tourism" },
    { label: "Shopping", value: "shopping" },
    { label: "Culture", value: "culture" },
    { label: "Zoo/Aquarium", value: "zoo_aquarium" },
  ];
  const valueToLabelMap = Object.fromEntries(
    categoryOptions.map(({ label, value }) => [value, label])
  );

  const handleSubmit = async (event: React.MouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget;
    button.disabled = true;
    setLoading(true);

    if (!fromAddress.trim() || !toAddress.trim()) {
      button.disabled = false;
      toast.error("Please enter both start and end addresses.");
      setLoading(false);
      return;
    }

    if (!fromCoords || !toCoords) {
      button.disabled = false;
      toast.error(
        "Please select valid addresses from the autocomplete dropdown."
      );
      setLoading(false);
      return;
    }

    if (poiCategories.length == 0) {
      button.disabled = false;
      toast.error("Please select some POI types");
      setLoading(false);
      return;
    }

    if (detourRadius <= 0 || (detourRadius as unknown as String) == "") {
      button.disabled = false;
      toast.error("Please input a valid detour radius");
      setLoading(false);
      return;
    }

    try {
      // POST request to backend route API
      const categories = poiCategories
        .map(
          (cat) =>
            PlaceCategories[cat.toUpperCase() as keyof typeof PlaceCategories]
        )
        .filter(Boolean);
      console.log(categories, poiCategories);
      const poiTypes = categoriesToPlaceTypes(categories);
      const timePreference = dateToTimePreference(tripDateTime);
      const response = await fetch("http://localhost:3000/api/routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startPoint: fromCoords,
          endPoint: toCoords,
          userPreferences: {
            detourRadius,
            budget,
            poiTypes,
            numStops,
            tripDateTime,
            timePreference
          },
        }),
      });

      if (!response.ok) {
        button.disabled = false;
        throw new Error("Failed to fetch route");
      }

      const routeData = await response.json();
      console.log(routeData);

      // Add start and end destination to redux store
      dispatch(
        changeStartDestination({
          startDest: fromAddress,
          coordinate: fromCoords,
        })
      );
      dispatch(
        changeEndDestination({
          endDest: toAddress,
          coordinate: toCoords,
        })
      );
      // Add route data to redux store
      dispatch(updateRoute(routeData.results));
      dispatch(setRouteId(""));
      dispatch(setRouteName(""));
      // Add user references to redux store
      dispatch(
        changeUserPreference({
          detour: detourRadius,
          budget: budget,
          types: poiCategories,
          time: tripDateTime,
          timePreference: timePreference,
          stopNumber: numStops,
        })
      );

      // Navigate to results page and pass route data + addresses
      navigate("/results");
    } catch (error) {
      button.disabled = false;
      console.error("Error fetching route:", error);
      toast.error("Sorry, something went wrong fetching the route.");
    } finally {
      setLoading(false);
    }
  };

  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    } else {
      document.removeEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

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
      <div className="home">
        <div className="big-text">
          <h1>Where would you like to go?</h1>
        </div>
        <h2>Plan your next road trip with us!</h2>
        <div className="frosted">
          <div className="inputs">
            <div className="user-preferences">
              <div className="detour">
                <label htmlFor="detourRadius">Detour Radius (km)</label>
                <input
                  type="number"
                  id="detourRadius"
                  max={200}
                  value={detourRadius}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "") {
                      setDetourRadius(0);
                      return;
                    }
                    const cappedValue = Math.min(Math.max(Number(val), 0), 200);
                    setDetourRadius(cappedValue);
                  }}
                />
              </div>
              <div className="budget">
                <label htmlFor="budget">Budget</label>
                <select
                  id="budget"
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                >
                  <option value={1}>$ (Low)</option>
                  <option value={2}>$$ (Medium)</option>
                  <option value={3}>$$$ (High)</option>
                </select>
              </div>
              <div
                className="poiCategory"
                style={{ position: "relative", width: "150px" }}
              >
                <label htmlFor="poiCategory">POI Types</label>
                <div
                  ref={containerRef}
                  className="dropdown-check-list"
                  tabIndex={100}
                >
                  <span
                    className="anchor"
                    onClick={() => setOpen(!open)}
                    style={{
                      padding: "5px",
                      cursor: "pointer",
                      borderBottom: "2px solid #138869",
                      display: "block",
                    }}
                  >
                    {poiCategories.length === 0
                      ? "Select Types"
                      : poiCategories.length === 1
                      ? valueToLabelMap[poiCategories[0]]
                      : `${valueToLabelMap[poiCategories[0]]} +${
                          poiCategories.length - 1
                        }`}
                  </span>
                  {open && (
                    <ul
                      className="items frosted"
                      style={{
                        listStyle: "none",
                        margin: 0,
                        padding: "0.5em",
                        border: "1px solid #fff",
                        borderTop: "none",
                        maxHeight: "120px",
                        overflowY: "auto",
                        position: "absolute",
                        borderRadius: "0px",
                        width: "100%",
                        zIndex: 100,
                      }}
                    >
                      {[
                        { label: "Food", value: "food" },
                        { label: "Tourism", value: "tourism" },
                        { label: "Shopping", value: "shopping" },
                        { label: "Culture", value: "culture" },
                        { label: "Zoo/Aquarium", value: "zoo_aquarium" },
                      ].map((cat) => (
                        <li key={cat.value}>
                          <label>
                            <input
                              type="checkbox"
                              checked={poiCategories.includes(
                                cat.value as PlaceCategories
                              )}
                              onChange={() => {
                                setPoiCategories((prev) =>
                                  prev.includes(cat.value as PlaceCategories)
                                    ? prev.filter((v) => v !== cat.value)
                                    : [...prev, cat.value as PlaceCategories]
                                );
                              }}
                            />{" "}
                            {cat.label}
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <div className="date">
                <label htmlFor="tripDateTime">Trip Start Date & Time</label>
                <input
                  type="datetime-local"
                  id="tripDateTime"
                  value={tripDateTime}
                  onChange={(e) => setTripDateTime(e.target.value)}
                />
              </div>

              <div className="stops">
                <label htmlFor="stops">Number of Stops</label>
                <input
                  type="number"
                  id="stops"
                  min={1}
                  max={10}
                  value={numStops}
                  onChange={(e) => {
                    const stopsVal = e.target.value;
                    if (stopsVal === "") {
                      setNumStops(3);
                      return;
                    }
                    const cappedStops = Math.min(
                      Math.max(Number(stopsVal), 0),
                      10
                    );
                    setNumStops(Number(cappedStops));
                  }}
                />
              </div>
            </div>

            <div className="location-inputs">
              <div className="text-input">
                <p>From</p>
                <AddressField
                  address={fromAddress}
                  setAddress={setFromAddress}
                  coords={fromCoords}
                  setCoords={setFromCoords}
                />
              </div>
              <div className="text-input">
                <p>To</p>
                <AddressField
                  address={toAddress}
                  setAddress={setToAddress}
                  coords={toCoords}
                  setCoords={setToCoords}
                />
              </div>
              <button className="submit" onClick={handleSubmit}>
                <FaArrowRight />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
