import { NavLink, useParams } from "react-router-dom";
import navbarLogo from "../assets/hopstopLogo.png";
import React, { useEffect, useRef, useState } from "react";
import loadingGif from "../assets/loading.gif";


const FinishSignup = () => {
    const { uuid } = useParams();
    const [verifySucceeded, setVerifySucceeded] = useState(true)
    const [loading, setLoading] = useState(true)
    const hasRun = useRef(false);
    useEffect(() => {
        (async () => {
            if (!hasRun.current) {
                hasRun.current = true;
                try {
                    const body = {
                        uuid: uuid
                    }
                    const res = await fetch('http://localhost:3000/api/users/verify', {
                        method: "PUT",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(body)
                    })
                    if (!res.ok) {
                        const data = await res.json();
                        throw new Error(data.error || "Failed to verify");
                    }
                    setVerifySucceeded(true);
                } catch (error) {
                    setVerifySucceeded(false);
                    console.log(error);
                } finally{
                    setLoading(false);
                }
            }
            
        })(); 
        
    }, [uuid])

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
            {!loading && (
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
                    <h1>{verifySucceeded ? 
                    "Thanks for verifying!" :
                    "Not verified D:" }</h1>
                </div>
                <p>
                    {verifySucceeded ? 
                    "Your account is now verified. Click the button on the right to return to the signup page." :
                    "Verification failed. You may have already verified, used an invalid ID, or ran into a nasty bug on our backend. If you weren't expecting to see this, try verifying again." }
                </p>
                </div>
            </div>
            <div className="form ">
                {
                    verifySucceeded ?
                        (<div className="frosted">
                            <NavLink to="/login" className={"regular-button"}>
                                Go to Login
                            </NavLink>
                        </div>)
                    :
                    (<div className="frosted">
                            <NavLink to="/signup" className={"regular-button"}>
                                Go to Signup
                            </NavLink>
                        </div>)
                            
                }
            </div>
            </div>
                
            )

            }
            
        </div>
        
        );
    };

    export default FinishSignup;
