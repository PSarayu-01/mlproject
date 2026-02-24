import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../../src/stores/authStore';
import { patientApi, predictionApi, adminApi } from '../../src/services/api';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';

interface Stats {
  patients: number;
  predictions: number;
  recentPredictions: any[];
}

export default function DashboardScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [stats, setStats] = useState<Stats>({
    patients: 0,
    predictions: 0,
    recentPredictions: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = async () => {
    try {
      const [patientsRes, predictionsRes] = await Promise.all([
        patientApi.getAll(0, 1000),
        predictionApi.getAll(undefined, 0, 5),
      ]);

      setStats({
        patients: patientsRes.data.length,
        predictions: predictionsRes.data.length,
        recentPredictions: predictionsRes.data.slice(0, 3),
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchStats();
  }, []);

  if (loading) {
    return <LoadingSpinner message="Loading dashboard..." />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366F1" />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Welcome back,</Text>
            <Text style={styles.name}>{user?.name || 'Doctor'}</Text>
          </View>
          <View style={styles.roleTag}>
            <Ionicons
              name={user?.role === 'admin' ? 'shield' : 'medical'}
              size={16}
              color="#6366F1"
            />
            <Text style={styles.roleText}>
              {user?.role === 'admin' ? 'Admin' : 'Doctor'}
            </Text>
          </View>
        </View>

        <View style={styles.statsContainer}>
          <TouchableOpacity
            style={styles.statCard}
            onPress={() => router.push('/(tabs)/patients')}
          >
            <View style={[styles.statIcon, { backgroundColor: '#3B82F620' }]}>
              <Ionicons name="people" size={24} color="#3B82F6" />
            </View>
            <Text style={styles.statNumber}>{stats.patients}</Text>
            <Text style={styles.statLabel}>Patients</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.statCard}
            onPress={() => router.push('/(tabs)/predict')}
          >
            <View style={[styles.statIcon, { backgroundColor: '#10B98120' }]}>
              <Ionicons name="analytics" size={24} color="#10B981" />
            </View>
            <Text style={styles.statNumber}>{stats.predictions}</Text>
            <Text style={styles.statLabel}>Predictions</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.quickActions}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionGrid}>
            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => router.push('/(tabs)/patients')}
            >
              <Ionicons name="person-add" size={28} color="#6366F1" />
              <Text style={styles.actionText}>Add Patient</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => router.push('/(tabs)/predict')}
            >
              <Ionicons name="flask" size={28} color="#8B5CF6" />
              <Text style={styles.actionText}>New Prediction</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => router.push('/(tabs)/drugs')}
            >
              <Ionicons name="medkit" size={28} color="#EC4899" />
              <Text style={styles.actionText}>Drug Info</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => router.push('/(tabs)/profile')}
            >
              <Ionicons name="settings" size={28} color="#F59E0B" />
              <Text style={styles.actionText}>Settings</Text>
            </TouchableOpacity>
          </View>
        </View>

        {stats.recentPredictions.length > 0 && (
          <View style={styles.recentSection}>
            <Text style={styles.sectionTitle}>Recent Predictions</Text>
            {stats.recentPredictions.map((pred, index) => (
              <View key={pred.id || index} style={styles.predictionCard}>
                <View style={styles.predictionInfo}>
                  <Text style={styles.predictionPatient}>{pred.patient_name}</Text>
                  <Text style={styles.predictionDrug}>
                    Recommended: {pred.predicted_drug}
                  </Text>
                  <Text style={styles.predictionDate}>
                    {new Date(pred.created_at).toLocaleDateString()}
                  </Text>
                </View>
                <View style={styles.confidenceBadge}>
                  <Text style={styles.confidenceText}>
                    {(pred.confidence * 100).toFixed(0)}%
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={styles.modelInfo}>
          <View style={styles.modelHeader}>
            <Ionicons name="hardware-chip" size={24} color="#6366F1" />
            <Text style={styles.modelTitle}>AI Model Status</Text>
          </View>
          <View style={styles.modelDetails}>
            <View style={styles.modelItem}>
              <Text style={styles.modelLabel}>Model</Text>
              <Text style={styles.modelValue}>XGBoost</Text>
            </View>
            <View style={styles.modelItem}>
              <Text style={styles.modelLabel}>Accuracy</Text>
              <Text style={styles.modelValue}>83.0%</Text>
            </View>
            <View style={styles.modelItem}>
              <Text style={styles.modelLabel}>Status</Text>
              <View style={styles.statusBadge}>
                <View style={styles.statusDot} />
                <Text style={styles.statusText}>Active</Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  greeting: {
    fontSize: 14,
    color: '#94A3B8',
  },
  name: {
    fontSize: 24,
    fontWeight: '700',
    color: '#F1F5F9',
    marginTop: 4,
  },
  roleTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#6366F120',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  roleText: {
    fontSize: 14,
    color: '#6366F1',
    fontWeight: '500',
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  statNumber: {
    fontSize: 32,
    fontWeight: '700',
    color: '#F1F5F9',
  },
  statLabel: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 4,
  },
  quickActions: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#F1F5F9',
    marginBottom: 16,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionCard: {
    width: '47%',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  actionText: {
    fontSize: 14,
    color: '#E2E8F0',
    fontWeight: '500',
  },
  recentSection: {
    marginBottom: 24,
  },
  predictionCard: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  predictionInfo: {
    flex: 1,
  },
  predictionPatient: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F1F5F9',
  },
  predictionDrug: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 4,
  },
  predictionDate: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
  confidenceBadge: {
    backgroundColor: '#6366F120',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  confidenceText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6366F1',
  },
  modelInfo: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 20,
  },
  modelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  modelTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F1F5F9',
  },
  modelDetails: {
    gap: 12,
  },
  modelItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modelLabel: {
    fontSize: 14,
    color: '#94A3B8',
  },
  modelValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#F1F5F9',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  statusText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#10B981',
  },
});
