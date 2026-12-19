# React Native Expo OCR Text Reader Setup Guide

## Overview
This project creates a React Native Expo app that:
1. Uses the device camera to read text from screens/documents (OCR)
2. Streams extracted text to a Valkey (Redis-compatible) stream service running on macOS

---

## Part 1: macOS Prerequisites Installation

### 1. Install Homebrew (if not already installed)
```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

### 2. Install Node.js (LTS version recommended)
```bash
brew install node
```

Verify installation:
```bash
node --version
npm --version
```

### 3. Install Valkey (Redis-compatible)
```bash
brew install valkey
```

Start Valkey server:
```bash
brew services start valkey
```

Verify Valkey is running:
```bash
valkey-cli ping
# Should return: PONG
```

### 4. Install Expo CLI globally
```bash
npm install -g expo-cli
```

### 5. Install Xcode Command Line Tools
```bash
xcode-select --install
```

### 6. Install CocoaPods (for iOS dependencies)
```bash
sudo gem install cocoapods
```

---

## Part 2: iPhone Setup for Expo Go

### 1. Download Expo Go
- Open App Store on your iPhone
- Search for "Expo Go"
- Download and install the app

### 2. Ensure iPhone and Mac are on same WiFi network
- Both devices must be on the same network for QR code scanning

### 3. Enable Developer Mode (if on iOS 17+)
- Settings → Privacy & Security → Developer Mode → Enable

---

## Part 3: Project Creation and Setup

### 1. Navigate to project directory
```bash
cd ~/projects/ai-work/ai-ocr-reader
```

### 2. Initialize Expo project
```bash
npx create-expo-app@latest . --template blank
```

### 3. Install required dependencies
```bash
# Camera and image picker packages
npx expo install expo-camera expo-image-picker

# Valkey/Redis client for streaming
npm install valkey

# Additional utilities
npx expo install react-native-vision-camera
```

---

## Part 4: Configuration Files

### app.json configuration
```json
{
  "expo": {
    "name": "OCR Text Reader",
    "slug": "expo-ocr-reader",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "userInterfaceStyle": "light",
    "ios": {
      "supportsTablet": true,
      "bundleIdentifier": "com.ocrreader.app",
      "infoPlist": {
        "NSCameraUsageDescription": "This app uses the camera to scan and read text from screens and documents",
        "NSPhotoLibraryUsageDescription": "This app accesses photos for text scanning"
      }
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/adaptive-icon.png",
        "backgroundColor": "#ffffff"
      },
      "permissions": [
        "android.permission.CAMERA",
        "android.permission.READ_EXTERNAL_STORAGE"
      ]
    },
    "plugins": [
      "expo-camera"
    ]
  }
}
```

---

## Part 5: Running the App

### 1. Start the development server
```bash
npx expo start
```

### 2. Connect iPhone via QR Code
- After running `npx expo start`, a QR code appears in terminal
- Open Expo Go app on iPhone
- Scan the QR code (iOS: use camera; Android: use Expo Go scanner)
- App loads on your iPhone

### 3. Alternative: Connect via WiFi URL
- Terminal shows a local URL like `exp://192.168.1.100:8081`
- Enter this URL manually in Expo Go if QR scan fails

---

## Part 6: Testing Workflow

### Initial Test Steps:
1. **Camera Permission**: App requests camera permission on first launch
2. **Text Detection**: Point camera at any text (book, screen, document)
3. **OCR Processing**: Text is extracted using device OCR capabilities
4. **Valkey Streaming**: Extracted text is pushed to Valkey stream
5. **Consumer Verification**: Use valkey-cli to verify stream on macOS

### Verify Valkey Stream from Terminal:
```bash
# In a new terminal, monitor the stream
valkey-cli XREAD COUNT 1 STREAMS text-stream 0
```

---

## Part 7: Troubleshooting

### Common Issues:

**QR Code not loading on iPhone:**
- Ensure Mac firewall isn't blocking port 8081
- Check both devices are on same WiFi network
- Try entering the exp:// URL manually in Expo Go

**Camera permission denied:**
- Check Info.plist has NSCameraUsageDescription
- Restart Expo Go app after granting permission

**Valkey connection failed:**
- Verify Valkey is running: `brew services list`
- Check Valkey is accessible: `valkey-cli ping`
- Ensure Mac's hostname/IP is correct in app config

**Build errors:**
```bash
# Clear cache and reinstall
npx expo start --clear
```

---

## Quick Reference Commands

| Action | Command |
|--------|---------|
| Start Valkey | `brew services start valkey` |
| Stop Valkey | `brew services stop valkey` |
| Check Valkey | `valkey-cli ping` |
| Start Expo | `npx expo start` |
| Monitor Stream | `valkey-cli XREAD COUNT 1 STREAMS text-stream 0` |
| Clear Expo Cache | `npx expo start --clear` |

---

## Next Steps

After setup, we will build:
1. **OCR Service Module** - Camera integration with text recognition
2. **Valkey Stream Service** - Real-time text streaming to Valkey
3. **UI Components** - Camera view, text display, connection status
4. **Error Handling** - Permission errors, network issues, OCR failures
