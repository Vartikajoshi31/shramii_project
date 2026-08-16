import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface StalenessBadgeProps {
  label: string;
  isRevalidating?: boolean;
}

export const StalenessBadge: React.FC<StalenessBadgeProps> = ({ label, isRevalidating }) => {
  return (
    <View style={styles.container}>
      <View style={[styles.dot, isRevalidating ? styles.dotSyncing : styles.dotCached]} />
      <Text style={styles.text}>{isRevalidating ? 'Revalidating in background...' : label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#334155',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  dotCached: {
    backgroundColor: '#F59E0B',
  },
  dotSyncing: {
    backgroundColor: '#3B82F6',
  },
  text: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '500',
  },
});
