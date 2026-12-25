import React, { useState, useCallback } from 'react';
import { View, TouchableOpacity, StyleSheet, Alert, Linking } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { APP_CONFIG, STRINGS, LANGUAGES, EMERGENCY_CONTACTS } from '../constants';
import { useSession } from '../context/SessionContext';
import { getDashboardStats } from '../services/storageService';
import { colors, radii } from '../theme';
import {
  AppScreen,
  AppCard,
  AppText,
  StatusBadge,
  PrimaryButton,
  DestructiveButton,
  Notice,
  ListRow,
  SectionHeader,
  useSafeInsets,
} from '../components/ui';

/**
 * HomeScreen — Role-Aware Field Operations Home (Citizen Home & Police Home).
 * Differentiates Citizen and Police modes through clear information hierarchy
 * without duplicating routes or workflows.
 */
export default function HomeScreen({ navigation }) {
  const insets = useSafeInsets();
  const { session, isPolice, logout } = useSession();
  const [language, setLanguage] = useState('en');
  const [localStats, setLocalStats] = useState({ totalReports: 0, pendingReview: 0, integrityVerified: 0 });

  const t = STRINGS[language] || STRINGS.en;

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getDashboardStats()
        .then((stats) => {
          if (active && stats) {
            setLocalStats({
              totalReports: stats.totalReports || 0,
              pendingReview: stats.pendingReview || 0,
              integrityVerified: stats.integrityVerified || 0,
            });
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [])
  );

  const handleSwitchOrLogout = () => {
    const title = isPolice ? 'Sign out of police mode?' : 'Switch role?';
    const message = isPolice
      ? 'This ends your active demonstration officer session and returns to role selection. Saved incident reports remain on this device.'
      : 'Return to role selection to switch between Citizen and Police authority modes?';

    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: isPolice ? 'Sign out' : 'Switch role',
        style: isPolice ? 'destructive' : 'default',
        onPress: async () => {
          await logout();
          navigation.reset({
            index: 0,
            routes: [{ name: 'RoleSelection' }],
          });
        },
      },
    ]);
  };

  const handleEmergencyDial = (serviceLabel, number) => {
    Alert.alert(
      `Call ${serviceLabel} (${number})?`,
      `This opens your phone dialler for emergency number ${number}. SAHAAS does not dispatch vehicles automatically.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Open dialler (${number})`,
          onPress: async () => {
            try {
              const url = `tel:${number}`;
              const supported = await Linking.canOpenURL(url);
              if (!supported) {
                Alert.alert('Dialler unavailable', `Dial ${number} manually from your phone app.`);
                return;
              }
              await Linking.openURL(url);
            } catch {
              Alert.alert('Dialler unavailable', `Dial ${number} manually from your phone app.`);
            }
          },
        },
      ]
    );
  };

  const helplines = [
    { num: EMERGENCY_CONTACTS.national, label: 'ERSS', detail: 'Unified' },
    { num: EMERGENCY_CONTACTS.police, label: 'Police', detail: 'Control room' },
    { num: EMERGENCY_CONTACTS.ambulance, label: 'Ambulance', detail: 'Medical' },
    { num: EMERGENCY_CONTACTS.fire, label: 'Fire', detail: 'Rescue' },
  ];

  return (
    <AppScreen
      scroll
      paddingHorizontal={20}
      header={
        <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 10) + 4 }]}>
          <View style={styles.topRow}>
            <View style={styles.brandGroup}>
              <Ionicons
                name={isPolice ? 'shield-checkmark-outline' : 'shield-outline'}
                size={18}
                color={isPolice ? colors.authority : colors.textPrimary}
              />
              <AppText variant="cardTitle" style={styles.wordmark}>
                SAHAAS
              </AppText>
              <StatusBadge
                label={isPolice ? 'Police · Demo' : 'Citizen'}
                tone={isPolice ? 'authority' : 'neutral'}
              />
            </View>

            <TouchableOpacity
              style={styles.switchAction}
              onPress={handleSwitchOrLogout}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={isPolice ? 'Sign out' : 'Switch role'}
            >
              <AppText variant="meta" color={colors.authority} style={{ fontWeight: '600' }}>
                {isPolice ? 'Sign out' : 'Switch role'}
              </AppText>
            </TouchableOpacity>
          </View>

          {isPolice && session?.badgeNumber ? (
            <View style={styles.officerMetaRow}>
              <AppText variant="meta" color={colors.textSecondary}>
                Police authority · Demo mode · Badge {session.badgeNumber}
              </AppText>
            </View>
          ) : null}
        </View>
      }
    >
      {/* Main Operational Heading */}
      <View style={styles.headingSection}>
        <AppText variant="screenTitle">
          {isPolice ? 'Incident overview' : 'Report a road incident'}
        </AppText>
        <AppText variant="body" color={colors.textSecondary} style={styles.headingSub}>
          {isPolice
            ? 'Record field evidence, review preliminary reports, and check local integrity.'
            : 'Record what you can safely observe.'}
        </AppText>
      </View>

      {/* Citizen Safety Notice */}
      {!isPolice ? (
        <Notice
          tone="warning"
          icon="alert-circle-outline"
          message="Only record when it is safe to do so. Keep clear of moving traffic and call 112 or 108 immediately if urgent medical help is required."
          style={styles.safetyNotice}
        />
      ) : null}

      {/* Police Mode Real On-Device Summary Row (Strict Stored Data Only) */}
      {isPolice ? (
        <View style={styles.statsRow}>
          <TouchableOpacity
            style={styles.statBox}
            onPress={() => navigation.navigate('Dashboard', { language })}
            activeOpacity={0.75}
            accessibilityRole="button"
          >
            <AppText variant="sectionHeading" tabular>{localStats.totalReports}</AppText>
            <AppText variant="meta">Reports</AppText>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.statBox}
            onPress={() => navigation.navigate('Dashboard', { language })}
            activeOpacity={0.75}
            accessibilityRole="button"
          >
            <AppText variant="sectionHeading" tabular>{localStats.pendingReview}</AppText>
            <AppText variant="meta">Pending review</AppText>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.statBox}
            onPress={() => navigation.navigate('EvidenceIntegrity', { language })}
            activeOpacity={0.75}
            accessibilityRole="button"
          >
            <AppText variant="sectionHeading" tabular>{localStats.integrityVerified}</AppText>
            <AppText variant="meta">Verified</AppText>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Primary Action */}
      <View style={styles.primaryActionWrap}>
        {isPolice ? (
          <PrimaryButton
            title={t.captureButton && language !== 'en' ? t.captureButton : 'Record incident'}
            icon="videocam-outline"
            onPress={() => navigation.navigate('Capture', { language })}
          />
        ) : (
          <DestructiveButton
            title={t.captureButton && language !== 'en' ? t.captureButton : 'Record incident'}
            icon="videocam-outline"
            onPress={() => navigation.navigate('Capture', { language })}
          />
        )}
        <AppText variant="meta" style={styles.captureHint}>
          Captures 10–30 s video, GPS coordinates, and timestamp on this device.
        </AppText>
      </View>

      {/* Operational Records & Tools */}
      <View style={styles.section}>
        <SectionHeader
          title={isPolice ? 'Operations' : 'Records and tools'}
          meta="Stored on this device"
        />
        <AppCard padding={0}>
          <ListRow
            icon="document-text-outline"
            iconColor={colors.authority}
            title={isPolice ? 'Incident dashboard' : 'Previous reports'}
            subtitle={
              localStats.totalReports > 0
                ? `${localStats.totalReports} saved report${localStats.totalReports === 1 ? '' : 's'}`
                : 'View saved incident reports'
            }
            onPress={() => navigation.navigate('Dashboard', { language })}
          />
          <ListRow
            icon="shield-checkmark-outline"
            iconColor={colors.success}
            title="Evidence integrity"
            subtitle="Local SHA-256 record and PDF verification"
            onPress={() => navigation.navigate('EvidenceIntegrity', { language })}
          />
          <ListRow
            icon="time-outline"
            iconColor={colors.textSecondary}
            title="Audit timeline"
            subtitle="Chronological event history"
            onPress={() => navigation.navigate('Timeline', { language })}
          />
          <ListRow
            icon="call-outline"
            iconColor={colors.emergency}
            title="Emergency coordination"
            subtitle="Official helplines and SMS composer"
            onPress={() => navigation.navigate('Dispatch', { language })}
          />
          <ListRow
            icon="briefcase-outline"
            iconColor={colors.textSecondary}
            title="Insurance drafts"
            subtitle="Local demonstration claim records"
            onPress={() => navigation.navigate('InsuranceClaim', { language })}
            last
          />
        </AppCard>
      </View>

      {/* Official Emergency Helplines */}
      <View style={styles.section}>
        <SectionHeader title="Emergency helplines" meta="Opens phone dialler" />
        <View style={styles.helplineGrid}>
          {helplines.map((item) => (
            <TouchableOpacity
              key={item.num}
              style={styles.helplineCell}
              onPress={() => handleEmergencyDial(item.label, item.num)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`Call ${item.label} on ${item.num}`}
            >
              <AppText variant="sectionHeading" tabular color={colors.textPrimary}>
                {item.num}
              </AppText>
              <AppText variant="meta" color={colors.textSecondary} style={{ marginTop: 2 }}>
                {item.label}
              </AppText>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Language Selection */}
      <View style={styles.section}>
        <SectionHeader title="Language" />
        <View style={styles.langRow}>
          {Object.entries(LANGUAGES).map(([code, label]) => {
            const active = language === code;
            return (
              <TouchableOpacity
                key={code}
                style={[styles.langBtn, active && styles.langBtnActive]}
                onPress={() => setLanguage(code)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <AppText
                  variant="meta"
                  color={active ? colors.textInverse : colors.textPrimary}
                >
                  {label}
                </AppText>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <AppText variant="meta" color={colors.textMuted} style={styles.footerText}>
        {APP_CONFIG.aiEngineName} decision support · Version {APP_CONFIG.version}
      </AppText>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  wordmark: {
    letterSpacing: 0.5,
  },
  switchAction: {
    minHeight: 36,
    paddingHorizontal: 6,
    justifyContent: 'center',
  },
  officerMetaRow: {
    marginTop: 6,
  },
  headingSection: {
    marginBottom: 16,
  },
  headingSub: {
    marginTop: 4,
  },
  safetyNotice: {
    marginBottom: 20,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  statBox: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  primaryActionWrap: {
    marginBottom: 24,
  },
  captureHint: {
    marginTop: 8,
    color: colors.textMuted,
  },
  section: {
    marginBottom: 24,
  },
  helplineGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  helplineCell: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    minHeight: 68,
    justifyContent: 'center',
  },
  langRow: {
    flexDirection: 'row',
    gap: 8,
  },
  langBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  langBtnActive: {
    backgroundColor: colors.authority,
    borderColor: colors.authority,
  },
  footerText: {
    marginTop: 4,
    marginBottom: 8,
  },
});
