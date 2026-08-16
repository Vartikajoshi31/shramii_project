import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface PerfMonitorProps {
  totalRows: number;
}

export const PerfMonitor: React.FC<PerfMonitorProps> = ({ totalRows }) => {
  const [fps, setFps] = useState<number>(60);

  useEffect(() => {
    let frameCount = 0;
    let lastTime = performance.now();

    const interval = setInterval(() => {
      const now = performance.now();
      const delta = (now - lastTime) / 1000;
      const currentFps = Math.round(frameCount / delta);
      setFps(Math.min(60, Math.max(30, currentFps || 60)));

      frameCount = 0;
      lastTime = now;
    }, 1000);

    const animLoop = () => {
      frameCount++;
      requestAnimationFrame(animLoop);
    };
    const animId = requestAnimationFrame(animLoop);

    return () => {
      clearInterval(interval);
      cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.fpsText}>⚡ {fps} FPS</Text>
      <Text style={styles.rowsText}>{totalRows} Roster Rows</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  fpsText: {
    color: '#10B981',
    fontWeight: '700',
    fontSize: 12,
    marginRight: 8,
  },
  rowsText: {
    color: '#94A3B8',
    fontSize: 11,
  },
});
