import { assert, expect } from 'chai';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import User from '../../../../src/backend/database/models/Users';
import app from '../../../../src/backend/index';
import { EmailError, POIError, PasswordError, UserError } from '../../../../src/backend/database/errors/DatabaseErrors';
import Poi from '../../../../src/backend/database/models/POIs';
import UserVerified from '../../../../src/backend/database/models/UserVerified';
import { encryptData } from './encryptionUtils';

let mongod: MongoMemoryReplSet;
let server: any;
let userId: string;
let accessToken: string;
mongoose.set('id', false);

before(async function() {
  try {
    mongod = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' }
    });
    const uri = mongod.getUri();

    await mongoose.disconnect();
    await mongoose.connect(uri);
    console.log('Mock MongoDB connected');

  } catch (error) {
    console.log(`Failed to set up mock database: `, error);
    process.exit(1);
  }

  server = app.listen(3001, () => {
    console.log(`Server running on port ${3001}`);
  });
});

describe('POI API calls', () => {
  describe('Add Liked POIs', () => {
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
        console.log(JSON.stringify(user));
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
      if (mongoose.connection.db) {
        await mongoose.connection.db.dropDatabase();

      } 
    })

    it('successful like', async function () {
      console.log("Start")
      let body = {
        userId: userId,
        placeObj: mockPOIs[0]
      }
      let poi = await Poi.find({
        placeId: mockPOIs[0].id
      });
      expect(poi.length).equals(0);
      const result = await fetch(`http://localhost:3001/api/user/pois/like`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      
      const user = await User.find({
        _id: userId
      });
      poi = await Poi.find({
        placeId: mockPOIs[0].id
      });
      expect(result.status).equal(200);
      expect(user[0].likedPois).include(mockPOIs[0].id);
      expect(poi.length).equals(1);
    });
    it('should fail as missing place object', async function () {
      let result;
      let body = {
        userId: userId
      }
      result = await fetch(`http://localhost:3001/api/user/pois/like`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      const poi = await Poi.find({
        placeId: mockPOIs[0].id
      });
      expect(result?.status).equal(409);
      expect(poi.length).equals(0);
    });
    it('should fail as place obj is missing id', async function () {
      let result;
      let placeObj: any = Object.assign({}, mockPOIs[0]);
      delete placeObj.id;
      let body = {
        userId: 123,
        placeObj: placeObj
      }
      result = await fetch(`http://localhost:3001/api/user/pois/like`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      const poi = await Poi.find({
        placeId: mockPOIs[0].id
      });
      expect(result?.status).equal(409);
      expect(poi.length).equals(0);
    });
    it('POI in database success', async function () {
      let result;
      let body = {
        userId: userId,
        placeObj: mockPOIs[0]
      }
      let temp = {
        placeId: mockPOIs[0].id
      }
      let placeObj = {...mockPOIs[0], ...temp}
      await Poi.replaceOne({
        placeId: mockPOIs[0].id
      }, placeObj, { upsert: true } );
      let poi = await Poi.find({
        placeId: mockPOIs[0].id
      });
      expect(poi.length).equals(1);

      result = await fetch(`http://localhost:3001/api/user/pois/like`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        },
        body: JSON.stringify(body)
      });
      const user = await User.find({
        _id: userId
      });
      expect(result.status).equal(200);
      expect(user[0].likedPois).include(mockPOIs[0].id);
      expect(poi.length).equals(1);
    });
  });

  describe('Get Liked POIs', () => {
    beforeEach( async function () {
      const email = 'thefourfrogmen@gmail.com';
      let body: any = {
        email,
        name: "Frog",
        password: encryptData("12345!@#$%ASDFasdf")
      }
      try {
        let result = await fetch(`http://localhost:3001/api/users/create`, {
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
        body = {
          userId: userId,
          placeObj: mockPOIs[0]
        }
        result = await fetch(`http://localhost:3001/api/user/pois/like`, {
          method: 'PATCH',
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

    it('successful get liked POIs', async function () {
      const result = await fetch(`http://localhost:3001/api/user/pois/liked`, {
        headers: {
          'Authorization': 'bearer ' + accessToken
        }
      });
      const data = await result.json();
      let placeObj: any = Object.assign({}, mockPOIs[0]);
      delete placeObj.id;
      placeObj.placeId = mockPOIs[0].id;
      console.log(data)
      expect(result.status).equal(200);
      expect(data.likedPOIs[0]).to.deep.include(placeObj);
      expect(data.likedPOIs.length).equals(1);
    });
    it('no liked POIs', async function () {
      const email = 'thefourfrogmen1@gmail.com';
      let body: any = {
        email,
        name: "Frog",
        password: encryptData("12345!@#$%ASDFasdf")
      }
      let result = await fetch(`http://localhost:3001/api/users/create`, {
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
      let data = await loginResult.json();
      accessToken = data.accessToken;
      result = await fetch(`http://localhost:3001/api/user/pois/liked`, {
        headers: {
          'Authorization': 'bearer ' + accessToken
        }
      });
      data = await result.json();
      expect(data.likedPOIs.length).equals(0);
    });
  });

  describe('Unlike POIs', () => {
    beforeEach( async function () {
      const email = 'thefourfrogmen@gmail.com';
      let body: any = {
        email,
        name: "Frog",
        password: encryptData("12345!@#$%ASDFasdf")
      }
      try {
        let result = await fetch(`http://localhost:3001/api/users/create`, {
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
        body = {
          userId: userId,
          placeObj: mockPOIs[0]
        }
        result = await fetch(`http://localhost:3001/api/user/pois/like`, {
          method: 'PATCH',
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

    it('successful unlike POI', async function () {
      const result = await fetch(`http://localhost:3001/api/user/pois/unlike/${mockPOIs[0].id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        }
      });
      const user = await User.find({
        _id: userId
      });
      
      expect(result.status).equal(200);
      expect(user[0].likedPois.length).equals(0);
    });
    it('should fail as poi id does not exist', async function () {
      let result;
      result = await fetch(`http://localhost:3001/api/user/pois/unlike/abc`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        }
      });
      expect(result?.status).equal(404);
    });
    it('should do nothing as poi id exists but not in list', async function () {
      let result;
      let temp = {
        placeId: mockPOIs[1].id
      }
      let placeObj = {...mockPOIs[1], ...temp}
      await Poi.replaceOne({
        placeId: mockPOIs[1].id
      }, placeObj, { upsert: true } );
      result = await fetch(`http://localhost:3001/api/user/pois/unlike/${mockPOIs[1].id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'bearer ' + accessToken
        }
      });
      const user = await User.find({
        _id: userId
      });
      
      expect(result.status).equal(200);
      expect(user[0].likedPois.length).equals(1);
      expect(user[0].likedPois).include(mockPOIs[0].id);
    });
  });

  describe('Get POIs from ID', () => {
    afterEach( async function () {
      for (const key in mongoose.connection.collections) {
        await mongoose.connection.collections[key].deleteMany({});
      }
    })

    it('successful get 2 POIs', async function () {
      let body = {
        poiIds: ["ChIJTel9dGCAhYARQGwrTfGZ07M", "ChIJURDKN2eAhYARN0AMzUEaiKo"]
      }
      try {
        const result = await fetch(`http://localhost:3001/api/pois/retrieve`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(body)
        });
        const data = await result.json();
        expect(result.status).equal(200);
        expect(data.pois.length).equals(2);
      } catch (e) {
        console.log(e)
        assert.isFalse(true);
      }
    });
    it('successful get 2 POIs, one POI already in database', async function () {
      let body = {
        poiIds: ["ChIJTel9dGCAhYARQGwrTfGZ07M", "ChIJURDKN2eAhYARN0AMzUEaiKo"]
      }
      try {
        let placeObj = JSON.parse(JSON.stringify(mockPOIs[0]));
        placeObj.placeId = placeObj.id;
        await Poi.insertOne(placeObj);
        let poi = await Poi.find({placeId: mockPOIs[0].id});
        expect(poi.length).equals(1);
        const result = await fetch(`http://localhost:3001/api/pois/retrieve`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(body)
        });
        const data = await result.json();
        expect(result.status).equal(200);
        expect(data.pois.length).equals(2);
      } catch (e) {
        console.log(e)
        assert.isFalse(true);
      }
    });
    it('should fail as poi ids do not exist', async function () {
      let body = {};
      let result;
      try {
        result = await fetch(`http://localhost:3001/api/pois/retrieve`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(body)
        });
        expect(result?.status).equal(409);
      } catch (e) {
        assert.isFalse(true);
      }
    });
  });
});

const mockPOIs = [
  {
      "id": "ChIJURDKN2eAhYARN0AMzUEaiKo",
      "formattedAddress": "https://lamarcebicheria.com/san-francisco, Ferry Plaza #12, San Francisco, CA 94111, USA",
      "rating": 4.5,
      "googleMapsUri": "https://maps.google.com/?cid=12288100453195726903&g_mp=EAAYASAA",
      "location": {
          "latitude": 37.7972612,
          "longitude": -122.39537010000001
        },
      "primaryType": "restaurant",
      "editorialSummary": {
          "text": "Celeb chef Gastón Acurio serves Peruvian seafood in a large, partially outdoor space on the pier.",
          "languageCode": "en"
      },
      "websiteUri": "https://lamarcebicheria.com/san-francisco/",
      "shortFormattedAddress": "https://lamarcebicheria.com/san-francisco, Ferry Plaza #12, San Francisco"
  },
  {
      "id": "ChIJTel9dGCAhYARQGwrTfGZ07M",
      "types": [
              "greek_restaurant",
              "meal_takeaway",
              "restaurant",
              "food",
              "point_of_interest",
              "establishment"
          ],
      "location": {
              "latitude": 37.7970323,
              "longitude": -122.3997559
          },
      "formattedAddress": "200 Jackson St, San Francisco, CA 94111, USA",
      "rating": 4.7,
      "googleMapsUri": "https://maps.google.com/?cid=12957869814535908416&g_mp=EAAYASAA",
      "websiteUri": "https://kokkari.com/",
      "displayName": {
              "text": "Kokkari Estiatorio",
              "languageCode": "en"
          },
      "primaryType": "greek_restaurant",
      "shortFormattedAddress": "200 Jackson St, San Francisco",
      "editorialSummary": {
              "text": "Taverna-inspired cuisine served in a candlelit, wood-beamed dining room that attracts a chic crowd.",
              "languageCode": "en"
      }
  }
]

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