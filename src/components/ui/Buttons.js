import React from 'react';
import { TouchableOpacity, ActivityIndicator, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, layout } from '../../theme';
import AppText from './AppText';

/**
 * Field Operations Button Family:
 * - PrimaryButton: Solid Authority Blue (#244B6B), no gradient, no glow.
 * - SecondaryButton: Crisp white surface with neutral border, dark label.
 * - DestructiveButton: Restrained Emergency Red (#C23030), strictly for critical actions.
 * - TextButton: Minimal inline action with 44px touch target.
 * - IconButton: Accessible 44x44 outline icon control.
 */

function BaseButton({
  title,
  onPress,
  icon,
  trailingIcon,
  loading = false,
  disabled = false,
  variant = 'primary',
  compact = false,
  style,
  accessibilityLabel,
}) {
  const isDisabled = disabled || loading;

  const palette = {
    primary: {
      bg: isDisabled ? colors.disabledSurface : colors.authority,
      border: isDisabled ? colors.disabledBorder : colors.authority,
      text: isDisabled ? colors.disabledText : colors.textInverse,
    },
    secondary: {
      bg: isDisabled ? colors.disabledSurface : colors.surface,
      border: isDisabled ? colors.disabledBorder : colors.borderStrong,
      text: isDisabled ? colors.disabledText : colors.textPrimary,
    },
    destructive: {
      bg: isDisabled ? colors.disabledSurface : colors.emergency,
      border: isDisabled ? colors.disabledBorder : colors.emergency,
      text: isDisabled ? colors.disabledText : colors.textInverse,
    },
    success: {
      bg: isDisabled ? colors.disabledSurface : colors.success,
      border: isDisabled ? colors.disabledBorder : colors.success,
      text: isDisabled ? colors.disabledText : colors.textInverse,
    },
  }[variant] || {
    bg: colors.authority,
    border: colors.authority,
    text: colors.textInverse,
  };

  return (
    <TouchableOpacity
      style={[
        styles.base,
        compact && styles.compact,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.78}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.text} />
      ) : icon ? (
        <Ionicons name={icon} size={compact ? 17 : 19} color={palette.text} />
      ) : null}

      <AppText
        variant="button"
        color={palette.text}
        style={compact ? styles.compactLabel : undefined}
        numberOfLines={1}
      >
        {title}
      </AppText>

      {!loading && trailingIcon ? (
        <Ionicons name={trailingIcon} size={18} color={palette.text} />
      ) : null}
    </TouchableOpacity>
  );
}

export function PrimaryButton(props) {
  return <BaseButton {...props} variant="primary" />;
}

export function SecondaryButton(props) {
  return <BaseButton {...props} variant="secondary" />;
}

export function DestructiveButton(props) {
  return <BaseButton {...props} variant="destructive" />;
}

export function SuccessButton(props) {
  return <BaseButton {...props} variant="success" />;
}

export function TextButton({
  title,
  onPress,
  icon,
  color = colors.authority,
  disabled = false,
  style,
  accessibilityLabel,
}) {
  const effectiveColor = disabled ? colors.disabledText : color;
  return (
    <TouchableOpacity
      style={[styles.textBtn, style]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.65}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled }}
    >
      {icon ? <Ionicons name={icon} size={16} color={effectiveColor} /> : null}
      <AppText variant="formLabel" color={effectiveColor} style={{ fontWeight: '600' }}>
        {title}
      </AppText>
    </TouchableOpacity>
  );
}

export function IconButton({
  icon,
  onPress,
  size = 20,
  color = colors.textPrimary,
  disabled = false,
  style,
  accessibilityLabel,
}) {
  return (
    <TouchableOpacity
      style={[styles.iconBtn, style]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
    >
      <View>
        <Ionicons name={icon} size={size} color={disabled ? colors.disabledText : color} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: layout.buttonHeight,
    borderRadius: radii.button,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  compact: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.input,
  },
  compactLabel: {
    fontSize: 14,
  },
  textBtn: {
    minHeight: layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  iconBtn: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: radii.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
