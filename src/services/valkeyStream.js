import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { encrypt, hashMetadata } from './utils/cryptoRN';

let valkeyClient = null;

export const initValkeyStream = async () => {
  try {
    const { createClient } = await import('valkey');
    valkeyClient = createClient({
      url: 'valkey://localhost:6379'
    });
    
    await valkeyClient.connect();
    console.log('Valkey connected');
    return valkeyClient;
  } catch (error) {
    console.error('Valkey connection failed:', error);
    return null;
  }
};

export const streamText = async (text, metadata = {}) => {
  if (!valkeyClient) {
    await initValkeyStream();
  }

  if (!valkeyClient) {
    throw new Error('Valkey client not initialized');
  }

  const streamKey = 'text-stream';
  const timestamp = Date.now();
  
  const encryptedText = await encrypt(text);
  const hashedProjectName = await hashMetadata(metadata.projectName || '');
  const hashedRelativePath = await hashMetadata(metadata.relativePath || '');
  const hashedSourceFileName = await hashMetadata(metadata.sourceFileName || '');
  
  const eventData = {
    text: encryptedText,
    timestamp: timestamp.toString(),
    device: 'iPhone',
    projectName: hashedProjectName,
    relativePath: hashedRelativePath,
    sourceFileName: hashedSourceFileName,
    encrypted: 'true',
    ...metadata
  };

  try {
    const result = await valkeyClient.xAdd(streamKey, '*', eventData);
    console.log('Encrypted text streamed to Valkey:', result);
    return result;
  } catch (error) {
    console.error('Failed to stream text:', error);
    throw error;
  }
};

export const getValkeyClient = () => valkeyClient;
