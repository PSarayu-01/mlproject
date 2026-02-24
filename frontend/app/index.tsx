import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../src/stores/authStore';
import { Button } from '../src/components/Button';
import { LoadingSpinner } from '../src/components/LoadingSpinner';
import { Ionicons } from '@expo/vector-icons';

export default function Index() {
  const router = useRouter();
  const { isAuthenticated, isLoading, user } = useAuthStore();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace('/(tabs)');
    }
  }, [isLoading, isAuthenticated]);

  if (isLoading) {
    return <LoadingSpinner message="Loading..." />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.iconContainer}>
          <Ionicons name="medical" size={64} color="#6366F1" />
        </View>
        <Text style={styles.title}>CancerDrug AI</Text>
        <Text style={styles.subtitle}>Clinical Decision Support System</Text>
      </View>

      <View style={styles.features}>
        <View style={styles.featureItem}>
          <Ionicons name="analytics" size={24} color="#10B981" />
          <Text style={styles.featureText}>AI-Powered Drug Recommendations</Text>
        </View>
        <View style={styles.featureItem}>
          <Ionicons name="shield-checkmark" size={24} color="#10B981" />
          <Text style={styles.featureText}>Secure MFA Authentication</Text>
        </View>
        <View style={styles.featureItem}>
          <Ionicons name="document-text" size={24} color="#10B981" />
          <Text style={styles.featureText}>Downloadable PDF Reports</Text>
        </View>
        <View style={styles.featureItem}>
          <Ionicons name="bar-chart" size={24} color="#10B981" />
          <Text style={styles.featureText}>SHAP Explainability</Text>
        </View>
      </View>

      <View style={styles.buttonContainer}>
        <Button
          title="Sign In"
          onPress={() => router.push('/(auth)/login')}
          variant="primary"
          size="large"
          style={styles.button}
        />
        <Button
          title="Create Account"
          onPress={() => router.push('/(auth)/register')}
          variant="outline"
          size="large"
          style={styles.button}
        />
      </View>

      <Text style={styles.disclaimer}>
        For healthcare professionals only. AI recommendations should be validated
        by qualified medical personnel.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
    padding: 24,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 2,
    borderColor: '#6366F1',
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#F1F5F9',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#94A3B8',
  },
  features: {
    marginBottom: 40,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor: '#1E293B',
    padding: 16,
    borderRadius: 12,
  },
  featureText: {
    fontSize: 15,
    color: '#E2E8F0',
    marginLeft: 16,
  },
  buttonContainer: {
    gap: 12,
  },
  button: {
    width: '100%',
  },
  disclaimer: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 24,
    lineHeight: 18,
  },
});
