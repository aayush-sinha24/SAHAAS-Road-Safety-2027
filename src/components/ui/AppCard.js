import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, radii, layout } from '../../theme';

/**
 * Restrained white surface card with 1px neutral border and zero decorative shadows.
 */
export default function AppCard({ children, padding = layout.cardPadding, style }) {
  return (
    <View style={[styles.card, { padding }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
