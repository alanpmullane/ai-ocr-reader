# End-to-End Test Guide

## Quick Test Commands

### 1. Run Full End-to-End Test Suite
```bash
npm run test:e2e
```

This tests:
- Valkey connection
- Stream write/read
- File write operations
- Path construction logic

### 2. Simulate iPhone OCR Stream
```bash
npm run simulate
```

This simulates 3 OCR captures and streams them to Valkey.

### 3. Start Consumer to Process Stream
```bash
npm run consume
```

Watch for incoming text being written to files.

---

## Complete End-to-End Test Workflow

### Terminal 1 - Start Consumer
```bash
cd ~/projects/ai-work/ai-ocr-reader
npm run consume
```

### Terminal 2 - Run Simulation
```bash
npm run simulate
```

### Terminal 3 - Verify Output
```bash
# Check created files
ls -la target-code/

# View test-react-app structure
tree target-code/test-react-app/

# View Header.js content
cat target-code/test-react-app/src/components/Header.js
```

---

## Expected Output Structure

After running simulation:
```
target-code/
└── test-react-app/
    ├── src/
    │   ├── components/
    │   │   └── Header.js
    │   └── utils/
    │       └── dateHelpers.js
    └── styles.css
```

---

## Test Verification Checklist

- [ ] Valkey server running (`brew services list`)
- [ ] Consumer connects to Valkey
- [ ] Simulation sends 3 stream entries
- [ ] Consumer writes 3 files to target-code/
- [ ] File paths match expected structure
- [ ] File content matches streamed text

---

## Troubleshooting

**Valkey not running:**
```bash
brew services start valkey
valkey-cli ping
```

**Consumer fails to connect:**
```bash
# Check Valkey is listening
valkey-cli ping

# Check consumer logs
npm run consume
```

**Files not created:**
```bash
# Check current directory
pwd

# Check write permissions
ls -la target-code/
```

---

## Manual Stream Test

```bash
# Add entry manually
valkey-cli XADD text-stream '*' \
  text "console.log('test');" \
  projectName "manual-test" \
  relativePath "src" \
  sourceFileName "test.js" \
  device "manual"

# Read stream
valkey-cli XREAD COUNT 1 STREAMS text-stream 0
```
