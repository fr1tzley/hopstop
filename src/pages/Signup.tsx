import { NavLink, useNavigate } from "react-router-dom";
import navbarLogo from "../assets/hopstopLogo.png";
import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../stores/Store";
import { login } from "../stores/slices/UserSlice";
import { validateEmail, validatePassword } from "../backend/utils/utils";
import { toast } from "react-toastify";
import { encryptData } from "../utils/encryptionUtils";

const Signup = () => {
  const navigate = useNavigate();
  let [email, setEmail] = useState("");
  let [name, setName] = useState("");
  let [password, setPassword] = useState("");
  let [confirmPassword, setConfirmPassword] = useState("");
  let [invalidSignUpText, setInvalidSignUpText] = useState("");

  const dispatch = useDispatch();

  const handleSignUp = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    if (name === "" || email === "" || password === "" || confirmPassword == "") {
      toast.error("Please fill in all fields");
      setInvalidSignUpText("Please fill in all fields");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Your passwords don't match!");
      setInvalidSignUpText("Passwords do not match.");
      return;
    } else if (!validateEmail(email)) {
      setInvalidSignUpText("Invalid email address.");
      return;
    } else if (!validatePassword(password)) {
      setInvalidSignUpText(
        "Invalid password, must contain 8 characters consisting of at least one upper, lower, numeric, and special characters."
      );
      return;
    }

    try {
      let encryptedPassword = await encryptData(password);

      const res = await fetch(`http://localhost:3000/api/users/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email,
          name: name,
          password: encryptedPassword,
        }),
      });

      if (!res.ok) {
        console.log("res not ok");
        const data = await res.json();
        throw new Error(data.error || "Failed to sign up");
      }

      // dispatch(login(user)); // Set active user in Redux, must talk to team before fixing
      setInvalidSignUpText("");
      console.log("Signing up: ", name);

      navigate("/login");
      toast.success("Signed up successfully! Please check your email for the verification link!");
    } catch (error: any) {
      console.error("Error signing up", error);
      setInvalidSignUpText(error.message);
      toast.error(error);
    }
  };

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
              <h1>We’re glad you’re joining us!</h1>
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
              <h2>Sign Up</h2>
            </div>
            <div className="text-input">
              <p>Name</p>
              <input
                type="text"
                onChange={(e) => setName(e.target.value)}
              ></input>
            </div>
            <div className="text-input">
              <p>Email</p>
              <input
                type="text"
                onChange={(e) => setEmail(e.target.value)}
              ></input>
            </div>
            <div className="text-input">
              <p>Password</p>
              <input
                type="password"
                onChange={(e) => setPassword(e.target.value)}
              ></input>
            </div>
            <div className="text-input">
              <p>Confirm Password</p>
              <input
                type="password"
                onChange={(e) => setConfirmPassword(e.target.value)}
              ></input>
            </div>
            {invalidSignUpText.length !== 0 && (
              <div className="error-text">
                <p>{invalidSignUpText}</p>
              </div>
            )}
            <NavLink
              to="/login"
              className={"regular-button"}
              onClick={handleSignUp}
            >
              Sign Up
            </NavLink>
            <p>
              Already have an account?{" "}
              <NavLink to="/login">
                <strong>Log In</strong>
              </NavLink>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Signup;
