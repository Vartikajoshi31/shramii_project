import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Alert,
  Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { ImageCompressor } from '../core/camera/ImageCompressor';
import { useSyncStore } from '../state/useSyncStore';

export const IncidentScreen: React.FC = () => {
  const { t } = useTranslation();
  const { queueIncident } = useSyncStore();

  const [category, setCategory] = useState('Gate Breach / Security Alert');
  const [description, setDescription] = useState(
    'मुख्य द्वार पर संदिग्ध व्यक्ति ने सुरक्षा गार्ड के निर्देशों का पालन करने से मना कर दिया।'
  );
  const [severity, setSeverity] = useState<'Low' | 'Medium' | 'High' | 'Critical'>('High');
  const [photos, setPhotos] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const categories = [
    'Gate Breach / Security Alert',
    'Suspicious Activity',
    'Property Damage',
    'Medical Emergency',
    'Equipment Failure',
  ];

  const handleAddPhoto = async () => {
    if (photos.length >= 3) {
      Alert.alert('Photo Limit', 'Maximum 3 evidence photos allowed per incident report.');
      return;
    }

    const samplePhoto = `https://images.unsplash.com/photo-1541888946425-d0fbb186a5b3?w=300&sig=${photos.length}`;
    const compressed = await ImageCompressor.compressImage(samplePhoto);
    setPhotos([...photos, compressed.fileUri]);
  };

  const handleSubmitIncident = async () => {
    if (!description.trim()) {
      Alert.alert('Validation Error', 'Please provide a description of the incident.');
      return;
    }

    setIsSubmitting(true);

    try {
      const incidentId = `inc_${Date.now()}`;
      const idempotencyKey = `idemp_inc_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;

      // Queues primary text incident report & separate photo units of work
      await queueIncident(
        incidentId,
        category,
        description,
        severity,
        'site_1_cybercity',
        idempotencyKey,
        photos
      );

      Alert.alert(
        'Incident Report Queued',
        'Your incident report and attached photos have been added to the offline outbox queue as independent units of work.'
      );

      // Reset form
      setDescription('');
      setPhotos([]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      Alert.alert('Error', msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('incident.title')}</Text>
          <Text style={styles.subtitle}>Hindi & Devanagari text input supported end-to-end</Text>
        </View>

        <View style={styles.formCard}>
          {/* Category Picker */}
          <Text style={styles.label}>{t('incident.categoryLabel')}</Text>
          <View style={styles.categoryContainer}>
            {categories.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[styles.categoryChip, category === cat && styles.categoryChipSelected]}
                onPress={() => setCategory(cat)}
              >
                <Text
                  style={[
                    styles.categoryChipText,
                    category === cat && styles.categoryChipTextSelected,
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Hindi & English Free-Text Description Input */}
          <Text style={styles.label}>{t('incident.descriptionLabel')}</Text>
          <TextInput
            style={styles.textArea}
            value={description}
            onChangeText={setDescription}
            multiline={true}
            numberOfLines={4}
            placeholder={t('incident.descriptionPlaceholder')}
            placeholderTextColor="#64748B"
          />

          {/* Severity Picker */}
          <Text style={styles.label}>{t('incident.severityLabel')}</Text>
          <View style={styles.severityContainer}>
            {(['Low', 'Medium', 'High', 'Critical'] as const).map((sev) => (
              <TouchableOpacity
                key={sev}
                style={[styles.severityChip, severity === sev && styles.severityChipSelected]}
                onPress={() => setSeverity(sev)}
              >
                <Text
                  style={[
                    styles.severityChipText,
                    severity === sev && styles.severityChipTextSelected,
                  ]}
                >
                  {sev}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Photo Attachments Decoupled Work */}
          <Text style={styles.label}>{t('incident.photosLabel')}</Text>
          <Text style={styles.decoupledNote}>
            ℹ️ Photos upload as separate outbox tasks. If a photo fails, the text report stays safe!
          </Text>

          <View style={styles.photosGrid}>
            {photos.map((uri, idx) => (
              <View key={idx} style={styles.photoBox}>
                <Image source={{ uri }} style={styles.photoImage} />
                <Text style={styles.photoIndexText}>Photo #{idx + 1}</Text>
              </View>
            ))}

            {photos.length < 3 && (
              <TouchableOpacity style={styles.addPhotoButton} onPress={handleAddPhoto}>
                <Text style={styles.addPhotoIcon}>📷</Text>
                <Text style={styles.addPhotoText}>{t('incident.addPhoto')}</Text>
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            style={[styles.submitButton, isSubmitting && styles.buttonDisabled]}
            onPress={handleSubmitIncident}
            disabled={isSubmitting}
          >
            <Text style={styles.submitButtonText}>{t('incident.submitButton')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  container: {
    padding: 16,
  },
  header: {
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 12,
    color: '#94A3B8',
  },
  formCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: '#334155',
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: '#CBD5E1',
    marginBottom: 8,
    marginTop: 8,
  },
  categoryContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  categoryChip: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginRight: 6,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#334155',
  },
  categoryChipSelected: {
    backgroundColor: '#2563EB',
    borderColor: '#3B82F6',
  },
  categoryChipText: {
    fontSize: 12,
    color: '#94A3B8',
  },
  categoryChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  textArea: {
    backgroundColor: '#0F172A',
    borderColor: '#475569',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#F8FAFC',
    fontSize: 14,
    textAlignVertical: 'top',
    minHeight: 90,
    marginBottom: 12,
  },
  severityContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  severityChip: {
    flex: 1,
    backgroundColor: '#0F172A',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 3,
    borderWidth: 1,
    borderColor: '#334155',
  },
  severityChipSelected: {
    backgroundColor: '#DC2626',
    borderColor: '#EF4444',
  },
  severityChipText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  severityChipTextSelected: {
    color: '#FFFFFF',
  },
  decoupledNote: {
    fontSize: 11,
    color: '#38BDF8',
    marginBottom: 10,
  },
  photosGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  photoBox: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 8,
    marginBottom: 8,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
  },
  photoImage: {
    width: '100%',
    height: 60,
  },
  photoIndexText: {
    fontSize: 10,
    color: '#94A3B8',
    textAlign: 'center',
    paddingVertical: 2,
  },
  addPhotoButton: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#475569',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addPhotoIcon: {
    fontSize: 20,
    marginBottom: 2,
  },
  addPhotoText: {
    fontSize: 10,
    color: '#94A3B8',
  },
  submitButton: {
    backgroundColor: '#2563EB',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
});
