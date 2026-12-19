# Security & Encryption Documentation

## Overview

This document provides detailed information about the encryption and hashing implementation in the ai-ocr-reader project.

## Encryption at Rest Policy

### Data Protection Strategy

All data transmitted through the system is protected using industry-standard cryptographic algorithms:

1. **OCR Text Content**: Encrypted using AES-256-GCM before transmission
2. **Metadata (Project Name, Path, Filename)**: Hashed using SHA-256 before transmission

### Why This Approach?

- **Privacy**: Original project names and paths are never stored in plain text
- **Security**: Encrypted text cannot be read if intercepted
- **Integrity**: AES-GCM provides authenticated encryption, preventing tampering
- **Consistency**: Same metadata always produces the same hash (deterministic)

---

## Cryptographic Specifications

| Component | Algorithm | Key Size | Output Format |
|-----------|-----------|----------|---------------|
| Text Encryption | AES-256-GCM | 256-bit | Base64 |
| Metadata Hashing | SHA-256 | 256-bit | Hexadecimal |
| Key Derivation | PBKDF2 | 256-bit | Binary |

### AES-256-GCM Details

**Algorithm**: Advanced Encryption Standard with 256-bit key in Galois/Counter Mode

**Components**:
- **Key**: 32 bytes (256 bits) - derived using PBKDF2
- **IV (Initialization Vector)**: 12-16 bytes - randomly generated per encryption
- **Auth Tag**: 16 bytes (128 bits) - provides integrity verification
- **Ciphertext**: Variable length - encrypted data

**Encrypted Data Structure**:
```
[IV (12-16 bytes)][Auth Tag (16 bytes)][Ciphertext (variable)]
```

**Why GCM Mode?**
- Provides both confidentiality and authenticity
- No separate MAC needed (built into the mode)
- Efficient hardware acceleration on modern CPUs
- Prevents chosen-ciphertext attacks

### SHA-256 Hashing Details

**Algorithm**: Secure Hash Algorithm 256-bit

**Properties**:
- **Deterministic**: Same input always produces same output
- **One-way**: Cannot reverse hash to get original input
- **Collision-resistant**: Extremely unlikely two inputs produce same hash
- **Fixed output**: Always produces 64-character hexadecimal string

**Example**:
```
Input: "my-react-app"
Output: "63bb2cfc4ee2e8db3e76dbafe48312850041cd447c37caa7a45ef5bc5259de51"
```

---

## Implementation Details

### Key Derivation

Keys are derived using PBKDF2 (Password-Based Key Derivation Function 2):

```javascript
const key = crypto.pbkdf2Sync(
  process.env.ENCRYPTION_KEY,  // Password/Key material
  process.env.ENCRYPTION_SALT, // Salt
  100000,                       // Iterations
  32,                           // Key length in bytes
  'sha256'                      // Hash function
);
```

**Parameters**:
- **Iterations**: 100,000 - makes brute-force attacks computationally expensive
- **Salt**: Random 32-byte value - prevents rainbow table attacks
- **Key Length**: 32 bytes (256 bits) - matches AES-256 requirement

### Encryption Flow (Producer - Mobile App)

```
1. OCR extracts text from image
2. encrypt(text) is called:
   - Generate random IV (12 bytes)
   - Derive encryption key from ENCRYPTION_KEY + ENCRYPTION_SALT
   - Create AES-256-GCM cipher
   - Encrypt text
   - Get authentication tag
   - Combine: IV + Auth Tag + Ciphertext
   - Encode as Base64
3. hashMetadata() is called for each metadata field:
   - Create SHA-256 hash
   - Return hexadecimal string
4. Send encrypted payload to Valkey stream
```

### Decryption Flow (Consumer - macOS)

```
1. Receive stream entry from Valkey
2. decrypt(encryptedBase64) is called:
   - Decode Base64 to buffer
   - Extract IV (first 12-16 bytes)
   - Extract Auth Tag (next 16 bytes)
   - Extract Ciphertext (remaining bytes)
   - Derive encryption key from ENCRYPTION_KEY + ENCRYPTION_SALT
   - Create AES-256-GCM decipher
   - Set authentication tag
   - Decrypt ciphertext
   - Return plaintext UTF-8 string
3. Use hashed metadata to build file path
4. Write decrypted text to target file
```

---

## Key Management

### Generating Keys

```bash
npm run crypto:generate
```

This creates `.encryption-keys.json` with:
```json
{
  "encryptionKey": "d7dd398995cf22958538665f8426776166caaee4479931e83198c55585196d69",
  "encryptionSalt": "a1d149f754ce86389037707a9077e910a40963c4dcb3f6a94b6eff1a562d812e",
  "createdAt": "2026-12-19T16:45:55.470Z",
  "description": "AES-256-GCM encryption key pair for ai-ocr-reader"
}
```

### Environment Variables

Both producer and consumer must use the same keys:

```bash
export ENCRYPTION_KEY="your-64-char-hex-key"
export ENCRYPTION_SALT="your-64-char-hex-salt"
```

### Key Security

**DO**:
- Generate unique keys for each environment
- Store keys securely (secrets manager in production)
- Rotate keys periodically
- Use different keys for dev/staging/production

**DON'T**:
- Commit keys to version control
- Use default keys in production
- Share keys via insecure channels
- Hardcode keys in source code

---

## Testing

### Test Encryption/Decryption

```bash
# Test encrypting a message
npm run crypto:encrypt "Hello World"

# Test decrypting a message
npm run crypto:decrypt "base64-encoded-data"

# Run full test suite
npm run test:crypto
```

### Verify Hash Consistency

```bash
node -e "const crypto = require('crypto'); console.log(crypto.createHash('sha256').update('test').digest('hex'));"
# Should always output: 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6b15b36efd78
```

---

## Security Considerations

### Threat Model

**Protected Against**:
- Network eavesdropping (encrypted in transit)
- Database/file system compromise (encrypted at rest)
- Metadata leakage (hashed paths)
- Replay attacks (unique IV per encryption)
- Tampering (authenticated encryption)

**Not Protected Against**:
- Compromised endpoints (keys stored on device/server)
- Social engineering
- Physical device access
- Malware on endpoints

### Production Recommendations

1. **Use a Secrets Manager**: AWS Secrets Manager, HashiCorp Vault, or Azure Key Vault
2. **Enable TLS**: For Valkey connections
3. **Network Isolation**: Run Valkey on private network
4. **Access Controls**: Implement authentication for consumer service
5. **Key Rotation**: Plan for periodic key rotation
6. **Audit Logging**: Log encryption/decryption operations (not data)
7. **Mobile Security**: Use iOS Keychain for key storage

---

## File References

| File | Purpose |
|------|---------|
| `src/utils/cryptoNode.js` | Node.js encryption/decryption utilities |
| `src/utils/cryptoRN.js` | React Native encryption/decryption utilities |
| `src/services/valkeyStream.js` | Producer: encrypts text and hashes metadata |
| `consumer.js` | Consumer: decrypts text and uses hashed paths |
| `crypto-cli.js` | Key management CLI tool |
| `test-crypto.js` | Encryption test suite |

---

## Compliance

This implementation follows:
- **NIST SP 800-38D**: Recommendation for GCM Mode
- **NIST SP 800-132**: Recommendation for Password-Based Key Derivation
- **FIPS 180-4**: Secure Hash Standard (SHA-256)
- **RFC 5652**: Cryptographic Message Syntax (CMS)
