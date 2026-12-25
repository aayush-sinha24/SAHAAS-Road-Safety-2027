import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { APP_CONFIG } from '../constants';
import { useSession } from '../context/SessionContext';
import { colors, radii } from '../theme';
import { AppScreen, AppText, Notice, useSafeInsets } from '../components/ui';

/**
 * RoleSelectionScreen — SAHAAS Field Operations Entry Screen.
 * Top-aligned neutral canvas, restrained brand header, two equal institutional options.
 */
export default function RoleSelectionScreen({ navigation }) {
  const insets = useSafeInsets();
  const { enterAsCitizen } = useSession();
  const [busy, setBusy] = useState(false);

  const handleSelectPolice = () => {
    if (busy) return;
    navigation.navigate('PoliceLogin');
  };

  const handleSelectCitizen = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await enterAsCitizen();
      navigation.reset({
        index: 0,
        routes: [{ name: 'Home' }],
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppScreen
      scroll
      paddingHorizontal={24}
      contentContainerStyle={{
        paddingTop: Math.max(insets.top, 20) + 28,
        justifyContent: 'space-between',
      }}
    >
      <View>
        {/* Restrained Wordmark */}
        <View style={styles.brandRow}>
          <View style={styles.brandMark}>
            <Ionicons name="shield-outline" size={18} color={colors.authority} />
          </View>
          <AppText variant="cardTitle" color={colors.textPrimary} style={styles.wordmark}>
            SAHAAS
          </AppText>
        </View>

        {/* Primary Heading */}
        <View style={styles.headingBlock}>
          <AppText variant="screenTitle" style={styles.title}>
            Road incident response
          </AppText>
          <AppText variant="body" color={colors.textSecondary} style={styles.subtitle}>
            Record and document road incidents.
          </AppText>
        </View>

        {/* Access Options */}
        <View style={styles.optionsBlock}>
          <AppText variant="meta" style={styles.sectionLabel}>
            Continue as
          </AppText>

          <TouchableOpacity
            style={[styles.optionCard, styles.policeCard]}
            onPress={handleSelectPolice}
            disabled={busy}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Police authority. Sign in using your badge number."
            accessibilityState={{ disabled: busy }}
          >
            <View style={[styles.optionIconWrap, { backgroundColor: colors.authoritySoft }]}>
              <Ionicons name="shield-checkmark-outline" size={22} color={colors.authority} />
            </View>
            <View style={styles.optionBody}>
              <AppText variant="cardTitle">Police authority</AppText>
              <AppText variant="supporting" style={styles.optionDesc}>
                Sign in using your badge number.
              </AppText>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.optionCard}
            onPress={handleSelectCitizen}
            disabled={busy}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Citizen. Report an incident without signing in."
            accessibilityState={{ disabled: busy }}
          >
            <View style={styles.optionIconWrap}>
              <Ionicons name="person-outline" size={22} color={colors.textPrimary} />
            </View>
            <View style={styles.optionBody}>
              <AppText variant="cardTitle">Citizen</AppText>
              <AppText variant="supporting" style={styles.optionDesc}>
                Report an incident without signing in.
              </AppText>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        <Notice
          tone="neutral"
          message="Both modes use the same camera capture, analysis, and preliminary report workflow. Police mode adds officer badge attribution and review status."
          style={styles.infoNotice}
        />
      </View>

      {/* Quiet Footer */}
      <View style={styles.footer}>
        <AppText variant="meta" color={colors.textMuted}>
          {APP_CONFIG.aiEngineName} decision support · Version {APP_CONFIG.version}
        </AppText>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 32,
  },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: colors.authoritySoft,
    borderWidth: 1,
    borderColor: colors.authorityBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: {
    letterSpacing: 0.6,
  },
  headingBlock: {
    marginBottom: 32,
  },
  title: {
    marginBottom: 8,
  },
  subtitle: {
    maxWidth: 320,
  },
  optionsBlock: {
    gap: 12,
  },
  sectionLabel: {
    marginBottom: 2,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 14,
    minHeight: 76,
  },
  policeCard: {
    borderColor: colors.authorityBorder,
  },
  optionIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionBody: {
    flex: 1,
  },
  optionDesc: {
    marginTop: 2,
  },
  infoNotice: {
    marginTop: 24,
  },
  footer: {
    paddingTop: 32,
    alignItems: 'flex-start',
  },
});
