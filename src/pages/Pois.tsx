import React, { Key, useEffect, useState } from "react";
import Navbar from "../components/Navbar";
import { Place } from "@googlemaps/google-maps-services-js";
import {
  placeTypesToCategories,
  mapAddressTypesToPlaceTypes,
  getPlaceCategory,
  toPlaceType,
} from "../backend/utils/utils";
import POICard from "../components/POICard";
import { IPlace } from "../backend/utils/models";
import { useSelector } from "react-redux";
import { RootState } from "../stores/Store";
import { useNavigate } from "react-router-dom";
import { interceptor } from "../utils/fetchInterceptor";
import { FaChevronLeft, FaChevronRight, FaSearch } from "react-icons/fa";
import { toast } from "react-toastify";
import { sanitizeSearchInput, sanitizeForUrl } from "../utils/inputSanitizer";
import loadingGif from "../assets/loading.gif";



const Pois = () => {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => {
    return state.user.activeAccount;
  });

  const [likedPOIs, setLikedPOIs] = useState([]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [totalPOIs, setTotalPOIs] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const POIS_PER_PAGE = 5;

  useEffect(() => {
    const fetchLikedPOIs = async () => {
      /* if (!user.id) {
        navigate("/login");
        return;
      } */
      try {
        await getLikedPOIs(page * POIS_PER_PAGE, POIS_PER_PAGE);
      } catch (error: any) {
        console.error("Error getting POIs:", error);
        toast.error(error);
      }
    };

    fetchLikedPOIs();
  }, []);

  const getLikedPOIs = async (offset: number = 0, limit: number = POIS_PER_PAGE) => {
    setLoading(true);
    try {
      const res = await interceptor.updatedFetch(`/api/user/pois/liked?offset=${offset}&limit=${limit}`, {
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

      setLikedPOIs(data.likedPOIs || data);
      setTotalPOIs(data.totalCount || 0);
      setHasMore((data.likedPOIs || data).length === limit);
      setLoading(false);
    } catch (error: any) {
      console.error("Error getting POIs:", error);
      navigate("/login");
      toast.error(error);
      setLoading(false);
    }
  };

  const handleSearch = async (offset: number = 0, limit: number = POIS_PER_PAGE) => {
    try {
      setLoading(true);
      if (query === "") {
        getLikedPOIs(offset, limit);
      } else {
        const searchTerm = sanitizeForUrl(query);
        const res = await interceptor.updatedFetch(
          `/api/pois/search?searchTerm=${searchTerm}&offset=${offset}&limit=${limit}`,
          {
            method: "GET",
            headers: { "Content-Type": "application/json" },
          }
        );

        if (!res.ok) {
          throw new Error("Oopsie");
        }

        const data = await res.json();
        setLikedPOIs(data.searchResults);
        setTotalPOIs(data.totalCount || 0);
        setHasMore(data.searchResults.length === limit);
      }
    } catch (error: any) {
      toast.error(error);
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
      <div className="pois">
        <div className="big-text">Your Liked Points of Interest</div>
        <div className="input-field-component">
          <div style={{ width: "100%" }}>
            <p>Search</p>
            <div className="inputs">
              <input
                type="text"
                placeholder="Search through your saved POIs"
                value={query}
                onChange={(e) => setQuery(sanitizeSearchInput(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setPage(0);
                    handleSearch(0, POIS_PER_PAGE);
                  } else if (e.key === 'Escape') {
                    setQuery("");
                    setPage(0);
                    getLikedPOIs(0, POIS_PER_PAGE);
                  }
                }}
              ></input>
            </div>
          </div>
          <FaSearch
            style={{ color: "#138869", cursor: "pointer" }}
            onClick={() => {
              setPage(0);
              handleSearch(0, POIS_PER_PAGE);
            }}
          />
        </div>
        {likedPOIs?.map((poi: IPlace | null, index: Key | null | undefined) => (
          <POICard
            key={poi?.id}
            id={poi?.id || String(index)}
            name={poi?.displayName?.text || "No name"}
            rating={poi?.rating ? String(poi?.rating) : "-1"}
            description={
              poi?.editorialSummary?.text ||
              poi?.generativeSummary?.overview?.text ||
              "No description."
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
            liked={true}
            poiObject={poi}
          />
        ))}
        <div className="pagination">
          <button 
            className="icon-button" 
            disabled={loading || totalPOIs <= POIS_PER_PAGE}
            onClick={() => {
              const totalPages = Math.ceil(totalPOIs / POIS_PER_PAGE);
              const newPage = page === 0 ? totalPages - 1 : page - 1;
              setPage(newPage);
              if (query === "") {
                getLikedPOIs(newPage * POIS_PER_PAGE, POIS_PER_PAGE);
              } else {
                handleSearch(newPage * POIS_PER_PAGE, POIS_PER_PAGE);
              }
            }}
          >
            <FaChevronLeft />
          </button>
          {Math.floor(page) + 1}/{Math.ceil(totalPOIs / POIS_PER_PAGE) || 1}
          <button 
            className="icon-button" 
            disabled={loading || totalPOIs <= POIS_PER_PAGE}
            onClick={() => {
              const totalPages = Math.ceil(totalPOIs / POIS_PER_PAGE);
              const newPage = page + 1 >= totalPages ? 0 : page + 1;
              setPage(newPage);
              if (query === "") {
                getLikedPOIs(newPage * POIS_PER_PAGE, POIS_PER_PAGE);
              } else {
                handleSearch(newPage * POIS_PER_PAGE, POIS_PER_PAGE);
              }
            }}
          >
            <FaChevronRight />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Pois;
