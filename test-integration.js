#!/usr/bin/env node

const { createClient } = require('valkey');
const { encrypt, hashMetadata } = require('./src/utils/cryptoNode');

const VALKEY_HOST = process.env.VALKEY_HOST || 'localhost';
const VALKEY_PORT = process.env.VALKEY_PORT || 6379;
const STREAM_KEY = 'text-stream';

async function testEndToEnd() {
  console.log('=== End-to-End Encryption Test ===\n');

  const testCases = [
    {
      text: 'Hello from OCR! This is test content.',
      projectName: 'my-react-app',
      relativePath: 'src/components',
      sourceFileName: 'Header.js'
    },
    {
      text: 'Second capture with different content.\nMultiple lines supported.',
      projectName: 'another-project',
      relativePath: 'src/utils',
      sourceFileName: 'helpers.js'
    }
  ];

  const valkeyClient = createClient({
    url: `valkey://${VALKEY_HOST}:${VALKEY_PORT}`
  });

  try {
    await valkeyClient.connect();
    console.log('[Test] Connected to Valkey\n');

    for (const testCase of testCases) {
      console.log(`Test Case: ${testCase.projectName}/${testCase.relativePath}/${testCase.sourceFileName}`);
      console.log(`  Original text: ${testCase.text.substring(0, 40)}...`);

      const encryptedText = await encrypt(testCase.text);
      console.log(`  Encrypted: ${encryptedText.substring(0, 50)}...`);

      const hashedProjectName = hashMetadata(testCase.projectName);
      const hashedRelativePath = hashMetadata(testCase.relativePath);
      const hashedSourceFileName = hashMetadata(testCase.sourceFileName);

      console.log(`  Hashed Project: ${hashedProjectName.substring(0, 20)}...`);
      console.log(`  Hashed Path: ${hashedRelativePath.substring(0, 20)}...`);
      console.log(`  Hashed File: ${hashedSourceFileName.substring(0, 20)}...`);

      const eventData = {
        text: encryptedText,
        timestamp: Date.now().toString(),
        device: 'Test',
        projectName: hashedProjectName,
        relativePath: hashedRelativePath,
        sourceFileName: hashedSourceFileName,
        encrypted: 'true'
      };

      const streamId = await valkeyClient.xAdd(STREAM_KEY, '*', eventData);
      console.log(`  Stream ID: ${streamId}`);
      console.log('');
    }

    console.log('[Test] All test data streamed to Valkey');
    console.log('[Test] Run "npm run consume" in another terminal to verify decryption\n');

    await valkeyClient.disconnect();
  } catch (error) {
    console.error('[Test] Error:', error.message);
    process.exit(1);
  }
}

testEndToEnd();
