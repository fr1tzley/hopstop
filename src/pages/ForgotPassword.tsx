import { NavLink } from "react-router-dom";
import navbarLogo from "../assets/hopstopLogo.png";
import React, { useState } from "react";

const ForgotPassword = () => {
  let [email, setEmail] = useState("");

  return (
    <div className="background-gradient">
      <div className="login">
        <div className="panel">
          <div className="navbar">
            <NavLink to="/home" className="navlink">
              <img alt="logo" src={navbarLogo} width="50" />
              <p>HopStop</p>
            </NavLink>
          </div>
          <div className="text">
            <div className="big-text">
              <h1>Welcome Back!</h1>
            </div>
            <p>
              🚗 Fun Fact: Taking a road trip with a full carpool reduces the
              carbon footprint per passenger significantly compared to driving
              alone. Planning routes efficiently and combining trips also help
              reduce unnecessary fuel consumption, benefiting both your wallet
              and the environment. 🌿
            </p>
          </div>
        </div>
        <div className="form ">
          <div className="frosted">
            <div className="big-text">
              <h2 style={{ marginBottom: "0px" }}>Forgot Password?</h2>
            </div>
            <p style={{ margin: "0px" }}>
              Please enter your email address and we will email you a link to
              reset your password
            </p>
            <div className="text-input">
              <p>Email</p>
              <input
                type="text"
                onChange={(e) => setEmail(e.target.value)}
              ></input>
            </div>
            <NavLink
              to="/login"
              className={"regular-button"}
              onClick={() => console.log("not implemented")}
            >
              Send Password Reset Email
            </NavLink>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
