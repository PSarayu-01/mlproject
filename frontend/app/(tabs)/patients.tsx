import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { patientApi, modelApi } from '../../src/services/api';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';

interface Patient {
  id: string;
  name: string;
  age: number;
  sex: string;
  diagnosis: string;
  bmi: number;
  created_at: string;
}

export default function PatientsScreen() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [diagnoses, setDiagnoses] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    age: '',
    sex: 'Male',
    weight: '',
    height: '',
    pulse_rate: '',
    respiratory_rate: '',
    bp_systolic: '',
    bp_diastolic: '',
    diagnosis: '',
    stage: '',
    mutation: '',
    notes: '',
  });

  const fetchPatients = async () => {
    try {
      const response = await patientApi.getAll();
      setPatients(response.data);
    } catch (error) {
      console.error('Error fetching patients:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchDiagnoses = async () => {
    try {
      const response = await modelApi.getDiagnoses();
      setDiagnoses(response.data.diagnoses || []);
    } catch (error) {
      console.error('Error fetching diagnoses:', error);
    }
  };

  useEffect(() => {
    fetchPatients();
    fetchDiagnoses();
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchPatients();
  }, []);

  const updateField = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const resetForm = () => {
    setFormData({
      name: '',
      age: '',
      sex: 'Male',
      weight: '',
      height: '',
      pulse_rate: '',
      respiratory_rate: '',
      bp_systolic: '',
      bp_diastolic: '',
      diagnosis: '',
      stage: '',
      mutation: '',
      notes: '',
    });
  };

  const handleSubmit = async () => {
    if (!formData.name || !formData.age || !formData.diagnosis) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    setSubmitting(true);
    try {
      await patientApi.create({
        name: formData.name,
        age: parseInt(formData.age),
        sex: formData.sex,
        weight: parseFloat(formData.weight) || 60,
        height: parseFloat(formData.height) || 165,
        pulse_rate: parseInt(formData.pulse_rate) || 75,
        respiratory_rate: parseInt(formData.respiratory_rate) || 18,
        bp: `${formData.bp_systolic || 120}/${formData.bp_diastolic || 80}`,
        diagnosis: formData.diagnosis,
        stage: formData.stage || undefined,
        mutation: formData.mutation || undefined,
        notes: formData.notes || undefined,
      });

      Alert.alert('Success', 'Patient added successfully');
      setModalVisible(false);
      resetForm();
      fetchPatients();
    } catch (error: any) {
      const message = error.response?.data?.detail || 'Failed to add patient';
      Alert.alert('Error', message);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredPatients = patients.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.diagnosis.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const renderPatient = ({ item }: { item: Patient }) => (
    <TouchableOpacity style={styles.patientCard}>
      <View style={styles.patientAvatar}>
        <Ionicons
          name={item.sex === 'Male' ? 'man' : 'woman'}
          size={24}
          color="#6366F1"
        />
      </View>
      <View style={styles.patientInfo}>
        <Text style={styles.patientName}>{item.name}</Text>
        <Text style={styles.patientDetails}>
          {item.age} yrs • {item.sex} • BMI: {item.bmi?.toFixed(1)}
        </Text>
        <Text style={styles.patientDiagnosis}>{item.diagnosis}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#64748B" />
    </TouchableOpacity>
  );

  if (loading) {
    return <LoadingSpinner message="Loading patients..." />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Patients</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setModalVisible(true)}
        >
          <Ionicons name="add" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#64748B" />
        <Input
          placeholder="Search patients..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <FlatList
        data={filteredPatients}
        renderItem={renderPatient}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366F1" />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={64} color="#334155" />
            <Text style={styles.emptyText}>No patients found</Text>
            <Text style={styles.emptySubtext}>Add your first patient to get started</Text>
          </View>
        }
      />

      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalContainer}
        >
          <SafeAreaView style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={28} color="#F1F5F9" />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Add Patient</Text>
              <View style={{ width: 28 }} />
            </View>

            <ScrollView style={styles.form} showsVerticalScrollIndicator={false}>
              <Input
                label="Patient Name *"
                placeholder="Enter full name"
                value={formData.name}
                onChangeText={(v) => updateField('name', v)}
                icon="person"
              />

              <View style={styles.row}>
                <View style={styles.halfInput}>
                  <Input
                    label="Age *"
                    placeholder="Years"
                    value={formData.age}
                    onChangeText={(v) => updateField('age', v)}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={styles.halfInput}>
                  <Text style={styles.label}>Sex *</Text>
                  <View style={styles.sexButtons}>
                    <TouchableOpacity
                      style={[
                        styles.sexButton,
                        formData.sex === 'Male' && styles.sexButtonActive,
                      ]}
                      onPress={() => updateField('sex', 'Male')}
                    >
                      <Text
                        style={[
                          styles.sexButtonText,
                          formData.sex === 'Male' && styles.sexButtonTextActive,
                        ]}
                      >
                        Male
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.sexButton,
                        formData.sex === 'Female' && styles.sexButtonActive,
                      ]}
                      onPress={() => updateField('sex', 'Female')}
                    >
                      <Text
                        style={[
                          styles.sexButtonText,
                          formData.sex === 'Female' && styles.sexButtonTextActive,
                        ]}
                      >
                        Female
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              <View style={styles.row}>
                <View style={styles.halfInput}>
                  <Input
                    label="Weight (kg)"
                    placeholder="60"
                    value={formData.weight}
                    onChangeText={(v) => updateField('weight', v)}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={styles.halfInput}>
                  <Input
                    label="Height (cm)"
                    placeholder="165"
                    value={formData.height}
                    onChangeText={(v) => updateField('height', v)}
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>

              <View style={styles.row}>
                <View style={styles.halfInput}>
                  <Input
                    label="Pulse Rate"
                    placeholder="75"
                    value={formData.pulse_rate}
                    onChangeText={(v) => updateField('pulse_rate', v)}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={styles.halfInput}>
                  <Input
                    label="Resp. Rate"
                    placeholder="18"
                    value={formData.respiratory_rate}
                    onChangeText={(v) => updateField('respiratory_rate', v)}
                    keyboardType="number-pad"
                  />
                </View>
              </View>

              <Text style={styles.label}>Blood Pressure (mmHg)</Text>
              <View style={styles.row}>
                <View style={styles.halfInput}>
                  <Input
                    placeholder="Systolic (120)"
                    value={formData.bp_systolic}
                    onChangeText={(v) => updateField('bp_systolic', v)}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={styles.halfInput}>
                  <Input
                    placeholder="Diastolic (80)"
                    value={formData.bp_diastolic}
                    onChangeText={(v) => updateField('bp_diastolic', v)}
                    keyboardType="number-pad"
                  />
                </View>
              </View>

              <Input
                label="Diagnosis *"
                placeholder="e.g., Breast cancer, Lung cancer"
                value={formData.diagnosis}
                onChangeText={(v) => updateField('diagnosis', v)}
                icon="medical"
              />

              <Input
                label="Stage (Optional)"
                placeholder="e.g., Stage II, Stage IIIA"
                value={formData.stage}
                onChangeText={(v) => updateField('stage', v)}
              />

              <Input
                label="Mutation (Optional)"
                placeholder="e.g., BRCA1, EGFR"
                value={formData.mutation}
                onChangeText={(v) => updateField('mutation', v)}
              />

              <Input
                label="Notes (Optional)"
                placeholder="Additional clinical notes"
                value={formData.notes}
                onChangeText={(v) => updateField('notes', v)}
                multiline
                numberOfLines={3}
              />

              <Button
                title="Add Patient"
                onPress={handleSubmit}
                loading={submitting}
                size="large"
                style={styles.submitButton}
              />
            </ScrollView>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#F1F5F9',
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#6366F1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  patientCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  patientAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#6366F120',
    justifyContent: 'center',
    alignItems: 'center',
  },
  patientInfo: {
    flex: 1,
    marginLeft: 16,
  },
  patientName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F1F5F9',
  },
  patientDetails: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 4,
  },
  patientDiagnosis: {
    fontSize: 13,
    color: '#6366F1',
    marginTop: 4,
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#F1F5F9',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 8,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  modalContent: {
    flex: 1,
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
  form: {
    padding: 20,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfInput: {
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#E2E8F0',
    marginBottom: 8,
  },
  sexButtons: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  sexButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  sexButtonActive: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },
  sexButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#94A3B8',
  },
  sexButtonTextActive: {
    color: '#FFFFFF',
  },
  submitButton: {
    marginTop: 16,
    marginBottom: 40,
  },
});
