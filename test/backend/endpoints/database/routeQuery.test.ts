import { assert, expect } from 'chai';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import User from '../../../../src/backend/database/models/Users';
import { EmailError, POIError, PasswordError, RouteError, UserError } from '../../../../src/backend/database/errors/DatabaseErrors';
import Poi from '../../../../src/backend/database/models/POIs';

import { mockRoutes } from './mockRoutes';
import Route from '../../../../src/backend/database/models/Routes';
import { getPOIFromID } from '../../../../src/backend/pathing/getPOIs';
import app from '../../../../src/backend/index';
import UserVerified from '../../../../src/backend/database/models/UserVerified';
import { encryptData } from './encryptionUtils';

let mongod: MongoMemoryReplSet;
let server: any;
let userId: string;
let accessToken: string;
let routeId: string;
mongoose.set('id', false);

before( async function () {
  server = app.listen(3001, async () => {
    console.log(`Server running on port ${3001}`);
    
  });
  try {
    await mongoose.disconnect();
  } catch( error ) {
    console.log(`Failed to disconnect to database: `, error);
  } finally {
    console.log("Finally");
    try {
      mongod = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
      const uri = mongod.getUri();
      await mongoose.connect(uri);
      for (const key in mongoose.connection.collections) {
        await mongoose.connection.collections[key].deleteMany({});
      }
      console.log('Mock MongoDB setup');
    } catch( error ) {
      console.log(`Failed to connect to database: `, error);
    }
  }
})

