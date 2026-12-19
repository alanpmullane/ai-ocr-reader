#!/usr/bin/env node

const { createClient } = require('valkey');
const fs = require('fs');
const path = require('path');

const VALKEY_HOST = 'localhost';
const VALKEY_PORT = 6379;
const STREAM_KEY = 'text-stream';
const OUTPUT_BASE_DIR = './target-code';

const TEST_PROJECT = 'test-project';
const TEST_PATH = 'src/components';
const TEST_FILE = 'TestHeader.js';

let valkeyClient;
let testsPassed = 0;
let testsFailed = 0;

function log(message, type = 'INFO') {
  const timestamp = new Date().toISOString().split('T')[1].split('.')[0];
  console.log(`[${timestamp}] [${type}] ${message}`);
}

function assert(condition, testName) {
  if (condition) {
    log(`✓ ${testName}`, 'PASS');
    testsPassed++;
  } else {
    log(`✗ ${testName}`, 'FAIL');
    testsFailed++;
  }
  return condition;
}

async function testValkeyConnection() {
  log('Testing Valkey connection...');
  
  try {
    valkeyClient = createClient({
      url: `valkey://${VALKEY_HOST}:${VALKEY_PORT}`
    });
    
    await valkeyClient.connect();
    const ping = await valkeyClient.ping();
    assert(ping === 'PONG', 'Valkey server responds to PING');
    return true;
  } catch (error) {
    assert(false, `Valkey connection: ${error.message}`);
    return false;
  }
}

async function testStreamWrite() {
  log('Testing stream write...');
  
  const testData = {
    text: 'Hello World from test',
    projectName: TEST_PROJECT,
    relativePath: TEST_PATH,
    sourceFileName: TEST_FILE,
    timestamp: Date.now().toString(),
    device: 'test-runner'
  };
  
  try {
    const result = await valkeyClient.xAdd(STREAM_KEY, '*', testData);
    assert(result !== null, 'Stream write returns stream ID');
    
    const length = await valkeyClient.xLen(STREAM_KEY);
    assert(length > 0, 'Stream has entries after write');
    
    return true;
  } catch (error) {
    assert(false, `Stream write: ${error.message}`);
    return false;
  }
}

async function testStreamRead() {
  log('Testing stream read...');
  
  try {
    const results = await valkeyClient.xRead(
      { key: STREAM_KEY, id: '0' },
      { COUNT: 1 }
    );
    
    assert(results !== null && results.length > 0, 'Stream read returns results');
    
    if (results && results.length > 0) {
      const messages = results[0].messages;
      if (messages && messages.length > 0) {
        const entry = messages[0];
        const data = entry.data || entry;
        assert(data.projectName === TEST_PROJECT, 'Stream entry has correct projectName');
        assert(data.sourceFileName === TEST_FILE, 'Stream entry has correct sourceFileName');
        assert(data.text === 'Hello World from test', 'Stream entry has correct text');
      }
    }
    
    return true;
  } catch (error) {
    assert(false, `Stream read: ${error.message}`);
    return false;
  }
}

function ensureDirectory(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
  return dirPath;
}

function buildTargetFilePath(projectName, relativePath, sourceFileName) {
  const projectDir = path.join(OUTPUT_BASE_DIR, projectName);
  
  if (relativePath && relativePath.trim()) {
    return path.join(projectDir, relativePath, sourceFileName);
  }
  
  return path.join(projectDir, sourceFileName);
}

async function testFileWrite() {
  log('Testing file write...');
  
  const targetPath = buildTargetFilePath(TEST_PROJECT, TEST_PATH, TEST_FILE);
  const testText = 'Test content from end-to-end test\n';
  
  try {
    const dir = path.dirname(targetPath);
    ensureDirectory(dir);
    
    fs.writeFileSync(targetPath, testText, { encoding: 'utf-8', flag: 'w' });
    assert(fs.existsSync(targetPath), 'Target file created');
    
    const content = fs.readFileSync(targetPath, 'utf-8');
    assert(content === testText, 'File content matches written text');
    
    return targetPath;
  } catch (error) {
    assert(false, `File write: ${error.message}`);
    return null;
  }
}

async function testConsumerLogic() {
  log('Testing consumer file processing logic...');
  
  const testCases = [
    {
      projectName: 'my-app',
      relativePath: 'src/utils',
      sourceFileName: 'helpers.js',
      expectedPath: './target-code/my-app/src/utils/helpers.js'
    },
    {
      projectName: 'web-project',
      relativePath: '',
      sourceFileName: 'index.js',
      expectedPath: './target-code/web-project/index.js'
    },
    {
      projectName: 'nested',
      relativePath: 'a/b/c',
      sourceFileName: 'deep.txt',
      expectedPath: './target-code/nested/a/b/c/deep.txt'
    }
  ];
  
  for (const tc of testCases) {
    const actualPath = buildTargetFilePath(tc.projectName, tc.relativePath, tc.sourceFileName);
    assert(actualPath === tc.expectedPath, `Path construction: ${tc.projectName}/${tc.sourceFileName}`);
  }
}

async function cleanupTestFiles() {
  log('Cleaning up test files...');
  
  const testDirs = [
    path.join(OUTPUT_BASE_DIR, TEST_PROJECT),
    path.join(OUTPUT_BASE_DIR, 'my-app'),
    path.join(OUTPUT_BASE_DIR, 'web-project'),
    path.join(OUTPUT_BASE_DIR, 'nested')
  ];
  
  for (const dir of testDirs) {
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
      log(`Removed: ${dir}`);
    }
  }
}

async function runAllTests() {
  console.log('\n========================================');
  console.log('  End-to-End Test Suite');
  console.log('========================================\n');
  
  const valkeyConnected = await testValkeyConnection();
  
  if (!valkeyConnected) {
    log('Valkey not available. Install with: brew install valkey', 'ERROR');
    log('Start with: brew services start valkey', 'ERROR');
    console.log('\n========================================');
    console.log(`  Tests Passed: ${testsPassed}`);
    console.log(`  Tests Failed: ${testsFailed}`);
    console.log('========================================\n');
    process.exit(1);
  }
  
  await testStreamWrite();
  await testStreamRead();
  await testFileWrite();
  await testConsumerLogic();
  
  await cleanupTestFiles();
  
  console.log('\n========================================');
  console.log(`  Tests Passed: ${testsPassed}`);
  console.log(`  Tests Failed: ${testsFailed}`);
  console.log('========================================\n');
  
  await valkeyClient.quit();
  
  process.exit(testsFailed > 0 ? 1 : 0);
}

runAllTests().catch(error => {
  log(`Fatal error: ${error.message}`, 'ERROR');
  process.exit(1);
});
