import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { INTEGRITY_STATUS } from '../constants';
import { colors, radii } from '../theme';
import { AppText } from './ui';

/**
 * VerificationShield — Calm Institutional Evidence Integrity Result Summary.
 * Replaces oversized bouncing shields with clear status labelling and explanation.
 */
const normalizeStatusKey = (result) => {
  const upper = String(result || 'PENDING').toUpperCase();
  if (upper === 'TAMPERED' || upper === 'MODIFIED') return 'MODIFIED';
  if (upper === 'VERIFIED') return 'VERIFIED';
  if (upper === 'ERROR' || upper === 'UNAVAILABLE' || upper === 'NO_PDF_HASH') return 'UNAVAILABLE';
  return 'PENDING';
};

export default function VerificationShield({ result = 'PENDING', detail, large = false }) {
  const key = normalizeStatusKey(result);
  const config = INTEGRITY_STATUS[key] || INTEGRITY_STATUS.PENDING;

  return (
    <View
      style={[
        styles.box,
        {
          backgroundColor: config.bg,
          borderColor: `${config.color}33`,
        },
      ]}
      accessibilityRole="summary"
    >
      <Ionicons name={config.icon} size={large ? 24 : 20} color={config.color} style={styles.icon} />
      <View style={styles.body}>
        <AppText variant={large ? 'cardTitle' : 'formLabel'} color={config.color}>
          {config.label}
        </AppText>
        <AppText variant="supporting" color={colors.textPrimary} style={styles.detail}>
          {detail || config.subLabel}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderWidth: 1,
    borderRadius: radii.input,
    padding: 14,
    width: '100%',
  },
  icon: {
    marginTop: 1,
  },
  body: {
    flex: 1,
  },
  detail: {
    marginTop: 4,
  },
});
