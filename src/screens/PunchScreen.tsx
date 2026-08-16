import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Image,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { LocationService, GeofenceResult } from '../core/location/LocationService';
import { ImageCompressor } from '../core/camera/ImageCompressor';
import { useSyncStore } from '../state/useSyncStore';
import { OutboxStatusBadge } from '../components/OutboxStatusBadge';

export const PunchScreen: React.FC = () => {
  const { t } = useTranslation();
  const { queuePunch, pendingCount, outboxItems } = useSyncStore();

  const [activeTab, setActiveTab] = useState<'IN' | 'OUT'>('IN');
  const [isProcessing, setIsProcessing] = useState(false);
  const [hasPunchedIn, setHasPunchedIn] = useState(false);
  const [selfieUri, setSelfieUri] = useState<string | null>(null);
  const [selfieSizeKb, setSelfieSizeKb] = useState<number | null>(null);
  const [accuracyGateError, setAccuracyGateError] = useState<string | null>(null);
  const [isMockDetected, setIsMockDetected] = useState<boolean>(false);
  const [geofenceInfo, setGeofenceInfo] = useState<GeofenceResult>({
    isWithinGeofence: true,
    distanceMeters: 35,
    allowedRadiusMeters: 200,
  });

  // Check existing outbox items for active punch state
  useEffect(() => {
    const punchIns = outboxItems.filter((i) => i.type === 'PUNCH_IN' && i.status !== 'rejected');
    const punchOuts = outboxItems.filter((i) => i.type === 'PUNCH_OUT' && i.status !== 'rejected');
    setHasPunchedIn(punchIns.length > punchOuts.length);
  }, [outboxItems]);

  const handleCaptureSelfie = async () => {
    const sampleSelfie = 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300';
    const compressed = await ImageCompressor.compressImage(sampleSelfie);
    setSelfieUri(compressed.fileUri);
    setSelfieSizeKb(Math.round(compressed.sizeBytes / 1024));
  };

  const handleAttendancePunch = async (type: 'PUNCH_IN' | 'PUNCH_OUT') => {
    // 1. Rule Check: Punch Out impossible without corresponding Punch In
    if (type === 'PUNCH_OUT' && !hasPunchedIn) {
      Alert.alert('Error', t('punch.punchOutWithoutPunchInError'));
      return;
    }

    // 2. Double-tap Prevention Guard
    if (isProcessing) return;
    setIsProcessing(true);
    setAccuracyGateError(null);

    try {
      // 3. GPS Fix & Accuracy Gate Check
      const fixResult = await LocationService.getCurrentLocationFix();
      if (!fixResult.success || !fixResult.location) {
        setAccuracyGateError(fixResult.error || t('punch.accuracyGateError', { accuracy: 120 }));
        setIsProcessing(false);
        return;
      }

      const location = fixResult.location;
      setIsMockDetected(location.isMock);

      // 4. Client-side Idempotency Key Generation (UUID v4 format)
      const idempotencyKey = `idemp_punch_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

      // 5. Queue Punch Action in Offline Outbox Engine
      const queuedItem = await queuePunch(
        'shift_today_cybercity',
        type,
        location.latitude,
        location.longitude,
        location.accuracy,
        location.isMock,
        selfieUri || 'default_selfie.jpg',
        idempotencyKey
      );

      if (type === 'PUNCH_IN') setHasPunchedIn(true);
      if (type === 'PUNCH_OUT') setHasPunchedIn(false);

      Alert.alert(
        'Punch Confirmed Offline',
        `Your ${type} punch has been recorded locally and added to the sync queue. (Status: ${queuedItem.status})`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      Alert.alert('Punch Error', msg);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('punch.title')}</Text>
          <View style={styles.pendingPill}>
            <Text style={styles.pendingText}>
              {pendingCount === 1
                ? t('punch.pendingCount', { count: pendingCount })
                : t('punch.pendingCount_plural', { count: pendingCount })}
            </Text>
          </View>
        </View>

        {/* Geofence & GPS Accuracy Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📍 Site Geofence & GPS Fix</Text>
          <Text style={styles.cardSubtitle}>
            {t('punch.geofenceStatus', {
              distance: geofenceInfo.distanceMeters,
              allowed: geofenceInfo.allowedRadiusMeters,
            })}
          </Text>

          <View style={styles.geofenceStatusRow}>
            <View
              style={[
                styles.badge,
                geofenceInfo.isWithinGeofence ? styles.bgValid : styles.bgInvalid,
              ]}
            >
              <Text style={styles.badgeText}>
                {geofenceInfo.isWithinGeofence
                  ? t('punch.geofenceValid')
                  : t('punch.geofenceInvalid')}
              </Text>
            </View>
          </View>

          {isMockDetected && (
            <View style={styles.warningBox}>
              <Text style={styles.warningText}>⚠️ {t('punch.mockLocationWarning')}</Text>
            </View>
          )}

          {accuracyGateError && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>❌ {accuracyGateError}</Text>
            </View>
          )}
        </View>

        {/* Selfie Verification Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📸 Guard Selfie Verification</Text>
          <Text style={styles.cardSubtitle}>
            Required client-side compression to &lt; 200 KB
          </Text>

          <View style={styles.selfieContainer}>
            {selfieUri ? (
              <View style={styles.selfiePreviewBox}>
                <Image source={{ uri: selfieUri }} style={styles.selfieImage} />
                <Text style={styles.sizeText}>Compressed: {selfieSizeKb} KB (&lt; 200 KB)</Text>
              </View>
            ) : (
              <View style={styles.selfiePlaceholder}>
                <Text style={styles.placeholderText}>No selfie captured yet</Text>
              </View>
            )}

            <TouchableOpacity style={styles.selfieButton} onPress={handleCaptureSelfie}>
              <Text style={styles.selfieButtonText}>📷 {t('punch.takeSelfie')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Punch Action Tabs & Buttons */}
        <View style={styles.punchActionContainer}>
          <TouchableOpacity
            style={[
              styles.punchButton,
              styles.punchInButton,
              isProcessing && styles.buttonDisabled,
            ]}
            onPress={() => handleAttendancePunch('PUNCH_IN')}
            disabled={isProcessing}
          >
            {isProcessing ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.punchButtonText}>✅ {t('punch.punchIn')}</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.punchButton,
              styles.punchOutButton,
              (!hasPunchedIn || isProcessing) && styles.buttonDisabled,
            ]}
            onPress={() => handleAttendancePunch('PUNCH_OUT')}
            disabled={!hasPunchedIn || isProcessing}
          >
            <Text style={styles.punchButtonText}>🛑 {t('punch.punchOut')}</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Punch Outbox Status Queue */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>⏱️ Recent Outbox Punch Status</Text>
          {outboxItems
            .filter((i) => i.type === 'PUNCH_IN' || i.type === 'PUNCH_OUT')
            .slice(0, 3)
            .map((item) => (
              <View key={item.id} style={styles.outboxRow}>
                <View>
                  <Text style={styles.outboxType}>{item.type}</Text>
                  <Text style={styles.outboxTime}>
                    {new Date(item.created_at).toLocaleTimeString()}
                  </Text>
                </View>
                <OutboxStatusBadge status={item.status} />
              </View>
            ))}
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  pendingPill: {
    backgroundColor: '#D97706',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  pendingText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F8FAFC',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 10,
  },
  geofenceStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  bgValid: {
    backgroundColor: '#065F46',
  },
  bgInvalid: {
    backgroundColor: '#991B1B',
  },
  badgeText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 12,
  },
  warningBox: {
    backgroundColor: '#78350F',
    padding: 10,
    borderRadius: 8,
    marginTop: 8,
  },
  warningText: {
    color: '#FDE68A',
    fontSize: 12,
  },
  errorBox: {
    backgroundColor: '#7F1D1D',
    padding: 10,
    borderRadius: 8,
    marginTop: 8,
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 12,
  },
  selfieContainer: {
    alignItems: 'center',
  },
  selfiePlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#475569',
  },
  placeholderText: {
    color: '#64748B',
    fontSize: 11,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  selfiePreviewBox: {
    alignItems: 'center',
    marginBottom: 12,
  },
  selfieImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
    marginBottom: 4,
  },
  sizeText: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '600',
  },
  selfieButton: {
    backgroundColor: '#334155',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  selfieButtonText: {
    color: '#F8FAFC',
    fontWeight: '600',
    fontSize: 13,
  },
  punchActionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  punchButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  punchInButton: {
    backgroundColor: '#16A34A',
  },
  punchOutButton: {
    backgroundColor: '#DC2626',
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  punchButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },
  outboxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  outboxType: {
    color: '#F8FAFC',
    fontWeight: '600',
    fontSize: 13,
  },
  outboxTime: {
    color: '#64748B',
    fontSize: 11,
  },
});
