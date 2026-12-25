import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { APP_CONFIG } from '../constants';
import { useSession } from '../context/SessionContext';
import { analyzeIncidentWithSoteAI } from '../services/soteaiService';
import { generateFIR } from '../services/firService';
import { createEvidenceIntegrityRecord } from '../services/evidenceService';
import { colors } from '../theme';
import {
  AppScreen,
  AppHeader,
  AppCard,
  AppText,
  Notice,
  PrimaryButton,
  SecondaryButton,
} from '../components/ui';

const PIPELINE_STEPS = [
  { key: 'validate', label: 'Preparing incident details' },
  { key: 'location', label: 'Checking available evidence' },
  { key: 'priority', label: 'Requesting analysis' },
  { key: 'recommend', label: 'Reviewing recommendations' },
  { key: 'report', label: 'Preparing preliminary report' },
];

const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * AnalysisScreen — Calm Operational Processing Screen (Section 12.8).
 * Replaces animated glowing brain orb and scanner lines with real workflow steps,
 * honest SoteAI vs local-fallback disclosure, and clean error recovery.
 */
export default function AnalysisScreen({ navigation, route }) {
  const { language, videoUri, videoUrl, videoMetadata, location, timestamp, capturedAtIso, answers } =
    route.params || {};
  const { getIncidentAttribution } = useSession();

  const [stepIndex, setStepIndex] = useState(0);
  const [status, setStatus] = useState('running'); // running | done | error
  const [sourceNote, setSourceNote] = useState('');
  const [isFallbackUsed, setIsFallbackUsed] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [generatedFir, setGeneratedFir] = useState(null);

  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    runPipeline();
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const runPipeline = async () => {
    setStatus('running');
    setErrorMessage('');
    setSourceNote('');
    setIsFallbackUsed(false);
    setStepIndex(0);

    try {
      // Step 1: Prepare incident details
      setStepIndex(0);
      if (!answers || typeof answers !== 'object') {
        throw new Error('Incident details are missing.');
      }
      await waitMs(350);
      if (!mountedRef.current) return;

      // Step 2: Check available evidence
      setStepIndex(1);
      await waitMs(350);
      if (!mountedRef.current) return;

      // Step 3: Request SoteAI analysis (preserves exact service contract)
      setStepIndex(2);
      const [aiResult] = await Promise.all([
        analyzeIncidentWithSoteAI({
          location,
          timestamp: capturedAtIso || timestamp,
          answers,
          videoUrl,
        }),
        waitMs(700),
      ]);
      if (!mountedRef.current) return;

      const usedFallback = Boolean(aiResult?.isFallback);
      setIsFallbackUsed(usedFallback);
      setSourceNote(
        usedFallback
          ? 'SoteAI unavailable — using local rule-based fallback.'
          : 'SoteAI analysis completed.'
      );

      // Step 4: Review recommendations
      setStepIndex(3);
      await waitMs(400);
      if (!mountedRef.current) return;

      // Step 5: Generate Preliminary Incident Report & local SHA-256 record
      setStepIndex(4);
      const attribution = getIncidentAttribution(capturedAtIso || new Date().toISOString());
      const fir = generateFIR(
        aiResult,
        location,
        timestamp,
        answers,
        videoUri,
        videoUrl,
        attribution,
        videoMetadata
      );

      const evidenceRecord = await createEvidenceIntegrityRecord(fir);
      const enrichedFir = {
        ...fir,
        evidenceId: evidenceRecord?.evidenceId || null,
        evidenceHash: evidenceRecord?.packageHash || null,
        videoHash: evidenceRecord?.videoHash || null,
      };

      if (!mountedRef.current) return;
      setGeneratedFir(enrichedFir);
      setStatus('done');

      setTimeout(() => {
        if (mountedRef.current) {
          navigation.replace('FIR', { language, fir: enrichedFir });
        }
      }, 650);
    } catch (err) {
      if (!mountedRef.current) return;
      setStatus('error');
      setErrorMessage(err?.message || 'Unable to complete incident analysis. Try again.');
    }
  };

  return (
    <AppScreen
      scroll
      paddingHorizontal={24}
      header={
        <AppHeader
          title="Analysis"
          onBack={status === 'error' ? () => navigation.goBack() : undefined}
        />
      }
    >
      <View style={styles.statusHeader}>
        {status === 'running' ? (
          <ActivityIndicator size="small" color={colors.authority} />
        ) : status === 'done' ? (
          <Ionicons name="checkmark-circle-outline" size={24} color={colors.success} />
        ) : (
          <Ionicons name="warning-outline" size={24} color={colors.criticalText} />
        )}
        <AppText variant="screenTitle" style={styles.heading}>
          {status === 'done'
            ? 'Preliminary report ready'
            : status === 'error'
              ? 'Analysis interrupted'
              : 'Analysing incident'}
        </AppText>
        <AppText variant="body" color={colors.textSecondary} style={styles.subtitle}>
          {status === 'done'
            ? 'Opening preliminary incident report.'
            : status === 'error'
              ? errorMessage
              : 'Preparing a structured incident summary.'}
        </AppText>
      </View>

      {sourceNote ? (
        <Notice
          tone={isFallbackUsed ? 'warning' : 'success'}
          title={isFallbackUsed ? 'Local analysis' : 'SoteAI analysis'}
          message={sourceNote}
          style={styles.sourceNotice}
        />
      ) : null}

      <AppCard padding={16} style={styles.stepsCard}>
        {PIPELINE_STEPS.map((step, i) => {
          const isCompleted = status === 'done' || i < stepIndex;
          const isCurrent = status === 'running' && i === stepIndex;
          const isFailed = status === 'error' && i === stepIndex;

          return (
            <View
              key={step.key}
              style={[
                styles.stepRow,
                i < PIPELINE_STEPS.length - 1 && styles.stepBorder,
              ]}
            >
              <View style={styles.stepIcon}>
                {isCurrent ? (
                  <ActivityIndicator size="small" color={colors.authority} />
                ) : isFailed ? (
                  <Ionicons name="close-circle-outline" size={20} color={colors.criticalText} />
                ) : isCompleted ? (
                  <Ionicons name="checkmark-circle-outline" size={20} color={colors.success} />
                ) : (
                  <Ionicons name="ellipse-outline" size={18} color={colors.borderStrong} />
                )}
              </View>

              <AppText
                variant={isCurrent ? 'bodyMedium' : 'body'}
                color={
                  isFailed
                    ? colors.criticalText
                    : isCompleted || isCurrent
                      ? colors.textPrimary
                      : colors.textMuted
                }
                style={{ flex: 1 }}
              >
                {step.label}
              </AppText>
            </View>
          );
        })}
      </AppCard>

      {status === 'error' ? (
        <View style={styles.actions}>
          <PrimaryButton title="Try again" onPress={runPipeline} />
          <SecondaryButton
            title="Back to incident details"
            onPress={() => navigation.goBack()}
            style={{ marginTop: 10 }}
          />
        </View>
      ) : null}

      {status === 'done' && generatedFir ? (
        <PrimaryButton
          title="Review report"
          onPress={() => navigation.replace('FIR', { language, fir: generatedFir })}
          style={{ marginTop: 16 }}
        />
      ) : null}

      <AppText variant="meta" color={colors.textMuted} style={styles.footer}>
        {APP_CONFIG.aiEngineName} decision support · Human review required
      </AppText>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  statusHeader: {
    marginTop: 8,
    marginBottom: 20,
    alignItems: 'flex-start',
  },
  heading: {
    marginTop: 12,
  },
  subtitle: {
    marginTop: 4,
  },
  sourceNotice: {
    marginBottom: 16,
  },
  stepsCard: {
    marginBottom: 16,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  stepBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  stepIcon: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    marginTop: 8,
  },
  footer: {
    marginTop: 16,
  },
});
