import mongoose, { ObjectId } from 'mongoose';
import User from '../models/Users';
import Route from '../models/Routes';
import Poi from '../models/POIs';
import { PlaceCategories, Point, UserPreferences } from '../../utils/models';
import { POIError, RouteError, UserError } from '../errors/DatabaseErrors';
import { FullRouteResultDatabase, PlaceDatabaseData } from '../models';
import { getPOIFromID } from '../../pathing/getPOIs';
import { findVerifiedUser } from './userQuery';

const ObjectId = mongoose.Types.ObjectId;
mongoose.set('id', false);

export async function getRoute( userId: string, routeId: string) {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    try {
        session = await mongoose.startSession();
        session.startTransaction();

        await findVerifiedUser(userId, session);

        let savedRoutes = await User.aggregate([
            {
                $match: {
                    _id: new ObjectId( userId )
                }
            },
            {
                $lookup: {
                    from: 'routes',
                    let: { 'route': '$savedRoutes' },
                    pipeline: [{ 
                        "$match": { 
                            "$expr": { "$in": [ "$_id", "$$route" ] }
                        } 
                    },
                    {
                        $lookup: {
                            from: 'pois',
                            localField: 'pois',
                            foreignField: 'placeId',
                            as: 'PoiDetails'
                        }
                    }],
                    as: 'savedRoutesDetails',
                }
            }
        ], { session } );
        //console.log(JSON.stringify(savedRoutes));

        // sanity checks
        if ( savedRoutes.length == 0 ) {
            throw new UserError( 'Querying missing user' );
        }
        if ( savedRoutes.length > 1 ) {
            throw Error( 'MongoDB is lying!' );
        }

        // Get the saved routes details isolated
        let savedRoutesDetails = [];
        if ( savedRoutes[0].savedRoutesDetails.length > 0 ) {
            savedRoutesDetails = savedRoutes[0].savedRoutesDetails.map((poi: any) => {
                poi.id = poi.placeId;
                return poi;
            });;
        }

        // get list of liked POIs
        let likedPoiIdsAsString = savedRoutes[0].likedPois.map( ( poi: ObjectId ) => poi.toString() );

        await session.commitTransaction();
        return {
            savedRoutesDetails,
            likedPoiIdsAsString
        };

    } catch( error ) {
        if ( session != undefined ) {
            await session.abortTransaction();   
        }
        throw error;
    } finally {
        if ( session  != undefined ) {
            session.endSession();
        }
    }
}

export async function getPOIs(poiIds: string[]) {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    const foundPOIs: any[] = []
    try {
        session = await mongoose.startSession();
        session.startTransaction();

        for( let placeId of poiIds ) {
            let foundPoi: any = await Poi.findOne({
                placeId: placeId
            }, null, { session });

            if (!foundPoi) {
                const poiIPlace = await getPOIFromID(placeId);
                // TODO fix this for different price level stirngs
                if (typeof poiIPlace?.priceLevel === "string") {
                    poiIPlace.priceLevel = null;
                }
                if (!poiIPlace) {
                    throw new Error(`Could not find POI with id${placeId}`)
                }
                let POI: any = poiIPlace;
                POI.placeId = placeId;
                let added = await Poi.replaceOne({
                    placeId: placeId
                }, POI, { session, upsert: true } );
                POI.id = placeId;
                foundPOIs.push(POI);
            } else {
                let poi = Object.assign({}, foundPoi.toJSON()) 
                poi.id = placeId;
                foundPOIs.push(poi);
            }

        }
        await session.commitTransaction();
        
    } catch( error ) {
        if ( session != undefined ) {
            await session.abortTransaction();   
        }
        throw error;
    } finally {
        if ( session  != undefined ) {
            session.endSession();
        }
        return foundPOIs;
    }
}

