import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Alert,
  Linking,
} from 'react-native';
import { colors, spacing, radii } from '../theme';
import { STRINGS, REPORT_STATUS, APP_CONFIG } from '../constants';
import { useSession } from '../context/SessionContext';
import { generateIncidentPDF, saveIncidentPDF, shareIncidentPDF } from '../services/pdfService';
import {
  createEvidenceIntegrityRecord,
  calculateCompletenessScore,
  getEvidenceByFIRReference,
  appendAuditEvent,
} from '../services/evidenceService';
import { updateEvidenceRecord, updateFIRInHistory } from '../services/storageService';
import { uploadVideoToCloudinary, getCloudinaryConfig } from '../services/videoUploadService';
import RiskScoreGauge from '../components/RiskScoreGauge';
import IncidentVideoPlayer, { formatPlaybackClock } from '../components/IncidentVideoPlayer';
import {
  AppScreen,
  AppHeader,
  AppCard,
  AppText,
  StatusBadge,
  Notice,
  MetadataRow,
  SectionHeader,
  Divider,
  EmptyState,
  PrimaryButton,
  SecondaryButton,
  DestructiveButton,
  SuccessButton,
} from '../components/ui';

function formatReportStatus(status) {
  switch (status) {
    case REPORT_STATUS.REVIEWED:
      return { label: 'Reviewed', tone: 'success' };
    case REPORT_STATUS.PENDING_POLICE_REVIEW:
      return { label: 'Police review pending', tone: 'warning' };
    case REPORT_STATUS.GENERATED:
      return { label: 'Report generated', tone: 'authority' };
    case REPORT_STATUS.DRAFT:
      return { label: 'Draft', tone: 'neutral' };
    default:
      return { label: 'Police review pending', tone: 'warning' };
  }
}

function formatSeverity(severity) {
  switch (severity) {
    case 'Critical':
      return { label: 'Critical priority', tone: 'critical', icon: 'alert-circle-outline' };
    case 'High':
      return { label: 'High priority', tone: 'warning', icon: 'warning-outline' };
    case 'Low':
      return { label: 'Low priority', tone: 'success', icon: 'checkmark-circle-outline' };
    default:
      return { label: 'Medium priority', tone: 'authority', icon: 'information-circle-outline' };
  }
}

