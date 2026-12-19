#!/usr/bin/env node

const { createClient } = require('valkey');
const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

function getEncryptionKey() {
  return crypto.pbkdf2Sync(process.env.ENCRYPTION_KEY, process.env.ENCRYPTION_SALT, 100000, 32, 'sha256');
}

function decrypt(encryptedBase64) {
  const encrypted = Buffer.from(encryptedBase64, 'base64');
  const key = getEncryptionKey();
  const iv = encrypted.slice(0, IV_LENGTH);
  const authTag = encrypted.slice(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const ciphertext = encrypted.slice(IV_LENGTH + AUTH_TAG_LENGTH);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

(async () => {
  const client = createClient({ url: 'valkey://localhost:6379' });
  await client.connect();
  console.log('=== Decrypted Stream Data ===\n');
  
  const results = await client.xread({ streams: { key: 'text-stream', id: '0' }, count: 10 });
  if (results && results.length > 0) {
    for (const entry of results[0].messages) {
      const data = entry.data;
      try {
        const decrypted = decrypt(data.text);
        console.log('Project:', data.projectName);
        console.log('Path:', data.relativePath);
        console.log('File:', data.sourceFileName);
        console.log('Decrypted Text:', decrypted);
        console.log('---');
      } catch (e) {
        console.error('Decryption failed:', e.message);
      }
    }
  }
  await client.disconnect();
  process.exit(0);
})().catch(console.error);