export async function getListOfRoutes( userId: string, offset: number = 0, limit?: number ) {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    try {
        session = await mongoose.startSession();
        // Ensure that everything runs atomically, nothing will intercept and affect the database while this function runs
        session.startTransaction();

        // Check user exists
        await findVerifiedUser(userId, session);

        // Build pipeline without pagination for routes lookup
        let routePipeline: any[] = [
            { 
                "$match": { 
                    "$expr": { "$in": [ "$_id", "$$route" ] }
                } 
            },
            {
                $addFields: {
                    __order: { $indexOfArray: ["$$route", "$_id"] }
                }
            },
            {
                $sort: { __order: 1 }
            },
            {
                $lookup: {
                    from: 'pois',
                    localField: 'pois',
                    foreignField: 'placeId',
                    as: 'PoiDetails'
                }
            },
            {
                $unset: "__order"
            }
        ];

        // Build main aggregation pipeline with pagination
        let mainPipeline: any[] = [
            {
                $match: {
                    _id: new ObjectId( userId )
                }
            },
            {
                $addFields: {
                    reversedSavedRoutes: { $reverseArray: "$savedRoutes" }
                }
            },
            {
                $lookup: {
                    from: 'routes',
                    let: { 'route': '$reversedSavedRoutes' },
                    pipeline: routePipeline,
                    as: 'savedRoutesDetails',
                }
            },
            {
                $addFields: {
                    totalCount: { $size: '$savedRoutesDetails' }
                }
            }
        ];

        // Add pagination to main pipeline
        if (offset > 0) {
            mainPipeline.push({
                $addFields: {
                    savedRoutesDetails: { $slice: ['$savedRoutesDetails', offset, limit || { $size: '$savedRoutesDetails' }] }
                }
            });
        } else if (limit) {
            mainPipeline.push({
                $addFields: {
                    savedRoutesDetails: { $slice: ['$savedRoutesDetails', 0, limit] }
                }
            });
        }

        // get the saved routes from the user by aggregating it with the routes and the POIs
        let savedRoutes = await User.aggregate(mainPipeline, { session } );
        //console.log(JSON.stringify(savedRoutes));

        // sanity checks
        if ( savedRoutes.length == 0 ) {
            throw new UserError( 'Querying missing user' );
        }
        if ( savedRoutes.length > 1 ) {
            throw Error( 'MongoDB is lying!' );
        }

        // Get the saved routes details isolated
        let savedRoutesDetails = [];
        if ( savedRoutes[0].savedRoutesDetails.length > 0 ) {
            savedRoutesDetails = savedRoutes[0].savedRoutesDetails;
        }

        // get list of liked POIs
        let likedPoiIdsAsString = savedRoutes[0].likedPois.map( ( poi: ObjectId ) => poi.toString() );

        await session.commitTransaction();
        return {
            savedRoutesDetails,
            likedPoiIdsAsString,
            totalCount: savedRoutes[0].totalCount || 0
        };

    } catch( error ) {
        if ( session != undefined ) {
            await session.abortTransaction();   
        }
        throw error;
    } finally {
        if ( session  != undefined ) {
            session.endSession();
        }
    }
}

/* export async function getRouteDetails( userId: string, routeId: string ) {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    try {
        session = await mongoose.startSession();
        // Ensure that everything runs atomically, nothing will intercept and affect the database while this function runs
        session.startTransaction();

        

        await session.commitTransaction();

    } catch( error ) {
        if ( session != undefined ) {
            await session.abortTransaction();   
        }
        throw error;
    } finally {
        if ( session  != undefined ) {
            session.endSession();
        }
    }
} */

