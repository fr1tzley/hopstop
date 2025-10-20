import express from 'express';
import { Point, PlaceType, UserPreferences, IPlace, PlaceCategories } from "./utils/models";
import { getPOIsAlongPath, getFullRoute,} from "./pathing/makePath";
import cors from 'cors';  // Import cors
import { Place } from '@googlemaps/google-maps-services-js';
import { getNearbyPOI, getPOIFromCoordsAndAddress,  sortByDistanceFromPoint  } from './pathing/getPOIs.js';
import { categoriesToPlaceTypes, placeTypesToCategories, validateEmail, validatePassword } from './utils/utils';
import { connectDB } from './database/database';
import { searchPOIs, getUser, getUserById, incrementTokenVersion, userLogin, userSignUp, verifyUser, migrateUserVerifications } from './database/queries/userQuery';
import { AuthError, EmailError, POIError, PasswordError, RouteError, UserError, VerificationError } from './database/errors/DatabaseErrors';
import { addLikedPOI, deleteLikedPOI, getLikedPOIs, getListOfRoutes, getPOIs, saveRoute, searchRoutes, unsaveRoute, updateRoute } from './database/queries/routeQuery';
import { isFullRouteResultDatabase, isPlaceDatabaseData, isPlaceDatabaseDataArray, isPoint } from './database/models';
import { ProductionQuantityLimitsOutlined } from '@mui/icons-material';
import e from 'express';
import * as dotenv from 'dotenv'
import { sendEmail } from './utils/emailUtils'

dotenv.config();

import { authenticateUser, authenticateUserRefreshToken, generateAccessToken, generateRefreshToken } from './database/auth';
import cookieParser from 'cookie-parser';
import { decryptData, tempPub } from './utils/encryptionUtils';

const app = express();
app.disable('x-powered-by'); // hide that we are using express

app.use(cors({origin: "http://localhost:5173", credentials: true}));
app.use(express.json({ limit: '50mb' }));
app.use(cookieParser());

app.use((req, res, next) => {
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
  );
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-Content-Type-Options", "nosniff");
  next();
});

// block access to node_modules in dev
app.use('/node_modules', (req, res) => {
  res.status(403).send('Forbidden');
});

export default app;
const PORT = process.env.PORT || 3000;

//const { v4: uuidv4 } = require('uuid');

interface RouteRequest {
  startPoint: Point;
  endPoint: Point;
  userPreferences: UserPreferences;
}

