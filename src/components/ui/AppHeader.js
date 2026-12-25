import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, layout } from '../../theme';
import AppText from './AppText';
import { useSafeInsets } from './AppScreen';

/**
 * Standardised white institutional top navigation header with hairline divider.
 */
export default function AppHeader({
  title,
  subtitle,
  onBack,
  backIcon = 'arrow-back-outline',
  backLabel = 'Go back',
  right,
}) {
  const insets = useSafeInsets();

  return (
    <View
      style={[
        styles.container,
        { paddingTop: Math.max(insets.top, 8) },
      ]}
    >
      <View style={styles.row}>
        {onBack ? (
          <TouchableOpacity
            style={styles.backBtn}
            onPress={onBack}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={backLabel}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Ionicons name={backIcon} size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        ) : null}

        <View style={styles.titleBlock}>
          <AppText variant="headerTitle" numberOfLines={1}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="meta" numberOfLines={1} style={styles.subtitle}>
              {subtitle}
            </AppText>
          ) : null}
        </View>

        {right ? <View style={styles.rightWrap}>{right}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  row: {
    minHeight: layout.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 10,
  },
  backBtn: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    marginLeft: -8,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
  },
  subtitle: {
    marginTop: 1,
  },
  rightWrap: {
    flexShrink: 0,
    alignItems: 'flex-end',
  },
});
