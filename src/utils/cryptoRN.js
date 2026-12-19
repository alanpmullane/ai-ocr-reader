import * as Crypto from 'expo-crypto';

const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

let encryptionKey = null;

function getEncryptionKey() {
  if (encryptionKey) {
    return encryptionKey;
  }

  const keyMaterial = 'default-dev-key-change-in-production';
  const salt = 'default-salt-change-in-production';
  
  const combined = keyMaterial + salt;
  encryptionKey = Buffer.alloc(32, 0);
  for (let i = 0; i < 32; i++) {
    encryptionKey[i] = combined.charCodeAt(i % combined.length);
  }
  return encryptionKey;
}

export async function encrypt(text) {
  if (!text || typeof text !== 'string') {
    throw new Error('Invalid text to encrypt');
  }

  const iv = await Crypto.getRandomBytesAsync(IV_LENGTH);
  const key = getEncryptionKey();
  
  const textBuffer = Buffer.from(text, 'utf8');
  const encrypted = await aesEncrypt(textBuffer, key, iv);
  
  const result = Buffer.concat([Buffer.from(iv), encrypted]);
  return result.toString('base64');
}

export async function decrypt(encryptedBase64) {
  if (!encryptedBase64 || typeof encryptedBase64 !== 'string') {
    throw new Error('Invalid encrypted data');
  }

  const encrypted = Buffer.from(encryptedBase64, 'base64');
  const key = getEncryptionKey();
  
  const iv = encrypted.slice(0, IV_LENGTH);
  const ciphertext = encrypted.slice(IV_LENGTH);
  
  const decrypted = await aesDecrypt(ciphertext, key, iv);
  return decrypted.toString('utf8');
}

export async function hashMetadata(value) {
  if (!value || typeof value !== 'string') {
    throw new Error('Invalid value to hash');
  }
  
  return await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    value
  );
}

async function aesEncrypt(data, key, iv) {
  const crypto = await import('react-native-crypto');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([encrypted, authTag]);
}

async function aesDecrypt(encryptedWithTag, key, iv) {
  const crypto = await import('react-native-crypto');
  const encrypted = encryptedWithTag.slice(0, -AUTH_TAG_LENGTH);
  const authTag = encryptedWithTag.slice(-AUTH_TAG_LENGTH);
  
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

export const ALGORITHM = 'aes-256-gcm';
export const HASH_ALGORITHM = 'SHA-256';
