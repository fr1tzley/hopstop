import crypto, { KeyObject } from 'crypto';

let pubKey: any = undefined;
let publicKey: any = undefined;

// PEM File header/footer (need to remove for importing key)
const pemHeader = "-----BEGIN PUBLIC KEY-----";
const pemFooter = "-----END PUBLIC KEY-----";

export async function encryptData(message: string) {
    // Public key is not grabbed yet
    if (publicKey == undefined) {
        try {
            // No panic, public keys are meant to be seen
            let res = await fetch("http://localhost:3000/api/publicKey");
            let data = await res.json();
            pubKey = data.publicKey;
            
            // Decode base64 string
            pubKey = atob(pubKey);

            // Remove the header and footer by grabbing substring
            const keyContents = pubKey.replace(pemHeader, '').replace(pemFooter, '').replace(/\s+/g, '');

            // Turns the actual key portion of the public key into binary
            let binaryString = window.atob(keyContents);

            // Create intermediary Uint8Array
            const publicKeyUint8Array = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
                publicKeyUint8Array[i] = binaryString.charCodeAt(i);
            }

            // Convert the Uint8Array into buffer
            const publicKeyArrayBuffer = publicKeyUint8Array.buffer;

            // Import key as a CryptoKey
            publicKey = await window.crypto.subtle.importKey(
                "spki", // Format of the key material
                publicKeyArrayBuffer, // The Uint8Array containing your UTF-8 encoded key material
                { name: "RSA-OAEP", hash: "SHA-256" }, // Algorithm parameters (e.g., for AES-GCM)
                false, // Whether the key is extractable
                ["encrypt"] // Intended usages of the key);
            );
        } catch (e) {
            console.log(e)
        }
        
        
    }

    // Turn message into buffer
    const textEncoder = new TextEncoder();
    const messageBuffer = textEncoder.encode(message);

    // Encrypt the message
    let encryptedData = await window.crypto.subtle.encrypt(
        {
            name: "RSA-OAEP"
        },
        publicKey,
        messageBuffer
    )

    // Turn encrypted message back into base64
    const temp = new Uint8Array(encryptedData);
    const encryptedMessage = window.btoa(String.fromCharCode(...temp));
    console.log(encryptedMessage)
    return encryptedMessage;
}