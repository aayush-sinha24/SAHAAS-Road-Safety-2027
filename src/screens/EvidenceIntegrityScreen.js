import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useFocusEffect } from '@react-navigation/native';
import { colors, spacing, radii, layout } from '../theme';
import {
  getAllEvidenceRecords,
  verifyEvidenceIntegrity,
  verifyPDFFileIntegrity,
} from '../services/evidenceService';
import VerificationShield from '../components/VerificationShield';
import {
  AppScreen,
  AppHeader,
  AppCard,
  AppText,
  Notice,
  SectionHeader,
  MetadataRow,
  EmptyState,
  PrimaryButton,
  IconButton,
} from '../components/ui';

/**
 * EvidenceIntegrityScreen — Local SHA-256 Evidence Integrity Verification.
 *
 * Independent local application-level integrity checks:
 *   1. Incident record check — recalculates canonical metadata package & local video hash.
 *   2. PDF file check — recalculates SHA-256 of a picked PDF against the stored PDF hash.
 */

export default function EvidenceIntegrityScreen({ navigation, route }) {
  const preselectedEvidenceId = route?.params?.evidenceId || null;

  const [mode, setMode] = useState('record'); // 'record' | 'pdf'
  const [records, setRecords] = useState([]);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [selectedPDF, setSelectedPDF] = useState(null);
  const [showRecordPicker, setShowRecordPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const loadRecords = async () => {
    const all = await getAllEvidenceRecords();
    setRecords(all);
    if (preselectedEvidenceId) {
      const found = all.find((r) => r.evidenceId === preselectedEvidenceId);
      if (found) setSelectedRecord(found);
    } else if (all.length > 0 && !selectedRecord) {
      setSelectedRecord(all[0]);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadRecords();
    }, [preselectedEvidenceId])
  );

  useEffect(() => {
    if (preselectedEvidenceId && records.length > 0) {
      const found = records.find((r) => r.evidenceId === preselectedEvidenceId);
      if (found) setSelectedRecord(found);
    }
  }, [preselectedEvidenceId, records]);

  const handlePickPDF = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });
      if (!res.canceled && res.assets?.[0]) {
        setSelectedPDF(res.assets[0]);
        setResult(null);
      }
    } catch (err) {
      Alert.alert(
        'File picker error',
        `Could not open PDF picker: ${err?.message || 'Unknown error'}`
      );
    }
  };

  const handleVerifyRecord = async (recordOverride) => {
    const target = recordOverride || selectedRecord;
    if (!target) {
      Alert.alert('Select record', 'Choose an incident record to verify.');
      return;
    }
    setLoading(true);
    try {
      const res = await verifyEvidenceIntegrity(target.evidenceId);
      setResult({ ...res, mode: 'record' });
      await loadRecords();
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPDF = async () => {
    if (!selectedRecord) {
      Alert.alert('Select record', 'Choose the incident record this PDF belongs to.');
      return;
    }
    if (!selectedPDF?.uri) {
      Alert.alert('Select PDF', 'Choose the saved PDF file to verify.');
      return;
    }
    setLoading(true);
    try {
      const res = await verifyPDFFileIntegrity(selectedRecord.evidenceId, selectedPDF.uri);
      setResult({ ...res, mode: 'pdf', fileName: selectedPDF.name });
      await loadRecords();
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppScreen
      scroll
      header={
        <AppHeader
          title="Evidence integrity"
          subtitle="Local SHA-256 verification"
          onBack={() => navigation.goBack()}
        />
      }
    >
      {/* Mode Segmented Control */}
      <View style={styles.segmentWrap} accessibilityRole="tablist">
        {[
          { id: 'record', label: 'Incident record' },
          { id: 'pdf', label: 'PDF file' },
        ].map((tabItem) => {
          const active = mode === tabItem.id;
          return (
            <TouchableOpacity
              key={tabItem.id}
              style={[styles.segmentBtn, active && styles.segmentBtnActive]}
              onPress={() => {
                setMode(tabItem.id);
                setResult(null);
              }}
              activeOpacity={0.75}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <AppText
                variant="formLabel"
                color={active ? colors.authority : colors.textSecondary}
                style={active ? styles.segmentLabelActive : undefined}
              >
                {tabItem.label}
              </AppText>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Local Integrity Limitations */}
      <Notice
        tone="info"
        title="Local application-level check"
        message="SAHAAS stores SHA-256 hashes locally on this device to detect whether report metadata, a local video, or a generated PDF changed after creation. This does not use blockchain and cannot prove whether the original scene or recording itself is authentic."
        style={styles.sectionGap}
      />

      {records.length === 0 ? (
        <EmptyState
          icon="shield-outline"
          title="No integrity records yet"
          message="Complete an incident report first to generate a local SHA-256 evidence record."
          action={
            <PrimaryButton
              title="Return to home"
              onPress={() => navigation.navigate('Home')}
            />
          }
        />
      ) : (
        <>
          {/* Record Selector */}
          <View style={styles.fieldGap}>
            <AppText variant="formLabel" style={styles.fieldLabel}>
              Incident evidence record
            </AppText>
            <TouchableOpacity
              style={styles.selectorCard}
              onPress={() => setShowRecordPicker(true)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Select incident evidence record"
            >
              <View style={styles.selectorBody}>
                <AppText variant="bodyMedium" tabular>
                  {selectedRecord
                    ? `${selectedRecord.firReferenceNumber} (${selectedRecord.evidenceId})`
                    : 'Choose an incident record'}
                </AppText>
                {selectedRecord ? (
                  <AppText variant="meta" style={styles.selectorSub}>
                    {selectedRecord.reportingMode === 'police'
                      ? `Police · ${selectedRecord.officerBadgeNumber || 'Demo officer'}`
                      : 'Citizen'}{' '}
                    · PDF hash: {selectedRecord.pdfHash ? 'Recorded' : 'Not generated'}
                  </AppText>
                ) : null}
              </View>
              <Ionicons name="chevron-down-outline" size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* PDF File Picker */}
          {mode === 'pdf' ? (
            <View style={styles.fieldGap}>
              <AppText variant="formLabel" style={styles.fieldLabel}>
                Saved PDF file
              </AppText>
              <TouchableOpacity
                style={styles.pdfPickerCard}
                onPress={handlePickPDF}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Choose saved PDF file from device"
              >
                <Ionicons name="document-outline" size={20} color={colors.authority} />
                <AppText
                  variant="bodyMedium"
                  color={selectedPDF ? colors.textPrimary : colors.authority}
                  numberOfLines={1}
                  style={styles.pdfPickerText}
                >
                  {selectedPDF ? selectedPDF.name : 'Choose saved PDF file from device'}
                </AppText>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Verify Action */}
          <PrimaryButton
            title={
              loading
                ? 'Recalculating SHA-256...'
                : mode === 'pdf'
                  ? 'Verify PDF integrity'
                  : 'Verify record integrity'
            }
            icon="shield-checkmark-outline"
            loading={loading}
            onPress={() => (mode === 'pdf' ? handleVerifyPDF() : handleVerifyRecord())}
            style={styles.verifyBtn}
          />

          {/* Result Card */}
          {result ? (
            <View style={styles.resultSection}>
              <SectionHeader title="Hash comparison" />
              <AppCard>
                <VerificationShield result={result.status} detail={result.detail} large />

                {result.storedHash ? (
                  <View style={styles.hashBox}>
                    <AppText variant="meta">Originally stored SHA-256</AppText>
                    <AppText variant="mono" selectable style={styles.hashValue}>
                      {result.storedHash}
                    </AppText>
                  </View>
                ) : null}

                {result.recomputedHash ? (
                  <View style={styles.hashBox}>
                    <AppText variant="meta">Recalculated SHA-256</AppText>
                    <AppText variant="mono" selectable style={styles.hashValue}>
                      {result.recomputedHash}
                    </AppText>
                  </View>
                ) : null}

                {result.videoStatus && result.videoStatus !== 'NONE' ? (
                  <View style={styles.videoStatusWrap}>
                    <MetadataRow
                      label="Local video hash status"
                      value={result.videoStatus}
                      last
                    />
                  </View>
                ) : null}
              </AppCard>
            </View>
          ) : null}
        </>
      )}

      {/* Record Picker Modal */}
      <Modal
        visible={showRecordPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowRecordPicker(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <AppText variant="sectionHeading">Select evidence record</AppText>
              <IconButton
                icon="close-outline"
                size={22}
                accessibilityLabel="Close record picker"
                onPress={() => setShowRecordPicker(false)}
              />
            </View>
            <ScrollView style={styles.modalList}>
              {records.map((rec) => {
                const selected = selectedRecord?.evidenceId === rec.evidenceId;
                return (
                  <TouchableOpacity
                    key={rec.evidenceId}
                    style={[styles.modalRow, selected && styles.modalRowActive]}
                    onPress={() => {
                      setSelectedRecord(rec);
                      setResult(null);
                      setShowRecordPicker(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={styles.modalRowBody}>
                      <AppText variant="bodyMedium" tabular>
                        {rec.firReferenceNumber}
                      </AppText>
                      <AppText variant="meta" style={styles.modalRowMeta}>
                        {rec.evidenceId} · {rec.integrityStatus} · PDF:{' '}
                        {rec.pdfHash ? 'Hashed' : 'None'}
                      </AppText>
                    </View>
                    {selected ? (
                      <Ionicons name="checkmark-outline" size={20} color={colors.authority} />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    padding: 4,
    marginBottom: spacing[16],
  },
  segmentBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: radii.badge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentLabelActive: {
    fontWeight: '600',
  },
  sectionGap: {
    marginBottom: spacing[20],
  },
  fieldGap: {
    marginBottom: spacing[16],
  },
  fieldLabel: {
    marginBottom: spacing[8],
  },
  selectorCard: {
    minHeight: layout.buttonHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[12],
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.input,
    paddingHorizontal: spacing[16],
    paddingVertical: spacing[12],
  },
  selectorBody: {
    flex: 1,
  },
  selectorSub: {
    marginTop: 2,
  },
  pdfPickerCard: {
    minHeight: layout.buttonHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[12],
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.authorityBorder,
    borderRadius: radii.input,
    paddingHorizontal: spacing[16],
    paddingVertical: spacing[12],
  },
  pdfPickerText: {
    flex: 1,
  },
  verifyBtn: {
    marginTop: spacing[4],
  },
  resultSection: {
    marginTop: spacing[24],
  },
  hashBox: {
    marginTop: spacing[12],
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    padding: spacing[12],
  },
  hashValue: {
    marginTop: spacing[4],
  },
  videoStatusWrap: {
    marginTop: spacing[8],
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 20, 24, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    padding: spacing[20],
    paddingBottom: spacing[32],
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing[12],
  },
  modalList: {
    maxHeight: 360,
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing[12],
    paddingHorizontal: spacing[12],
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    borderRadius: radii.badge,
  },
  modalRowActive: {
    backgroundColor: colors.authoritySoft,
  },
  modalRowBody: {
    flex: 1,
  },
  modalRowMeta: {
    marginTop: 2,
  },
});
