import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export const startTextRecognition = async (metadata = {}) => {
  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 1,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return { success: false, text: '', metadata };
    }

    const imageUri = result.assets[0].uri;
    const recognizedText = await performOCR(imageUri);
    
    return {
      success: true,
      text: recognizedText,
      metadata
    };
  } catch (error) {
    console.error('Text recognition failed:', error);
    return { success: false, text: 'OCR recognition failed', metadata };
  }
};

const performOCR = async (imageUri) => {
  try {
    const { readAsStringAsync } = await import('expo-file-system');
    
    const base64Image = await readAsStringAsync(imageUri, {
      encoding: 'base64'
    });
    
    return await extractTextFromImage(base64Image);
  } catch (error) {
    console.error('OCR processing error:', error);
    return 'Failed to process image';
  }
};

const extractTextFromImage = async (base64Image) => {
  if (Platform.OS === 'ios') {
    try {
      const recognizedText = await recognizeTextOnDevice(base64Image);
      return recognizedText || 'No text detected';
    } catch (error) {
      console.warn('Native OCR failed, using fallback:', error);
    }
  }
  
  return await fallbackOCR(base64Image);
};

const recognizeTextOnDevice = async (base64Image) => {
  try {
    const { VisionCamera } = await import('react-native-vision-camera');
    const result = await VisionCamera.recognizeText(base64Image, {
      language: 'en'
    });
    return result.text;
  } catch (error) {
    throw error;
  }
};

const fallbackOCR = async (base64Image) => {
  try {
    const response = await fetch('https://api.ocr.space/parse/image', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': 'KLYTEST'
      },
      body: JSON.stringify({
        base64Image: base64Image,
        language: 'eng'
      })
    });
    
    const data = await response.json();
    if (data.ParsedResults && data.ParsedResults.length > 0) {
      return data.ParsedResults[0].ParsedText || 'No text detected';
    }
    return 'No text detected';
  } catch (error) {
    console.error('Fallback OCR failed:', error);
    return 'OCR service unavailable';
  }
};

export const captureAndRecognize = async (metadata = {}) => {
  const { Camera } = await import('expo-camera');
  
  const permission = await Camera.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Camera permission denied');
  }

  const pickerResult = await ImagePicker.launchCameraAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 1,
  });

  if (pickerResult.canceled || !pickerResult.assets) {
    return { success: false, text: '', metadata };
  }

  const imageUri = pickerResult.assets[0].uri;
  const recognizedText = await performOCR(imageUri);
  
  return {
    success: true,
    text: recognizedText,
    metadata
  };
};
