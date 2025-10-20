import crypto from "crypto";
import fs from 'fs';
import * as dotenv from 'dotenv';

dotenv.config();

// Read for public and private keys
//const tempPriv = fs.readFileSync('privateKey.pem', 'utf8');
//console.log(Buffer.from(tempPriv, 'utf8').toString('base64'))
const tempPriv = Buffer.from(process.env.PRIVATE_KEY as string, 'base64').toString('ascii');
export const tempPub = fs.readFileSync('publicKey.pem', 'base64');
//export const tempPub = fs.readFileSync('publicKey.pem', 'utf8');

// Create private key from base64 string
const privateKey = crypto.createPrivateKey({
    key: tempPriv,
    format: 'pem',
    type: 'pkcs8',
    passphrase: process.env.PASSPHRASE
});

//const publicKey = crypto.createPublicKey(tempPub);

// Decrypting base64 message
export function decryptData(encryptedMessage: string): string {
    // Turn message into buffer
    const encryptedBuffer = Buffer.from(encryptedMessage, 'base64');
    const decryptedMessage = crypto.privateDecrypt(
        {
          key: privateKey,
          passphrase: process.env.PASSPHRASE,
          padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
          oaepHash: 'sha256',
        },
        encryptedBuffer
    );
    // Change decrypted message back to string
    return decryptedMessage.toString('utf8');
}