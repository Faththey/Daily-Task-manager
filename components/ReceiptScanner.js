import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
  Alert,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';

export const ReceiptScanner = ({ onReceiptScanned, onComparePrices }) => {
  const [image, setImage] = useState(null);
  const [extractedData, setExtractedData] = useState(null);
  const [isScanning, setIsScanning] = useState(false);

  const takeOrPickPhoto = async () => {
    const options = { mediaTypes: ['images'], allowsEditing: true, quality: 0.8 };
    let result;

    if (Platform.OS === 'web') {
      // No camera in the web preview, so pick an image file instead.
      result = await ImagePicker.launchImageLibraryAsync(options);
    } else {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Allow camera access to scan receipts.');
        return;
      }
      result = await ImagePicker.launchCameraAsync(options);
    }

    if (!result.canceled) {
      const uri = result.assets[0].uri;
      setImage(uri);
      processReceiptOCR(uri);
    }
  };

  const processReceiptOCR = async (imageUri) => {
    setIsScanning(true);

    // Simulated OCR for now: returns sample items after 2 seconds.
    // A real text-recognition service can replace this later.
    setTimeout(() => {
      const mockResult = {
        storeName: 'QuickMart',
        date: new Date().toISOString().split('T')[0],
        total: 12.50,
        items: [
          { name: 'Organic Milk', price: 3.49, category: 'Dairy' },
          { name: 'Whole Wheat Bread', price: 2.89, category: 'Bakery' },
          { name: 'Greek Yogurt', price: 6.12, category: 'Dairy' },
        ],
      };

      setExtractedData(mockResult);
      setIsScanning(false);
      if (onReceiptScanned) {
        onReceiptScanned(mockResult);
      }
    }, 2000);
  };

  return (
    <View style={styles.container}>
      {!image ? (
        <TouchableOpacity style={styles.scanButton} onPress={takeOrPickPhoto}>
          <Text style={styles.buttonText}>📷 Scan Receipt</Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.resultContainer}>
          <Image source={{ uri: image }} style={styles.preview} />
          {isScanning ? (
            <Text style={styles.statusText}>Extracting items...</Text>
          ) : extractedData ? (
            <View style={styles.dataBox}>
              <Text style={styles.storeName}>Store: {extractedData.storeName}</Text>
              <Text>Total: ${extractedData.total.toFixed(2)}</Text>
              <Text style={styles.header}>Extracted Items:</Text>
              {extractedData.items.map((item, index) => (
                <Text key={index}>
                  • {item.name}: ${item.price.toFixed(2)}
                </Text>
              ))}
              <TouchableOpacity
                style={styles.compareButton}
                onPress={() => onComparePrices && onComparePrices(extractedData.items[0].name)}
              >
                <Text style={styles.compareText}>Compare Item Prices</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          <TouchableOpacity
            style={styles.resetButton}
            onPress={() => {
              setImage(null);
              setExtractedData(null);
            }}
          >
            <Text style={styles.resetText}>Scan Another</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { padding: 20 },
  resultContainer: { width: '100%' },
  scanButton: {
    backgroundColor: '#0284c7',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  preview: { width: '100%', height: 200, borderRadius: 8, marginBottom: 16 },
  statusText: { fontSize: 16, color: '#64748b', textAlign: 'center' },
  dataBox: { backgroundColor: '#f8fafc', padding: 16, borderRadius: 8 },
  storeName: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  header: { fontWeight: '600', marginTop: 10, marginBottom: 4 },
  compareButton: {
    marginTop: 12,
    backgroundColor: '#0d9488',
    padding: 10,
    borderRadius: 6,
    alignItems: 'center',
  },
  compareText: { color: '#fff', fontWeight: '500' },
  resetButton: { marginTop: 16, alignItems: 'center' },
  resetText: { color: '#0284c7', fontSize: 14 },
});