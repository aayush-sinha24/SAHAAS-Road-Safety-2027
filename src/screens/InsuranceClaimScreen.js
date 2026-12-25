import React, { useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { colors, spacing, radii } from '../theme';
import { INSURANCE_PROVIDERS } from '../constants';
import { getAllFIRHistory, getAllClaims } from '../services/storageService';
import { submitInsuranceClaim } from '../services/insuranceService';
import VerificationShield from '../components/VerificationShield';
import {
  AppScreen,
  AppHeader,
  AppCard,
  AppText,
  StatusBadge,
  Notice,
  FormField,
  MetadataRow,
  EmptyState,
  PrimaryButton,
  SecondaryButton,
  DestructiveButton,
  TextButton,
} from '../components/ui';

const CLAIM_TYPES = [
  'Vehicle accident',
  'Personal injury',
  'Property damage',
  'Medical emergency',
  'Fire damage',
  'Other',
];

export default function InsuranceClaimScreen({ navigation }) {
  const [tab, setTab] = useState('new'); // 'new' | 'saved'
  const [step, setStep] = useState(1); // 1: select report, 2: provider & details, 3: review, 4: result
  const [firHistory, setFirHistory] = useState([]);
  const [savedClaims, setSavedClaims] = useState([]);
  const [selectedFIR, setSelectedFIR] = useState(null);
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [selectedClaimType, setSelectedClaimType] = useState(CLAIM_TYPES[0]);
  const [contactPhone, setContactPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [claimResult, setClaimResult] = useState(null);

  const loadData = async () => {
    const [history, claims] = await Promise.all([getAllFIRHistory(), getAllClaims()]);
    setFirHistory(history);
    setSavedClaims(claims);
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const handleSubmit = async () => {
    if (!selectedFIR || !selectedProvider || loading) return;
    if (contactPhone.trim() && !/^[+\d\s-]{7,16}$/.test(contactPhone.trim())) {
      Alert.alert(
        'Invalid phone number',
        'Enter a valid phone number or leave the contact field blank.'
      );
      return;
    }

    setLoading(true);
    setStep(4);
    try {
      const result = await submitInsuranceClaim(selectedFIR, selectedProvider, {
        claimType: selectedClaimType,
        contactPhone,
        notes,
      });
      setClaimResult(result);
      await loadData();
    } catch (e) {
      setClaimResult({ success: false, error: e?.message || 'Unexpected error.' });
    } finally {
      setLoading(false);
    }
  };

  const resetWizard = () => {
    setStep(1);
    setSelectedFIR(null);
    setSelectedProvider(null);
    setSelectedClaimType(CLAIM_TYPES[0]);
    setContactPhone('');
    setNotes('');
    setClaimResult(null);
  };

  return (
    <AppScreen
      scroll
      keyboard
      header={
        <AppHeader
          title="Insurance drafts"
          subtitle="Local demonstration records"
          onBack={() => navigation.goBack()}
        />
      }
    >
      {/* Tabs */}
      <View style={styles.segmentWrap} accessibilityRole="tablist">
        {[
          { id: 'new', label: 'New draft' },
          { id: 'saved', label: `Saved drafts (${savedClaims.length})` },
        ].map((t) => {
          const active = tab === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              style={[styles.segmentBtn, active && styles.segmentBtnActive]}
              onPress={() => setTab(t.id)}
              activeOpacity={0.75}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <AppText
                variant="formLabel"
                color={active ? colors.authority : colors.textSecondary}
                style={active ? styles.segmentLabelActive : undefined}
              >
                {t.label}
              </AppText>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Local Demo Notice */}
      <Notice
        tone="info"
        title="Local demonstration feature"
        message="Claim drafts are saved only on this device after a local SHA-256 integrity check. Nothing is transmitted to an external insurance company API."
        style={styles.sectionGap}
      />

      {tab === 'saved' ? (
        savedClaims.length === 0 ? (
          <EmptyState
            icon="document-outline"
            title="No saved claim drafts"
            message="Create a claim draft from one of your saved incident reports."
          />
        ) : (
          <View style={styles.listGap}>
            {savedClaims.map((c) => (
              <AppCard key={c.claimId}>
                <View style={styles.savedTop}>
                  <AppText variant="monoStrong" tabular>
                    {c.claimId}
                  </AppText>
                  <StatusBadge label="Local demo" tone="neutral" />
                </View>
                <AppText variant="cardTitle" style={styles.savedProvider}>
                  {c.provider}
                </AppText>
                <AppText variant="supporting">
                  {c.claimType} · Ref {c.firReferenceNumber}
                </AppText>
                <AppText variant="meta" style={styles.savedMeta}>
                  Integrity check: {c.integrityStatus || 'Checked'}
                </AppText>
              </AppCard>
            ))}
          </View>
        )
      ) : (
        <>
          {step === 1 ? (
            <View>
              <AppText variant="meta" style={styles.stepLabel}>
                Step 1 of 3
              </AppText>
              <AppText variant="sectionHeading" style={styles.stepTitle}>
                Select incident report
              </AppText>

              {firHistory.length === 0 ? (
                <EmptyState
                  icon="document-outline"
                  title="No incident reports available"
                  message="Record an incident first before preparing a local claim draft."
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
                  <View style={styles.listGap}>
                    {firHistory.map((fir) => {
                      const selected = selectedFIR?.referenceNumber === fir.referenceNumber;
                      return (
                        <TouchableOpacity
                          key={fir.referenceNumber}
                          style={[styles.selectCard, selected && styles.selectCardActive]}
                          onPress={() => setSelectedFIR(fir)}
                          activeOpacity={0.75}
                          accessibilityRole="radio"
                          accessibilityState={{ selected }}
                        >
                          <View style={styles.selectBody}>
                            <AppText variant="monoStrong" tabular>
                              {fir.referenceNumber}
                            </AppText>
                            <AppText variant="bodyMedium" style={styles.firType}>
                              {fir.incidentType} · {fir.severity} priority
                            </AppText>
                            <AppText variant="meta" tabular>
                              {fir.filedAtFormatted || fir.incidentTime}
                            </AppText>
                          </View>
                          <Ionicons
                            name={selected ? 'radio-button-on-outline' : 'radio-button-off-outline'}
                            size={22}
                            color={selected ? colors.authority : colors.textMuted}
                          />
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {selectedFIR ? (
                    <PrimaryButton
                      title="Continue to provider details"
                      trailingIcon="arrow-forward-outline"
                      style={styles.nextBtn}
                      onPress={() => setStep(2)}
                    />
                  ) : null}
                </>
              )}
            </View>
          ) : null}

          {step === 2 ? (
            <View>
              <AppText variant="meta" style={styles.stepLabel}>
                Step 2 of 3
              </AppText>
              <AppText variant="sectionHeading" style={styles.stepTitle}>
                Provider and claim details
              </AppText>

              <AppText variant="formLabel" style={styles.fieldHeading}>
                Insurance provider
              </AppText>
              <View style={styles.providersGrid}>
                {INSURANCE_PROVIDERS.map((provider) => {
                  const selected = selectedProvider?.id === provider.id;
                  return (
                    <TouchableOpacity
                      key={provider.id}
                      style={[
                        styles.providerCard,
                        selected && styles.providerCardSelected,
                      ]}
                      onPress={() => setSelectedProvider(provider)}
                      activeOpacity={0.75}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                    >
                      <View
                        style={[
                          styles.codeBadge,
                          selected && styles.codeBadgeSelected,
                        ]}
                      >
                        <AppText
                          variant="status"
                          color={selected ? colors.textInverse : colors.authority}
                        >
                          {provider.code || provider.id.toUpperCase()}
                        </AppText>
                      </View>
                      <AppText variant="formLabel" style={styles.providerName}>
                        {provider.name}
                      </AppText>
                      <AppText variant="meta">{provider.type}</AppText>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <AppText variant="formLabel" style={styles.fieldHeading}>
                Claim category
              </AppText>
              <View style={styles.chipsWrap}>
                {CLAIM_TYPES.map((ct) => {
                  const selected = selectedClaimType === ct;
                  return (
                    <TouchableOpacity
                      key={ct}
                      style={[styles.claimChip, selected && styles.claimChipSelected]}
                      onPress={() => setSelectedClaimType(ct)}
                      activeOpacity={0.75}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                    >
                      <AppText
                        variant="meta"
                        color={selected ? colors.textInverse : colors.textPrimary}
                      >
                        {ct}
                      </AppText>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <FormField
                label="Contact phone (optional)"
                value={contactPhone}
                onChangeText={setContactPhone}
                placeholder="e.g. +91 9876543210"
                keyboardType="phone-pad"
                style={styles.formFieldGap}
              />

              <FormField
                label="Additional notes (optional)"
                value={notes}
                onChangeText={setNotes}
                placeholder="Damage summary or policy notes"
                multiline
                numberOfLines={3}
                style={styles.formFieldGap}
              />

              <View style={styles.navRow}>
                <SecondaryButton
                  title="Back"
                  icon="arrow-back-outline"
                  onPress={() => setStep(1)}
                />
                <PrimaryButton
                  title="Review draft"
                  trailingIcon="arrow-forward-outline"
                  disabled={!selectedProvider}
                  style={styles.flexBtn}
                  onPress={() => selectedProvider && setStep(3)}
                />
              </View>
            </View>
          ) : null}

          {step === 3 ? (
            <View>
              <AppText variant="meta" style={styles.stepLabel}>
                Step 3 of 3
              </AppText>
              <AppText variant="sectionHeading" style={styles.stepTitle}>
                Review local claim draft
              </AppText>

              <AppCard style={styles.sectionGap}>
                <MetadataRow label="Report reference" value={selectedFIR?.referenceNumber} mono />
                <MetadataRow label="Incident type" value={selectedFIR?.incidentType} />
                <MetadataRow label="Insurance provider" value={selectedProvider?.name} />
                <MetadataRow label="Claim category" value={selectedClaimType} last={!contactPhone.trim()} />
                {contactPhone.trim() ? (
                  <MetadataRow label="Contact phone" value={contactPhone.trim()} last />
                ) : null}
              </AppCard>

              <Notice
                tone="info"
                message="Before saving, SAHAAS recalculates the local SHA-256 hash of this incident record. Modified records are blocked."
                style={styles.sectionGap}
              />

              <PrimaryButton
                title="Verify integrity and save draft"
                icon="shield-checkmark-outline"
                onPress={handleSubmit}
              />
              <TextButton
                title="Edit details"
                icon="arrow-back-outline"
                style={styles.backTextBtn}
                onPress={() => setStep(2)}
              />
            </View>
          ) : null}

          {step === 4 ? (
            <AppCard>
              {loading ? (
                <View style={styles.loadingWrap}>
                  <ActivityIndicator size="large" color={colors.authority} />
                  <AppText variant="bodyMedium" style={styles.loadingText}>
                    Checking local SHA-256 evidence integrity...
                  </AppText>
                </View>
              ) : claimResult?.blocked ? (
                <View style={styles.resultGap}>
                  <VerificationShield result="MODIFIED" detail={claimResult.error} large />
                  <DestructiveButton
                    title="Inspect evidence integrity"
                    icon="shield-outline"
                    onPress={() => navigation.navigate('EvidenceIntegrity')}
                  />
                </View>
              ) : claimResult?.success ? (
                <View style={styles.resultGap}>
                  <VerificationShield
                    result={claimResult.integrityResult?.status || 'VERIFIED'}
                    detail="Local SHA-256 integrity check passed. Demonstration claim draft saved locally."
                    large
                  />
                  <View style={styles.resultMeta}>
                    <MetadataRow label="Draft claim ID" value={claimResult.claimId} mono />
                    <MetadataRow label="Provider" value={selectedProvider?.name} />
                    <MetadataRow label="Status" value="Saved locally (demo draft)" last />
                  </View>
                  <PrimaryButton
                    title="Create another draft"
                    onPress={resetWizard}
                  />
                </View>
              ) : (
                <View style={styles.resultGap}>
                  <VerificationShield result="UNAVAILABLE" detail={claimResult?.error} large />
                  <SecondaryButton
                    title="Try again"
                    icon="refresh-outline"
                    onPress={() => setStep(3)}
                  />
                </View>
              )}
            </AppCard>
          ) : null}
        </>
      )}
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
  listGap: {
    gap: spacing[12],
  },
  savedTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[8],
  },
  savedProvider: {
    marginTop: spacing[8],
    marginBottom: 2,
  },
  savedMeta: {
    marginTop: spacing[4],
  },
  stepLabel: {
    marginBottom: spacing[4],
  },
  stepTitle: {
    marginBottom: spacing[16],
  },
  fieldHeading: {
    marginBottom: spacing[8],
    marginTop: spacing[4],
  },
  selectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[12],
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: spacing[16],
  },
  selectCardActive: {
    borderColor: colors.authority,
    backgroundColor: colors.authoritySoft,
  },
  selectBody: {
    flex: 1,
  },
  firType: {
    marginTop: 2,
    marginBottom: 2,
  },
  nextBtn: {
    marginTop: spacing[20],
  },
  providersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[12],
    marginBottom: spacing[20],
  },
  providerCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: spacing[16],
    alignItems: 'flex-start',
  },
  providerCardSelected: {
    borderColor: colors.authority,
    backgroundColor: colors.authoritySoft,
  },
  codeBadge: {
    backgroundColor: colors.authoritySoft,
    borderWidth: 1,
    borderColor: colors.authorityBorder,
    borderRadius: radii.badge,
    paddingHorizontal: spacing[8],
    paddingVertical: spacing[4],
    marginBottom: spacing[8],
  },
  codeBadgeSelected: {
    backgroundColor: colors.authority,
    borderColor: colors.authority,
  },
  providerName: {
    marginBottom: 2,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[8],
    marginBottom: spacing[16],
  },
  claimChip: {
    minHeight: 38,
    paddingHorizontal: spacing[12],
    paddingVertical: spacing[8],
    borderRadius: radii.badge,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    justifyContent: 'center',
  },
  claimChipSelected: {
    backgroundColor: colors.authority,
    borderColor: colors.authority,
  },
  formFieldGap: {
    marginTop: spacing[12],
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[12],
    marginTop: spacing[24],
  },
  flexBtn: {
    flex: 1,
  },
  backTextBtn: {
    marginTop: spacing[8],
  },
  loadingWrap: {
    alignItems: 'center',
    paddingVertical: spacing[24],
    gap: spacing[12],
  },
  loadingText: {
    textAlign: 'center',
  },
  resultGap: {
    gap: spacing[16],
  },
  resultMeta: {
    marginTop: spacing[4],
  },
});
