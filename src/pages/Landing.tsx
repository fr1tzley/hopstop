import { NavLink } from "react-router-dom";
import Navbar from "../components/Navbar";
import React from "react";

const Landing = () => {
  return (
    <div className="background-gradient">
      <Navbar />
      <div className="landing">
        <div className="big-text">
          <h1>
            Hop. <br /> Stop. <br />
            <span className="gradient">Explore!</span>
          </h1>
        </div>
        <p style={{ lineHeight: 2 }}>
          Hopstop is a web application designed to make planning roadtrips as
          seamless and easy as possible. It's always easy to know what you want
          to do at your end destination, but what about the route there? No one
          wants to drive for hours on end with no breaks in between. Hopstop
          solves this problem by generating an optimized route with activities
          along the way based off of your preferences (budget, what you want to
          see, how far off the original path you want to travel etc.). Plan your
          next roadtrip with us today!
        </p>
        <NavLink to="/home">
          <div className="regular-button">Explore Routes</div>
        </NavLink>
      </div>
    </div>
  );
};

export default Landing;
