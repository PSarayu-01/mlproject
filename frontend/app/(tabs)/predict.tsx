import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { patientApi, predictionApi } from '../../src/services/api';
import { Button } from '../../src/components/Button';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { generatePDFReport, shareReport } from '../../src/utils/pdfGenerator';

interface Patient {
  id: string;
  name: string;
  age: number;
  sex: string;
  diagnosis: string;
  bmi: number;
  bp: string;
  stage?: string;
  mutation?: string;
}

interface Prediction {
  id: string;
  patient_id: string;
  patient_name: string;
  predicted_drug: string;
  confidence: number;
  top_recommendations: Array<{ drug: string; confidence: number }>;
  feature_importance: Record<string, number>;
  model_used: string;
  created_at: string;
}

export default function PredictScreen() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [loading, setLoading] = useState(true);
  const [predicting, setPredicting] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [step, setStep] = useState<'select' | 'result'>('select');

  useEffect(() => {
    fetchPatients();
  }, []);

  const fetchPatients = async () => {
    try {
      const response = await patientApi.getAll();
      setPatients(response.data);
    } catch (error) {
      console.error('Error fetching patients:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePredict = async () => {
    if (!selectedPatient) {
      Alert.alert('Error', 'Please select a patient first');
      return;
    }

    setPredicting(true);
    try {
      const response = await predictionApi.predict(selectedPatient.id);
      setPrediction(response.data);
      setStep('result');
    } catch (error: any) {
      const message = error.response?.data?.detail || 'Prediction failed';
      Alert.alert('Error', message);
    } finally {
      setPredicting(false);
    }
  };

  const handleGeneratePDF = async () => {
    if (!prediction || !selectedPatient) return;

    setGeneratingPdf(true);
    try {
      const filePath = await generatePDFReport(prediction, selectedPatient);
      await shareReport(filePath);
    } catch (error) {
      console.error('Error generating PDF:', error);
      Alert.alert('Error', 'Failed to generate PDF report');
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleNewPrediction = () => {
    setSelectedPatient(null);
    setPrediction(null);
    setStep('select');
  };

  const renderPatientItem = ({ item }: { item: Patient }) => (
    <TouchableOpacity
      style={[
        styles.patientCard,
        selectedPatient?.id === item.id && styles.patientCardSelected,
      ]}
      onPress={() => setSelectedPatient(item)}
    >
      <View style={styles.patientInfo}>
        <Text style={styles.patientName}>{item.name}</Text>
        <Text style={styles.patientDetails}>
          {item.age} yrs • {item.sex}
        </Text>
        <Text style={styles.patientDiagnosis}>{item.diagnosis}</Text>
      </View>
      {selectedPatient?.id === item.id && (
        <Ionicons name="checkmark-circle" size={24} color="#6366F1" />
      )}
    </TouchableOpacity>
  );

  if (loading) {
    return <LoadingSpinner message="Loading..." />;
  }

  if (step === 'result' && prediction) {
    const topFeatures = Object.entries(prediction.feature_importance)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.resultContent}>
          <View style={styles.resultHeader}>
            <TouchableOpacity onPress={handleNewPrediction}>
              <Ionicons name="arrow-back" size={24} color="#F1F5F9" />
            </TouchableOpacity>
            <Text style={styles.resultTitle}>Prediction Result</Text>
            <View style={{ width: 24 }} />
          </View>

          <View style={styles.mainPrediction}>
            <Text style={styles.mainLabel}>Recommended Drug</Text>
            <Text style={styles.mainDrug}>{prediction.predicted_drug}</Text>
            <View style={styles.confidenceBar}>
              <View
                style={[
                  styles.confidenceFill,
                  { width: `${prediction.confidence * 100}%` },
                ]}
              />
            </View>
            <Text style={styles.confidenceText}>
              Confidence: {(prediction.confidence * 100).toFixed(1)}%
            </Text>
          </View>

          <View style={styles.patientSummary}>
            <Text style={styles.sectionTitle}>Patient Summary</Text>
            <View style={styles.summaryGrid}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Name</Text>
                <Text style={styles.summaryValue}>{prediction.patient_name}</Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Diagnosis</Text>
                <Text style={styles.summaryValue}>{selectedPatient?.diagnosis}</Text>
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Alternative Recommendations</Text>
            {prediction.top_recommendations.map((rec, idx) => (
              <View key={idx} style={styles.altRecommendation}>
                <View style={styles.altRank}>
                  <Text style={styles.altRankText}>{idx + 1}</Text>
                </View>
                <Text style={styles.altDrug}>{rec.drug}</Text>
                <Text style={styles.altConfidence}>
                  {(rec.confidence * 100).toFixed(1)}%
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Feature Importance (SHAP)</Text>
            <Text style={styles.sectionSubtitle}>
              Key factors influencing this recommendation
            </Text>
            {topFeatures.map(([name, value], idx) => (
              <View key={idx} style={styles.featureItem}>
                <Text style={styles.featureName}>{name}</Text>
                <View style={styles.featureBarContainer}>
                  <View
                    style={[
                      styles.featureBar,
                      { width: `${Math.min(value * 100, 100)}%` },
                    ]}
                  />
                </View>
                <Text style={styles.featureValue}>
                  {(value * 100).toFixed(1)}%
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.modelInfo}>
            <Ionicons name="hardware-chip" size={20} color="#6366F1" />
            <Text style={styles.modelText}>Model: {prediction.model_used}</Text>
          </View>

          <View style={styles.disclaimer}>
            <Ionicons name="warning" size={20} color="#F59E0B" />
            <Text style={styles.disclaimerText}>
              This is an AI-assisted recommendation. Final treatment decisions should
              be made by qualified healthcare professionals based on complete patient
              assessment.
            </Text>
          </View>

          <View style={styles.actions}>
            <Button
              title="Download Report"
              onPress={handleGeneratePDF}
              loading={generatingPdf}
              variant="primary"
              size="large"
              style={styles.actionButton}
            />
            <Button
              title="New Prediction"
              onPress={handleNewPrediction}
              variant="outline"
              size="large"
              style={styles.actionButton}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Drug Prediction</Text>
        <Text style={styles.subtitle}>Select a patient to get AI recommendation</Text>
      </View>

      {patients.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="people-outline" size={64} color="#334155" />
          <Text style={styles.emptyText}>No patients available</Text>
          <Text style={styles.emptySubtext}>
            Add patients first to make predictions
          </Text>
        </View>
      ) : (
        <View style={styles.contentContainer}>
          <ScrollView 
            style={styles.patientList}
            contentContainerStyle={styles.patientListContent}
            showsVerticalScrollIndicator={false}
          >
            {patients.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.patientCard,
                  selectedPatient?.id === item.id && styles.patientCardSelected,
                ]}
                onPress={() => setSelectedPatient(item)}
                activeOpacity={0.7}
              >
                <View style={styles.patientInfo}>
                  <Text style={styles.patientName}>{item.name}</Text>
                  <Text style={styles.patientDetails}>
                    {item.age} yrs • {item.sex}
                  </Text>
                  <Text style={styles.patientDiagnosis}>{item.diagnosis}</Text>
                </View>
                {selectedPatient?.id === item.id && (
                  <Ionicons name="checkmark-circle" size={24} color="#6366F1" />
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.footer}>
            <Button
              title="Get Drug Recommendation"
              onPress={handlePredict}
              loading={predicting}
              disabled={!selectedPatient}
              size="large"
              style={styles.predictButton}
            />
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#F1F5F9',
  },
  subtitle: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 4,
  },
  contentContainer: {
    flex: 1,
  },
  patientList: {
    flex: 1,
  },
  patientListContent: {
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
    borderWidth: 2,
    borderColor: 'transparent',
  },
  patientCardSelected: {
    borderColor: '#6366F1',
  },
  patientInfo: {
    flex: 1,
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
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
    backgroundColor: '#0F172A',
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  predictButton: {
    width: '100%',
  },
  scrollView: {
    flex: 1,
  },
  resultContent: {
    padding: 20,
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#F1F5F9',
  },
  mainPrediction: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
  },
  mainLabel: {
    fontSize: 14,
    color: '#94A3B8',
    marginBottom: 8,
  },
  mainDrug: {
    fontSize: 28,
    fontWeight: '700',
    color: '#6366F1',
    marginBottom: 16,
  },
  confidenceBar: {
    width: '100%',
    height: 8,
    backgroundColor: '#334155',
    borderRadius: 4,
    overflow: 'hidden',
  },
  confidenceFill: {
    height: '100%',
    backgroundColor: '#6366F1',
    borderRadius: 4,
  },
  confidenceText: {
    fontSize: 16,
    color: '#F1F5F9',
    marginTop: 12,
  },
  patientSummary: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#F1F5F9',
    marginBottom: 12,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#94A3B8',
    marginBottom: 16,
  },
  summaryGrid: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
  },
  summaryItem: {
    marginBottom: 12,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  summaryValue: {
    fontSize: 16,
    color: '#F1F5F9',
    fontWeight: '500',
    marginTop: 4,
  },
  section: {
    marginBottom: 24,
  },
  altRecommendation: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
  },
  altRank: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  altRankText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F1F5F9',
  },
  altDrug: {
    flex: 1,
    fontSize: 16,
    color: '#F1F5F9',
  },
  altConfidence: {
    fontSize: 14,
    color: '#94A3B8',
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  featureName: {
    width: 100,
    fontSize: 13,
    color: '#94A3B8',
  },
  featureBarContainer: {
    flex: 1,
    height: 20,
    backgroundColor: '#1E293B',
    borderRadius: 4,
    marginHorizontal: 8,
    overflow: 'hidden',
  },
  featureBar: {
    height: '100%',
    backgroundColor: '#6366F1',
    borderRadius: 4,
  },
  featureValue: {
    width: 50,
    fontSize: 13,
    color: '#F1F5F9',
    textAlign: 'right',
  },
  modelInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 16,
  },
  modelText: {
    fontSize: 14,
    color: '#94A3B8',
  },
  disclaimer: {
    flexDirection: 'row',
    backgroundColor: '#FEF3C720',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    gap: 12,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 13,
    color: '#F59E0B',
    lineHeight: 20,
  },
  actions: {
    gap: 12,
    paddingBottom: 40,
  },
  actionButton: {
    width: '100%',
  },
});
