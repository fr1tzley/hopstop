import { assert, expect } from 'chai';
import { firstPOI, lastPOI } from './mockRouteCalls';
import { PlaceType } from '../../../src/backend/utils/models';

const body = { 
    "startPoint": { 
        "latitude": 49.2827291, 
        "longitude": -123.1207375 
    }, 
    "endPoint": { 
        "latitude": 47.6061389, 
        "longitude": -122.3328481 
    }, 
    "userPreferences": { 
        "detourRadius": 15, 
        "budget": 1, 
        "poiTypes": [PlaceType.PARK], 
        "numStops": 3, 
        "tripDateTime": "2025-07-04T04:18" 
    } 
}

describe('Generating Routes', () => {
    it('valid inputs to generate route', async function () {
        console.log("Start");
        const result = await fetch(`http://localhost:3001/api/route`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
        });
        const data = await result.json();
        expect(result.status).equal(200);
        expect(data.places.length).equal(body.userPreferences.numStops);
    });

    it('default inputs to generate route', async function () {
        let defaultUserPref = {
            startPoint: body.startPoint,
            endPoint: body.endPoint,
            userPreferences: {}
        };
        const result = await fetch(`http://localhost:3001/api/route`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(defaultUserPref)
        });
        const data = await result.json();
        expect(result.status).equal(200);
        expect(data.places.length).lessThanOrEqual(5);
    });
    it('should fail as missing start point', async function () {
        let missingStartPoint = {
            userPreferences: body.userPreferences,
            endPoint: body.endPoint
        };
        const result = await fetch(`http://localhost:3001/api/route`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(missingStartPoint)
        });
        expect(result.status).equal(400);
    });
    it('should fail as missing end point', async function () {
        let missingEndPoint = {
            userPreferences: body.userPreferences,
            startPoint: body.startPoint
        };
        const result = await fetch(`http://localhost:3001/api/route`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(missingEndPoint)
        });
        expect(result.status).equal(400);
    });
    it('successfully get new route with new POI at the end', async function () {
        const result = await fetch(`http://localhost:3001/api/getNewRoute`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(lastPOI)
        });
        const data = await result.json();
        expect(result.status).equal(200);
        expect(data.places.length).equal(3);
    });
    it('successfully get new route with new POI at the front', async function () {
        const result = await fetch(`http://localhost:3001/api/getNewRoute`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(firstPOI)
        });
        const data = await result.json();
        expect(result.status).equal(200);
        expect(data.places.length).equal(3);
    });
    it('successfully add no new POIs', async function () {
        let noExtraPOIs = {
            startPoint: lastPOI.startPoint,
            endPoint: lastPOI.endPoint,
            existingPOIs: lastPOI.existingPOIs,
            userPreferences: lastPOI.userPreferences
        }
        const result = await fetch(`http://localhost:3001/api/getNewRoute`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(noExtraPOIs)
        });
        const data = await result.json();
        expect(result.status).equal(200);
        expect(data.places.length).equal(2);
    });
});