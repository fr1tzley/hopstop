import { NavLink, useNavigate } from "react-router-dom";
import navbarLogo from "../assets/hopstopLogo.png";
import React from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../stores/Store";
import { FaUser } from "react-icons/fa";
import profile from "./../assets/profile.png";
import { logout, noUser } from "../stores/slices/UserSlice";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import AccountDropdown from "./AccountDropdown";
import { interceptor } from "../utils/fetchInterceptor";

const noRedirect = ["/home"];

const Navbar = () => {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => {
    return state.user;
  });

  const dispatch = useDispatch();

  const signOut = async () => {
    console.log("Logging out: ", user.activeAccount.name);
    const res = await fetch(`http://localhost:3000/api/user/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
    });

    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || "Failed to log in");
    }
    console.log("Signed out");
    dispatch(logout());
    // delete token
    interceptor.setToken("");
    let urlPath = window.location.pathname;
    if (!noRedirect.includes(urlPath)) {
      navigate("/");
    }
  };

  return (
    <div className="navbar">
      <NavLink to="/home" className="navlink">
        <img alt="logo" src={navbarLogo} width="40" />
        <p>HopStop</p>
      </NavLink>
      {user.activeAccount === noUser ? (
        <NavLink to="/login">
          <div className="login-button">Login</div>
        </NavLink>
      ) : (
        <div className="account-display">
          <AccountDropdown signOut={signOut} name={user.activeAccount.name} />
        </div>
      )}
    </div>
  );
};

export default Navbar;