app.post('/api/route', async (req, res) => {
  console.log("POST /api/route called");
  console.log("Request body:", req.body);
  try {
    const { startPoint, endPoint, userPreferences}: RouteRequest = req.body;
    const { detourDistance, budget, poiTypes, numStops, departureTime } = userPreferences;

    if (!budget) {
      userPreferences.budget = 2;
    }

    if (!poiTypes) {
      userPreferences.poiTypes = [PlaceType.RESTAURANT];
    } 

    if (!detourDistance) {
      userPreferences.detourDistance = 50;
    }

    if (!departureTime) {
      userPreferences.departureTime = new Date();
    }

    if (!numStops && numStops != 0) { // We should allow users to put 0 POIs, just return optimal route
      userPreferences.numStops = 5;
    }

    if (!startPoint || !endPoint) {
      return res.status(400).json({ error: 'startPoint and endPoint are required' });
    }

    const pois = await getPOIsAlongPath(startPoint, endPoint, userPreferences);
    const route = await getFullRoute(startPoint, endPoint, pois, departureTime ? new Date(departureTime) : new Date());

    if (route) {
      // const pois: IPlace[] = route.places
      res.json(route);
    } else {
      res.status(500).json({ error: 'Failed to generate route' });
    }
  } catch (error) {
    console.error('Route API error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/routes', async (req, res) => {
  console.log("POST /api/routes called");
  console.log("Request body:", req.body);
  try {
    const { startPoint, endPoint, userPreferences}: RouteRequest = req.body;
    const { detourDistance, budget, poiTypes, numStops, departureTime } = userPreferences;

    if (!budget) {
      userPreferences.budget = 2;
    }

    if (!poiTypes) {
      userPreferences.poiTypes = [PlaceType.RESTAURANT];
    } 

    if (!detourDistance) {
      userPreferences.detourDistance = 50;
    }

    if (!departureTime) {
      userPreferences.departureTime = new Date();
    }

    if (!numStops && numStops != 0) { // We should allow users to put 0 POIs, just return optimal route
      userPreferences.numStops = 5;
    }

    if (!startPoint || !endPoint) {
      return res.status(400).json({ error: 'startPoint and endPoint are required' });
    }
    const allPOIs: IPlace[][] = []
    for (let i = 0; i < 3; i++) {
        let pois = await getPOIsAlongPath(startPoint, endPoint, userPreferences, allPOIs.flat(1));
        allPOIs.push(pois)
    }

    const routePromises = Array.from(
      {length: allPOIs.length}, (v,i) => {
        return getFullRoute(startPoint, endPoint, allPOIs[i], departureTime ? new Date(departureTime) : new Date());
      }
    )
    const allRoutes = await Promise.all(routePromises)
    
    if (allRoutes) {

      res.status(200).json({
        "results": Array.from({length: allRoutes.length}, (v,i) => 
          {
            return {
              route: allRoutes[i],
              pois: allPOIs[i]
            }
          }
        )
      });
    } else {
      res.status(500).json({ error: 'Failed to generate route' });
    }
  } catch (error) {
    console.error('Route API error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/getNewRoute', async(req, res) => {
  try {
    let { startPoint, endPoint, newPOIId, existingPOIs, userPreferences} = req.body;
    const {departureTime} = userPreferences;
    if (newPOIId) {
    getPOIs([newPOIId]).then(async results => {
      if (!results || results.length == 0) {
        console.error('Route API error:Point not found' );
      res.status(404).json({ error: "POI not found" });
      } else {
        const newPOI = results[0]
        existingPOIs.push(newPOI)
        existingPOIs = sortByDistanceFromPoint(startPoint, existingPOIs)
        const route = await getFullRoute(startPoint, endPoint, existingPOIs, departureTime ? new Date(departureTime) : new Date());

        if (route) {
          res.json(route);
        } else {
          res.status(500).json({ error: 'Failed to generate route' });
        }
      }
    
    }).catch(error =>{
      console.error('Route API error:', error);
      res.status(500).json({ error: 'Internal server error' });
    });
      
    } else {
      const route = await getFullRoute(startPoint, endPoint, existingPOIs, departureTime ? new Date(departureTime) : new Date());

      if (route) {
        res.json(route);
      } else {
        res.status(500).json({ error: 'Failed to generate route' });
      }
    }
    
  } catch (error) {
    console.error('Route API error:', error);
    res.status(500).json({ error: 'Internal server error' });
}
})

app.post('/api/getNewPOI', async (req, res) => {
    try {
        const { scanPoint, userPref, scanStart, scanEnd, POIsSoFar } = req.body;

        if (!scanPoint || !userPref || !scanStart || !scanEnd || !Array.isArray(POIsSoFar)) {
            return res.status(400).json({ error: 'Missing or invalid required parameters.' });
        }

        if ((userPref as any).types) {
          const categories = userPref.types.map(
            (x: any) => {
              return x as PlaceCategories
            }
          )
          if (!userPref.poiTypes) {
            userPref.poiTypes = categoriesToPlaceTypes(categories)
          } else {
            userPref.poiTypes = [
              ...userPref.poiTypes,
              categoriesToPlaceTypes(userPref.types)
            ]
          }
        }

        const poi = await getNearbyPOI(scanPoint, userPref, scanStart, scanEnd, POIsSoFar);

        if (poi) {
            res.json(poi );
        } else {
            res.status(404).json({ message: 'No new POI found.' });
        }

    } catch (error) {
        console.error('Error in /api/getNewPOI:', error);
        res.status(500).json({ error: 'Internal server error.' });
    }
});


// For saving a route for a user
// inputs: user id, start destination (readable), start coordinates, end destination (readable), end coordinates, list of POIs (all data from NearbySearch API response), FullRouteResult (except the places preferably), and an optional name
// output: route id
app.post('/api/user/routes/save', async (req, res) => {
  let authorization = req.headers['authorization'];
  let { startDest, startCoord, endDest, endCoord, pois, routeData, userPreferences, name, extraObj } = req.body;

  // check that all parameters exist
  if ( !isPoint( startCoord ) || !isPoint( endCoord ) || !isFullRouteResultDatabase( routeData ) || userPreferences == undefined || name == undefined || typeof name != "string" ) {
    return res.status(409).json({ error: 'Missing/Invalid parameters' });;
  }

  try {
    // Check access token
    if (authorization == null) {
      throw new AuthError('Unauthorized access');
    }
    let userId = authenticateUser(authorization);
    // Saves route into database and links it to user
    let routeId = await saveRoute( userId, startDest, startCoord, endDest, endCoord, pois, routeData, userPreferences, name, extraObj );
    res.status(200).json(routeId);
  } catch (err) {
    console.error('Error saving route:', err);
    if ( err instanceof AuthError ) {
      return res.status(401).json({ error: err.message });
    }
    if ( err instanceof UserError ) {
      return res.status(404).json({ error: err.message });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/user/routes/get', async (req, res) => {
  let authorization = req.headers['authorization'];
  let { routeId } = req.body;

  // check that all parameters exist
  if ( routeId == undefined) {
    return res.status(409).json({ error: 'Missing/Invalid parameters' });;
  }

  try {
    // Check access token
    if (authorization == null) {
      throw new AuthError('Unauthorized access');
    }
    let userId = authenticateUser(authorization);
    // Saves route into database and links it to user
    let route = ""
  } catch (err) {
    console.error('Error getting route:', err);
    if ( err instanceof AuthError ) {
      return res.status(401).json({ error: err.message });
    }
    if ( err instanceof UserError ) {
      res.status(404).json({ error: err.message });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/pois/retrieve', async (req, res) => {
  let { poiIds } = req.body;

  // check that all parameters exist
  if (  poiIds == undefined) {
    return res.status(409).json({ error: 'Missing/Invalid parameters' });;
  }

  try {
    let pois = await getPOIs(poiIds)
    return res.status(200).json({pois:pois})
  } catch (err) {
    console.error('Error retrieving POIs:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// For updating a route for a user
// inputs: user id, route id, start destination (readable), start coordinates, end destination (readable), end coordinates, list of POIs (all data from NearbySearch API response), FullRouteResult (except the places preferably), and an optional name
app.put('/api/user/routes/route/update', async (req, res) => {
  let authorization = req.headers['authorization'];
  let { routeId, startDest, startCoord, endDest, endCoord, pois, routeData, userPreferences, name, extraObj } = req.body;

  // check that all parameters exist
  if ( routeId == undefined || typeof routeId != "string" || !isPoint( startCoord ) || !isPoint( endCoord ) ||  !isFullRouteResultDatabase( routeData ) || userPreferences == undefined || name == undefined || typeof name != "string" ) {

    return res.status(409).json({ error: 'Missing/Invalid parameters' });;
  }

  try {
    // Check access token
    if (authorization == null) {
      throw new AuthError('Unauthorized access');
    }
    let userId = authenticateUser(authorization);
    // Update route in database that is linked to a user
    await updateRoute( userId, routeId, startDest, startCoord, endDest, endCoord, pois, routeData, userPreferences, name, extraObj );
    res.status(200).json();
  } catch (err) {
    console.error('Error updating route:', err);
    if ( err instanceof AuthError ) {
      return res.status(401).json({ error: err.message });
    }
    if ( err instanceof UserError || err instanceof RouteError ) {
      return res.status(404).json({ error: err.message });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// For removing a route from a user's list of saved route
// input: user id and route id
app.delete('/api/user/routes/delete/:routeId', async (req, res) => {
  let authorization = req.headers['authorization'];
  let routeId = req.params.routeId;

  // check that all parameters exist
  if ( routeId == undefined || typeof routeId != "string" ) {
    return res.status(409).json({ error: 'Missing/Invalid parameters' });;
  }

  try {
    // Check access token
    if (authorization == null) {
      throw new AuthError('Unauthorized access');
    }
    let userId = authenticateUser(authorization);
    // deletes route from user's list of saved routes and from the database
    await unsaveRoute( userId, routeId );
    res.status(200).json();
  } catch (err) {
    console.error('Error deleting route:', err);
    if ( err instanceof AuthError ) {
      return res.status(401).json({ error: err.message });
    }
    if ( err instanceof UserError ) {
      return res.status(404).json({ error: err.message });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// For getting all routes from DB for a user
// input: user id
// output: a list of routes along with their POI details and liked POIs
app.get('/api/user/routes', async (req, res) => {
  let authorization = req.headers['authorization'];
  const offset = parseInt(req.query.offset as string) || 0;
  const limit = parseInt(req.query.limit as string) || undefined;

  try {
    // Check access token
    if (authorization == null) {
      throw new AuthError('Unauthorized access');
    }
    let userId = authenticateUser(authorization);
    // gets all routes saved by a user along with all the details needed for showing the map and POI cards
    let routes = await getListOfRoutes( userId, offset, limit );
    res.status(200).json(routes);
  } catch (err) {
    console.error('Error fetching routes:', err);
    if ( err instanceof AuthError ) {
      return res.status(401).json({ error: err.message });
    }
    if ( err instanceof UserError ) {
      return res.status(404).json({ error: err.message });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// For adding a liked POI for a user
// input: user id and PlaceDatabaseData (Send the result from the NearbySearch API) object with optional extra parameters
app.patch('/api/user/pois/like', async (req, res) => {
  let authorization = req.headers['authorization'];
  const { placeObj } = req.body;

  // check that all parameters exist
  if ( !isPlaceDatabaseData( placeObj ) ) {
    return res.status(409).json({ error: 'Missing/Invalid parameters' });
  }

  try {
    // Check access token
    if (authorization == null) {
      throw new AuthError('Unauthorized access');
    }
    let userId = authenticateUser(authorization);
    // adds POI to liked list for user, optionally adds POI into database for future use
    await addLikedPOI( userId, placeObj );
    res.status(200).json();
  } catch (err) {
    console.error('Error adding liked POI:', err);
    if ( err instanceof AuthError ) {
      return res.status(401).json({ error: err.message });
    }
    if ( err instanceof UserError ) {
      return res.status(404).json({ error: err.message });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// For removing a POI from a user's liked POIs
// input: user id and place id
app.patch('/api/user/pois/unlike/:placeId', async (req, res) => {
  let authorization = req.headers['authorization'];
  let placeId = req.params.placeId;

  // check that all parameters exist
  if ( placeId == undefined || typeof placeId != "string" ) {
    return res.status(409).json({ error: 'Missing/Invalid parameters' });;
  }

  try {
    // Check access token
    if (authorization == null) {
      throw new AuthError('Unauthorized access');
    }
    let userId = authenticateUser(authorization);
    // removes a liked POI from user's liked list
    await deleteLikedPOI( userId, placeId );
    res.status(200).json();
  } catch (err) {
    console.error('Error removing liked POI:', err);
    if ( err instanceof AuthError ) {
      return res.status(401).json({ error: err.message });
    }
    if ( err instanceof UserError || err instanceof POIError ) {
      return res.status(404).json({ error: err.message });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// For getting all user's liked POIs from DB
// input: user id
// output: list of POIs with details (the stored data from a NearbySearch API response)
app.get('/api/user/pois/liked', async (req, res) => {
  let authorization = req.headers['authorization'];
  const offset = parseInt(req.query.offset as string) || 0;
  const limit = parseInt(req.query.limit as string) || 999;

  try {
    // Check access token
    if (authorization == null) {
      throw new AuthError('Unauthorized access');
    }
    let userId = authenticateUser(authorization);

    let likedPOIs = await getLikedPOIs( userId, offset, limit );
    res.status(200).json(likedPOIs);
  } catch (err) {
    console.error('Error fetching liked POIs:', err);
    if ( err instanceof AuthError ) {
      return res.status(401).json({ error: err.message });
    }
    if ( err instanceof UserError ) {
      return res.status(404).json({ error: err.message });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/pois/search', async (req, res) =>{
  let authorization = req.headers['authorization'];
  const searchTerm = req.query.searchTerm as String;
  const offset = parseInt(req.query.offset as string) || 0;
  const limit = parseInt(req.query.limit as string) || undefined;

  if (!searchTerm) {
    res.status(400).json({error: "Missing search term."})
    return
  }
  let searchTerms = searchTerm.split("+")
  if (searchTerms.length == 0) {
    res.status(400).json({error: "Blank search term."})
    return
  }

  try {
    // Check access token
    if (authorization == null) {
      throw new AuthError('Unauthorized access');
    }
    let userId = authenticateUser(authorization);

    const searchResults = await searchPOIs(
      searchTerms, userId, offset, limit
    )
    res.status(200).json({searchResults: searchResults})
  } catch (err) {
     console.error('Error fetching search results:', err);
      if ( err instanceof UserError ) {
        return res.status(404).json({ error: err.message });
      }
      res.status(500).json({ error: 'Internal server error' });
  
  }
})

app.get('/api/routes/search', async (req, res) =>{
  let authorization = req.headers['authorization'];
  const searchTerm = req.query.searchTerm as String;
  const offset = parseInt(req.query.offset as string) || 0;
  const limit = parseInt(req.query.limit as string) || undefined;
  
  if (!searchTerm) {
    res.status(400).json({error: "Missing search term."})
    return
  }
  let searchTerms = searchTerm.split("+")
  if (searchTerms.length == 0) {
    res.status(400).json({error: "Blank search term."})
    return
  }

  try {
    // Check access token
    if (authorization == null) {
      throw new AuthError('Unauthorized access');
    }
    let userId = authenticateUser(authorization);

    const searchResults = await searchRoutes(
      searchTerms, userId, offset, limit
    )
    res.status(200).json(searchResults)
  } catch (err) {
     console.error('Error fetching search results:', err);
      if ( err instanceof UserError ) {
        return res.status(404).json({ error: err.message });
      }
      res.status(500).json({ error: 'Internal server error' });
  
  }
})

// For getting a user from DB
// input: email and password
// output: user id and name
app.get('/api/users/user/:email/:password', async (req, res) => {
  const email = req.params.email;
  const password = req.params.password;

  // check that all parameters exist
  if ( email == undefined || password == undefined ||
    typeof email != "string" || typeof password != "string" ) {
    return res.status(409).json({ error: 'Missing/Invalid parameters' });;
  }

  try {
    let decryptedPassword = decryptData(password);
    
    // login, returns user id and name
    let returningUser = await userLogin( email, decryptedPassword );
    let user = {
      name: returningUser.name,
      accessToken: returningUser.accessToken,
      id: returningUser.id
    }
    // Set a refresh token as cookie
    res.status(200).cookie('jid', returningUser.refreshToken, { httpOnly: true, path: "/api/refresh_token", sameSite: "strict" }).json(user);
  } catch (err) {
    console.error('Error fetching users:', err);

    if ( err instanceof EmailError || err instanceof PasswordError || err instanceof VerificationError ) {
      return res.status(400).json({ error: err.message });

    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// For logging out
app.post('/api/user/logout', async (req, res) => {
  
  try {
    res.status(200).cookie('jid', "", { httpOnly: true, path: "/api/refresh_token", sameSite: "strict" }).json();
  } catch (err) {
    console.error('Error logging out users:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// For creating a new user
// input: name, email and password
// output: user id and name

app.post('/api/users/signup', async(req,res) => {
  const { email, password, name } = req.body;
  const uuid = crypto.randomUUID()

  let decryptedPassword = decryptData(password);

  if ( !validateEmail( email ) ) {
      res.status(400).json({"error":"Invalid Email."})
      return
  }
  if ( !validatePassword( decryptedPassword ) ) {
      res.status(400).json({"error":"Invalid Password."})
      return  
    }
  try {
    sendEmail(
      {
        "subject": "Complete Signup",
        "text": `Please click the following link to complete signup: http://localhost:5173/signup/${uuid}`,
        "html": `Please click the following link to complete signup: http://localhost:5173/signup/${uuid}`,
      },
      email,
      process.env.GMAIL_SENDER_EMAIL as string
    )
    res.status(200).json({"result":"success"})
  } catch (error){
    console.log("Error sending email", error)
    res.status(500).json({"error":"error"})
  }
  
})
app.post('/api/users/create', async (req, res) => {
  const { email, password, name } = req.body;
  // check that all parameters exist
  if ( email == undefined || password == undefined || name == undefined ||
    typeof email != "string" || typeof password != "string" || typeof name != "string" ) {
    return res.status(409).json({ error: 'Missing/Invalid parameters' });;
  }

  

  try {
    let decryptedPassword = decryptData(password);

    if ( !validateEmail( email ) ) {
      res.status(400).json({"error":"Invalid Email."})
      return
    }
    if ( !validatePassword( decryptedPassword ) ) {
      res.status(400).json({"error":"Invalid Password."})
      return  
    }

    // signs user up, returns user id and name
    let newUser = await userSignUp( email, decryptedPassword, name );

    sendEmail(
      {
        "subject": "Complete Signup",
        "text": `Please click the following link to complete signup: http://localhost:5173/signup/${newUser.verificationUuid}`,
        "html": `Please click the following link to complete signup: http://localhost:5173/signup/${newUser.verificationUuid}`,
      },
      email,
      process.env.GMAIL_SENDER_EMAIL as string
    )
    
    res.status(201).json();
  } catch (err) {
    console.error('Error creating user:', err);
    if ( err instanceof EmailError || err instanceof PasswordError || err instanceof UserError ) {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put("/api/users/verify", async(req,res) => {
  const { uuid } = req.body;
  try {
    await verifyUser(uuid);
    res.status(200).json({"result":"Success"})
  } catch (error) {
    if (error instanceof UserError) {
      return res.status(404).json({"error": error})
    } else if (error instanceof VerificationError) {
      return res.status(400).json({"error": error})
    }
    res.status(500).json({"error": error})
  }
})

app.post("/api/users/migrate-verifications", async(req, res) => {
  try {
    console.log("Starting user verification migration...");
    const result = await migrateUserVerifications();
    res.status(200).json({
      message: "Migration completed successfully",
      created: result.created,
      skipped: result.skipped,
      total: result.created + result.skipped
    });
  } catch (error) {
    console.error("Migration failed:", error);
    res.status(500).json({
      error: "Migration failed",
      details: error instanceof Error ? error.message : String(error)
    });
  }
})

// For refreshing tokens
// input: cookie with refresh token
// output: access token and new refresh token
app.post('/api/refresh_token', async (req, res) => {
  let token = req.cookies.jid

  try {
    // missing token
    if ( !token ) {
      throw new AuthError( 'No token' );
    }

    // refresh token has expired or been invalidated
    let payload = authenticateUserRefreshToken( token );
    let validUser = await getUser( payload.userId, payload.tokenVersion );
    
    // no valid user
    if ( !validUser ) {
      throw new AuthError( 'Invalid user' );
    }

    // give new access token and refresh token
    let accessToken = generateAccessToken( payload.userId );
    let refreshToken = generateRefreshToken( payload.userId, payload.tokenVersion );
    let name = await getUserById( payload.userId );

    res.status(200).cookie('jid', refreshToken, { httpOnly: true, path: "/api/refresh_token", sameSite: "strict" }).json({
      accessToken: accessToken,
      id: payload.userId,
      name: name
    });
  } catch (err) {
    if ( err instanceof AuthError ) {
      return res.status(401).json({ error: err.message });
    }
    console.error('Error refreshing token:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// For revoking refresh token
// input: user id
app.patch('/api/revoke', async (req, res) => {
  let { userId } = req.body;

  if ( userId == undefined || typeof userId != "string" ) {
    return res.status(409).json({ error: 'Missing/Invalid parameters' });;
  }

  try {
    // bad things has happened, change token version to invalidate all current tokens
    await incrementTokenVersion( userId );

    res.status(200).json();
  } catch (err) {
    console.error('Error revoking token:', err);
    if ( err instanceof UserError ) {
      return res.status(401).json({ error: err.message });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/publicKey', async (req, res) => {
  return res.status(200).json({publicKey: tempPub});
})

// 404 handler - must be last
app.use((req, res) => {
  res.status(404);
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
  );
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.send("404 Not Found");
});

function startServer() {
  app.listen(PORT, async () => {
    console.log(`Server running on port ${PORT}`);
    try {
      await connectDB();
    } catch( error ) {
      console.log(`Failed to connect to database: `, error);
    }
  });
}

startServer();
