import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors } from '../theme';

/**
 * Deprecated decorative background wrapper retained solely as a lightweight neutral
 * surface pass-through so no external reference can crash. All decorative video and
 * photographic background assets have been removed under SAHAAS Field Operations.
 */
export default function AmbientVideoBackground({ style, children }) {
  return <View style={[styles.root, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
});
