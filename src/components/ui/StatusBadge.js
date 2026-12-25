import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii } from '../../theme';
import AppText from './AppText';

const TONES = {
  neutral: {
    bg: colors.surfaceSecondary,
    border: colors.border,
    text: colors.textSecondary,
  },
  authority: {
    bg: colors.authoritySoft,
    border: colors.authorityBorder,
    text: colors.authority,
  },
  success: {
    bg: colors.successSoft,
    border: colors.successBorder,
    text: colors.success,
  },
  warning: {
    bg: colors.warningSoft,
    border: colors.warningBorder,
    text: colors.warning,
  },
  critical: {
    bg: colors.emergencySoft,
    border: colors.emergencyBorder,
    text: colors.criticalText,
  },
};

/**
 * Restrained sentence-case status badge (used only for real operational statuses).
 */
export default function StatusBadge({ label, tone = 'neutral', icon, style }) {
  const t = TONES[tone] || TONES.neutral;
  return (
    <View style={[styles.badge, { backgroundColor: t.bg, borderColor: t.border }, style]}>
      {icon ? <Ionicons name={icon} size={13} color={t.text} /> : null}
      <AppText variant="status" color={t.text}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    borderWidth: 1,
    borderRadius: radii.badge,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
});
