import { NavLink, useNavigate } from "react-router-dom";
import navbarLogo from "../assets/hopstopLogo.png";
import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../stores/Store";
import { login } from "../stores/slices/UserSlice";
import { interceptor } from "../utils/fetchInterceptor";
import { toast } from "react-toastify";
import { encryptData } from "../utils/encryptionUtils";

const Login = () => {
  let [email, setEmail] = useState("");
  let [password, setPassword] = useState("");
  let [errorMsg, setErrorMsg] = useState("Incorrect email or password.");
  let [invalidLogin, setInvalidLogin] = useState(false);

  // const user = useSelector( (state: RootState ) => {
  //   return state.user;
  // });

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleLogin = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    try {
      let encryptedPassword = await encryptData(password);

      const res = await fetch(
        `http://localhost:3000/api/users/user/${encodeURIComponent(
          email
        )}/${encodeURIComponent(encryptedPassword)}`,
        {
          method: "GET",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to log in");
      }

      let user = {
        name: data.name,
        id: data.id,
      };

      // set new access token
      interceptor.setToken(data.accessToken);

      dispatch(login(user)); // Set active user in Redux

      setInvalidLogin(false);
      navigate("/home");
    } catch (error: any) {
      
      console.error("Error logging in", error);
      if (error.message === "User is not verified.") {
        setErrorMsg("Please verify before logging in.")
      }
      setInvalidLogin(true);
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
              <h1>Welcome Back!</h1>
            </div>
            <p>
              🚗 Fun Fact: The longest drivable road in the world is the
              Pan-American Highway, stretching over 19,000 miles (30,000 km)
              from Prudhoe Bay, Alaska to Ushuaia, Argentina — but it's not
              continuous! There's a 100-mile break called the Darién Gap between
              Panama and Colombia where no road connects. Adventurous road
              trippers often have to ship their vehicles around it by boat! 🌎🛣️
            </p>
          </div>
        </div>
        <div className="form ">
          <div className="frosted">
            <div className="big-text">
              <h2>Log In</h2>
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
            {invalidLogin && (
              <div className="error-text">
                <p>{errorMsg}</p>
              </div>
            )}
            <NavLink
              to="/home"
              className={"regular-button"}
              onClick={handleLogin}
            >
              Log In
            </NavLink>

            <p>
              Don't have an account?{" "}
              <NavLink to="/signup">
                <strong>Sign Up</strong>
              </NavLink>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
