const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const SALT_LENGTH = 32;
const KEY_LENGTH = 32;
const ITERATIONS = 100000;
const HASH_ALGORITHM = 'sha256';

let encryptionKey = null;

function getEncryptionKey() {
  if (encryptionKey) {
    return encryptionKey;
  }

  const keyMaterial = process.env.ENCRYPTION_KEY || 'default-dev-key-change-in-production';
  const salt = process.env.ENCRYPTION_SALT || 'default-salt-change-in-production';
  
  encryptionKey = crypto.pbkdf2Sync(keyMaterial, salt, ITERATIONS, KEY_LENGTH, 'sha256');
  return encryptionKey;
}

function encrypt(text) {
  if (!text || typeof text !== 'string') {
    throw new Error('Invalid text to encrypt');
  }

  const iv = crypto.randomBytes(IV_LENGTH);
  const key = getEncryptionKey();
  
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  
  const authTag = cipher.getAuthTag();
  
  const result = Buffer.concat([iv, authTag, encrypted]);
  return result.toString('base64');
}

function decrypt(encryptedBase64) {
  if (!encryptedBase64 || typeof encryptedBase64 !== 'string') {
    throw new Error('Invalid encrypted data');
  }

  const encrypted = Buffer.from(encryptedBase64, 'base64');
  const key = getEncryptionKey();
  
  const iv = encrypted.slice(0, IV_LENGTH);
  const authTag = encrypted.slice(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const ciphertext = encrypted.slice(IV_LENGTH + AUTH_TAG_LENGTH);
  
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

function hashMetadata(value) {
  if (!value || typeof value !== 'string') {
    throw new Error('Invalid value to hash');
  }
  
  return crypto.createHash(HASH_ALGORITHM).update(value).digest('hex');
}

function generateKeyPair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: {
      type: 'spki',
      format: 'pem'
    },
    privateKeyEncoding: {
      type: 'pkcs8',
      format: 'pem'
    }
  });
  
  return { publicKey, privateKey };
}

function encryptWithPublicKey(text, publicKeyPem) {
  const publicKey = crypto.createPublicKey(publicKeyPem);
  const encrypted = crypto.publicEncrypt(publicKey, Buffer.from(text, 'utf8'));
  return encrypted.toString('base64');
}

function decryptWithPrivateKey(encryptedBase64, privateKeyPem) {
  const privateKey = crypto.createPrivateKey(privateKeyPem);
  const encrypted = Buffer.from(encryptedBase64, 'base64');
  const decrypted = crypto.privateDecrypt(privateKey, encrypted);
  return decrypted.toString('utf8');
}

module.exports = {
  encrypt,
  decrypt,
  hashMetadata,
  getEncryptionKey,
  generateKeyPair,
  encryptWithPublicKey,
  decryptWithPrivateKey,
  ALGORITHM,
  HASH_ALGORITHM
};
