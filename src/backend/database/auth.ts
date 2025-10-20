import jwt, { JwtPayload } from 'jsonwebtoken';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { AuthError } from './errors/DatabaseErrors';
dotenv.config();

// Generates the access token for users to stay logged in and authenticated
export function generateAccessToken(userId: string): string {
    const secret = process.env.SECRET_KEY;
    return jwt.sign({ userId: userId }, secret!, { expiresIn: '15m' });
};

// Generates the refresh token for users to stay logged in while being inactive and stay authenticated
export function generateRefreshToken(userId: string, tokenVersion: number): string {
    const secret = process.env.REFRESH_SECRET_KEY;
    return jwt.sign({ userId: userId, tokenVersion: tokenVersion }, secret!, { expiresIn: '2d' });
};

// Authenticate user based on access token
export function authenticateUser(authorizationToken: string): string {

    // bearer authorizationToken
    const token = authorizationToken.split(' ')[1];

    // no token
    if (token == null) {
        throw new AuthError('Unauthorized access'); // Unauthorized
    }

    const secret = process.env.SECRET_KEY;

    let userId: string;

    try {
        // Check token and return data from token
        const decoded = jwt.verify(token, secret!);
        return (decoded as JwtPayload).userId;
    } catch (err) {
        throw new AuthError('Unauthorized access');
    }
}

// Authenticate users via refresh token
export function authenticateUserRefreshToken(refreshToken: string): JwtPayload {
    const secret = process.env.REFRESH_SECRET_KEY;

    try {
        // Check token and return data from token
        const decoded = jwt.verify(refreshToken, secret!);
        return (decoded as JwtPayload);
    } catch (err) {
        throw new AuthError('Unauthorized access');
    }
}