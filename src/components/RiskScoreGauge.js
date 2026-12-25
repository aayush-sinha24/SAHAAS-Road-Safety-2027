import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, radii } from '../theme';
import { AppText, Divider } from './ui';

/**
 * RiskScoreGauge — Restrained Local Metadata Completeness Summary.
 * Replaces decorative circular score gauges and coloured progress bars with
 * a clean structured metadata checklist.
 */
export default function RiskScoreGauge({ score = 0, breakdown = {} }) {
  const safeScore = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const breakdownItems = Object.values(breakdown || {});

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <AppText variant="formLabel" style={{ fontWeight: '600' }}>
            Metadata checklist
          </AppText>
          <AppText variant="meta">Local completeness summary</AppText>
        </View>
        <AppText variant="subsection" tabular color={colors.textPrimary}>
          {safeScore} / 100
        </AppText>
      </View>

      {breakdownItems.length > 0 ? (
        <View style={styles.list}>
          <Divider />
          {breakdownItems.map((item, i) => (
            <View
              key={i}
              style={[
                styles.row,
                i < breakdownItems.length - 1 && styles.rowBorder,
              ]}
            >
              <AppText variant="supporting" color={colors.textSecondary} style={{ flex: 1 }}>
                {item.label}
              </AppText>
              <AppText variant="meta" tabular color={colors.textPrimary}>
                {item.score} / {item.max}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}

      <AppText variant="meta" style={styles.disclaimer}>
        Local completeness indicator only. Does not verify factual accuracy or legal admissibility.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  list: {
    marginTop: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  disclaimer: {
    marginTop: 8,
    color: colors.textMuted,
  },
});
