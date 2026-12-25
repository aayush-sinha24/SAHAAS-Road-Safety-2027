import React, { useContext } from 'react';
import {
  View,
  ScrollView,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { colors, layout } from '../../theme';

const FALLBACK_INSETS = {
  top: Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 44,
  bottom: 16,
  left: 0,
  right: 0,
};

/**
 * Crash-safe safe-area insets hook that never throws if rendered before metrics settle.
 */
export function useSafeInsets() {
  const ctx = useContext(SafeAreaInsetsContext);
  return ctx || FALLBACK_INSETS;
}

/**
 * Standard light-neutral operational screen shell with safe-area handling.
 */
export default function AppScreen({
  children,
  scroll = false,
  keyboard = false,
  backgroundColor = colors.canvas,
  statusBarStyle = 'dark-content',
  header,
  footer,
  contentContainerStyle,
  refreshControl,
  paddingHorizontal = layout.pagePaddingX,
}) {
  const insets = useSafeInsets();

  const body = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        styles.scrollContent,
        {
          paddingHorizontal,
          paddingBottom: footer ? 24 : Math.max(insets.bottom, 16) + 24,
        },
        contentContainerStyle,
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshControl}
    >
      {children}
    </ScrollView>
  ) : (
    <View
      style={[
        styles.flex,
        {
          paddingHorizontal,
          paddingBottom: footer ? 0 : Math.max(insets.bottom, 12),
        },
        contentContainerStyle,
      ]}
    >
      {children}
    </View>
  );

  const inner = (
    <View style={[styles.root, { backgroundColor }]}>
      <StatusBar barStyle={statusBarStyle} />
      {header}
      {body}
      {footer ? (
        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(insets.bottom, 12) + 8 },
          ]}
        >
          {footer}
        </View>
      ) : null}
    </View>
  );

  if (keyboard) {
    return (
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {inner}
      </KeyboardAvoidingView>
    );
  }

  return inner;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingTop: 20,
  },
  footer: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: layout.pagePaddingX,
    paddingTop: 12,
  },
});
