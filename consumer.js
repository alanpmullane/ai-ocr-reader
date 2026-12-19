#!/usr/bin/env node

const { createClient } = require('valkey');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const VALKEY_HOST = process.env.VALKEY_HOST || 'localhost';
const VALKEY_PORT = process.env.VALKEY_PORT || 6379;
const STREAM_KEY = 'text-stream';
const OUTPUT_BASE_DIR = process.env.OUTPUT_BASE_DIR || './target-code';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

let valkeyClient;
let lastStreamId = '0';
let encryptionKey = null;

function getEncryptionKey() {
  if (encryptionKey) {
    return encryptionKey;
  }

  const keyMaterial = process.env.ENCRYPTION_KEY || 'default-dev-key-change-in-production';
  const salt = process.env.ENCRYPTION_SALT || 'default-salt-change-in-production';
  
  encryptionKey = crypto.pbkdf2Sync(keyMaterial, salt, 100000, 32, 'sha256');
  return encryptionKey;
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
  
  return crypto.createHash('sha256').update(value).digest('hex');
}

function initValkeyClient() {
  try {
    valkeyClient = createClient({
      url: `valkey://${VALKEY_HOST}:${VALKEY_PORT}`
    });
    
    return valkeyClient.connect();
  } catch (error) {
    console.error('[Consumer] Failed to connect to Valkey:', error.message);
    return Promise.resolve(false);
  }
}

function ensureDirectory(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    console.log('[Consumer] Created directory:', dirPath);
  }
  return dirPath;
}

function buildTargetFilePath(projectName, relativePath, sourceFileName) {
  const projectDir = path.join(OUTPUT_BASE_DIR, projectName);
  
  if (relativePath && relativePath.trim()) {
    ensureDirectory(path.join(projectDir, relativePath));
  }
  
  const targetPath = path.join(projectDir, relativePath || '', sourceFileName);
  return targetPath;
}

function writeTextToFile(filePath, text, append = true) {
  const dir = path.dirname(filePath);
  ensureDirectory(dir);
  
  const mode = append ? 'a' : 'w';
  fs.writeFileSync(filePath, text + '\n\n', { encoding: 'utf-8', flag: mode });
  console.log(`[Consumer] Wrote to ${filePath}`);
  return filePath;
}

async function processStreamEntry(entry) {
  const data = entry.data;
  
  const encryptedText = data.text || '';
  const hashedProjectName = data.projectName || 'untitled';
  const hashedRelativePath = data.relativePath || '';
  const hashedSourceFileName = data.sourceFileName || 'output.txt';
  const timestamp = data.timestamp || new Date().toISOString();
  const device = data.device || 'unknown';
  
  console.log(`\n[Consumer] Received encrypted text from ${device}`);
  console.log(`  Hashed Project: ${hashedProjectName}`);
  console.log(`  Hashed Path: ${hashedRelativePath || 'root'}`);
  console.log(`  Hashed File: ${hashedSourceFileName}`);
  console.log(`  Encrypted length: ${encryptedText.length} chars`);
  
  let decryptedText;
  try {
    decryptedText = decrypt(encryptedText);
    console.log(`  Decrypted text length: ${decryptedText.length} chars`);
  } catch (error) {
    console.error('[Consumer] Failed to decrypt text:', error.message);
    return { success: false, error: 'Decryption failed' };
  }
  
  const targetPath = buildTargetFilePath(hashedProjectName, hashedRelativePath, hashedSourceFileName);
  const writtenPath = writeTextToFile(targetPath, decryptedText);
  
  return {
    success: true,
    targetPath: writtenPath,
    textLength: decryptedText.length
  };
}

async function consumeStream() {
  console.log(`[Consumer] Listening on stream: ${STREAM_KEY}`);
  console.log(`[Consumer] Output base directory: ${OUTPUT_BASE_DIR}`);
  console.log('[Consumer] Encryption: AES-256-GCM');
  console.log('[Consumer] Metadata hashing: SHA-256');
  console.log('[Consumer] Press Ctrl+C to stop\n');
  
  ensureDirectory(OUTPUT_BASE_DIR);
  
  while (true) {
    try {
      const results = await valkeyClient.xRead(
        { key: STREAM_KEY, id: lastStreamId },
        { COUNT: 1, BLOCK: 5000 }
      );
      
      if (results && results.length > 0) {
        const streamResults = results[0].messages;
        
        for (const entry of streamResults) {
          lastStreamId = entry.id;
          await processStreamEntry(entry);
        }
      }
    } catch (error) {
      if (error.message.includes('BUSYGROUP')) {
        lastStreamId = '0';
        continue;
      }
      console.error('[Consumer] Error reading stream:', error.message);
    }
  }
}

async function main() {
  const connected = await initValkeyClient();
  
  if (!connected) {
    console.error('[Consumer] Exiting - cannot connect to Valkey');
    process.exit(1);
  }
  
  await consumeStream();
}

main().catch(error => {
  console.error('[Consumer] Fatal error:', error);
  process.exit(1);
});

module.exports = { decrypt, hashMetadata, getEncryptionKey };