export async function updateRoute( userId: string, routeId: string, startDest: string, startCoord: Point, endDest: string, endCoord: Point, poiIds: string[], routeData: FullRouteResultDatabase, userPreferences: any, name?: string, extraObj?: any ) {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    try {
        session = await mongoose.startSession();
        // Ensure that everything runs atomically, nothing will intercept and affect the database while this function runs
        session.startTransaction();

        // Check user exists
        await findVerifiedUser(userId, session);

        // check route exists
        let routeFound = await Route.find({
            _id: routeId,
        }, null, { session });

        if ( routeFound.length == 0 ) {
            console.log("B")
            throw new RouteError( 'Route does not exist' );
        }

        // Check user has this route (others should not be able to delete your route)
        let userHasRoute = await User.find({
            _id: userId,
            savedRoutes: {
                $in: [ routeId ]
            }
        }, null, { session });

        if ( userHasRoute.length == 0 ) {
            console.log("A")
            throw new RouteError( 'Route not found linked with user' );
        }

        // update/add all POIs along route
        for( let placeId of poiIds ) {
            let foundPoi = await Poi.find({
                placeId: placeId
            }, null, { session });

            if ( foundPoi.length > 1 ) {
                console.log( 'Duplicate POIs found!!!' );
            }
            if (!foundPoi) {
                const poiIPlace = await getPOIFromID(placeId);
                if (!poiIPlace) {
                    throw new Error(`Could not find POI with id${placeId}`)
                }
                let POI: any = poiIPlace;
                POI.placeId = placeId;
                let added = await Poi.replaceOne({
                    placeId: placeId
                }, POI, { session, upsert: true } );
            }

        }


        // get POI ids
        let poiPlaceIds = poiIds;
        let routeObj;

        // setup route for storing
        if ( extraObj != undefined ) {
            routeObj = {
                startDest,
                startCoord,
                endDest,
                endCoord,
                routeData,
                pois: poiPlaceIds,
                userPreferences,
                name,
                extraObj
            }
        } else {
            routeObj = {
                startDest,
                startCoord,
                endDest,
                endCoord,
                pois: poiPlaceIds,
                routeData,
                userPreferences,
                name
            }
        }

        // update a route using the route id
        await Route.replaceOne({
            _id: routeId
        }, routeObj, { session } );

        await session.commitTransaction();

    } catch( error ) {
        if ( session != undefined ) {
            await session.abortTransaction();   
        }
        throw error;
    } finally {
        if ( session  != undefined ) {
            session.endSession();
        }
    }
}

export async function saveRoute( userId: string, startDest: string, startCoord: Point, endDest: string, endCoord: Point, poiIds: string[], routeData: FullRouteResultDatabase, userPreferences: UserPreferences, name?: string, extraObj?: any ): Promise<any> {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    try {
        session = await mongoose.startSession();
        // Ensure that everything runs atomically, nothing will intercept and affect the database while this function runs
        session.startTransaction();

        // Check user exists
        await findVerifiedUser(userId, session);

        // for each poi, add the POI into the database (or update POI)

        for( let placeId of poiIds ) {
            let foundPoi = await Poi.find({
                placeId: placeId
            }, null, { session });

            if ( foundPoi.length > 1 ) {
                throw new Error( 'Duplicate POIs found!!!' );
            }
            if (!foundPoi) {
                const poiIPlace = await getPOIFromID(placeId);
                if (!poiIPlace) {
                    throw new Error(`Could not find POI with id${placeId}`)
                }
                let POI: any = poiIPlace;
                POI.placeId = placeId;
                let added = await Poi.replaceOne({
                    placeId: placeId
                }, POI, { session, upsert: true } );
                console.log("Added for POI: ", placeId)
            }

        }

        let routeObj: any;

        // setup route data to store
        if ( extraObj != undefined ) {
            routeObj = {
                startDest,
                startCoord,
                endDest,
                endCoord,
                routeData,
                pois: poiIds,
                name,
                extraObj
            }
        } else {
            routeObj = {
                startDest,
                startCoord,
                endDest,
                endCoord,
                pois: poiIds,
                routeData,
                name
            }
        }
        if ( userPreferences != undefined ) {
            routeObj.userPreferences = userPreferences;
        }

        // store
        let savedRoute: any = await Route.insertOne( routeObj, { session } );

        let success = await User.updateOne({
            _id: userId
        },
        {
            $push: {
                savedRoutes: savedRoute._id
            }
        }, { session });

        await session.commitTransaction();
        return savedRoute._id;
    } catch( error ) {
        if ( session != undefined ) {
            await session.abortTransaction();   
        }
        throw error;
    } finally {
        if ( session  != undefined ) {
            session.endSession();
        }
    }
}

export async function unsaveRoute( userId: string, routeId: string ) {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    try {
        session = await mongoose.startSession();
        // Ensure that everything runs atomically, nothing will intercept and affect the database while this function runs
        session.startTransaction();

        // Check user exists
        await findVerifiedUser(userId, session);

        // sanity check for route
        let check = await User.find({
            _id: userId,
            savedRoutes: {
                $in: [ routeId ]
            }
        }, null, { session });

        if ( check.length == 0 ) {
            console.log( 'route does not exist?' )
        }

        // remove route from user saved routes list
        let success = await User.updateOne({
            _id: userId
        },
        {
            $pull: {
                savedRoutes: routeId
            }
        }, { session });

        // sanity check whether route exists or not
        let result = await Route.find({
            _id: routeId
        }, null, { session });

        if ( result.length == 0 ) {
            console.log( 'Missing route' );
        }
        if ( result.length > 1 ) {
            throw new Error( 'Duplicate routes' );
        }

        //let pois = result[0].pois;

        // delete route from database
        await Route.deleteOne({
            _id: routeId
        }, { session });

        /* for( let poi of pois ) {
            await removeIfStalePOI( poi.toString(), session );
        } */

        await session.commitTransaction();

    } catch( error ) {
        if ( session != undefined ) {
            await session.abortTransaction();   
        }
        throw error;
    } finally {
        if ( session  != undefined ) {
            session.endSession();
        }
    }
}

