import React, { useState } from 'react';
import { View, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, typography, layout } from '../../theme';
import AppText from './AppText';

/**
 * Accessible form input with persistent label, clean focus/error borders,
 * optional password toggle, and helper/error messaging.
 */
export default function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  helperText,
  errorText,
  secureTextEntry = false,
  showPasswordToggle = false,
  multiline = false,
  numberOfLines = 1,
  inputRef,
  style,
  inputStyle,
  ...rest
}) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const isSecure = secureTextEntry && !revealed;
  const borderColor = errorText
    ? colors.emergency
    : focused
      ? colors.authority
      : colors.borderStrong;

  return (
    <View style={[styles.wrap, style]}>
      {label ? (
        <AppText variant="formLabel" style={styles.label}>
          {label}
        </AppText>
      ) : null}

      <View
        style={[
          styles.inputContainer,
          multiline && styles.multilineContainer,
          { borderColor },
        ]}
      >
        <TextInput
          ref={inputRef}
          style={[
            styles.input,
            multiline && styles.multilineInput,
            inputStyle,
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={isSecure}
          multiline={multiline}
          numberOfLines={multiline ? numberOfLines : 1}
          textAlignVertical={multiline ? 'top' : 'center'}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={label || placeholder}
          {...rest}
        />

        {showPasswordToggle ? (
          <TouchableOpacity
            style={styles.toggleBtn}
            onPress={() => setRevealed((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons
              name={revealed ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={colors.textSecondary}
            />
          </TouchableOpacity>
        ) : null}
      </View>

      {errorText ? (
        <AppText variant="meta" color={colors.criticalText} style={styles.helper}>
          {errorText}
        </AppText>
      ) : helperText ? (
        <AppText variant="meta" color={colors.textMuted} style={styles.helper}>
          {helperText}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
  },
  label: {
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderRadius: radii.input,
    minHeight: layout.inputMinHeight,
    paddingHorizontal: 14,
  },
  multilineContainer: {
    alignItems: 'flex-start',
    paddingVertical: 10,
  },
  input: {
    flex: 1,
    ...typography.body,
    color: colors.textPrimary,
    paddingVertical: 10,
  },
  multilineInput: {
    minHeight: 92,
    paddingVertical: 2,
  },
  toggleBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
  },
  helper: {
    marginTop: 6,
  },
});
