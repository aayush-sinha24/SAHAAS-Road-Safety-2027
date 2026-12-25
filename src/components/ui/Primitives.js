import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, layout } from '../../theme';
import AppText from './AppText';

export function Divider({ style }) {
  return <View style={[styles.divider, style]} />;
}

export function SectionHeader({ title, meta, action, style }) {
  return (
    <View style={[styles.sectionHeader, style]}>
      <AppText variant="subsection" style={styles.sectionTitle}>
        {title}
      </AppText>
      {meta ? <AppText variant="meta">{meta}</AppText> : null}
      {action || null}
    </View>
  );
}

export function MetadataRow({ label, value, mono = false, valueColor, last = false }) {
  return (
    <View style={[styles.metaRow, !last && styles.metaBorder]}>
      <AppText variant="meta" style={styles.metaLabel}>
        {label}
      </AppText>
      <AppText
        variant={mono ? 'monoStrong' : 'bodyMedium'}
        color={valueColor || colors.textPrimary}
        style={styles.metaValue}
        selectable={mono}
      >
        {value || 'Not recorded'}
      </AppText>
    </View>
  );
}

export function ListRow({
  icon,
  iconColor = colors.textSecondary,
  title,
  subtitle,
  rightText,
  onPress,
  showChevron = true,
  last = false,
  accessibilityLabel,
}) {
  return (
    <TouchableOpacity
      style={[styles.listRow, !last && styles.listBorder]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.7}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={accessibilityLabel || title}
    >
      {icon ? (
        <Ionicons name={icon} size={20} color={iconColor} style={styles.listIcon} />
      ) : null}
      <View style={styles.listBody}>
        <AppText variant="bodyMedium">{title}</AppText>
        {subtitle ? (
          <AppText variant="supporting" style={styles.listSub}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {rightText ? (
        <AppText variant="meta" style={styles.rightText}>
          {rightText}
        </AppText>
      ) : null}
      {onPress && showChevron ? (
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      ) : null}
    </TouchableOpacity>
  );
}

export function EmptyState({ icon = 'document-text-outline', title, message, action }) {
  return (
    <View style={styles.emptyWrap}>
      <Ionicons name={icon} size={32} color={colors.textMuted} />
      <AppText variant="cardTitle" style={styles.emptyTitle}>
        {title}
      </AppText>
      {message ? (
        <AppText variant="supporting" style={styles.emptyMsg}>
          {message}
        </AppText>
      ) : null}
      {action ? <View style={styles.emptyAction}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  divider: {
    height: 1,
    backgroundColor: colors.border,
    width: '100%',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  sectionTitle: {
    flex: 1,
  },
  metaRow: {
    paddingVertical: 11,
  },
  metaBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  metaLabel: {
    marginBottom: 2,
  },
  metaValue: {
    flexShrink: 1,
  },
  listRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 12,
  },
  listBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  listIcon: {
    width: 22,
    textAlign: 'center',
  },
  listBody: {
    flex: 1,
  },
  listSub: {
    marginTop: 2,
  },
  rightText: {
    marginRight: 2,
  },
  emptyWrap: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 32,
    alignItems: 'center',
  },
  emptyTitle: {
    marginTop: 12,
    textAlign: 'center',
  },
  emptyMsg: {
    marginTop: 6,
    textAlign: 'center',
  },
  emptyAction: {
    marginTop: 16,
    width: '100%',
  },
});
