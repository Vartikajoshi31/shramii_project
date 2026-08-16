import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { setAppLanguage } from '../i18n/i18n';
import { useAuthStore } from '../state/useAuthStore';

export const SettingsScreen: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { logout, setLanguage } = useAuthStore();

  const handleLanguageChange = async (lang: 'en' | 'hi') => {
    await setAppLanguage(lang);
    setLanguage(lang);
  };

  const currentLang = i18n.language;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('settings.title')}</Text>
          <Text style={styles.subtitle}>Runtime Language Switcher & Session Controls</Text>
        </View>

        {/* Language Selection Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🌐 {t('settings.languageLabel')}</Text>
          <Text style={styles.cardSubtitle}>
            Instant UI translation without requiring app restart.
          </Text>

          <View style={styles.languageOptions}>
            <TouchableOpacity
              style={[
                styles.langOption,
                currentLang === 'en' && styles.langOptionSelected,
              ]}
              onPress={() => handleLanguageChange('en')}
            >
              <Text style={styles.flagText}>🇬🇧</Text>
              <Text
                style={[
                  styles.langText,
                  currentLang === 'en' && styles.langTextSelected,
                ]}
              >
                {t('settings.english')}
              </Text>
              {currentLang === 'en' && <Text style={styles.checkText}>✓</Text>}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.langOption,
                currentLang === 'hi' && styles.langOptionSelected,
              ]}
              onPress={() => handleLanguageChange('hi')}
            >
              <Text style={styles.flagText}>🇮🇳</Text>
              <Text
                style={[
                  styles.langText,
                  currentLang === 'hi' && styles.langTextSelected,
                ]}
              >
                {t('settings.hindi')}
              </Text>
              {currentLang === 'hi' && <Text style={styles.checkText}>✓</Text>}
            </TouchableOpacity>
          </View>
        </View>

        {/* Logout Session Button */}
        <TouchableOpacity style={styles.logoutButton} onPress={() => logout()}>
          <Text style={styles.logoutText}>🚪 {t('settings.logout')}</Text>
        </TouchableOpacity>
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
    marginBottom: 20,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#F8FAFC', marginBottom: 4 },
  cardSubtitle: { fontSize: 12, color: '#94A3B8', marginBottom: 16 },
  languageOptions: { gap: 10 },
  langOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  langOptionSelected: {
    backgroundColor: '#1E3A8A',
    borderColor: '#2563EB',
  },
  flagText: { fontSize: 20, marginRight: 12 },
  langText: { fontSize: 15, fontWeight: '600', color: '#CBD5E1', flex: 1 },
  langTextSelected: { color: '#FFFFFF', fontWeight: '700' },
  checkText: { color: '#60A5FA', fontSize: 16, fontWeight: '900' },
  logoutButton: {
    backgroundColor: '#7F1D1D',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  logoutText: { color: '#FCA5A5', fontWeight: '700', fontSize: 15 },
});
