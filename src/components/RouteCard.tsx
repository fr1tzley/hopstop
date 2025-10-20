import React, { MouseEventHandler } from "react";
import { useDispatch, useSelector } from "react-redux";

import {
  FaStar,
  FaFlag,
  FaMapMarkerAlt,
  FaArrowRight,
  FaMoneyBill,
  FaCalendar,
  FaRoute,
  FaCoins,
  FaMoneyBillWave,
  FaTrash,
  FaClock,
} from "react-icons/fa";
import { PlaceCategories } from "../backend/utils/models";
import { NavLink, useNavigate } from "react-router-dom";
import { type } from "os";
import {
  changeEndDestination,
  changeStartDestination,
} from "../stores/slices/DestinationSlice";
import { updateRoute } from "../stores/slices/RouteSlice";
import { setRouteId } from "../stores/slices/RouteIdSlice";
import { changeUserPreference } from "../stores/slices/UserPreferenceSlice";
import { setRouteName } from "../stores/slices/RouteNameSlice";
import { toast } from "react-toastify";

type RouteCardProps = {
  from: string;
  to: string;
  numStops: number;
  budget: string;
  totalDistance: number;
  totalDuration: string;
  date: string;
  name: string;
  userId: any;
  routeId: any;
  details: any;
  onDelete: any;
};

const RouteCard = ({
  from,
  to,
  numStops,
  budget,
  totalDistance,
  totalDuration,
  date,
  name,
  userId,
  routeId,
  details,
  onDelete,
}: RouteCardProps) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleCardClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest(".icon-button")) return;
    try {
      const res = await fetch(`http://localhost:3000/api/pois/retrieve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          poiIds: details.pois,
        }),
      });

      if (!res.ok) {
        throw new Error("Oopsie");
      }
      res.json().then((data) => {
        console.log("RETURNED POIS");
        console.log(data);

        const pois = data.pois;
        dispatch(
          changeStartDestination({
            startDest: details.startDest,
            coordinate: details.startCoord,
          })
        );
        dispatch(
          changeEndDestination({
            endDest: details.endDest,
            coordinate: details.endCoord,
          })
        );
        details.routeData.places = pois;
        dispatch(updateRoute(details.routeData));
        dispatch(setRouteId(routeId));
        dispatch(setRouteName(name));
        // navigate(`/results/${routeId}`);

        dispatch(changeUserPreference(details.userPreferences));
        console.log("User prefs update to:" + details.userPreferences);
        navigate("/results");
      });
    } catch (error: any) {
      toast.error(error);
    }
  };

  const handleDeleteClick = () => {
    onDelete(userId, routeId);
  };
  return (
    <div>
      <div className="route-card" onClick={handleCardClick}>
        <div className="header">
          <h1>
            <strong>{name}</strong>
          </h1>
          <button className="icon-button" onClick={handleDeleteClick}>
            <FaTrash />
          </button>
        </div>

        <h2>
          <strong>{from?.split(",")[0]}</strong>{" "}
          <FaArrowRight style={{ margin: "0 50px" }} />{" "}
          <strong>{to?.split(",")[0]}</strong>
        </h2>

        <div className="details">
          <p>
            <FaFlag />
            {numStops} stops
          </p>
          <p>
            <FaMoneyBillWave />
            {budget}
          </p>
          <p>
            <FaRoute />
            {totalDistance}
          </p>
          <p>
            <FaClock />
            {totalDuration}
          </p>
          <p>
            <FaCalendar />
            {date}
          </p>
        </div>
      </div>
    </div>
  );
};

export default RouteCard;
