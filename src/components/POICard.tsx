import React, { forwardRef, useEffect, useState } from "react";
import {
  FaStar,
  FaFlag,
  FaMapMarkerAlt,
  FaHeart,
  FaTrash,
  FaDice,
} from "react-icons/fa";
import { IPlace, PlaceCategories, priceMap } from "../backend/utils/models";
import { useSelector } from "react-redux";
import { RootState } from "../stores/Store";
import { interceptor } from "../utils/fetchInterceptor";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import POIDropdown from "./POIDropdown";

type POICardProps = {
  name?: string;
  id: string;
  rating?: string;
  description?: string;
  address?: string;
  type?: Set<PlaceCategories>;
  url?: string;
  selected?: boolean;
  liked?: boolean;
  removeFunc?: Function;
  swapFunc?: Function;
  updateLikedPOIsFunc?: Function,
  poiObject?: IPlace | null;
};

const POICard = forwardRef<HTMLDivElement, POICardProps>((props, ref) => {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => {
    return state.user.activeAccount;
  });

  const {
    name,
    id,
    rating,
    description,
    address,
    url,
    type,
    selected,
    liked,
    removeFunc,
    swapFunc,
    updateLikedPOIsFunc,
    poiObject,
  } = props;

  const handleRemoveButtonClick = () => {
    removeFunc ? removeFunc(id) : null;
  };

  const handleSwapButtonClick = () => {
    swapFunc ? swapFunc(poiObject) : null;
  };

  const [isLiked, setIsLiked] = useState(liked ?? false);

  useEffect(() => {
    setIsLiked(liked ?? false);
  }, [liked]);
const handleLike = async () => {
  try {
    if (!isLiked) {
      const res = await interceptor.updatedFetch(`/api/user/pois/like`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          placeObj: poiObject,
        }),
      });

      if (!res.ok) {
        if (res.status == 401) {
          navigate("/login");
          toast.error("Unauthorized");
          return;
        }
        throw new Error("Failed to like POI");
      }
    } else {
      const res = await interceptor.updatedFetch(
        `/api/user/pois/unlike/${poiObject?.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
        }
      );

      if (!res.ok) {
        if (res.status == 401) {
          navigate("/login");
          toast.error("Unauthorized");
          return;
        }
        throw new Error("Failed to unlike POI");
      }
    }
    
     const newLikedState = !isLiked;
  
  setIsLiked(newLikedState);
  
  if (updateLikedPOIsFunc) {
    updateLikedPOIsFunc(poiObject, newLikedState); 
  }
  } catch (error: any) {
    console.error("Error with POI like/unlike:", error);
    toast.error(error.message || error);
  }
};

  return (
    <div className={`poi-card ${selected ? "selected" : ""}`} ref={ref}>
      <div className="poi-header">
        {url ? (
          <a href={url} target="_blank">
            <h2>
              <u>{name}</u>
            </h2>
          </a>
        ) : (
          <h2>{name}</h2>
        )}
        <POIDropdown
          userId={user.id}
          handleSwapButtonClick={swapFunc ? handleSwapButtonClick : undefined}
          handleLike={handleLike}
          handleRemoveButtonClick={
            removeFunc ? handleRemoveButtonClick : undefined
          }
          isLiked={isLiked}
        />
      </div>
      <div className="details">
        <p>
          <FaStar /> {rating}
        </p>
        <p>
          <FaFlag className="icon" />
          {[...(type ?? [])]
            .map((t) =>
              t
                .replace(/_/g, "/")
                .toLowerCase()
                .replace(/\b\w/g, (c) => c.toUpperCase())
            )
            .join(", ")}
        </p>
        <p>
          <FaMapMarkerAlt className="icon" />
          {address}
        </p>
        {isLiked && (
          <p>
            <FaHeart style={{ marginRight: "5px" }} />
            Liked
          </p>
        )}
      </div>
      <p>{description}</p>
    </div>
  );
});

export default POICard;
