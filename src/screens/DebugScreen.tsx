import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  FlatList,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSyncStore } from '../state/useSyncStore';
import { OutboxStatusBadge } from '../components/OutboxStatusBadge';
import { OutboxItem } from '../core/sync/SyncTypes';

export const DebugScreen: React.FC = () => {
  const { t } = useTranslation();
  const {
    outboxItems,
    pendingCount,
    isOnline,
    toggleOnlineStatus,
    forceSyncNow,
    clearOutbox,
  } = useSyncStore();

  const renderItem = ({ item }: { item: OutboxItem }) => {
    const nextRetryDate = item.next_retry_at
      ? new Date(item.next_retry_at).toLocaleTimeString()
      : 'N/A';

    return (
      <View style={styles.itemCard}>
        <View style={styles.itemHeader}>
          <View style={styles.typeTag}>
            <Text style={styles.typeText}>{item.type}</Text>
          </View>
          <OutboxStatusBadge status={item.status} />
        </View>

        <Text style={styles.idText}>ID: {item.id}</Text>
        <Text style={styles.keyText}>Idempotency Key: {item.idempotency_key}</Text>
        {item.parent_id ? (
          <Text style={styles.parentText}>🔗 Parent Dependency ID: {item.parent_id}</Text>
        ) : null}

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>{t('outbox.attemptsLabel')}: </Text>
          <Text style={styles.metaValue}>
            {item.attempts} / {item.max_attempts}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>{t('outbox.nextRetryLabel')}: </Text>
          <Text style={styles.metaValue}>{nextRetryDate}</Text>
        </View>

        {item.last_error ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>
              ⚠️ {item.error_type || 'ERROR'}: {item.last_error}
            </Text>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>{t('outbox.title')}</Text>
            <Text style={styles.subtitle}>{t('outbox.subtitle')}</Text>
          </View>

          {/* Network Switcher Toggle for Offline Testing */}
          <TouchableOpacity
            style={[styles.networkToggle, isOnline ? styles.bgOnline : styles.bgOffline]}
            onPress={toggleOnlineStatus}
          >
            <Text style={styles.networkToggleText}>
              {isOnline ? '🌐 ONLINE' : '✈️ AIRPLANE MODE (OFFLINE)'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Action Controls */}
        <View style={styles.controlRow}>
          <TouchableOpacity style={styles.syncButton} onPress={forceSyncNow}>
            <Text style={styles.syncButtonText}>⚡ {t('outbox.triggerSync')}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.clearButton} onPress={clearOutbox}>
            <Text style={styles.clearButtonText}>🗑️ {t('outbox.clearOutbox')}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.statsSummary}>
          <Text style={styles.statsText}>
            Total Items: {outboxItems.length} | Pending: {pendingCount}
          </Text>
        </View>

        {outboxItems.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Outbox queue is currently empty.</Text>
            <Text style={styles.emptySubtext}>
              Perform an attendance punch or submit an incident report to observe outbox persistence.
            </Text>
          </View>
        ) : (
          <FlatList
            data={outboxItems}
            keyExtractor={(i) => i.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
          />
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#0F172A' },
  container: { flex: 1, padding: 16 },
  header: { marginBottom: 12 },
  title: { fontSize: 22, fontWeight: '800', color: '#F8FAFC' },
  subtitle: { fontSize: 12, color: '#94A3B8', marginBottom: 8 },
  networkToggle: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  bgOnline: { backgroundColor: '#16A34A' },
  bgOffline: { backgroundColor: '#DC2626' },
  networkToggleText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  controlRow: { flexDirection: 'row', gap: 10, marginVertical: 10 },
  syncButton: {
    flex: 1,
    backgroundColor: '#2563EB',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  syncButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  clearButton: {
    backgroundColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  clearButtonText: { color: '#CBD5E1', fontWeight: '600', fontSize: 13 },
  statsSummary: {
    backgroundColor: '#1E293B',
    padding: 8,
    borderRadius: 6,
    marginBottom: 10,
  },
  statsText: { color: '#94A3B8', fontSize: 12, textAlign: 'center' },
  listContent: { paddingBottom: 20 },
  itemCard: {
    backgroundColor: '#1E293B',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  typeTag: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  typeText: { color: '#F8FAFC', fontWeight: '700', fontSize: 12 },
  idText: { color: '#94A3B8', fontSize: 11, fontFamily: 'monospace' },
  keyText: { color: '#64748B', fontSize: 11, fontFamily: 'monospace', marginBottom: 4 },
  parentText: { color: '#38BDF8', fontSize: 11, fontWeight: '600', marginBottom: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  metaLabel: { color: '#64748B', fontSize: 11 },
  metaValue: { color: '#E2E8F0', fontSize: 11, fontWeight: '600' },
  errorContainer: {
    backgroundColor: '#7F1D1D',
    padding: 8,
    borderRadius: 6,
    marginTop: 6,
  },
  errorText: { color: '#FCA5A5', fontSize: 11 },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  emptyText: { color: '#F8FAFC', fontSize: 16, fontWeight: '700', marginBottom: 4 },
  emptySubtext: { color: '#64748B', fontSize: 12, textAlign: 'center' },
});
