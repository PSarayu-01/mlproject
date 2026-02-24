import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../src/stores/authStore';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';

export default function MFAScreen() {
  const router = useRouter();
  const { login, mfaPendingEmail, mfaPendingPassword, clearMFARequired } = useAuthStore();
  
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleVerify = async () => {
    if (!code || code.length !== 6) {
      setError('Please enter a valid 6-digit code');
      return;
    }
    
    if (!mfaPendingEmail || !mfaPendingPassword) {
      Alert.alert('Error', 'Session expired. Please login again.');
      clearMFARequired();
      router.replace('/(auth)/login');
      return;
    }
    
    setLoading(true);
    setError('');
    
    try {
      await login(mfaPendingEmail, mfaPendingPassword, code);
      router.replace('/(tabs)');
    } catch (error: any) {
      const message = error.response?.data?.detail || 'Invalid code. Please try again.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    clearMFARequired();
    router.back();
  };

  return (
    <SafeAreaView style={styles.container}>
      <TouchableOpacity style={styles.backButton} onPress={handleCancel}>
        <Ionicons name="arrow-back" size={24} color="#F1F5F9" />
      </TouchableOpacity>

      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Ionicons name="shield-checkmark" size={48} color="#6366F1" />
        </View>

        <Text style={styles.title}>Two-Factor Authentication</Text>
        <Text style={styles.subtitle}>
          Enter the 6-digit code from your authenticator app
        </Text>

        <View style={styles.codeInputContainer}>
          <Input
            placeholder="000000"
            value={code}
            onChangeText={(text) => {
              setCode(text.replace(/[^0-9]/g, '').slice(0, 6));
              setError('');
            }}
            keyboardType="number-pad"
            maxLength={6}
            error={error}
          />
        </View>

        <Button
          title="Verify"
          onPress={handleVerify}
          loading={loading}
          size="large"
          style={styles.verifyButton}
          disabled={code.length !== 6}
        />

        <TouchableOpacity onPress={handleCancel} style={styles.cancelButton}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
    padding: 24,
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#F1F5F9',
    marginBottom: 12,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#94A3B8',
    textAlign: 'center',
    marginBottom: 32,
    paddingHorizontal: 20,
  },
  codeInputContainer: {
    width: '100%',
    marginBottom: 24,
  },
  verifyButton: {
    width: '100%',
  },
  cancelButton: {
    marginTop: 16,
    padding: 12,
  },
  cancelText: {
    fontSize: 16,
    color: '#94A3B8',
  },
});
