import React, { useEffect, useState, useCallback } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, spacing, radii } from '../theme';
import { buildEvidenceTimeline, getEvidenceByFIRReference } from '../services/evidenceService';
import { getAllFIRHistory } from '../services/storageService';
import TimelineEvent from '../components/TimelineEvent';
import {
  AppScreen,
  AppHeader,
  AppCard,
  AppText,
  StatusBadge,
  SectionHeader,
  MetadataRow,
  EmptyState,
  PrimaryButton,
  SecondaryButton,
} from '../components/ui';

/**
 * TimelineScreen — Local Incident & Evidence Audit Timeline.
 * Loads the provided report or defaults to the latest saved report on this device.
 */

export default function TimelineScreen({ navigation, route }) {
  const paramFir = route?.params?.fir || null;

  const [allReports, setAllReports] = useState([]);
  const [activeFir, setActiveFir] = useState(paramFir);
  const [evidenceRecord, setEvidenceRecord] = useState(null);
  const [timeline, setTimeline] = useState([]);

  const loadData = async (selectedOverride) => {
    const history = await getAllFIRHistory();
    setAllReports(history);

    const target = selectedOverride || paramFir || history[0] || null;
    setActiveFir(target);

    if (!target) {
      setEvidenceRecord(null);
      setTimeline([]);
      return;
    }

    const rec = await getEvidenceByFIRReference(target.referenceNumber);
    setEvidenceRecord(rec);
    const events = await buildEvidenceTimeline(target, rec);
    setTimeline(events);
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [paramFir?.referenceNumber])
  );

  useEffect(() => {
    if (paramFir) loadData(paramFir);
  }, [paramFir?.referenceNumber]);

  const severityTone =
    activeFir?.severity === 'Critical'
      ? 'critical'
      : activeFir?.severity === 'High'
        ? 'warning'
        : activeFir?.severity === 'Low'
          ? 'success'
          : 'authority';

  return (
    <AppScreen
      scroll
      header={
        <AppHeader
          title="Audit timeline"
          subtitle={activeFir?.referenceNumber || 'Local event history'}
          onBack={() => navigation.goBack()}
        />
      }
    >
      {!activeFir ? (
        <EmptyState
          icon="time-outline"
          title="No incident timelines yet"
          message="Record and submit an incident to inspect its local event history here."
          action={
            <PrimaryButton
              title="Record incident"
              icon="videocam-outline"
              onPress={() => navigation.navigate('Capture')}
            />
          }
        />
      ) : (
        <>
          {/* Report selector chips when multiple reports exist */}
          {allReports.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.switcherRow}
              style={styles.switcherScroll}
            >
              {allReports.slice(0, 8).map((r) => {
                const active = activeFir.referenceNumber === r.referenceNumber;
                return (
                  <TouchableOpacity
                    key={r.referenceNumber}
                    style={[styles.switchChip, active && styles.switchChipActive]}
                    onPress={() => loadData(r)}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <AppText
                      variant="meta"
                      color={active ? colors.textInverse : colors.textPrimary}
                      tabular
                    >
                      {r.referenceNumber}
                    </AppText>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : null}

          {/* Incident Metadata Summary */}
          <AppCard style={styles.sectionGap}>
            <AppText variant="meta">Incident record</AppText>
            <AppText variant="sectionHeading" style={styles.summaryTitle}>
              {activeFir.incidentType || 'Road incident'}
            </AppText>
            <AppText variant="monoStrong" selectable style={styles.summaryRef}>
              {activeFir.referenceNumber}
            </AppText>
            <AppText variant="meta" tabular style={styles.summaryTime}>
              {activeFir.filedAtFormatted || activeFir.incidentTime}
            </AppText>
            <View style={styles.badgeRow}>
              <StatusBadge
                label={`${activeFir.severity || 'Medium'} priority`}
                tone={severityTone}
              />
              <StatusBadge
                label={
                  activeFir.reportingMode === 'police'
                    ? `Police · ${activeFir.officerBadgeNumber || 'Demo'}`
                    : 'Citizen mode'
                }
                tone={activeFir.reportingMode === 'police' ? 'authority' : 'neutral'}
              />
            </View>
          </AppCard>

          {/* Vertical Audit History */}
          <View style={styles.sectionGap}>
            <SectionHeader title="Event history" meta={`${timeline.length} events`} />
            <AppCard>
              <AppText variant="meta" style={styles.auditNote}>
                Stored locally on this device for operational traceability. Not an immutable external ledger.
              </AppText>
              <View style={styles.timelineList}>
                {timeline.map((event, index) => (
                  <TimelineEvent
                    key={`${event.event}_${index}`}
                    item={event}
                    isLast={index === timeline.length - 1}
                    index={index}
                  />
                ))}
              </View>
            </AppCard>
          </View>

          {/* Local Evidence Integrity Summary */}
          {evidenceRecord ? (
            <View style={styles.sectionGap}>
              <SectionHeader title="Integrity summary" />
              <AppCard>
                <MetadataRow label="Evidence ID" value={evidenceRecord.evidenceId} mono />
                <MetadataRow
                  label="Metadata checklist"
                  value={`${evidenceRecord.completenessScore} / 100`}
                />
                <MetadataRow
                  label="Integrity status"
                  value={evidenceRecord.integrityStatus}
                />
                <MetadataRow
                  label="PDF hash"
                  value={evidenceRecord.pdfHash ? 'Recorded' : 'Not generated yet'}
                  last
                />
              </AppCard>
            </View>
          ) : null}

          {/* Actions */}
          <View style={styles.actionsGap}>
            <PrimaryButton
              title="Open preliminary report"
              icon="document-text-outline"
              onPress={() => navigation.navigate('FIR', { fir: activeFir })}
            />
            <SecondaryButton
              title="Evidence integrity"
              icon="shield-checkmark-outline"
              onPress={() =>
                navigation.navigate('EvidenceIntegrity', {
                  evidenceId: evidenceRecord?.evidenceId,
                })
              }
            />
          </View>
        </>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  switcherScroll: {
    marginBottom: spacing[16],
  },
  switcherRow: {
    gap: spacing[8],
  },
  switchChip: {
    minHeight: 38,
    paddingHorizontal: spacing[12],
    paddingVertical: spacing[8],
    borderRadius: radii.badge,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    justifyContent: 'center',
  },
  switchChipActive: {
    backgroundColor: colors.authority,
    borderColor: colors.authority,
  },
  sectionGap: {
    marginBottom: spacing[24],
  },
  summaryTitle: {
    marginTop: spacing[4],
  },
  summaryRef: {
    marginTop: spacing[4],
  },
  summaryTime: {
    marginTop: spacing[4],
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[8],
    marginTop: spacing[12],
  },
  auditNote: {
    marginBottom: spacing[16],
  },
  timelineList: {
    marginTop: spacing[4],
  },
  actionsGap: {
    gap: spacing[12],
  },
});
