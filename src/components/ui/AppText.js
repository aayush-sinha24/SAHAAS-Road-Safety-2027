import React from 'react';
import { Text } from 'react-native';
import { colors, typography } from '../../theme';

/**
 * Semantic typography component for SAHAAS Field Operations.
 * Preserves OS accessibility font scaling (`allowFontScaling` defaults to true).
 */
const VARIANT_COLORS = {
  brand: colors.textPrimary,
  screenTitle: colors.textPrimary,
  headerTitle: colors.textPrimary,
  sectionHeading: colors.textPrimary,
  subsection: colors.textPrimary,
  cardTitle: colors.textPrimary,
  body: colors.textPrimary,
  bodyMedium: colors.textPrimary,
  formLabel: colors.textPrimary,
  button: colors.textInverse,
  supporting: colors.textSecondary,
  meta: colors.textMuted,
  status: colors.textPrimary,
  mono: colors.textPrimary,
  monoStrong: colors.textPrimary,
};

export default function AppText({
  variant = 'body',
  color,
  tabular = false,
  style,
  children,
  ...rest
}) {
  const variantStyle = typography[variant] || typography.body;
  const textColor = color || VARIANT_COLORS[variant] || colors.textPrimary;

  return (
    <Text
      style={[
        variantStyle,
        { color: textColor },
        tabular && typography.tabular,
        style,
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
}
