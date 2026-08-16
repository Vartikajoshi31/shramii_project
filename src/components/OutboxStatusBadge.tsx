import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { OutboxItemStatus } from '../core/sync/SyncTypes';

interface OutboxStatusBadgeProps {
  status: OutboxItemStatus;
}

export const OutboxStatusBadge: React.FC<OutboxStatusBadgeProps> = ({ status }) => {
  const getBadgeStyle = () => {
    switch (status) {
      case 'queued':
        return { bg: '#FEF3C7', text: '#92400E', label: 'Queued (कतारबद्ध)' };
      case 'syncing':
        return { bg: '#DBEAFE', text: '#1E40AF', label: 'Syncing...' };
      case 'synced':
        return { bg: '#D1FAE5', text: '#065F46', label: 'Synced (सिंक)' };
      case 'rejected':
        return { bg: '#FEE2E2', text: '#991B1B', label: 'Rejected (अस्वीकृत)' };
      case 'dead_letter':
        return { bg: '#F3F4F6', text: '#374151', label: 'Dead-Letter' };
      default:
        return { bg: '#E5E7EB', text: '#374151', label: status };
    }
  };

  const style = getBadgeStyle();

  return (
    <View style={[styles.badge, { backgroundColor: style.bg }]}>
      <Text style={[styles.text, { color: style.text }]}>{style.label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
  },
});
