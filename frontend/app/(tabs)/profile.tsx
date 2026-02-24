import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../../src/stores/authStore';
import { authApi } from '../../src/services/api';
import { Button } from '../../src/components/Button';
import { Input } from '../../src/components/Input';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout, loadUser } = useAuthStore();
  const [mfaModalVisible, setMfaModalVisible] = useState(false);
  const [mfaSetupData, setMfaSetupData] = useState<{ qr_code: string; secret: string } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [disableCode, setDisableCode] = useState('');

  const handleLogout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/');
          },
        },
      ]
    );
  };

  const handleSetupMFA = async () => {
    setLoading(true);
    try {
      const response = await authApi.setupMFA();
      setMfaSetupData(response.data);
      setMfaModalVisible(true);
    } catch (error: any) {
      const message = error.response?.data?.detail || 'Failed to setup MFA';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyMFA = async () => {
    if (mfaCode.length !== 6) {
      Alert.alert('Error', 'Please enter a valid 6-digit code');
      return;
    }

    setLoading(true);
    try {
      await authApi.verifyMFA(mfaCode);
      Alert.alert('Success', 'MFA enabled successfully!');
      setMfaModalVisible(false);
      setMfaCode('');
      setMfaSetupData(null);
      loadUser();
    } catch (error: any) {
      const message = error.response?.data?.detail || 'Invalid code';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  };

  const handleDisableMFA = async () => {
    if (disableCode.length !== 6) {
      Alert.alert('Error', 'Please enter a valid 6-digit code');
      return;
    }

    setLoading(true);
    try {
      await authApi.disableMFA(disableCode);
      Alert.alert('Success', 'MFA disabled successfully');
      setDisableCode('');
      loadUser();
    } catch (error: any) {
      const message = error.response?.data?.detail || 'Invalid code';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Profile</Text>
        </View>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Ionicons
              name={user?.role === 'admin' ? 'shield' : 'medical'}
              size={40}
              color="#6366F1"
            />
          </View>
          <Text style={styles.userName}>{user?.name}</Text>
          <Text style={styles.userEmail}>{user?.email}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>
              {user?.role === 'admin' ? 'Administrator' : 'Doctor'}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account Information</Text>
          
          <View style={styles.infoCard}>
            <View style={styles.infoItem}>
              <Ionicons name="person" size={20} color="#6366F1" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Name</Text>
                <Text style={styles.infoValue}>{user?.name}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoItem}>
              <Ionicons name="mail" size={20} color="#6366F1" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Email</Text>
                <Text style={styles.infoValue}>{user?.email}</Text>
              </View>
            </View>

            {user?.specialty && (
              <>
                <View style={styles.divider} />
                <View style={styles.infoItem}>
                  <Ionicons name="ribbon" size={20} color="#6366F1" />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Specialty</Text>
                    <Text style={styles.infoValue}>{user.specialty}</Text>
                  </View>
                </View>
              </>
            )}

            {user?.license_number && (
              <>
                <View style={styles.divider} />
                <View style={styles.infoItem}>
                  <Ionicons name="card" size={20} color="#6366F1" />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>License Number</Text>
                    <Text style={styles.infoValue}>{user.license_number}</Text>
                  </View>
                </View>
              </>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Security</Text>
          
          <View style={styles.infoCard}>
            <View style={styles.mfaItem}>
              <View style={styles.mfaInfo}>
                <Ionicons name="shield-checkmark" size={24} color="#6366F1" />
                <View style={styles.mfaContent}>
                  <Text style={styles.mfaTitle}>Two-Factor Authentication</Text>
                  <Text style={styles.mfaStatus}>
                    {user?.mfa_enabled ? 'Enabled' : 'Disabled'}
                  </Text>
                </View>
              </View>
              <View
                style={[
                  styles.mfaBadge,
                  user?.mfa_enabled && styles.mfaBadgeEnabled,
                ]}
              >
                <Text
                  style={[
                    styles.mfaBadgeText,
                    user?.mfa_enabled && styles.mfaBadgeTextEnabled,
                  ]}
                >
                  {user?.mfa_enabled ? 'ON' : 'OFF'}
                </Text>
              </View>
            </View>

            {!user?.mfa_enabled ? (
              <Button
                title="Enable MFA"
                onPress={handleSetupMFA}
                loading={loading}
                variant="primary"
                style={styles.mfaButton}
              />
            ) : (
              <View style={styles.disableMfaSection}>
                <Input
                  placeholder="Enter MFA code to disable"
                  value={disableCode}
                  onChangeText={setDisableCode}
                  keyboardType="number-pad"
                  maxLength={6}
                />
                <Button
                  title="Disable MFA"
                  onPress={handleDisableMFA}
                  loading={loading}
                  variant="danger"
                  size="small"
                  disabled={disableCode.length !== 6}
                />
              </View>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>
          
          <View style={styles.infoCard}>
            <View style={styles.infoItem}>
              <Ionicons name="information-circle" size={20} color="#6366F1" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Version</Text>
                <Text style={styles.infoValue}>1.0.0</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoItem}>
              <Ionicons name="hardware-chip" size={20} color="#6366F1" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>AI Model</Text>
                <Text style={styles.infoValue}>XGBoost (83% accuracy)</Text>
              </View>
            </View>
          </View>
        </View>

        <Button
          title="Logout"
          onPress={handleLogout}
          variant="danger"
          size="large"
          style={styles.logoutButton}
        />
      </ScrollView>

      <Modal
        visible={mfaModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setMfaModalVisible(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setMfaModalVisible(false)}>
              <Ionicons name="close" size={28} color="#F1F5F9" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Setup MFA</Text>
            <View style={{ width: 28 }} />
          </View>

          <ScrollView style={styles.modalContent}>
            <View style={styles.mfaSetupCard}>
              <Text style={styles.mfaSetupTitle}>Scan QR Code</Text>
              <Text style={styles.mfaSetupSubtitle}>
                Use your authenticator app (Google Authenticator, Authy, etc.) to
                scan this QR code
              </Text>

              {mfaSetupData?.qr_code && (
                <Image
                  source={{ uri: mfaSetupData.qr_code }}
                  style={styles.qrCode}
                  resizeMode="contain"
                />
              )}

              <Text style={styles.manualCode}>Manual code:</Text>
              <Text style={styles.secretCode}>{mfaSetupData?.secret}</Text>
            </View>

            <View style={styles.verifySection}>
              <Text style={styles.verifyTitle}>Enter Verification Code</Text>
              <Input
                placeholder="000000"
                value={mfaCode}
                onChangeText={(text) =>
                  setMfaCode(text.replace(/[^0-9]/g, '').slice(0, 6))
                }
                keyboardType="number-pad"
                maxLength={6}
              />
              <Button
                title="Verify and Enable"
                onPress={handleVerifyMFA}
                loading={loading}
                disabled={mfaCode.length !== 6}
                size="large"
              />
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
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
    paddingBottom: 40,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#F1F5F9',
  },
  profileCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#6366F120',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  userName: {
    fontSize: 20,
    fontWeight: '600',
    color: '#F1F5F9',
  },
  userEmail: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 4,
  },
  roleBadge: {
    backgroundColor: '#6366F120',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 12,
  },
  roleText: {
    fontSize: 14,
    color: '#6366F1',
    fontWeight: '500',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F1F5F9',
    marginBottom: 12,
  },
  infoCard: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  infoContent: {
    marginLeft: 16,
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  infoValue: {
    fontSize: 15,
    color: '#F1F5F9',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#334155',
    marginVertical: 8,
  },
  mfaItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  mfaInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  mfaContent: {
    marginLeft: 12,
  },
  mfaTitle: {
    fontSize: 15,
    color: '#F1F5F9',
    fontWeight: '500',
  },
  mfaStatus: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 2,
  },
  mfaBadge: {
    backgroundColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  mfaBadgeEnabled: {
    backgroundColor: '#10B98120',
  },
  mfaBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  mfaBadgeTextEnabled: {
    color: '#10B981',
  },
  mfaButton: {
    marginTop: 8,
  },
  disableMfaSection: {
    gap: 12,
  },
  logoutButton: {
    marginTop: 16,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#F1F5F9',
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  mfaSetupCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
  },
  mfaSetupTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#F1F5F9',
    marginBottom: 8,
  },
  mfaSetupSubtitle: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    marginBottom: 24,
  },
  qrCode: {
    width: 200,
    height: 200,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    marginBottom: 16,
  },
  manualCode: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 8,
  },
  secretCode: {
    fontSize: 16,
    fontFamily: 'monospace',
    color: '#6366F1',
    marginTop: 4,
  },
  verifySection: {
    gap: 16,
  },
  verifyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F1F5F9',
  },
});
