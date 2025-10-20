import crypto from "crypto";
import fs from 'fs';

const tempPub = fs.readFileSync('publicKey.pem', 'utf8');
const publicKey = crypto.createPublicKey(tempPub);

export function encryptData(message: string): string {
  let messageBuffer = Buffer.from(message, 'utf8');
  let encryptedMessage = crypto.publicEncrypt({
    key: publicKey,
    padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
    oaepHash: 'sha256'
  },
  messageBuffer);
  return encryptedMessage.toString('base64');
}