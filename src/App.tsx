import "./App.css";
import { Route, Routes } from "react-router-dom";
import Home from "./pages/Home";
import Results from "./pages/Results";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPasswordPage from "./pages/ResetPassword";
import { Routes as RoutePage } from "./pages/Routes";
import Navbar from "./components/Navbar";
import { LoadScript, type Libraries } from "@react-google-maps/api";
import frog from "./assets/frog.jpg";
import React, { useEffect } from "react";
import Pois from "./pages/Pois";
import { useDispatch } from "react-redux";
import { login, logout } from "./stores/slices/UserSlice";
import { interceptor } from "./utils/fetchInterceptor";
import { ToastContainer } from "react-toastify";
import FinishSignup from "./pages/FinishSignup";
import { PersistGate } from 'redux-persist/integration/react'

function App() {
  const libraries: Libraries = ["places"];
  const dispatch = useDispatch();

  useEffect(() => {
    // Refreshing token due to access token expiring
    const refreshToken = async () => {
      try {
        const res = await fetch(`http://localhost:3000/api/refresh_token`, {
          method: "POST",
          credentials: "include",
        });

        const data = await res.json();

        if (!res.ok) {
          console.log("Refresh without logging in");
          throw Error;
        }

        let user = {
          id: data.id,
          name: data.name,
        };

        console.log("Refresh");
        // Set access token and tell app refresh has been complete
        interceptor.setToken(data.accessToken);
        interceptor.setRefresh();
        dispatch(login(user));
      } catch (error) {
        console.error("Unauthorized token:", error);
        // Delete access token and tell app refresh has been complete
        interceptor.setToken("");
        interceptor.setRefresh();
        dispatch(logout());
      }
    };

    refreshToken();
  }, []);

  return (
    <LoadScript
    googleMapsApiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ""}    libraries={libraries}
    >
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/results" element={<Results />} />
        <Route path="/home" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/signup/:uuid" element={<FinishSignup />} />
        <Route
          path="*"
          element={
            <main className="page-not-found">
              <Navbar />
              <p>Page not found</p>
              <img alt="logo" src={frog} width="100%" />
            </main>
          }
        />
        <Route path="/routes" element={<RoutePage />} />
        <Route path="/forgot" element={<ForgotPasswordPage />} />
        <Route path="/pois" element={<Pois />} />
      </Routes>
      <ToastContainer />
    </LoadScript>
  );
}

export default App;
