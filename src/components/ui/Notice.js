import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii } from '../../theme';
import AppText from './AppText';

const TONES = {
  neutral: {
    bg: colors.surfaceSecondary,
    border: colors.border,
    icon: 'information-circle-outline',
    iconColor: colors.textSecondary,
    titleColor: colors.textPrimary,
    textColor: colors.textSecondary,
  },
  info: {
    bg: colors.authoritySoft,
    border: colors.authorityBorder,
    icon: 'information-circle-outline',
    iconColor: colors.authority,
    titleColor: colors.authorityDark,
    textColor: colors.authorityDark,
  },
  success: {
    bg: colors.successSoft,
    border: colors.successBorder,
    icon: 'checkmark-circle-outline',
    iconColor: colors.success,
    titleColor: colors.success,
    textColor: colors.textPrimary,
  },
  warning: {
    bg: colors.warningSoft,
    border: colors.warningBorder,
    icon: 'alert-circle-outline',
    iconColor: colors.warning,
    titleColor: colors.warning,
    textColor: colors.textPrimary,
  },
  error: {
    bg: colors.emergencySoft,
    border: colors.emergencyBorder,
    icon: 'warning-outline',
    iconColor: colors.criticalText,
    titleColor: colors.criticalText,
    textColor: colors.criticalText,
  },
};

/**
 * Calm operational notice / disclaimer block.
 */
export default function Notice({ tone = 'neutral', title, message, icon, style, children }) {
  const t = TONES[tone] || TONES.neutral;
  return (
    <View style={[styles.box, { backgroundColor: t.bg, borderColor: t.border }, style]}>
      <Ionicons name={icon || t.icon} size={18} color={t.iconColor} style={styles.icon} />
      <View style={styles.body}>
        {title ? (
          <AppText variant="formLabel" color={t.titleColor} style={styles.title}>
            {title}
          </AppText>
        ) : null}
        {message ? (
          <AppText variant="supporting" color={t.textColor}>
            {message}
          </AppText>
        ) : null}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    borderRadius: radii.input,
    padding: 12,
  },
  icon: {
    marginTop: 1,
  },
  body: {
    flex: 1,
  },
  title: {
    fontWeight: '600',
    marginBottom: 2,
  },
});
