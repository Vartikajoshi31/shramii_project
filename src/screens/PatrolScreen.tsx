import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Alert,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSyncStore } from '../state/useSyncStore';

interface Checkpoint {
  token: string;
  name: string;
  location: string;
}

export const PatrolScreen: React.FC = () => {
  const { t } = useTranslation();
  const { queueCheckpointScan } = useSyncStore();

  const [lastScanned, setLastScanned] = useState<Checkpoint | null>(null);

  // Cached Checkpoints List (Verified Offline)
  const cachedCheckpoints: Checkpoint[] = [
    { token: 'QR_CHK_CYBER_01', name: 'Tower A North Entrance', location: 'DLF CyberCity' },
    { token: 'QR_CHK_CYBER_02', name: 'Basement B2 Security Post', location: 'DLF CyberCity' },
    { token: 'QR_CHK_PHOENIX_01', name: 'West Gate Loading Bay', location: 'Phoenix Marketcity' },
    { token: 'QR_CHK_MANYATA_01', name: 'Perimeter Fence Alpha', location: 'Manyata Tech Park' },
  ];

  const handleSimulateScan = async (cp: Checkpoint) => {
    setLastScanned(cp);

    const idempotencyKey = `idemp_qr_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    await queueCheckpointScan(cp.token, 'site_1', idempotencyKey);

    Alert.alert(
      'Checkpoint Verified Offline',
      `Checkpoint "${cp.name}" successfully verified against cached list and queued for sync.`
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('patrol.title')}</Text>
          <Text style={styles.subtitle}>{t('patrol.subtitle')}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>📱 Offline QR Checkpoint Scanner</Text>
          <Text style={styles.cardNote}>
            ℹ️ Scanned tokens are verified locally against cached checkpoint manifests when offline.
          </Text>

          <Text style={styles.sectionLabel}>Available Cached Patrol Checkpoints:</Text>
          {cachedCheckpoints.map((cp) => (
            <TouchableOpacity
              key={cp.token}
              style={styles.checkpointRow}
              onPress={() => handleSimulateScan(cp)}
            >
              <View>
                <Text style={styles.cpName}>📌 {cp.name}</Text>
                <Text style={styles.cpToken}>Token: {cp.token} • {cp.location}</Text>
              </View>
              <Text style={styles.scanBadge}>Simulate Scan</Text>
            </TouchableOpacity>
          ))}
        </View>

        {lastScanned && (
          <View style={styles.scannedCard}>
            <Text style={styles.scannedTitle}>✅ Last Verified Checkpoint</Text>
            <Text style={styles.scannedName}>{lastScanned.name}</Text>
            <Text style={styles.scannedDetail}>Verified Offline at {new Date().toLocaleTimeString()}</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#0F172A' },
  container: { padding: 16 },
  header: { marginBottom: 16 },
  title: { fontSize: 22, fontWeight: '800', color: '#F8FAFC' },
  subtitle: { fontSize: 12, color: '#94A3B8' },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 16,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#F8FAFC', marginBottom: 4 },
  cardNote: { fontSize: 12, color: '#38BDF8', marginBottom: 16 },
  sectionLabel: { fontSize: 13, fontWeight: '600', color: '#CBD5E1', marginBottom: 10 },
  checkpointRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  cpName: { fontSize: 13, fontWeight: '700', color: '#F8FAFC' },
  cpToken: { fontSize: 11, color: '#64748B' },
  scanBadge: { fontSize: 11, color: '#3B82F6', fontWeight: '700' },
  scannedCard: {
    backgroundColor: '#065F46',
    borderRadius: 12,
    padding: 16,
  },
  scannedTitle: { color: '#A7F3D0', fontWeight: '700', fontSize: 13, marginBottom: 4 },
  scannedName: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  scannedDetail: { color: '#D1FAE5', fontSize: 11, marginTop: 4 },
});
