#!/usr/bin/env node

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const KEY_FILE = '.encryption-keys.json';

function generateKeyPair() {
  const keyMaterial = crypto.randomBytes(32).toString('hex');
  const salt = crypto.randomBytes(32).toString('hex');
  
  return {
    encryptionKey: keyMaterial,
    encryptionSalt: salt,
    createdAt: new Date().toISOString(),
    description: 'AES-256-GCM encryption key pair for ai-ocr-reader'
  };
}

function saveKeys(keys) {
  const keyPath = path.join(process.cwd(), KEY_FILE);
  fs.writeFileSync(keyPath, JSON.stringify(keys, null, 2));
  console.log(`Keys saved to ${keyPath}`);
  console.log('IMPORTANT: Keep this file secure and never commit to version control');
}

function loadKeys() {
  const keyPath = path.join(process.cwd(), KEY_FILE);
  if (!fs.existsSync(keyPath)) {
    return null;
  }
  const data = fs.readFileSync(keyPath, 'utf8');
  return JSON.parse(data);
}

function showUsage() {
  console.log('Usage: node crypto-cli.js <command>');
  console.log('');
  console.log('Commands:');
  console.log('  generate    Generate new encryption keys');
  console.log('  show        Display current keys (if exists)');
  console.log('  env         Output keys as environment variables');
  console.log('  encrypt     Encrypt a message');
  console.log('  decrypt     Decrypt a message');
  console.log('');
}

function encryptMessage(message) {
  const keys = loadKeys();
  if (!keys) {
    console.error('No keys found. Run "node crypto-cli.js generate" first');
    process.exit(1);
  }

  process.env.ENCRYPTION_KEY = keys.encryptionKey;
  process.env.ENCRYPTION_SALT = keys.encryptionSalt;

  const { encrypt } = require('./src/utils/cryptoNode');
  const encrypted = encrypt(message);
  console.log('Encrypted:', encrypted);
}

function decryptMessage(encryptedBase64) {
  const keys = loadKeys();
  if (!keys) {
    console.error('No keys found. Run "node crypto-cli.js generate" first');
    process.exit(1);
  }

  process.env.ENCRYPTION_KEY = keys.encryptionKey;
  process.env.ENCRYPTION_SALT = keys.encryptionSalt;

  const { decrypt } = require('./src/utils/cryptoNode');
  const decrypted = decrypt(encryptedBase64);
  console.log('Decrypted:', decrypted);
}

const command = process.argv[2];

switch (command) {
  case 'generate':
    const keys = generateKeyPair();
    saveKeys(keys);
    console.log('');
    console.log('Generated keys:');
    console.log('ENCRYPTION_KEY:', keys.encryptionKey);
    console.log('ENCRYPTION_SALT:', keys.encryptionSalt);
    break;

  case 'show':
    const currentKeys = loadKeys();
    if (!currentKeys) {
      console.log('No keys found. Run "node crypto-cli.js generate" first');
    } else {
      console.log('Current keys:');
      console.log('ENCRYPTION_KEY:', currentKeys.encryptionKey);
      console.log('ENCRYPTION_SALT:', currentKeys.encryptionSalt);
      console.log('Created:', currentKeys.createdAt);
    }
    break;

  case 'env':
    const envKeys = loadKeys();
    if (!envKeys) {
      console.log('No keys found. Run "node crypto-cli.js generate" first');
    } else {
      console.log('Add these to your .env file:');
      console.log(`ENCRYPTION_KEY=${envKeys.encryptionKey}`);
      console.log(`ENCRYPTION_SALT=${envKeys.encryptionSalt}`);
    }
    break;

  case 'encrypt':
    const message = process.argv[3];
    if (!message) {
      console.error('Usage: node crypto-cli.js encrypt <message>');
      process.exit(1);
    }
    encryptMessage(message);
    break;

  case 'decrypt':
    const encrypted = process.argv[3];
    if (!encrypted) {
      console.error('Usage: node crypto-cli.js decrypt <base64>');
      process.exit(1);
    }
    decryptMessage(encrypted);
    break;

  default:
    showUsage();
}