export async function searchRoutes(searchTerms: String[], userId: String, offset: number = 0, limit?: number) {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    let retval: any[] = []
    try {
        session = await mongoose.startSession();
        session.startTransaction();

        const routeFields = [
            "endDest",
            "name",
            "startDest"
        ]
        const poiFields = [
            "formattedAddress",
            "displayName.text",
            "displayName",
            "editorialSummary.text",
            "category",
            "generativeSummary.overview.text"
        ]

        let userFound: any = await findVerifiedUser(userId, session);

        console.log(userFound.savedRoutes)
        const savedRouteObjectIds = userFound.savedRoutes.map((id: string | mongoose.Types.ObjectId) => 
            typeof id === 'string' ? new mongoose.Types.ObjectId(id) : id
        );

        const query: any = [
            {
            $match: {
                _id: { $in: savedRouteObjectIds }
            }
            },
            {
                $lookup: {
                from: "pois",
                localField:"pois",
                foreignField:"placeId",
                as: "associatedPOI"
                }
            },
            {
                $match:{
                    $and: [
                        {
                            $and: searchTerms.map(
                        (term: String) => {
                            return {
                                $or: [
                                ...routeFields.map(field => ({
                                    [field]: { $regex: term, $options: "i" }
                                })),
                                {
                                "associatedPOI": {
                                    $elemMatch: {
                                        $or: poiFields.map(field => ({
                                            [field]: { $regex: term, $options: "i" }
                                        }))
                                    }
                                }}]
                            }
                        }
                    )
                        }
                    ]
                    
                }
            },
            
            {
                $project: {
                    associatedPOI: 0
                }
            },
            {
                $sort: { _id: -1 }
            }
        ]

        // First get the total count without pagination
        const countQuery: any = [...query, { $count: "total" }];
        const totalCountResult = await Route.aggregate(countQuery, { session });
        const totalCount = totalCountResult.length > 0 ? totalCountResult[0].total : 0;

        if (offset > 0) {
            query.push({ $skip: offset } as any);
        }
        if (limit) {
            query.push({ $limit: limit } as any);
        }
        
        const results = await Route.aggregate(query, { session })
        if (results.length > 0) {
            retval = results;
        } 
        return {
            searchResults: retval,
            totalCount: totalCount
        };
    } catch( error ) {
        if ( session != undefined ) {
            await session.abortTransaction();   
        }
        throw error;
    } finally {
        if ( session  != undefined ) {
            session.endSession();
        }
    }
}

