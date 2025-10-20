import { jwtDecode } from 'jwt-decode';

// Intercepts selective fetches and does authenticate/refreshing beforehand
function fetchInterceptor() {
    // get the fetch
    const fetch = window.fetch;
    // allowed origins to send requests
    const authOrigins = ["http://localhost:5173"];
    // dest of request
    const dest = "http://localhost:3000";
    // store access token
    let token = '';
    // boolean for checking if refreshing
    let isRefreshing = true;

    // checks whether the token has expired
    function isExpiredToken(): boolean {
        try {
            let { exp } = jwtDecode(token);
            if (!exp || Date.now() >= exp * 1000) {
                return true;
            } else {
                return false;
            }
        } catch {
            return false;
        }
    }

    const updatedFetch = async (resource: string, options: RequestInit) => {
        // refresh if we are refreshing the page or if there is an expired token
        if (isRefreshing || isExpiredToken()) {
            try {
                let res = await fetch(`http://localhost:3000/api/refresh_token`, {
                    method: "POST",
                    credentials: "include"
                });

                const data = await res.json();

                if (res.ok) {
                    token = data.accessToken;
                }
            } catch (e) {

            }
        }
        
        // temporary request used for checking the origin of the API call
        let tempReq = new Request(resource, options);
        let destOrigin = new URL(tempReq.url).origin;
        let req = new Request(dest+resource, options);
        // add token if valid API call
        if (token && authOrigins.includes(destOrigin)) {
            req.headers.set('Authorization', "bearer " + token);
        }
        // call intended fetch
        let result = await fetch(req);
        return result;
    }

    return {
        setToken(value: string) {
            token = value
        },
        updatedFetch,
        setRefresh() {
            isRefreshing = false;
        }
    }
    

    
}

// singleton
export const interceptor = fetchInterceptor();