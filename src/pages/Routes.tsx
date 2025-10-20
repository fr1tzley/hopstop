import React, { useEffect, useState } from "react";
import Navbar from "../components/Navbar";
import RouteCard from "../components/RouteCard";
import User from "../backend/database/models/Users";
import { useSelector } from "react-redux";
import { RootState } from "../stores/Store";
import { useNavigate } from "react-router-dom";
import { interceptor } from "../utils/fetchInterceptor";
import { FaChevronLeft, FaChevronRight, FaSearch } from "react-icons/fa";
import { toast } from "react-toastify";
import { sanitizeSearchInput, sanitizeForUrl } from "../utils/inputSanitizer";
import loadingGif from "../assets/loading.gif";


interface Route {
  startDest: string;
  endDest: string;
  numStops: number;
  budget: string;
  detour: number;
  date: string;
}

export const Routes = () => {
  const navigate = useNavigate();

  const user = useSelector((state: RootState) => {
    return state.user.activeAccount;
  });

  const [likedRoutes, setLikedRoutes] = useState([]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [totalRoutes, setTotalRoutes] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const ROUTES_PER_PAGE = 5;

  const getRoutes = async (userId: string, offset: number = 0, limit: number = ROUTES_PER_PAGE) => {
    setLoading(true);
    const res = await interceptor.updatedFetch(`/api/user/routes?offset=${offset}&limit=${limit}`, {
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
      throw new Error(data.error || "Failed to get routes");
    }

    setLikedRoutes(data.savedRoutesDetails);
    setTotalRoutes(data.totalCount || 0);
    setHasMore(data.savedRoutesDetails.length === limit);
    setLoading(false);
  };
  useEffect(() => {
    const fetchLikedRoutes = async () => {
      /* if (!user.id) {
        navigate("/login");
        return;
      } */
      try {
        await getRoutes(user.id, page * ROUTES_PER_PAGE, ROUTES_PER_PAGE);
      } catch (error: any) {
        console.error("Error getting routes:", error);
        toast.error(error);
      }
    };

    fetchLikedRoutes();
  }, []);

  const handleRemoveRoute = async (userId: string, routeId: string) => {
    setLoading(true);
    try {
      const res = await interceptor.updatedFetch(
        `/api/user/routes/delete/${routeId}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
        }
      );

      if (!res.ok) {
        if (res.status == 401) {
          navigate("/login");
          toast.error("Unauthorized");
          return;
        }
        throw new Error("Oopsie");
      }
      
      
      setLikedRoutes(
        likedRoutes.filter(
          (route) => {
            return (route as any)?._id !== routeId
          }
         )
      )
      setTotalRoutes(prev => prev - 1);
      if (likedRoutes.length === 1 && page > 0) {
          const newPageVal = page - 1
          setPage(newPageVal);
          await getRoutes(userId, newPageVal * ROUTES_PER_PAGE)
      }
      toast.success("Route deleted successfully!");
    } catch (error: any) {
      toast.error(error);
    } finally {
      setLoading(false);
    }
  };
  function getBudgetLabel(budget?: number): string {
    switch (budget) {
      case 1:
        return "$ (Low)";
      case 2:
        return "$$ (Medium)";
      default:
        return "$$$ (High)";
    }
  }

  const handleSearch = async (offset: number = 0, limit: number = ROUTES_PER_PAGE) => {
    try {
      setLoading(true);
      if (query === "") {
        getRoutes(user.id, offset, limit);
      } else {
        const searchTerm = sanitizeForUrl(query);
        const res = await interceptor.updatedFetch(
          `/api/routes/search?searchTerm=${searchTerm}&offset=${offset}&limit=${limit}`,
          {
            method: "GET",
            headers: { "Content-Type": "application/json" },
          }
        );

        if (!res.ok) {
          throw new Error("Oopsie");
        }

        const data = await res.json();
        setLikedRoutes(data.searchResults);
        setTotalRoutes(data.totalCount || 0);
        setHasMore(data.searchResults.length === limit);
      }
      
    } catch (error: any) {
      toast.error(error);
    } finally{
      setLoading(false);
    }
  };

  console.log(likedRoutes[0]);
  console.log(hasMore)
  console.log(page)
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
      <div className="routes">
        <div className="big-text">Your Saved Trips</div>
        <div className="input-field-component">
          <div style={{ width: "100%" }}>
            <p>Search</p>
            <div className="inputs">
              <input
                type="text"
                placeholder="Search through your saved routes"
                value={query}
                onChange={(e) => setQuery(sanitizeSearchInput(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setPage(0);
                    handleSearch(0, ROUTES_PER_PAGE);
                  } else if (e.key === 'Escape') {
                    setQuery("");
                    setPage(0);
                    getRoutes(user.id, 0, ROUTES_PER_PAGE);
                  }
                }}
              ></input>
            </div>
          </div>
          <FaSearch
            style={{ color: "#138869", cursor: "pointer" }}
            onClick={() => {
              setPage(0);
              handleSearch(0, ROUTES_PER_PAGE);
            }}
          />
        </div>
        {likedRoutes?.map((route: any) => (
          <div key={route._id}>
            <RouteCard
              from={route.startDest}
              to={route.endDest}
              numStops={route.pois.length} // fix these for now
              budget={getBudgetLabel(route.userPreferences?.budget ?? 2)}
              totalDistance={route.routeData.totalDistance}
              totalDuration={route.routeData.totalDuration}
              date={
                route.userPreferences?.time
                  ? new Date(route.userPreferences.time).toLocaleDateString()
                  : "N/A"
              }
              name={route.name ? route.name : "No name"}
              details={route}
              userId={user.id}
              routeId={route._id}
              onDelete={handleRemoveRoute}
            />
          </div>
        ))}
        <div className="pagination">
          <button 
            className="icon-button" 
            disabled={loading || totalRoutes <= ROUTES_PER_PAGE}
            onClick={() => {
              const totalPages = Math.ceil(totalRoutes / ROUTES_PER_PAGE);
              const newPage = page === 0 ? totalPages - 1 : page - 1;
              setPage(newPage);
              if (query === "") {
                getRoutes(user.id, newPage * ROUTES_PER_PAGE, ROUTES_PER_PAGE);
              } else {
                handleSearch(newPage * ROUTES_PER_PAGE, ROUTES_PER_PAGE);
              }
            }}
          >
            <FaChevronLeft />
          </button>
          {Math.floor(page) + 1}/{Math.ceil(totalRoutes / ROUTES_PER_PAGE) || 1}
          <button 
            className="icon-button" 
            disabled={loading || totalRoutes <= ROUTES_PER_PAGE}
            onClick={() => {
              const totalPages = Math.ceil(totalRoutes / ROUTES_PER_PAGE);
              const newPage = page + 1 >= totalPages ? 0 : page + 1;
              setPage(newPage);
              if (query === "") {
                getRoutes(user.id, newPage * ROUTES_PER_PAGE, ROUTES_PER_PAGE);
              } else {
                handleSearch(newPage * ROUTES_PER_PAGE, ROUTES_PER_PAGE);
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
