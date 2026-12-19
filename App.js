import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { startTextRecognition } from './src/services/ocrService';
import { streamText } from './src/services/valkeyStream';

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  const [text, setText] = useState('');
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  
  const [projectName, setProjectName] = useState('');
  const [relativePath, setRelativePath] = useState('');
  const [sourceFileName, setSourceFileName] = useState('');

  useEffect(() => {
    checkValkeyConnection();
  }, []);

  const checkValkeyConnection = async () => {
    try {
      const client = await import('./src/services/valkeyStream');
      await client.initValkeyStream();
      setConnectionStatus('connected');
    } catch (error) {
      setConnectionStatus('disconnected');
    }
  };

  const handleCapture = async () => {
    if (!projectName.trim()) {
      Alert.alert('Validation Error', 'Please enter a project name');
      return;
    }

    if (!sourceFileName.trim()) {
      Alert.alert('Validation Error', 'Please enter a source file name');
      return;
    }

    try {
      setConnectionStatus('processing');
      
      const metadata = {
        projectName: projectName.trim(),
        relativePath: relativePath.trim(),
        sourceFileName: sourceFileName.trim()
      };

      const result = await startTextRecognition(metadata);
      
      if (result.success && result.text.trim()) {
        setText(result.text);
        await streamText(result.text, metadata);
        setConnectionStatus('streaming');
        Alert.alert('Success', 'Text captured and streamed to Valkey');
        setTimeout(() => setConnectionStatus('connected'), 1000);
      } else {
        setConnectionStatus('error');
        Alert.alert('Error', 'No text detected in image');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to process text');
      setConnectionStatus('error');
    }
  };

  if (!permission) {
    return (
      <View style={styles.container}>
        <Text>Loading...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.message}>We need camera permission</Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.formContainer}>
          <Text style={styles.sectionTitle}>Target File Configuration</Text>
          
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Project Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., my-react-app"
              value={projectName}
              onChangeText={setProjectName}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Relative Path</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., src/components"
              value={relativePath}
              onChangeText={setRelativePath}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Source File Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Header.js"
              value={sourceFileName}
              onChangeText={setSourceFileName}
            />
          </View>

          <View style={styles.statusBar}>
            <Text style={styles.statusText}>Status: {connectionStatus}</Text>
          </View>
        </View>

        <View style={styles.cameraContainer}>
          <CameraView style={styles.camera} facing="back">
            <View style={styles.overlay}>
              <TouchableOpacity style={styles.captureButton} onPress={handleCapture}>
                <Text style={styles.captureButtonText}>Capture Text</Text>
              </TouchableOpacity>
            </View>
          </CameraView>
        </View>

        {text ? (
          <View style={styles.resultContainer}>
            <Text style={styles.resultTitle}>Extracted Text:</Text>
            <Text style={styles.resultText}>{text}</Text>
            <View style={styles.targetInfo}>
              <Text style={styles.targetLabel}>Target: {projectName}/{relativePath || '.'}/{sourceFileName}</Text>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 30,
  },
  formContainer: {
    backgroundColor: '#fff',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#ddd',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#333',
  },
  inputGroup: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
    color: '#555',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    padding: 10,
    fontSize: 14,
    backgroundColor: '#f9f9f9',
  },
  statusBar: {
    marginTop: 15,
    padding: 10,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 8,
  },
  statusText: {
    color: '#fff',
    fontSize: 14,
    textAlign: 'center',
  },
  cameraContainer: {
    height: 300,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  captureButton: {
    backgroundColor: '#007AFF',
    padding: 18,
    borderRadius: 25,
    alignItems: 'center',
  },
  captureButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  resultContainer: {
    backgroundColor: '#f5f5f5',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#ddd',
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  resultText: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
    marginBottom: 15,
  },
  targetInfo: {
    backgroundColor: '#e3f2fd',
    padding: 12,
    borderRadius: 6,
  },
  targetLabel: {
    fontSize: 13,
    color: '#1565c0',
    fontWeight: '500',
  },
  message: {
    textAlign: 'center',
    marginBottom: 20,
    fontSize: 16,
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
