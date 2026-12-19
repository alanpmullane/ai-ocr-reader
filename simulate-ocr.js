#!/usr/bin/env node

const { createClient } = require('valkey');

const VALKEY_HOST = 'localhost';
const VALKEY_PORT = 6379;
const STREAM_KEY = 'text-stream';

async function simulateStream() {
  console.log('Simulating iPhone OCR stream...\n');
  
  const client = createClient({
    url: `valkey://${VALKEY_HOST}:${VALKEY_PORT}`
  });
  
  await client.connect();
  
  const testCases = [
    {
      text: 'import React from "react";\n\nconst Header = () => {\n  return <h1>Hello World</h1>;\n};\n\nexport default Header;',
      projectName: 'test-react-app',
      relativePath: 'src/components',
      sourceFileName: 'Header.js',
      device: 'iPhone-simulator'
    },
    {
      text: 'export const formatDate = (date) => {\n  return date.toISOString();\n};',
      projectName: 'test-react-app',
      relativePath: 'src/utils',
      sourceFileName: 'dateHelpers.js',
      device: 'iPhone-simulator'
    },
    {
      text: 'const styles = {\n  container: {\n    padding: 20,\n  }\n};\n\nexport default styles;',
      projectName: 'test-react-app',
      relativePath: '',
      sourceFileName: 'styles.css',
      device: 'iPhone-simulator'
    }
  ];
  
  for (const testCase of testCases) {
    const payload = {
      text: testCase.text,
      projectName: testCase.projectName,
      relativePath: testCase.relativePath,
      sourceFileName: testCase.sourceFileName,
      timestamp: Date.now().toString(),
      device: testCase.device
    };
    
    await client.xAdd(STREAM_KEY, '*', payload);
    console.log(`[SIMULATOR] Sent: ${testCase.projectName}/${testCase.relativePath || '.'}/${testCase.sourceFileName}`);
    console.log(`  Text length: ${testCase.text.length} chars\n`);
    
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  await client.quit();
  console.log('Simulation complete. Check target-code/ directory for output files.');
}

simulateStream().catch(error => {
  console.error('Simulation error:', error.message);
  process.exit(1);
});
