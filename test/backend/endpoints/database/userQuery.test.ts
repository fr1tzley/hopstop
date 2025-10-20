import { assert, expect } from 'chai';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import User from '../../../../src/backend/database/models/Users';
import app from '../../../../src/backend/index';
import { EmailError, PasswordError, UserError } from '../../../../src/backend/database/errors/DatabaseErrors';
import UserVerified from '../../../../src/backend/database/models/UserVerified';
import { encryptData } from './encryptionUtils';

let mongod: MongoMemoryReplSet;
let server: any;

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

describe('User account API calls', () => {
  describe('Sign Up', () => {
    afterEach( async function () {
      for (const key in mongoose.connection.collections) {
        await mongoose.connection.collections[key].deleteMany({});
      }
    })

    it('successful sign up', async function () {
      console.log("Start")
      const email = 'thefourfrogmen@gmail.com';
      const body = {
        email,
        name: "Frog",
        password: encryptData("12345!@#$%ASDFasdf")
      }
      const result = await fetch(`http://localhost:3001/api/users/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });

      const user = await User.find({
        email: email.toLowerCase()
      });
      expect(result.status).equal(201);
      expect(user[0].name).equals("Frog");
    });

    it('should fail as email exists', async function () {
      const email = 'thefourfrogmen@gmail.com';
      const body = {
        email,
        name: "Frog",
        password: encryptData("12345!@#$%ASDFasdf")
      }
      let result;
      result = await fetch(`http://localhost:3001/api/users/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      result = await fetch(`http://localhost:3001/api/users/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      const user = await User.find({
        email: email.toLowerCase()
      });
      expect(result?.status).equal(400);
      expect(user.length).equals(1);
    });
    it('should fail as email is invalid', async function () {
      const email = 'thefourfrogme@n@gmail.com';
      const body = {
        email,
        name: "Frog",
        password: encryptData("12345!@#$%ASDFasdf")
      }
      let result;
      result = await fetch(`http://localhost:3001/api/users/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      const user = await User.find({
        email: email.toLowerCase()
      });
      expect(result?.status).equal(400);
      expect(user.length).equals(0);
    });
    it('should fail as password is invalid', async function () {
      const email = 'thefourfrogmen@gmail.com';
      const body = {
        email,
        name: "Frog",
        password: encryptData("12345")
      }
      let result;
      result = await fetch(`http://localhost:3001/api/users/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      const user = await User.find({
        email: email.toLowerCase()
      });
      expect(result?.status).equal(400);
      expect(user.length).equals(0);      
    });
    it('should fail as missing email', async function () {
      const email = 'thefourfrogmen@gmail.com';
      const body = {
        name: "Frog",
        password: encryptData("12345!@#$%ASDFasdf")
      }
      let result;
      result = await fetch(`http://localhost:3001/api/users/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      const user = await User.find({
        email: email.toLowerCase()
      });
      expect(result?.status).equal(409);
      expect(user.length).equals(0);
    });
    it('should fail as missing password', async function () {
      const email = 'thefourfrogmen@gmail.com';
      const body = {
        name: "Frog",
        email
      }
      let result;
      result = await fetch(`http://localhost:3001/api/users/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      const user = await User.find({
        email: email.toLowerCase()
      });
      expect(result?.status).equal(409);
      expect(user.length).equals(0);
    });
    it('should fail as missing name', async function () {
      const email = 'thefourfrogmen@gmail.com';
      const body = {
        email,
        password: encryptData("12345!@#$%ASDFasdf")
      }
      let result;
      result = await fetch(`http://localhost:3001/api/users/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      const user = await User.find({
        email: email.toLowerCase()
      });
      expect(result?.status).equal(409);
      expect(user.length).equals(0);
    });
    it('should fail as name is not string', async function () {
      const email = 'thefourfrogmen@gmail.com';
      const body = {
        email,
        name: 123,
        password: encryptData("12345!@#$%ASDFasdf")
      }
      let result;
      result = await fetch(`http://localhost:3001/api/users/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      const user = await User.find({
        email: email.toLowerCase()
      });
      expect(result?.status).equal(409);
      expect(user.length).equals(0);
    });
    it('should fail as email is not string', async function () {
      const email = 123;
      const body = {
        email,
        name: "Frog",
        password: encryptData("12345!@#$%ASDFasdf")
      }
      let result;
      result = await fetch(`http://localhost:3001/api/users/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      expect(result?.status).equal(409);
    });
    it('should fail as password is not string', async function () {
      const email = 'thefourfrogmen@gmail.com';
      const body = {
        email,
        name: "Frog",
        password: 123
      }
      let result;
      result = await fetch(`http://localhost:3001/api/users/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      const user = await User.find({
        email: email.toLowerCase()
      });
      expect(result?.status).equal(409);
      expect(user.length).equals(0);
    });
  });

  describe('Sign In', () => {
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
      } catch (e) {
        console.log("Error: ", e)
      }
    });

    afterEach( async function () {
      for (const key in mongoose.connection.collections) {
        await mongoose.connection.collections[key].deleteMany({});
      }
    });

    it('successful sign in', async function () {
      const email = 'thefourfrogmen@gmail.com';
      const body = {
        email,
        name: "Frog",
        password: encryptData("12345!@#$%ASDFasdf")
      }
      const result = await fetch(`http://localhost:3001/api/users/user/${encodeURIComponent(body.email)}/${encodeURIComponent(body.password)}`);
      const data = await result.json();
      const user = await User.find({
        email: email.toLowerCase()
      });
      expect(result.status).equal(200);
      expect(user[0]._id.toString()).equals(data.id);
    });
    it('should fail as no email exists', async function () {
      const email = 'thethreefrogmen@gmail.com';
      const body = {
        email,
        name: "Frog",
        password: encryptData("12345!@#$%ASDFasdf")
      }
      let result;
      result = await fetch(`http://localhost:3001/api/users/user/${encodeURIComponent(body.email)}/${encodeURIComponent(body.password)}`);
      expect(result?.status).equal(400);
    });
    it('should fail as passwords are not equal', async function () {
      const email = 'thethreefrogmen@gmail.com';
      const body = {
        email,
        name: "Frog",
        password: encryptData("12345!@#$%ASDFa")
      }
      let result;
      result = await fetch(`http://localhost:3001/api/users/user/${encodeURIComponent(body.email)}/${encodeURIComponent(body.password)}`);
      expect(result?.status).equal(400);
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
