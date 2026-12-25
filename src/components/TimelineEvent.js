import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors } from '../theme';
import { AppText } from './ui';

/**
 * TimelineEvent — Clean, static vertical audit timeline row.
 * Small functional dot, thin connecting hairline, tabular timestamp, readable text.
 */
export default function TimelineEvent({ item, isLast }) {
  const dotColor = item.done ? colors.authority : colors.borderStrong;

  return (
    <View style={styles.row}>
      <View style={styles.rail}>
        <View style={[styles.dot, { backgroundColor: dotColor }]} />
        {!isLast ? <View style={styles.line} /> : null}
      </View>

      <View style={[styles.content, !isLast && styles.contentSpacing]}>
        {item.time ? (
          <AppText variant="meta" tabular color={colors.textMuted} style={styles.time}>
            {item.time}
          </AppText>
        ) : null}
        <AppText
          variant="bodyMedium"
          color={item.done ? colors.textPrimary : colors.textMuted}
        >
          {item.event}
        </AppText>
        {item.detail ? (
          <AppText variant="supporting" style={styles.detail}>
            {item.detail}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
  },
  rail: {
    width: 20,
    alignItems: 'center',
    marginRight: 12,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 5,
  },
  line: {
    flex: 1,
    width: 1.5,
    backgroundColor: colors.border,
    marginTop: 4,
  },
  content: {
    flex: 1,
  },
  contentSpacing: {
    paddingBottom: 18,
  },
  time: {
    marginBottom: 2,
  },
  detail: {
    marginTop: 3,
  },
});
