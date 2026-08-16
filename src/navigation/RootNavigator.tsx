import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../state/useAuthStore';
import { useSyncStore } from '../state/useSyncStore';
import { LoginScreen } from '../screens/LoginScreen';
import { RosterScreen } from '../screens/RosterScreen';
import { PunchScreen } from '../screens/PunchScreen';
import { IncidentScreen } from '../screens/IncidentScreen';
import { PatrolScreen } from '../screens/PatrolScreen';
import { SupervisorScreen } from '../screens/SupervisorScreen';
import { DebugScreen } from '../screens/DebugScreen';
import { SettingsScreen } from '../screens/SettingsScreen';

export type TabRoute =
  | 'ROSTER'
  | 'PUNCH'
  | 'INCIDENT'
  | 'PATROL'
  | 'SUPERVISOR'
  | 'DEBUG'
  | 'SETTINGS';

export const RootNavigator: React.FC = () => {
  const { t } = useTranslation();
  const { isAuthenticated, initializeSession } = useAuthStore();
  const { initializeSyncEngine } = useSyncStore();

  const [activeTab, setActiveTab] = React.useState<TabRoute>('ROSTER');

  useEffect(() => {
    initializeSession();
    initializeSyncEngine();
  }, []);

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  const renderActiveScreen = () => {
    switch (activeTab) {
      case 'ROSTER':
        return <RosterScreen />;
      case 'PUNCH':
        return <PunchScreen />;
      case 'INCIDENT':
        return <IncidentScreen />;
      case 'PATROL':
        return <PatrolScreen />;
      case 'SUPERVISOR':
        return <SupervisorScreen />;
      case 'DEBUG':
        return <DebugScreen />;
      case 'SETTINGS':
        return <SettingsScreen />;
      default:
        return <RosterScreen />;
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.screenContent}>{renderActiveScreen()}</View>

      {/* Bottom Navigation Bar */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'ROSTER' && styles.tabActive]}
          onPress={() => setActiveTab('ROSTER')}
        >
          <Text style={styles.tabIcon}>📋</Text>
          <Text style={[styles.tabLabel, activeTab === 'ROSTER' && styles.labelActive]}>
            Roster
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'PUNCH' && styles.tabActive]}
          onPress={() => setActiveTab('PUNCH')}
        >
          <Text style={styles.tabIcon}>🕒</Text>
          <Text style={[styles.tabLabel, activeTab === 'PUNCH' && styles.labelActive]}>
            Punch
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'INCIDENT' && styles.tabActive]}
          onPress={() => setActiveTab('INCIDENT')}
        >
          <Text style={styles.tabIcon}>🚨</Text>
          <Text style={[styles.tabLabel, activeTab === 'INCIDENT' && styles.labelActive]}>
            Incident
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'PATROL' && styles.tabActive]}
          onPress={() => setActiveTab('PATROL')}
        >
          <Text style={styles.tabIcon}>📷</Text>
          <Text style={[styles.tabLabel, activeTab === 'PATROL' && styles.labelActive]}>
            Patrol
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'SUPERVISOR' && styles.tabActive]}
          onPress={() => setActiveTab('SUPERVISOR')}
        >
          <Text style={styles.tabIcon}>🗺️</Text>
          <Text style={[styles.tabLabel, activeTab === 'SUPERVISOR' && styles.labelActive]}>
            Map
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'DEBUG' && styles.tabActive]}
          onPress={() => setActiveTab('DEBUG')}
        >
          <Text style={styles.tabIcon}>🛠️</Text>
          <Text style={[styles.tabLabel, activeTab === 'DEBUG' && styles.labelActive]}>
            Debug
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'SETTINGS' && styles.tabActive]}
          onPress={() => setActiveTab('SETTINGS')}
        >
          <Text style={styles.tabIcon}>⚙️</Text>
          <Text style={[styles.tabLabel, activeTab === 'SETTINGS' && styles.labelActive]}>
            Settings
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  screenContent: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  tabActive: {
    backgroundColor: '#0F172A',
    borderRadius: 8,
  },
  tabIcon: {
    fontSize: 16,
  },
  tabLabel: {
    fontSize: 9,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '600',
  },
  labelActive: {
    color: '#3B82F6',
    fontWeight: '800',
  },
});