export default function FIRScreen({ navigation, route }) {
  const { language, fir: initialFir } = route.params || {};
  const { session, isPolice } = useSession();
  const t = STRINGS[language] || STRINGS.en;

  const [fir, setFir] = useState(initialFir || null);
  const [evidenceRecord, setEvidenceRecord] = useState(null);
  const [completeness, setCompleteness] = useState(null);

  // Separate PDF states so generation, save, and share never mask each other
  const [pdfInfo, setPdfInfo] = useState(null);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [pdfSaving, setPdfSaving] = useState(false);
  const [pdfSharing, setPdfSharing] = useState(false);
  const [pdfBanner, setPdfBanner] = useState(null);
  const [reviewing, setReviewing] = useState(false);
  const [retryingUpload, setRetryingUpload] = useState(false);

  useEffect(() => {
    if (!initialFir) return;
    setCompleteness(calculateCompletenessScore(initialFir));

    const loadOrCreateIntegrity = async () => {
      let rec = await getEvidenceByFIRReference(initialFir.referenceNumber);
      if (!rec) {
        rec = await createEvidenceIntegrityRecord(initialFir);
      }
      if (rec) {
        setEvidenceRecord(rec);
        setFir((prev) =>
          prev
            ? {
                ...prev,
                evidenceId: rec.evidenceId,
                evidenceHash: rec.packageHash,
                videoHash: rec.videoHash || prev.videoHash,
                pdfHash: rec.pdfHash || prev.pdfHash,
              }
            : prev
        );
      }
    };
    loadOrCreateIntegrity();
  }, []);

  if (!fir) {
    return (
      <AppScreen
        header={
          <AppHeader
            title="Preliminary report"
            onBack={() => navigation.navigate('Home')}
            backIcon="home-outline"
            backLabel="Return to home"
          />
        }
        contentContainerStyle={styles.emptyWrap}
      >
        <EmptyState
          icon="document-text-outline"
          title="Report unavailable"
          message="No incident report was provided to this screen."
          action={
            <PrimaryButton
              title="Return to home"
              onPress={() => navigation.navigate('Home')}
            />
          }
        />
      </AppScreen>
    );
  }

  const ensurePdfGenerated = async () => {
    if (pdfInfo?.uri) return pdfInfo;
    setPdfGenerating(true);
    setPdfBanner(null);
    try {
      const generated = await generateIncidentPDF(fir);
      setPdfInfo(generated);
      setPdfBanner({
        type: 'success',
        text: generated.pdfHash
          ? `PDF generated (${generated.fileName}). Local SHA-256 hash recorded.`
          : `PDF generated (${generated.fileName}).`,
      });

      if (evidenceRecord?.evidenceId) {
        await updateEvidenceRecord(evidenceRecord.evidenceId, {
          pdfUri: generated.uri,
          pdfFileName: generated.fileName,
          pdfHash: generated.pdfHash,
          pdfSize: generated.pdfSize,
          pdfGeneratedAt: generated.generatedAt,
        });
        setEvidenceRecord((prev) =>
          prev ? { ...prev, pdfHash: generated.pdfHash, pdfUri: generated.uri } : prev
        );
      }

      if (generated.pdfHash) {
        await updateFIRInHistory(fir.referenceNumber, { pdfHash: generated.pdfHash });
        setFir((prev) => (prev ? { ...prev, pdfHash: generated.pdfHash } : prev));
      }

      await appendAuditEvent(fir.referenceNumber, {
        type: 'pdf_generated',
        title: 'Preliminary report PDF generated',
        detail: generated.pdfHash ? `SHA-256: ${generated.pdfHash.slice(0, 14)}...` : generated.fileName,
      });

      return generated;
    } catch (err) {
      setPdfBanner({ type: 'error', text: err?.message || 'PDF generation failed.' });
      Alert.alert('PDF generation failed', err?.message || 'Could not create the PDF document.');
      return null;
    } finally {
      setPdfGenerating(false);
    }
  };

  const handleSavePDF = async () => {
    if (pdfGenerating || pdfSaving || pdfSharing) return;
    const generated = await ensurePdfGenerated();
    if (!generated) return;

    setPdfSaving(true);
    try {
      const saveRes = await saveIncidentPDF(generated.uri, generated.fileName);
      if (saveRes.cancelled) {
        setPdfBanner({
          type: 'warning',
          text: 'PDF generated, but saving to device storage was cancelled.',
        });
      } else if (saveRes.saved) {
        setPdfBanner({
          type: 'success',
          text: `PDF saved to your selected folder (${saveRes.fileName}).`,
        });
        await appendAuditEvent(fir.referenceNumber, {
          type: 'pdf_saved',
          title: 'PDF saved to device storage',
          detail: saveRes.fileName,
        });
        Alert.alert('PDF saved', `Saved "${saveRes.fileName}" to your chosen folder.`);
      } else {
        setPdfBanner({ type: 'error', text: saveRes.error || 'Could not save PDF.' });
        Alert.alert('Save PDF failed', saveRes.error || 'Could not save PDF to the selected folder.');
      }
    } finally {
      setPdfSaving(false);
    }
  };

  const handleSharePDF = async () => {
    if (pdfGenerating || pdfSaving || pdfSharing) return;
    const generated = await ensurePdfGenerated();
    if (!generated) return;

    setPdfSharing(true);
    try {
      const shareRes = await shareIncidentPDF(generated.uri, generated.fileName);
      if (shareRes.shared) {
        setPdfBanner({ type: 'success', text: 'PDF share sheet opened.' });
        await appendAuditEvent(fir.referenceNumber, {
          type: 'pdf_shared',
          title: 'PDF share initiated',
          detail: generated.fileName,
        });
      } else if (shareRes.cancelled) {
        setPdfBanner({ type: 'warning', text: 'PDF sharing was cancelled.' });
      } else if (shareRes.unavailable) {
        setPdfBanner({ type: 'warning', text: shareRes.error });
        Alert.alert('Sharing unavailable', shareRes.error);
      } else {
        setPdfBanner({ type: 'error', text: shareRes.error });
        Alert.alert(
          'PDF sharing failed',
          `${shareRes.error}\n\nYour PDF was generated successfully. You can use Download report to save it directly.`
        );
      }
    } finally {
      setPdfSharing(false);
    }
  };

  const handleMarkReviewed = async () => {
    if (!isPolice || reviewing || fir.status === REPORT_STATUS.REVIEWED) return;
    setReviewing(true);
    try {
      const nowIso = new Date().toISOString();
      await updateFIRInHistory(fir.referenceNumber, {
        status: REPORT_STATUS.REVIEWED,
        reviewedAt: nowIso,
        reviewedByBadge: session?.badgeNumber || null,
      });
      await appendAuditEvent(fir.referenceNumber, {
        type: 'officer_reviewed',
        title: 'Officer review completed (demo mode)',
        detail: `Reviewed by ${session?.badgeNumber || 'Demo Officer'}`,
        actorRole: 'police',
        actorBadge: session?.badgeNumber || null,
      });
      setFir((prev) =>
        prev
          ? {
              ...prev,
              status: REPORT_STATUS.REVIEWED,
              reviewedAt: nowIso,
              reviewedByBadge: session?.badgeNumber || null,
            }
          : prev
      );
      Alert.alert(
        'Marked as reviewed',
        `Report status updated to Reviewed by badge ${session?.badgeNumber} (demo mode).`
      );
    } finally {
      setReviewing(false);
    }
  };

  const handleOpenExternalVideo = async () => {
    const url = fir.cloudinarySecureUrl || fir.videoUrl;
    if (!url) {
      Alert.alert(
        'Local video only',
        'This video is stored on this device. Use the built-in player above to review it.'
      );
      return;
    }
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Cannot open link', 'Could not open the cloud video link in your browser.');
    }
  };

  const handleUploadLocalVideoFromReport = async () => {
    if (!fir.videoUri || retryingUpload || fir.cloudinarySecureUrl || fir.videoUrl) return;
    const cfg = getCloudinaryConfig();
    if (!cfg.configured) {
      Alert.alert(
        'Cloud upload unavailable',
        'Cloudinary is not configured. Original video preserved locally.\n\nSet EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME and EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET in .env and restart Expo.'
      );
      return;
    }

    setRetryingUpload(true);
    try {
      const res = await uploadVideoToCloudinary(fir.videoUri, {
        incidentReference: fir.referenceNumber,
        reportingMode: fir.reportingMode,
      });
      const updates = {
        videoUrl: res.secureUrl,
        cloudinarySecureUrl: res.secureUrl,
        cloudinaryPublicId: res.publicId,
        videoThumbnailUrl: res.thumbnailUrl,
        videoDuration: res.duration || fir.videoDuration,
        videoFileSize: res.bytes || fir.videoFileSize,
        videoFormat: res.format || fir.videoFormat,
        videoUploadStatus: 'uploaded',
      };
      await updateFIRInHistory(fir.referenceNumber, updates);
      if (evidenceRecord?.evidenceId) {
        await updateEvidenceRecord(evidenceRecord.evidenceId, {
          videoUrl: res.secureUrl,
          uploadStatus: 'uploaded',
        });
      }
      await appendAuditEvent(fir.referenceNumber, {
        type: 'upload_succeeded',
        title: 'Video uploaded to Cloudinary',
        detail: `Cloud URL linked to report (${res.publicId})`,
      });
      setFir((prev) => (prev ? { ...prev, ...updates } : prev));
      setPdfInfo(null);
      Alert.alert(
        'Upload complete',
        'Video uploaded to Cloudinary. Download or share the report again to include the cloud link and QR code.'
      );
    } catch (err) {
      Alert.alert(
        'Upload failed',
        err?.message || 'Could not upload video. Local recording remains preserved.'
      );
    } finally {
      setRetryingUpload(false);
    }
  };

  const statusMeta = formatReportStatus(fir.status);
  const severityMeta = formatSeverity(fir.severity);
  const hasVideo = Boolean(fir.videoUri || fir.videoUrl || fir.cloudinarySecureUrl);
  const cloudVideoUrl = fir.cloudinarySecureUrl || fir.videoUrl || null;
  const reportIsPolice = fir.reportingMode === 'police';
  const activePdfHash = pdfInfo?.pdfHash || fir.pdfHash || evidenceRecord?.pdfHash || null;

  return (
    <AppScreen
      scroll
      header={
        <AppHeader
          title="Preliminary report"
          subtitle={fir.referenceNumber}
          onBack={() => navigation.navigate('Home')}
          backIcon="home-outline"
          backLabel="Return to home"
        />
      }
    >
      {/* Mandatory Legal Disclaimer */}
      <Notice
        tone="warning"
        title="Preliminary documentation"
        message="AI-generated preliminary documentation. This document is not an officially registered FIR and requires review and action by the competent police authority."
        style={styles.sectionGap}
      />

      {/* Document Surface */}
      <AppCard style={styles.sectionGap}>
        <AppText variant="meta">Preliminary incident report / FIR draft</AppText>
        <AppText variant="sectionHeading" style={styles.docTitle}>
          {fir.incidentType || 'Road incident'}
        </AppText>

        <View style={styles.badgeRow}>
          <StatusBadge
            label={severityMeta.label}
            tone={severityMeta.tone}
            icon={severityMeta.icon}
          />
          <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
          {typeof fir.confidenceScore === 'number' ? (
            <StatusBadge label={`Score ${fir.confidenceScore}%`} tone="neutral" />
          ) : null}
        </View>

        <Divider style={styles.dividerSpace} />

        <MetadataRow label="Reference number" value={fir.referenceNumber} mono />
        <MetadataRow
          label="Reporting mode"
          value={
            reportIsPolice
              ? `Police authority · Demo mode (Badge ${fir.officerBadgeNumber || 'Not recorded'})`
              : 'Citizen'
          }
        />
        {reportIsPolice && fir.officerDisplayName ? (
          <MetadataRow label="Officer identity" value={fir.officerDisplayName} />
        ) : (
          <MetadataRow label="Officer badge ID" value="Not applicable" />
        )}
        <MetadataRow label="Location" value={fir.location?.address || 'Location unavailable'} />
        <MetadataRow label="Date and time" value={fir.incidentTime || fir.filedAtFormatted} />
        <MetadataRow label="People involved" value={`${fir.peopleCount} person(s)`} />
        <MetadataRow
          label="Injuries reported"
          value={fir.injured ? 'Yes — medical attention recommended' : 'No injuries reported'}
          valueColor={fir.injured ? colors.warning : colors.success}
        />
        {fir.vehicleNumber && fir.vehicleNumber !== 'Not provided' ? (
          <MetadataRow label="Vehicle number" value={fir.vehicleNumber} mono />
        ) : null}
        <MetadataRow
          label="Review status"
          value={
            fir.status === REPORT_STATUS.REVIEWED && fir.reviewedByBadge
              ? `Reviewed by ${fir.reviewedByBadge} (demo)`
              : statusMeta.label
          }
          last
        />

        <Divider style={styles.dividerSpace} />

        {/* Incident Summary */}
        <AppText variant="subsection" style={styles.blockHeading}>
          Incident summary
        </AppText>
        <AppText variant="body" style={styles.prose}>
          {fir.summary}
        </AppText>

        <Divider style={styles.dividerSpace} />

        {/* SoteAI Decision Support */}
        <View style={styles.aiHeader}>
          <AppText variant="subsection" style={{ flex: 1 }}>
            Analysis summary
          </AppText>
          <StatusBadge
            label={fir.isFallback ? 'Local analysis' : 'SoteAI analysis'}
            tone={fir.isFallback ? 'warning' : 'success'}
            icon={fir.isFallback ? 'alert-circle-outline' : 'checkmark-circle-outline'}
          />
        </View>
        <AppText variant="meta" style={styles.engineLine}>
          {fir.aiEngineLabel || APP_CONFIG.aiEngineTagline}
        </AppText>
        <AppText variant="body" style={styles.prose}>
          {fir.aiExplanation || fir.aiInsights}
        </AppText>
        <View style={styles.recBox}>
          <AppText variant="formLabel" style={styles.recLabel}>
            Recommended action
          </AppText>
          <AppText variant="supporting" color={colors.textPrimary}>
            {fir.recommendedAction}
          </AppText>
        </View>

        {/* Suggested Legal References (optional, clearly non-binding) */}
        {fir.sectionsApplicable?.length > 0 ? (
          <>
            <Divider style={styles.dividerSpace} />
            <AppText variant="subsection" style={styles.blockHeading}>
              Suggested legal references
            </AppText>
            <View style={styles.chipsWrap}>
              {fir.sectionsApplicable.map((sec, idx) => (
                <View key={`${sec}_${idx}`} style={styles.legalChip}>
                  <AppText variant="meta" color={colors.textPrimary}>
                    {sec}
                  </AppText>
                </View>
              ))}
            </View>
            <AppText variant="meta" style={styles.legalNote}>
              Preliminary suggestions only. Subject to review by a competent police authority.
            </AppText>
          </>
        ) : null}
      </AppCard>

      {/* Officer Review Action (Police Mode Only) */}
      {isPolice ? (
        <View style={styles.sectionGap}>
          {fir.status === REPORT_STATUS.REVIEWED ? (
            <SuccessButton
              title={`Reviewed by ${fir.reviewedByBadge || session?.badgeNumber}`}
              icon="checkmark-done-outline"
              disabled
            />
          ) : (
            <PrimaryButton
              title="Mark as reviewed"
              icon="shield-checkmark-outline"
              loading={reviewing}
              onPress={handleMarkReviewed}
            />
          )}
        </View>
      ) : null}

      {/* Video Evidence Section */}
      {hasVideo ? (
        <View style={styles.sectionGap}>
          <SectionHeader
            title="Video evidence"
            action={
              <StatusBadge
                label={cloudVideoUrl ? 'Video uploaded' : 'Local video only'}
                tone={cloudVideoUrl ? 'success' : 'warning'}
              />
            }
          />
          <AppCard>
            <IncidentVideoPlayer
              sourceUri={fir.videoUri || cloudVideoUrl}
              height={210}
              label={fir.videoFileName || 'Recorded incident video'}
              onDurationLoaded={(dur) => {
                if (!fir.videoDuration && dur > 0) {
                  setFir((prev) => (prev ? { ...prev, videoDuration: dur } : prev));
                  updateFIRInHistory(fir.referenceNumber, { videoDuration: dur });
                }
              }}
            />

            <View style={styles.videoMeta}>
              <MetadataRow
                label="Recording metadata"
                value={[
                  typeof fir.videoDuration === 'number'
                    ? `Duration ${formatPlaybackClock(fir.videoDuration)}`
                    : 'Duration loading',
                  typeof fir.videoFileSize === 'number' && fir.videoFileSize > 0
                    ? `${(fir.videoFileSize / (1024 * 1024)).toFixed(2)} MB`
                    : null,
                  fir.videoFormat ? fir.videoFormat.toUpperCase() : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              />

              {cloudVideoUrl ? (
                <MetadataRow label="Cloud evidence URL" value={cloudVideoUrl} mono last />
              ) : (
                <AppText variant="supporting" style={styles.localNote}>
                  Video stored on this device. PDF recipients on other devices cannot access a local-only video until uploaded.
                </AppText>
              )}
            </View>

            <View style={styles.videoActionWrap}>
              {cloudVideoUrl ? (
                <SecondaryButton
                  title="Open original video"
                  icon="open-outline"
                  compact
                  onPress={handleOpenExternalVideo}
                />
              ) : fir.videoUri ? (
                <SecondaryButton
                  title={retryingUpload ? 'Uploading video...' : 'Upload video to Cloudinary'}
                  icon="cloud-upload-outline"
                  compact
                  loading={retryingUpload}
                  onPress={handleUploadLocalVideoFromReport}
                />
              ) : null}
            </View>
          </AppCard>
        </View>
      ) : null}

      {/* Evidence Integrity Section */}
      <View style={styles.sectionGap}>
        <SectionHeader title="Evidence integrity" />
        <AppCard>
          <AppText variant="supporting">
            SHA-256 hashes are stored locally on this device to check whether report metadata, video, or the generated PDF changes later. This is local application-level checking and does not prove authenticity of the recording itself.
          </AppText>

          {evidenceRecord?.packageHash ? (
            <View style={styles.hashBlock}>
              <AppText variant="meta">Metadata package SHA-256</AppText>
              <AppText variant="mono" selectable style={styles.hashText}>
                {evidenceRecord.packageHash}
              </AppText>
            </View>
          ) : null}

          {activePdfHash ? (
            <View style={styles.hashBlock}>
              <AppText variant="meta">Generated PDF SHA-256</AppText>
              <AppText variant="mono" selectable style={styles.hashText}>
                {activePdfHash}
              </AppText>
            </View>
          ) : null}

          {completeness ? (
            <View style={styles.checklistWrap}>
              <RiskScoreGauge score={completeness.score} breakdown={completeness.breakdown} />
            </View>
          ) : null}

          <View style={styles.dualRow}>
            <SecondaryButton
              title="Evidence integrity"
              icon="shield-checkmark-outline"
              compact
              style={styles.flexBtn}
              onPress={() =>
                navigation.navigate('EvidenceIntegrity', {
                  evidenceId: evidenceRecord?.evidenceId,
                })
              }
            />
            <SecondaryButton
              title="Audit timeline"
              icon="time-outline"
              compact
              style={styles.flexBtn}
              onPress={() => navigation.navigate('Timeline', { fir })}
            />
          </View>
        </AppCard>
      </View>

      {/* Report Export & Coordination Actions */}
      <View style={styles.sectionGap}>
        <SectionHeader title="Report actions" />

        {pdfBanner ? (
          <Notice
            tone={pdfBanner.type}
            message={pdfBanner.text}
            style={styles.bannerGap}
          />
        ) : null}

        <View style={styles.dualRow}>
          <PrimaryButton
            title={
              pdfGenerating
                ? 'Creating PDF...'
                : pdfSaving
                  ? 'Saving...'
                  : language !== 'en' && t.downloadPDF
                    ? t.downloadPDF
                    : 'Download report'
            }
            icon="download-outline"
            loading={pdfGenerating || pdfSaving}
            disabled={pdfSharing}
            style={styles.flexBtn}
            onPress={handleSavePDF}
          />
          <SecondaryButton
            title={
              pdfSharing
                ? 'Sharing...'
                : language !== 'en' && t.sharePDF
                  ? t.sharePDF
                  : 'Share report'
            }
            icon="share-outline"
            loading={pdfSharing}
            disabled={pdfGenerating || pdfSaving}
            style={styles.flexBtn}
            onPress={handleSharePDF}
          />
        </View>

        <DestructiveButton
          title={language !== 'en' && t.dispatchHelp ? t.dispatchHelp : 'Emergency coordination'}
          icon="call-outline"
          style={styles.coordBtn}
          onPress={() => navigation.navigate('Dispatch', { language, fir })}
        />
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  emptyWrap: {
    justifyContent: 'center',
  },
  sectionGap: {
    marginBottom: spacing[24],
  },
  docTitle: {
    marginTop: spacing[4],
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[8],
    marginTop: spacing[12],
  },
  dividerSpace: {
    marginVertical: spacing[16],
  },
  blockHeading: {
    marginBottom: spacing[8],
  },
  prose: {
    color: colors.textPrimary,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[8],
    marginBottom: spacing[4],
  },
  engineLine: {
    marginBottom: spacing[8],
  },
  recBox: {
    marginTop: spacing[12],
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    padding: spacing[12],
  },
  recLabel: {
    marginBottom: spacing[4],
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[8],
  },
  legalChip: {
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.badge,
    paddingHorizontal: spacing[12],
    paddingVertical: spacing[8],
  },
  legalNote: {
    marginTop: spacing[8],
  },
  videoMeta: {
    marginTop: spacing[12],
  },
  localNote: {
    marginTop: spacing[8],
  },
  videoActionWrap: {
    marginTop: spacing[12],
  },
  hashBlock: {
    marginTop: spacing[12],
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    padding: spacing[12],
  },
  hashText: {
    marginTop: spacing[4],
  },
  checklistWrap: {
    marginTop: spacing[16],
  },
  dualRow: {
    flexDirection: 'row',
    gap: spacing[12],
    marginTop: spacing[16],
  },
  flexBtn: {
    flex: 1,
  },
  bannerGap: {
    marginBottom: spacing[12],
  },
  coordBtn: {
    marginTop: spacing[12],
  },
});
