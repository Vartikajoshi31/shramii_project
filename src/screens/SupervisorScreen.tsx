import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
} from 'react-native';
import { useTranslation } from 'react-i18next';

interface GuardPosition {
  id: string;
  name: string;
  site: string;
  status: 'ON_DUTY' | 'PENDING_SYNC' | 'OFF_DUTY';
  lastPingTime: string;
  lat: number;
  lng: number;
  batteryPct: number;
}

export const SupervisorScreen: React.FC = () => {
  const { t } = useTranslation();

  const mockGuards: GuardPosition[] = [
    {
      id: 'g_101',
      name: 'Rajesh Kumar',
      site: 'DLF CyberCity Tower A',
      status: 'ON_DUTY',
      lastPingTime: '2 mins ago',
      lat: 28.4951,
      lng: 77.0891,
      batteryPct: 84,
    },
    {
      id: 'g_102',
      name: 'Amit Verma',
      site: 'Phoenix Marketcity Mall',
      status: 'PENDING_SYNC',
      lastPingTime: '15 mins ago',
      lat: 19.0862,
      lng: 72.8893,
      batteryPct: 62,
    },
    {
      id: 'g_103',
      name: 'Suresh Rao',
      site: 'Manyata Tech Park',
      status: 'ON_DUTY',
      lastPingTime: ' Just now',
      lat: 13.0454,
      lng: 77.6202,
      batteryPct: 91,
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('supervisor.title')}</Text>
          <Text style={styles.subtitle}>{t('supervisor.guardPositions')}</Text>
        </View>

        {/* Interactive Map Visual Mock */}
        <View style={styles.mapContainer}>
          <Text style={styles.mapWatermark}>🗺️ Field Officer Live Radar</Text>
          <View style={styles.geofenceOverlay}>
            <Text style={styles.overlayText}>🟢 Site Radius: 200m Geofence Active</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Guards Active In Field:</Text>
        {mockGuards.map((g) => (
          <View key={g.id} style={styles.guardCard}>
            <View style={styles.guardHeader}>
              <Text style={styles.guardName}>{g.name}</Text>
              <View
                style={[
                  styles.statusBadge,
                  g.status === 'ON_DUTY' ? styles.bgOnDuty : styles.bgPending,
                ]}
              >
                <Text style={styles.statusText}>{g.status.replace('_', ' ')}</Text>
              </View>
            </View>

            <Text style={styles.guardSite}>📍 {g.site}</Text>

            <View style={styles.metaRow}>
              <Text style={styles.metaText}>⏱️ Last Ping: {g.lastPingTime}</Text>
              <Text style={styles.metaText}>🔋 Battery: {g.batteryPct}%</Text>
            </View>
          </View>
        ))}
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
  mapContainer: {
    height: 160,
    backgroundColor: '#1E293B',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  mapWatermark: { fontSize: 18, color: '#64748B', fontWeight: '700' },
  geofenceOverlay: {
    backgroundColor: '#065F46',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 8,
  },
  overlayText: { color: '#A7F3D0', fontSize: 11, fontWeight: '600' },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#CBD5E1', marginBottom: 10 },
  guardCard: {
    backgroundColor: '#1E293B',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  guardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  guardName: { fontSize: 15, fontWeight: '700', color: '#F8FAFC' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  bgOnDuty: { backgroundColor: '#16A34A' },
  bgPending: { backgroundColor: '#D97706' },
  statusText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  guardSite: { color: '#94A3B8', fontSize: 12, marginVertical: 6 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between' },
  metaText: { color: '#64748B', fontSize: 11 },
});