describe('Route API calls', () => {
  describe('Save Route', () => {
    beforeEach( async function () {
      const email = 'thefourfrogmen@gmail.com';
      const body = {
        email,
        name: "Frog",
        password: encryptData("12345!@#$%ASDFasdf")
      }
      try {
        const result = await fetch(`http://localhost:3001/api/users/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(body)
        });
        let user = await User.find({
          email: email
        });
        let verify = await UserVerified.updateOne({
          userId: user[0]._id
        },
        {
          $set: {
            isVerified: true
          }
        });
        userId = user[0]._id.toString();
        let loginResult = await fetch(`http://localhost:3001/api/users/user/${encodeURIComponent(email)}/${encodeURIComponent(body.password)}`);
        const data = await loginResult.json();
        accessToken = data.accessToken;
      } catch (e) {
        console.log("Error: ", e)
      }
    });

    afterEach( async function () {
      for (const key in mongoose.connection.collections) {
        await mongoose.connection.collections[key].deleteMany({});
      }
    })

    it('successful saving of route with name', async function () {
      let body = JSON.parse(JSON.stringify(mockRoutes[1]));
      body.userId = userId;
      const result = await fetch(`http://localhost:3001/api/user/routes/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      const data = await result.json();
      
      const user = await User.find({
        _id: userId
      });
      expect(result.status).equal(200);
      expect(user[0].savedRoutes.length).equal(1);
      expect(user[0].savedRoutes[0].toString()).equal(data.toString());  
    });

    it('successful saving of route with poi in database', async function () {
      let body = Object.assign({}, mockRoutes[0]);
      body.userId = userId;
      const poiIPlace = await getPOIFromID(mockRoutes[0].pois[0]);
      if (!poiIPlace) {
        throw new Error(`Could not find POI`)
      }
      let POI: any = poiIPlace;
      POI.placeId = mockRoutes[0].pois[0];
      let added = await Poi.replaceOne({
          placeId: mockRoutes[0].pois[0]
      }, POI, { upsert: true } );

      let poi = await Poi.find({
        placeId: mockRoutes[0].pois[0]
      });

      expect(poi.length).equals(1);

      const result = await fetch(`http://localhost:3001/api/user/routes/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      const data = await result.json();
      
      const user = await User.find({
        _id: userId
      });
      console.log("s")
      expect(result.status).equal(200);
      console.log("d")
      expect(user[0].savedRoutes.length).equal(1);
      console.log("f")
      expect(user[0].savedRoutes[0].toString()).equal(data.toString());
    });
    it('should fail as missing start coordinate', async function () {
      let body: any = Object.assign({}, mockRoutes[0]);
      body.userId = userId;
      delete body.startCoord;
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      let user = await User.find({
        _id: userId
      });
      expect(result?.status).equal(409);
      expect(user[0].savedRoutes.length).equal(0);
    });
    it('should fail as missing end coordinate', async function () {
      let body: any = Object.assign({}, mockRoutes[0]);
      body.userId = userId;
      delete body.endCoord;
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      let user = await User.find({
        _id: userId
      });
      expect(result?.status).equal(409);
      expect(user[0].savedRoutes.length).equal(0);
    });
    it('should fail as missing full route results', async function () {
      let body: any = Object.assign({}, mockRoutes[0]);
      body.userId = userId;
      delete body.routeData;
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      let user = await User.find({
        _id: userId
      });
      expect(result?.status).equal(409);
      expect(user[0].savedRoutes.length).equal(0);
    });
    it('should fail as missing name', async function () {
      let body: any = Object.assign({}, mockRoutes[0]);
      body.userId = userId;
      delete body.name;
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      let user = await User.find({
        _id: userId
      });
      expect(result?.status).equal(409);
      expect(user[0].savedRoutes.length).equal(0);
    });
    it('should fail as startCoord is not point', async function () {
      let body: any = Object.assign({}, mockRoutes[0]);
      body.userId = userId;
      body.startCoord = "userId";
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      let user = await User.find({
        _id: userId
      });
      expect(result?.status).equal(409);
      expect(user[0].savedRoutes.length).equal(0);
    });
    it('should fail as endCoord is not point', async function () {
      let body: any = Object.assign({}, mockRoutes[0]);
      body.userId = userId;
      body.endCoord = "userId";
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      let user = await User.find({
        _id: userId
      });
      expect(result?.status).equal(409);
      expect(user[0].savedRoutes.length).equal(0);
    });
    it('should fail as name is not string', async function () {
      let body: any = Object.assign({}, mockRoutes[0]);
      body.userId = userId;
      body.name = 123;
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      let user = await User.find({
        _id: userId
      });
      expect(result?.status).equal(409);
      expect(user[0].savedRoutes.length).equal(0);
    });
    it('should fail as full route results is missing parameters', async function () {
      let body: any = JSON.parse(JSON.stringify(mockRoutes[0]));
      body.userId = userId;
      delete body.routeData.routes;
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      let user = await User.find({
        _id: userId
      });
      expect(result?.status).equal(409);
      expect(user[0].savedRoutes.length).equal(0);
    });
  });

  describe('Get Routes', () => {
    beforeEach( async function () {
      const email = 'thefourfrogmen@gmail.com';
      let body: any = {
        email,
        name: "Frog",
        password: encryptData("12345!@#$%ASDFasdf")
      }
      let password = body.password;
      try {
        let result = await fetch(`http://localhost:3001/api/users/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'bearer ' + accessToken
          },
          body: JSON.stringify(body)
        });
        let user = await User.find({
          email: email
        });
        let verify = await UserVerified.updateOne({
          userId: user[0]._id
        },
        {
          $set: {
            isVerified: true
          }
        });
        userId = user[0]._id.toString();
        body = JSON.parse(JSON.stringify(mockRoutes[1]));
        body.userId = userId;
        let loginResult = await fetch(`http://localhost:3001/api/users/user/${encodeURIComponent(email)}/${encodeURIComponent(password)}`);
        const data = await loginResult.json();
        accessToken = data.accessToken;
        result = await fetch(`http://localhost:3001/api/user/routes/save`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'bearer ' + accessToken
          },
          body: JSON.stringify(body)
        });
      } catch (e) {
        console.log("Error: ", e)
      }
    });

    afterEach( async function () {
      for (const key in mongoose.connection.collections) {
        await mongoose.connection.collections[key].deleteMany({});
      }
    })

    it('successful get routes', async function () {
      const result = await fetch(`http://localhost:3001/api/user/routes`, {
        headers: {
          'Authorization': 'bearer ' + accessToken
        }
      });
      const data = await result.json();
      const user = await User.find({
        _id: userId
      });
      
      expect(result.status).equal(200);
      expect(data.savedRoutesDetails[0]._id.toString()).equal(user[0].savedRoutes[0].toString());
      expect(data.likedPoiIdsAsString.length).equals(0);
      expect(data.savedRoutesDetails.length).equals(1);
    });
    it('successful grab no routes from user', async function () {
      const email = 'thefourfrogmen1@gmail.com';
      let body: any = {
        email,
        name: "Frog",
        password: encryptData("12345!@#$%ASDFasdf")
      }
      let password = body.password;
      let result = await fetch(`http://localhost:3001/api/users/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      let user = await User.find({
        email: email
      });
      let verify = await UserVerified.updateOne({
        userId: user[0]._id
      },
      {
        $set: {
          isVerified: true
        }
      });
      userId = user[0]._id.toString();
      body = JSON.parse(JSON.stringify(mockRoutes[1]));
      body.userId = userId;
      let loginResult = await fetch(`http://localhost:3001/api/users/user/${encodeURIComponent(email)}/${encodeURIComponent(password)}`);
      let data = await loginResult.json();
      accessToken = data.accessToken;

      result = await fetch(`http://localhost:3001/api/user/routes`, {
        headers: {
          'Authorization': 'bearer ' + accessToken
        }
      });
      data = await result.json();
      user = await User.find({
        _id: userId
      });
      
      expect(result.status).equal(200);
      expect(data.likedPoiIdsAsString.length).equals(0);
      expect(data.savedRoutesDetails.length).equals(0);
    });
    it('successfully grab route with liked POIs', async function () {     
      let result;
      const poiIPlace = await getPOIFromID(mockRoutes[1].pois[0]);
      if (!poiIPlace) {
        throw new Error(`Could not find POI`)
      }
      let body = {
        userId: userId,
        placeObj: poiIPlace
      }
      await fetch(`http://localhost:3001/api/user/pois/like`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      result = await fetch(`http://localhost:3001/api/user/routes`, {
        headers: {
          'Authorization': 'bearer ' + accessToken
        }
      });
      const data = await result.json();
      const user = await User.find({
        _id: userId
      });
      
      expect(result.status).equal(200);
      expect(data.savedRoutesDetails[0]._id.toString()).equal(user[0].savedRoutes[0].toString());
      expect(data.likedPoiIdsAsString[0]).equals(mockRoutes[1].pois[0]);
      expect(data.likedPoiIdsAsString.length).equals(1);
      expect(data.savedRoutesDetails.length).equals(1);
    });
  });

  describe('Update Route', () => {
    beforeEach( async function () {
      const email = 'thefourfrogmen@gmail.com';
      let body: any = {
        email,
        name: "Frog",
        password: encryptData("12345!@#$%ASDFasdf")
      }
      let password = body.password;
      try {
        let result = await fetch(`http://localhost:3001/api/users/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'bearer ' + accessToken
          },
          body: JSON.stringify(body)
        });
        let user = await User.find({
          email: email
        });
        let verify = await UserVerified.updateOne({
          userId: user[0]._id
        },
        {
          $set: {
            isVerified: true
          }
        });
        userId = user[0]._id.toString();
        body = JSON.parse(JSON.stringify(mockRoutes[1]));
        body.userId = userId;
        let loginResult = await fetch(`http://localhost:3001/api/users/user/${encodeURIComponent(email)}/${encodeURIComponent(password)}`);
        const loginData = await loginResult.json();
        accessToken = loginData.accessToken;
        result = await fetch(`http://localhost:3001/api/user/routes/save`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'bearer ' + accessToken
          },
          body: JSON.stringify(body)
        });
        const data = await result.json();
        routeId = data;
      } catch (e) {
        console.log("Error: ", e)
      }
    });

    afterEach( async function () {
      for (const key in mongoose.connection.collections) {
        await mongoose.connection.collections[key].deleteMany({});
      }
    })

    it('successful updating of route with new field', async function () {
      let body: any = JSON.parse(JSON.stringify(mockRoutes[1]));
      body.userId = userId;
      body.routeId = routeId;
      body.temp = 1;
      const result = await fetch(`http://localhost:3001/api/user/routes/route/update`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      
      const user = await User.find({
        _id: userId
      });
      let route: any = await Route.find({
        _id: routeId
      });
      expect(result.status).equal(200);
      expect(user[0].savedRoutes.length).equal(1);  
    });

    it('successful updating with new route', async function () {
      let body: any = Object.assign({}, mockRoutes[0]);
      body.userId = userId;
      body.routeId = routeId;
      const result = await fetch(`http://localhost:3001/api/user/routes/route/update`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      
      const user = await User.find({
        _id: userId
      });
      let route = await Route.find({
        _id: routeId
      });
      expect(result.status).equal(200);
      expect(user[0].savedRoutes.length).equal(1);
      expect(route[0].pois[0]).equal(mockRoutes[0].pois[0]);
    });
    it('should fail as route does not exist', async function () {
      let body: any = JSON.parse(JSON.stringify(mockRoutes[1]));
      body.userId = userId;
      body.routeId = '123123123123123123123123';
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/route/update`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      
      expect(result?.status).equal(404);
    });
    it('should fail as route id is theoretically valid but not linked to user', async function () {
      let body: any = JSON.parse(JSON.stringify(mockRoutes[1]));
      body.userId = userId;
      body.routeId = userId;
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/route/update`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      
      expect(result?.status).equal(404);
    });
    it('should fail as user id is missing', async function () {
      let body: any = JSON.parse(JSON.stringify(mockRoutes[1]));
      delete body.userId;
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/route/update`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      
      expect(result?.status).equal(409);
    });
    it('should fail as route id is missing', async function () {
      let body: any = JSON.parse(JSON.stringify(mockRoutes[1]));
      body.userId = userId;
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/route/update`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      
      expect(result?.status).equal(409);
    });
    it('should fail as missing start coordinate', async function () {
      let body: any = JSON.parse(JSON.stringify(mockRoutes[1]));
      body.userId = userId;
      body.routeId = routeId;
      delete body.startCoord;
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/route/update`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      expect(result?.status).equal(409);
    });
    it('should fail as missing end coordinate', async function () {
      let body: any = JSON.parse(JSON.stringify(mockRoutes[1]));
      body.userId = userId;
      body.routeId = routeId;
      delete body.endCoord;
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/route/update`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      expect(result?.status).equal(409);
    });
    it('should fail as missing full route results', async function () {
      let body: any = JSON.parse(JSON.stringify(mockRoutes[1]));
      body.userId = userId;
      body.routeId = routeId;
      delete body.routeData;
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/route/update`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      expect(result?.status).equal(409);
    });
    it('should fail as routeid is not string', async function () {
      let body: any = JSON.parse(JSON.stringify(mockRoutes[1]));
      body.userId = userId;
      body.routeId = 123;
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/route/update`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      expect(result?.status).equal(409);
    });
    it('should fail as startCoord is not point', async function () {
      let body: any = JSON.parse(JSON.stringify(mockRoutes[1]));
      body.userId = userId;
      body.routeId = routeId;
      body.startCoord = "userId";
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/route/update`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      expect(result?.status).equal(409);
    });
    it('should fail as endCoord is not point', async function () {
      let body: any = JSON.parse(JSON.stringify(mockRoutes[1]));
      body.userId = userId;
      body.routeId = routeId;
      body.endCoord = "userId";
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/route/update`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      expect(result?.status).equal(409);
    });
    it('should fail as full route results is missing parameters', async function () {
      let body: any = JSON.parse(JSON.stringify(mockRoutes[1]));
      body.userId = userId;
      body.routeId = routeId;
      delete body.routeData.routes;
      let result;
      result = await fetch(`http://localhost:3001/api/user/routes/route/update`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      expect(result?.status).equal(409);
    });
  });

  describe('Delete saved routes', () => {
    beforeEach( async function () {
      const email = 'thefourfrogmen@gmail.com';
      let body: any = {
        email,
        name: "Frog",
        password: encryptData("12345!@#$%ASDFasdf")
      }
      let password = body.password;
      try {
        let result = await fetch(`http://localhost:3001/api/users/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'bearer ' + accessToken
          },
          body: JSON.stringify(body)
        });
        let user = await User.find({
          email: email
        });
        let verify = await UserVerified.updateOne({
          userId: user[0]._id
        },
        {
          $set: {
            isVerified: true
          }
        });
        userId = user[0]._id.toString();
        body = JSON.parse(JSON.stringify(mockRoutes[1]));
        body.userId = userId;
        let loginResult = await fetch(`http://localhost:3001/api/users/user/${encodeURIComponent(email)}/${encodeURIComponent(password)}`);
        const loginData = await loginResult.json();
        accessToken = loginData.accessToken;
        result = await fetch(`http://localhost:3001/api/user/routes/save`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'bearer ' + accessToken
          },
          body: JSON.stringify(body)
        });
        const data = await result.json();
        routeId = data;
      } catch (e) {
        console.log("Error: ", e)
      }
    });

    afterEach( async function () {
      for (const key in mongoose.connection.collections) {
        await mongoose.connection.collections[key].deleteMany({});
      }
    })

    it('successful delete saved route', async function () {
      const result = await fetch(`http://localhost:3001/api/user/routes/delete/${routeId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': 'bearer ' + accessToken
        }
      });
      const user = await User.find({
        _id: userId
      });
      const route = await Route.find();
      
      expect(result.status).equal(200);
      expect(user[0].savedRoutes.length).equals(0);
      expect(route.length).equals(0);
    });
    it('should fail as route id does not exist', async function () {
      const result = await fetch(`http://localhost:3001/api/user/routes/delete/abcabcabcabcabcabcabcabc`, {
        method: 'DELETE',
        headers: {
          'Authorization': 'bearer ' + accessToken
        }
      });
      const user = await User.find({
        _id: userId
      });
      const route = await Route.find();
      expect(result?.status).equal(200);
      expect(user[0].savedRoutes.length).equals(1);
      expect(route.length).equals(1);
    });
  });
});

after( async function () {
  try {
    if (server) {
      await new Promise((resolve) => {
        server.close(() => {
          console.log("Server closed");
          resolve(true);
        });
      });
    }
    
    // Force close all mongoose connections
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close(true);
    }
    
    // Close all connections in the pool
    for (const connection of mongoose.connections) {
      if (connection.readyState !== 0) {
        await connection.close(true);
      }
    }
    
    if (mongod) {
      await mongod.stop();
      console.log("MongoDB stopped");
    }
    
    // Force exit after cleanup (allow time for mochawesome report)
    setTimeout(() => {
      process.exit(0);
    }, 2000);
    
  } catch (error) {
    console.error('Error during cleanup:', error);
    process.exit(0);
  }
});