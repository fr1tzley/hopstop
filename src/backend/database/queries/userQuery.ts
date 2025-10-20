import mongoose, { ObjectId } from 'mongoose';
import User from '../models/Users';
import crypto from 'crypto';
import util from 'util';
import { validateEmail, validatePassword } from '../../utils/utils';
import { EmailError, PasswordError, UserError, VerificationError } from '../errors/DatabaseErrors';
import { generateAccessToken, generateRefreshToken } from '../auth';
import Poi from '../models/POIs';
import { Terminal } from '@mui/icons-material';
import { UserAccount } from '../../utils/models';
import UserVerified from '../models/UserVerified';
const ObjectId = mongoose.Types.ObjectId;

const scrypt = util.promisify( crypto.scrypt );
const KEY_LENGTH = 64;

interface HashedPassword {
    salt: string,
    password: string,
    keylen: number
}

// validates password
async function hashPassword( password: string ): Promise<HashedPassword> {
    // create salt and hash
    const salt = crypto.randomBytes( 16 ).toString( 'hex' );
    const hashedPassword = await scrypt( password, salt, KEY_LENGTH );

    // turn hash into string
    if ( Buffer.isBuffer( hashedPassword ) ) {
        return { salt: salt, password: hashedPassword.toString( 'hex' ), keylen: KEY_LENGTH };
    }
    throw Error( 'Failed to hash password' );
}

async function verifyPassword( password: string, hashedPassword: HashedPassword ): Promise<boolean> {
    // hash given password
    let tempHashedPassword = await scrypt( password, hashedPassword.salt, hashedPassword.keylen );

    // check the two password strings are same
    if ( Buffer.isBuffer( tempHashedPassword ) ) {
        return crypto.timingSafeEqual( tempHashedPassword, Buffer.from( hashedPassword.password, 'hex' ));
    }
    throw Error( 'Failed to verify password' );
    
}