export async function getLikedPOIs( userId: string, offset: number = 0, limit?: number ): Promise<any[]> {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    try {
        session = await mongoose.startSession();
        // Ensure that everything runs atomically, nothing will intercept and affect the database while this function runs
        session.startTransaction();

        // Check user exists
        await findVerifiedUser(userId, session);

        // Build aggregation pipeline with pagination
        let pipeline: any[] = [
            {
                $match: {
                    _id: new ObjectId( userId )
                }
            },
            {
                $lookup: {
                    from: 'pois',
                    localField: 'likedPois',
                    foreignField: 'placeId',
                    as: 'likedPoisDetails'
                }
            },
            {
                $addFields: {
                    likedPoisDetails: {
                        $map: {
                            input: { $reverseArray: "$likedPois" },
                            as: "poiId",
                            in: {
                                $arrayElemAt: [
                                    {
                                        $filter: {
                                            input: "$likedPoisDetails",
                                            cond: { $eq: ["$$this.placeId", "$$poiId"] }
                                        }
                                    },
                                    0
                                ]
                            }
                        }
                    }
                }
            },
            {
                $addFields: {
                    totalCount: { $size: '$likedPoisDetails' }
                }
            },
            {
                $project: {
                    likedPoisDetails: { $slice: ["$likedPoisDetails", offset, limit || { $size: "$likedPoisDetails" }] },
                    totalCount: 1
                }
            }
        ];

        // Get liked pois with their details
        let likedPois = await User.aggregate(pipeline, { session });

        // sanity checks
        if ( likedPois.length == 0 ) {
            throw new UserError( 'Querying missing user' );
        }
        if ( likedPois.length > 1 ) {
            throw Error( 'MongoDB is lying!' );
        }
        //console.log(JSON.stringify(likedPois))
        // format return
        let likedPoisDetails = [];
        if ( likedPois[0].likedPoisDetails.length > 0 ) {
            likedPoisDetails = likedPois[0].likedPoisDetails.map((poi: any) => {
                poi.id = poi.placeId;
                return poi;
            });
        }

        await session.commitTransaction();
        return {
            likedPOIs: likedPoisDetails,
            totalCount: likedPois[0].totalCount || 0
        } as any;

    } catch( error ) {
        if ( session != undefined ) {
            await session.abortTransaction();   
        }
        throw error;
    } finally {
        if ( session  != undefined ) {
            session.endSession();
        }
    }
}

export async function addLikedPOI( userId: string, placeObj: PlaceDatabaseData ) {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    try {
        session = await mongoose.startSession();
        // Ensure that everything runs atomically, nothing will intercept and affect the database while this function runs
        session.startTransaction();

        // Check user exists
        await findVerifiedUser(userId, session);

        let placeId = placeObj.id;

        // sanity check
        let poi = await Poi.find({
            placeId: placeId
        }, null, { session });

        if ( poi.length > 1 ) {
            throw Error( 'Duplicate POIs found!!!' );
        }

        // Add/Update POI in database
        let tempObj: any = Object.assign({}, placeObj);
        tempObj.placeId = placeId;
        await Poi.replaceOne({
            placeId: placeId
        }, tempObj, { session, upsert: true } );
        
        // put POI in liked pois array for user
        let success = await User.updateOne({
            _id: userId,
            likedPois: {
                $not: {
                    $in: [ placeId ]
                }
            }
        },
        {
            $push: {
                likedPois: placeId
            }
        }, { session });

        console.log( success );

        await session.commitTransaction();

    } catch( error ) {
        if ( session != undefined ) {
            await session.abortTransaction();   
        }
        throw error;
    } finally {
        if ( session  != undefined ) {
            session.endSession();
        }
    }
}

export async function deleteLikedPOI( userId: string, placeId: string ) {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    try {
        session = await mongoose.startSession();
        // Ensure that everything runs atomically, nothing will intercept and affect the database while this function runs
        session.startTransaction();

        // Check user exists
        let userFound = await findVerifiedUser(userId, session);

        // Check POI exists
        let poi = await Poi.find({
            placeId: placeId
        }, null, { session });

        if ( poi.length == 0 ) {
            throw new POIError( 'POI does not exist' );
        }

        // Check POI exists in user liked poi list
        let check = await User.find({
            _id: userId,
            likedPois: {
                $in: [ placeId ]
            }
        }, null, { session });

        if ( check.length == 0 ) {
            console.log( 'No POI found in user list.' );
            await session.commitTransaction();
            return;
        }

        // remove POI from liked poi list for user
        await User.updateOne({
            _id: userId
        },
        {
            $pull: {
                likedPois: placeId
            }
        }, { session })

        // await removeIfStalePOI( placeId, session );

        console.log("POI deleted");

        await session.commitTransaction();

    } catch( error ) {
        if ( session != undefined ) {
            await session.abortTransaction();   
        }
        throw error;
    } finally {
        if ( session  != undefined ) {
            session.endSession();
        }
    }
}


/* async function removeIfStalePOI( placeId: string, session: mongoose.mongo.ClientSession ) {
    try {
        let users = await User.find({
            likedPois: {
                $in: [ placeId ]
            }
        }, null, { session });
    
        let routes = await Route.find({
            pois: {
                $in: [ placeId ]
            }
        }, null, { session });
    
        if ( users.length == 0 && routes.length == 0 ) {
            let success = await Poi.deleteOne({
                placeId: placeId
            }, { session });
        }
    } catch( error ) {
        throw error;
    }
} */