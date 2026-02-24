import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Modal,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { drugApi } from '../../src/services/api';
import { Input } from '../../src/components/Input';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';

interface Drug {
  id: string;
  name: string;
  description: string;
  cancer_types: string[];
  mechanism_of_action: string;
  common_side_effects: string[];
  contraindications: string[];
  dosage_info?: string;
}

export default function DrugsScreen() {
  const [drugs, setDrugs] = useState<Drug[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDrug, setSelectedDrug] = useState<Drug | null>(null);

  const fetchDrugs = async () => {
    try {
      const response = await drugApi.getAll();
      setDrugs(response.data);
    } catch (error) {
      console.error('Error fetching drugs:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDrugs();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchDrugs();
  };

  const filteredDrugs = drugs.filter(
    (d) =>
      d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.cancer_types.some((c) =>
        c.toLowerCase().includes(searchQuery.toLowerCase())
      )
  );

  const renderDrug = ({ item }: { item: Drug }) => (
    <TouchableOpacity
      style={styles.drugCard}
      onPress={() => setSelectedDrug(item)}
    >
      <View style={styles.drugIcon}>
        <Ionicons name="flask" size={24} color="#6366F1" />
      </View>
      <View style={styles.drugInfo}>
        <Text style={styles.drugName}>{item.name}</Text>
        <Text style={styles.drugTypes} numberOfLines={1}>
          {item.cancer_types.slice(0, 3).join(', ')}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#64748B" />
    </TouchableOpacity>
  );

  if (loading) {
    return <LoadingSpinner message="Loading drugs..." />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Drug Database</Text>
        <Text style={styles.subtitle}>
          {drugs.length} drugs in database
        </Text>
      </View>

      <View style={styles.searchContainer}>
        <Input
          placeholder="Search by drug name or cancer type..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          icon="search"
        />
      </View>

      <FlatList
        data={filteredDrugs}
        renderItem={renderDrug}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#6366F1"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="medkit-outline" size={64} color="#334155" />
            <Text style={styles.emptyText}>No drugs found</Text>
          </View>
        }
      />

      <Modal
        visible={selectedDrug !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelectedDrug(null)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setSelectedDrug(null)}>
              <Ionicons name="close" size={28} color="#F1F5F9" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Drug Information</Text>
            <View style={{ width: 28 }} />
          </View>

          <ScrollView style={styles.modalContent}>
            {selectedDrug && (
              <>
                <View style={styles.drugHeader}>
                  <View style={styles.drugIconLarge}>
                    <Ionicons name="flask" size={40} color="#6366F1" />
                  </View>
                  <Text style={styles.drugNameLarge}>{selectedDrug.name}</Text>
                </View>

                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Description</Text>
                  <Text style={styles.sectionText}>{selectedDrug.description}</Text>
                </View>

                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Indicated Cancer Types</Text>
                  <View style={styles.tagContainer}>
                    {selectedDrug.cancer_types.map((type, idx) => (
                      <View key={idx} style={styles.tag}>
                        <Text style={styles.tagText}>{type}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Mechanism of Action</Text>
                  <Text style={styles.sectionText}>
                    {selectedDrug.mechanism_of_action}
                  </Text>
                </View>

                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Common Side Effects</Text>
                  {selectedDrug.common_side_effects.map((effect, idx) => (
                    <View key={idx} style={styles.listItem}>
                      <Ionicons name="alert-circle" size={16} color="#F59E0B" />
                      <Text style={styles.listItemText}>{effect}</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Contraindications</Text>
                  {selectedDrug.contraindications.map((contra, idx) => (
                    <View key={idx} style={styles.listItem}>
                      <Ionicons name="close-circle" size={16} color="#EF4444" />
                      <Text style={styles.listItemText}>{contra}</Text>
                    </View>
                  ))}
                </View>

                {selectedDrug.dosage_info && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Dosage Information</Text>
                    <Text style={styles.sectionText}>{selectedDrug.dosage_info}</Text>
                  </View>
                )}

                <View style={styles.disclaimer}>
                  <Ionicons name="information-circle" size={20} color="#3B82F6" />
                  <Text style={styles.disclaimerText}>
                    This information is for educational purposes only. Always
                    consult current prescribing information and clinical
                    guidelines for treatment decisions.
                  </Text>
                </View>
              </>
            )}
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
  searchContainer: {
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  drugCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  drugIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#6366F120',
    justifyContent: 'center',
    alignItems: 'center',
  },
  drugInfo: {
    flex: 1,
    marginLeft: 16,
  },
  drugName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F1F5F9',
  },
  drugTypes: {
    fontSize: 14,
    color: '#94A3B8',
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
  drugHeader: {
    alignItems: 'center',
    marginBottom: 32,
  },
  drugIconLarge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#6366F120',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  drugNameLarge: {
    fontSize: 24,
    fontWeight: '700',
    color: '#F1F5F9',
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
  sectionText: {
    fontSize: 15,
    color: '#94A3B8',
    lineHeight: 22,
  },
  tagContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    backgroundColor: '#6366F120',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  tagText: {
    fontSize: 13,
    color: '#6366F1',
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  listItemText: {
    flex: 1,
    fontSize: 14,
    color: '#94A3B8',
    lineHeight: 20,
  },
  disclaimer: {
    flexDirection: 'row',
    backgroundColor: '#3B82F620',
    borderRadius: 12,
    padding: 16,
    gap: 12,
    marginBottom: 40,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 13,
    color: '#3B82F6',
    lineHeight: 20,
  },
});