export async function userSignUp( email: string, password: string, name: string ): Promise<UserAccount> {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    try {
        // Ensure all queries done within one go, no other queries can be called during session
        session = await mongoose.startSession();
        session.startTransaction();
        
        // hash password
        let hashedPassword = await hashPassword( password );

        let userObject = {
            email: email.toLowerCase(),
            name: name,
            password: hashedPassword,
            likedPois: [],
            savedRoutes: [],
            tokenVersion: 0,
        }

        // Check whether user exists
        let userExists = await User.find({
            email: email.toLowerCase()
        }, null, { session });
        if ( userExists.length != 0 ) {
            throw new UserError( 'User exists' );
        }

        // insert new user
        let newUserId = await User.insertOne( userObject, { session } );
        let id = newUserId._id.toString();
        let uuid = crypto.randomUUID();
        await UserVerified.insertOne({
            userId: id,
            uuid: uuid,
            isVerified: false
        })

        await session.commitTransaction();
        return {
            // accessToken: generateToken(newUserId._id.toString()),
            id: newUserId._id.toString(),
            verificationUuid: uuid,
            name: name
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

export async function findVerifiedUser(userId: String, session: mongoose.mongo.ClientSession): Promise<mongoose.Document> {
    let userFound = await User.findOne({
        _id: userId,
    }, null, { session });

    if ( !userFound) {
        console.log("C")
        throw new UserError( 'User does not exist' );
    }

    let userVerifiedFound = await UserVerified.findOne({
        userId: userId
    }, null, {session});

    if (!userVerifiedFound) {
        throw new UserError( 'User verification does not exist' );
    } else if (!userVerifiedFound.isVerified) {
        throw new VerificationError('User is not verified.')
    }
    return userFound;
}

export async function verifyUser(uuid: String): Promise<any> {
    let session: mongoose.mongo.ClientSession | undefined = undefined;

    try {
        session = await mongoose.startSession();
        session.startTransaction();

        let row = await UserVerified.findOne({
            uuid: uuid
        }, null, { session });

        if (!row) {
            throw new UserError("Invalid UUID for verification")
        }
        
        await UserVerified.updateOne({
            uuid: uuid
        }, {
            $set: {
                isVerified: true
            }
        }, { session });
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

export async function userLogin( email: string, password: string ): Promise<any> {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    try {
        // Ensure all queries done within one go, no other queries can be called during session
        session = await mongoose.startSession();
        session.startTransaction();

        // Check is user's account exists or not
        let user = await User.find({
            email: email.toLowerCase()
        }, null, { session });
        if ( user.length == 0 ) {
            throw new EmailError( 'Email is incorrect' )
        }
        if ( user.length > 1 ) {
            throw Error( 'NANI? Quantum email' )
        }

        let userVerifiedFound = await UserVerified.findOne({
            userId: user[0]._id
        }, null, {session});

        if (!userVerifiedFound) {
            throw new UserError( 'User verification does not exist' );
        } else if (!userVerifiedFound.isVerified) {
            throw new VerificationError('User is not verified.')
        }

        // Check password is valid
        if ( user[0].password != undefined ) {
            let isEqual = await verifyPassword( password, user[0].password );
            if ( !isEqual ) {
                throw new PasswordError( 'Password is not equal' );
            }

            await session.commitTransaction();
            // return user's account's public details
            return {
                id: user[0]._id.toString(),
                accessToken: generateAccessToken(user[0]._id.toString()),
                refreshToken: generateRefreshToken(user[0]._id.toString(), user[0].tokenVersion),
                name: user[0].name
            };
        }
        throw Error( 'NANI? Missing password?!' )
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

export async function searchPOIs(searchTerms: String[], userId: String, offset: number = 0, limit?: number) {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    let retval: any[] = []
    try {
        session = await mongoose.startSession();
        session.startTransaction();
        const fields = [
            "formattedAddress",
            "displayName.text",
            "editorialSummary.text",
            "category",
            "generativeSummary.overview.text"
        ]

        let userFound = await findVerifiedUser(userId, session);


        const query = {
            $and: [
                {$and: searchTerms.map(
                    (term: String) => { 
                        return {
                        $or: fields.map(field => {
                            return {[field]: {$regex: term, $options:"i"}}
                            })
                        }
                    }
                )},
                {
                    placeId: {$in: (userFound as any).likedPois}
                }
            ]
            
        }
        
        // Build query with pagination and order by newest first
        let dbQuery = Poi.find(query).sort({ _id: -1 });
        if (offset > 0) {
            dbQuery = dbQuery.skip(offset);
        }
        if (limit) {
            dbQuery = dbQuery.limit(limit);
        }
        
        const results = await dbQuery;
        if (results.length > 0) {
            retval = results.map(doc => doc.toObject());
            retval = retval.map((poi) => {
                poi.id = poi.placeId;
                return poi;
            })
        } 
        return retval;
    } catch( error ) {
        if ( session != undefined ) {
            await session.abortTransaction();   
        }
        throw error;
    } finally {
        if ( session != undefined ) {
            session.endSession();
        }
    }
}

// Used for getting user after refreshing the token (usually upon refresh of page)
export async function getUserById(userId: string) {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    try {
        // Ensure all queries done within one go, no other queries can be called during session
        session = await mongoose.startSession();
        session.startTransaction();

        let user = await User.find({
            _id: userId
        }, null, {session});
        if ( user.length == 0 ) {
            throw new UserError("User not found");
        }
        await session.commitTransaction();
        return user[0].name;
    } catch( error ) {
        if ( session != undefined ) {
            await session.abortTransaction();   
        }
        throw error;
    } finally {
        if ( session != undefined ) {
            session.endSession();
        }
    }
}

// Checks whether user exists and the token version is correct
export async function getUser(userId: string, tokenVersion: number): Promise<boolean> {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    try {
        // Ensure all queries done within one go, no other queries can be called during session
        session = await mongoose.startSession();
        session.startTransaction();

        let user = await User.find({
            _id: userId
        }, null, {session});
        if ( user.length == 0 || user[0].tokenVersion != tokenVersion ) {
            await session.commitTransaction();
            return false;
        }
        await session.commitTransaction();
        return true;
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

export async function incrementTokenVersion(userId: string) {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    try {
        // Ensure all queries done within one go, no other queries can be called during session
        session = await mongoose.startSession();
        session.startTransaction();

        let user = await User.find({
            _id: new ObjectId(userId)
        }, null, {session});
        if ( user.length == 0 ) {
            throw new UserError( "No authorized user" );
        }

        console.log(JSON.stringify(user))

        // increase token version
        let res = await User.updateOne({
            _id: userId
        }, 
        {
            $inc: {
                tokenVersion: 1
            }
        }, {session});
        console.log(res)

        await session.commitTransaction();
    } catch( error ) {
        if ( session != undefined ) {
            await session.abortTransaction();   
        }
        throw error;
    } finally {
        if ( session != undefined ) {
            session.endSession();
        }
    }
}

export async function migrateUserVerifications(): Promise<{ created: number, skipped: number }> {
    let session: mongoose.mongo.ClientSession | undefined = undefined;
    try {
        session = await mongoose.startSession();
        session.startTransaction();

        let allUsers = await User.find({}, null, { session });
        console.log(`Found ${allUsers.length} users to check for verification records`);

        let createdCount = 0;
        let skippedCount = 0;

        for (let user of allUsers) {
            let existingVerification = await UserVerified.findOne({
                userId: user._id
            }, null, { session });

            if (!existingVerification) {
                let uuid = crypto.randomUUID();
                await UserVerified.insertOne({
                    userId: user._id,
                    uuid: uuid,
                    isVerified: true 
                }, { session });
                
                console.log(`Created verification record for user ${user._id} with UUID ${uuid}`);
                createdCount++;
            } else {
                console.log(`User ${user._id} already has verification record, skipping`);
                skippedCount++;
            }
        }

        await session.commitTransaction();
        console.log(`Migration completed: ${createdCount} records created, ${skippedCount} users skipped`);
        
        return { created: createdCount, skipped: skippedCount };
    } catch( error ) {
        if ( session != undefined ) {
            await session.abortTransaction();   
        }
        throw error;
    } finally {
        if ( session != undefined ) {
            session.endSession();
        }
    }
}