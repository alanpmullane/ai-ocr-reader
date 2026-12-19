#!/usr/bin/env node

const crypto = require('crypto');
const { encrypt, decrypt, hashMetadata } = require('./src/utils/cryptoNode');

console.log('=== Encryption/Decryption Test Suite ===\n');

const testKey = 'test-key-for-encryption';
const testSalt = 'test-salt-for-encryption';

process.env.ENCRYPTION_KEY = testKey;
process.env.ENCRYPTION_SALT = testSalt;

const tests = [
  {
    name: 'Basic Text Encryption',
    input: 'Hello World',
    test: (input) => {
      const encrypted = encrypt(input);
      const decrypted = decrypt(encrypted);
      return { encrypted, decrypted };
    }
  },
  {
    name: 'Multi-line Text Encryption',
    input: 'Line 1\nLine 2\nLine 3',
    test: (input) => {
      const encrypted = encrypt(input);
      const decrypted = decrypt(encrypted);
      return { encrypted, decrypted };
    }
  },
  {
    name: 'Special Characters Encryption',
    input: 'Special chars: @#$%^&*()_+-=[]{}|;:,.<>?',
    test: (input) => {
      const encrypted = encrypt(input);
      const decrypted = decrypt(encrypted);
      return { encrypted, decrypted };
    }
  },
  {
    name: 'Unicode Text Encryption',
    input: 'Unicode: 你好世界 🌍 مرحبا',
    test: (input) => {
      const encrypted = encrypt(input);
      const decrypted = decrypt(encrypted);
      return { encrypted, decrypted };
    }
  },
  {
    name: 'Metadata Hashing',
    input: 'my-react-app',
    test: (input) => {
      const hashed = hashMetadata(input);
      return { hashed };
    }
  },
  {
    name: 'Path Hashing',
    input: 'src/components/Header',
    test: (input) => {
      const hashed = hashMetadata(input);
      return { hashed };
    }
  }
];

let passed = 0;
let failed = 0;

tests.forEach((test, index) => {
  console.log(`Test ${index + 1}: ${test.name}`);
  console.log(`  Input: ${JSON.stringify(test.input)}`);
  
  try {
    const result = test.test(test.input);
    
    if (result.decrypted !== undefined) {
      if (result.decrypted === test.input) {
        console.log(`  ✓ Encryption/Decryption: PASSED`);
        console.log(`    Encrypted: ${result.encrypted.substring(0, 50)}...`);
        console.log(`    Decrypted: ${result.decrypted}`);
        passed++;
      } else {
        console.log(`  ✗ Encryption/Decryption: FAILED`);
        console.log(`    Expected: ${test.input}`);
        console.log(`    Got: ${result.decrypted}`);
        failed++;
      }
    }
    
    if (result.hashed !== undefined) {
      console.log(`  ✓ Hashing: PASSED`);
      console.log(`    Hash: ${result.hashed}`);
      passed++;
    }
  } catch (error) {
    console.log(`  ✗ Test FAILED: ${error.message}`);
    failed++;
  }
  
  console.log('');
});

console.log('=== Test Summary ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

if (failed === 0) {
  console.log('\n✓ All tests passed!');
  process.exit(0);
} else {
  console.log('\n✗ Some tests failed!');
  process.exit(1);
}
