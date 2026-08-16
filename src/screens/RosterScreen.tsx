import React, { useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ListRenderItemInfo,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRosterStore, RosterShift } from '../state/useRosterStore';
import { StalenessBadge } from '../components/StalenessBadge';
import { PerfMonitor } from '../components/PerfMonitor';

export const RosterScreen: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { roster, isRevalidating, loadCacheFirstRoster, revalidateInBackground, getStalenessLabel } =
    useRosterStore();

  useEffect(() => {
    loadCacheFirstRoster();
    revalidateInBackground();
  }, []);

  const currentLang = (i18n.language === 'hi' ? 'hi' : 'en') as 'en' | 'hi';
  const stalenessText = getStalenessLabel(currentLang);

  const renderRosterCard = useCallback(
    ({ item }: ListRenderItemInfo<RosterShift>) => (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.siteName}>{item.site_name}</Text>
          <View style={styles.dateBadge}>
            <Text style={styles.dateText}>{item.date}</Text>
          </View>
        </View>

        <Text style={styles.postText}>📍 {item.post_assignment}</Text>

        <View style={styles.detailsRow}>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>{t('roster.shiftLabel')}</Text>
            <Text style={styles.detailValue}>{item.shift_timings}</Text>
          </View>

          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>{t('roster.geofenceLabel')}</Text>
            <Text style={styles.detailValue}>{item.radius_meters}m</Text>
          </View>
        </View>

        <View style={styles.supervisorRow}>
          <Text style={styles.supervisorLabel}>👤 {t('roster.supervisorLabel')}: </Text>
          <Text style={styles.supervisorValue}>{item.supervisor_name}</Text>
        </View>
      </View>
    ),
    [t]
  );

  const getItemLayout = useCallback(
    (_data: Array<RosterShift> | null | undefined, index: number) => ({
      length: 140, // Fixed height for 60 FPS flatlist optimization over 2,000 rows
      offset: 140 * index,
      index,
    }),
    []
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.title}>{t('roster.title')}</Text>
            <Text style={styles.subtitle}>{t('roster.subtitle')}</Text>
          </View>

          <PerfMonitor totalRows={roster.length} />
        </View>

        <View style={styles.stalenessContainer}>
          <StalenessBadge label={stalenessText} isRevalidating={isRevalidating} />
          <TouchableOpacity
            style={styles.refreshButton}
            onPress={() => revalidateInBackground()}
          >
            <Text style={styles.refreshText}>🔄 Sync Roster</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          data={roster}
          keyExtractor={(item) => item.id}
          renderItem={renderRosterCard}
          getItemLayout={getItemLayout}
          initialNumToRender={15}
          maxToRenderPerBatch={20}
          windowSize={10}
          removeClippedSubviews={true}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={true}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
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
  stalenessContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  refreshButton: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  refreshText: {
    color: '#3B82F6',
    fontSize: 12,
    fontWeight: '600',
  },
  listContent: {
    paddingBottom: 20,
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    height: 130,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  siteName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
    flex: 1,
  },
  dateBadge: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  dateText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  postText: {
    color: '#CBD5E1',
    fontSize: 13,
    marginBottom: 8,
  },
  detailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 12,
    color: '#64748B',
    marginRight: 4,
  },
  detailValue: {
    fontSize: 12,
    color: '#E2E8F0',
    fontWeight: '600',
  },
  supervisorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  supervisorLabel: {
    fontSize: 11,
    color: '#64748B',
  },
  supervisorValue: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '500',
  },
});
