import * as Crypto from 'expo-crypto';
import {
  storeEvidenceRecord,
  getEvidenceRecord,
  getEvidenceByFIRReference,
  getAllEvidenceRecords,
  updateEvidenceRecord,
  saveFIRToHistory,
  appendAuditEvent,
  getAuditEvents,
} from './storageService';

/**
 * evidenceService.js — Independent Local Evidence Integrity Service
 *
 * Provides honest, local SHA-256 application-level integrity checking:
 *   - Computes SHA-256 hash of canonical incident metadata package.
 *   - Computes SHA-256 hash of captured video file when accessible locally.
 *   - Stores SHA-256 hash of generated PDF report when created.
 *   - Verifies integrity by recalculating SHA-256 and comparing against stored hashes.
 *   - Returns VERIFIED, MODIFIED, or UNAVAILABLE.
 *
 * Explicit honesty note:
 *   Local SHA-256 hashes are stored on-device in AsyncStorage. They detect accidental
 *   or post-capture file modification locally, but are NOT an immutable external ledger
 *   and do NOT prove authenticity of capture.
 */

const MAX_VIDEO_HASH_BYTES = 25 * 1024 * 1024; // 25 MB safety cap for in-memory base64 hashing

const generateEvidenceId = () => {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const random = Math.floor(Math.random() * 99999).toString().padStart(5, '0');
  return `EVD-${datePart}-${random}`;
};

/**
 * Builds deterministic canonical metadata object for SHA-256 hashing.
 */
export const buildCanonicalEvidencePackage = (fir, evidenceId) => ({
  evidenceId,
  firReferenceNumber: fir?.referenceNumber || '',
  packageVersion: '2.0',
  reportingMode: fir?.reportingMode === 'police' ? 'police' : 'citizen',
  officerBadgeNumber: fir?.reportingMode === 'police' ? (fir?.officerBadgeNumber || null) : null,
  incidentType: fir?.incidentType || '',
  severity: fir?.severity || '',
  locationAddress: fir?.location?.address || '',
  locationLat: typeof fir?.location?.latitude === 'number' ? fir.location.latitude : null,
  locationLng: typeof fir?.location?.longitude === 'number' ? fir.location.longitude : null,
  incidentTime: fir?.incidentTime || '',
  filedAt: fir?.filedAt || '',
  injured: Boolean(fir?.injured),
  vehicleNumber: fir?.vehicleNumber || '',
  peopleCount: fir?.peopleCount || 1,
  descriptionLength: (fir?.description || '').length,
  hasVideo: Boolean(fir?.hasVideo || fir?.videoUri || fir?.videoUrl),
  videoUrl: fir?.videoUrl || null,
  aiSource: fir?.aiSource || 'local_fallback',
});

export const serializeCanonicalPackage = (pkg) => {
  const sortedKeys = Object.keys(pkg || {}).sort();
  const ordered = {};
  sortedKeys.forEach((k) => {
    ordered[k] = pkg[k];
  });
  return JSON.stringify(ordered);
};

/**
 * Pure hash comparator returning standardized status: VERIFIED | MODIFIED | UNAVAILABLE.
 */
export const compareIntegrityHashes = (storedHash, recalculatedHash) => {
  if (!storedHash || !recalculatedHash) {
    return {
      status: 'UNAVAILABLE',
      match: false,
      explanation:
        'Local integrity verification could not be completed because either the original hash or the target file is unavailable on this device.',
    };
  }
  if (storedHash === recalculatedHash) {
    return {
      status: 'VERIFIED',
      match: true,
      explanation:
        'Local SHA-256 hash matches the originally stored hash. Note: this is local application-level integrity checking and does not constitute blockchain verification or prove the recording itself is authentic.',
    };
  }
  return {
    status: 'MODIFIED',
    match: false,
    explanation:
      'Recalculated SHA-256 hash does NOT match the stored hash. The file or record appears to have been modified since it was recorded.',
  };
};

/**
 * Computes SHA-256 hex digest of a UTF-8 string using expo-crypto.
 */
export const sha256String = async (input) => {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, String(input));
};

export const hashEvidencePackage = async (evidencePackage) => {
  const canonical = serializeCanonicalPackage(evidencePackage);
  return sha256String(canonical);
};

/**
 * Computes SHA-256 hash of a local file URI (video or PDF) when accessible on device.
 */
export const computeLocalFileHash = async (fileUri) => {
  if (!fileUri) {
    return { available: false, hash: null, size: null, reason: 'No file URI provided.' };
  }
  try {
    const { File } = require('expo-file-system');
    const file = new File(fileUri);
    if (!file.exists) {
      return { available: false, hash: null, size: null, reason: 'File no longer exists at stored URI.' };
    }
    const size = typeof file.size === 'number' ? file.size : null;
    if (size && size > MAX_VIDEO_HASH_BYTES) {
      return {
        available: false,
        hash: null,
        size,
        reason: 'File exceeds local in-memory hashing limit (25 MB).',
      };
    }
    const base64 = await file.base64();
    const hash = await sha256String(base64);
    return { available: true, hash, size: size || Math.floor((base64.length * 3) / 4), fileName: file.name || null };
  } catch (err) {
    return {
      available: false,
      hash: null,
      size: null,
      reason: err?.message || 'File could not be read from device storage.',
    };
  }
};

/**
 * Local rule-based completeness score (pure metadata checklist, NOT an AI authenticity score).
 */
export const calculateCompletenessScore = (fir) => {
  let score = 0;
  const breakdown = {};

  const videoScore = fir?.videoUrl ? 30 : fir?.videoUri || fir?.hasVideo ? 22 : 0;
  breakdown.videoEvidence = { score: videoScore, max: 30, label: 'Video Evidence' };
  score += videoScore;

  const hasGPS = typeof fir?.location?.latitude === 'number' && typeof fir?.location?.longitude === 'number';
  const hasAddress = Boolean(fir?.location?.address && !fir.location.address.toLowerCase().includes('unavailable'));
  const gpsScore = hasGPS ? (hasAddress ? 25 : 18) : 0;
  breakdown.gpsMetadata = { score: gpsScore, max: 25, label: 'GPS Metadata' };
  score += gpsScore;

  const timestampScore = fir?.incidentTime && fir?.filedAt ? 20 : 8;
  breakdown.timestamp = { score: timestampScore, max: 20, label: 'Timestamp' };
  score += timestampScore;

  const statementScore = (fir?.description || '').trim().length >= 15 ? 15 : (fir?.description || '').trim().length > 5 ? 10 : 0;
  breakdown.statement = { score: statementScore, max: 15, label: 'Description' };
  score += statementScore;

  const metaPoints = [
    Boolean(fir?.incidentType),
    Boolean(fir?.severity),
    Boolean(fir?.reportingMode),
    fir?.injured !== null && fir?.injured !== undefined,
    (fir?.peopleCount || 0) > 0,
  ].filter(Boolean).length * 2;
  breakdown.structuredFields = { score: metaPoints, max: 10, label: 'Form Fields' };
  score += metaPoints;

  return {
    score: Math.min(score, 100),
    breakdown,
    label: 'Local Evidence Completeness',
    disclaimer: 'Local metadata completeness indicator only. Does not verify factual or legal authenticity.',
  };
};

/**
 * Creates and persists a Local Evidence Integrity Record for an incident report.
 */
export const createEvidenceIntegrityRecord = async (fir) => {
  const existing = await getEvidenceByFIRReference(fir?.referenceNumber);
  if (existing) {
    return existing;
  }

  const evidenceId = generateEvidenceId();
  const evidencePackage = buildCanonicalEvidencePackage(fir, evidenceId);
  const packageHash = await hashEvidencePackage(evidencePackage);

  // Hash local video file if accessible
  let videoHashResult = { available: false, hash: null, size: null, fileName: null };
  if (fir?.videoUri) {
    videoHashResult = await computeLocalFileHash(fir.videoUri);
  }

  const completeness = calculateCompletenessScore(fir);
  const nowIso = new Date().toISOString();

  const initialAudit = [
    {
      id: `init_created_${Date.now()}`,
      type: 'incident_created',
      title: 'Incident Report Draft Created',
      detail: `Ref ${fir.referenceNumber} (${fir.reportingMode === 'police' ? `Police • ${fir.officerBadgeNumber}` : 'Citizen Mode'})`,
      timestamp: fir.filedAt || nowIso,
    },
  ];

  if (fir.videoUri || fir.hasVideo) {
    initialAudit.push({
      id: `init_video_${Date.now()}`,
      type: 'video_recorded',
      title: 'Incident Video Recorded',
      detail: videoHashResult.hash
        ? `Local SHA-256 recorded (${videoHashResult.hash.slice(0, 12)}…)`
        : 'Stored locally on device',
      timestamp: fir.filedAt || nowIso,
    });
  }

  if (typeof fir.location?.latitude === 'number') {
    initialAudit.push({
      id: `init_gps_${Date.now()}`,
      type: 'gps_captured',
      title: 'GPS Coordinates Captured',
      detail: `${fir.location.latitude.toFixed(5)}, ${fir.location.longitude.toFixed(5)}`,
      timestamp: fir.filedAt || nowIso,
    });
  }

  if (fir.videoUrl) {
    initialAudit.push({
      id: `init_upload_${Date.now()}`,
      type: 'upload_succeeded',
      title: 'Video Uploaded to Cloudinary',
      detail: 'Secure cloud URL attached to report',
      timestamp: fir.filedAt || nowIso,
    });
  } else if (fir.videoUri) {
    initialAudit.push({
      id: `init_upload_local_${Date.now()}`,
      type: 'upload_local_only',
      title: 'Video Retained Locally',
      detail: 'Cloud upload was skipped or unavailable; local recording preserved',
      timestamp: fir.filedAt || nowIso,
    });
  }

  initialAudit.push({
    id: `init_ai_${Date.now()}`,
    type: fir.isFallback ? 'fallback_used' : 'soteai_analysis_completed',
    title: fir.isFallback ? 'Local Rule-Based Fallback Used' : 'SoteAI Analysis Completed',
    detail: `Recommended Priority: ${fir.severity} (${fir.aiEngineLabel || 'SoteAI'})`,
    timestamp: nowIso,
  });

  const record = {
    evidenceId,
    incidentId: fir.referenceNumber,
    firReferenceNumber: fir.referenceNumber,
    fileName: videoHashResult.fileName || (fir.videoUri ? 'sahaas_incident.mp4' : null),
    videoUri: fir.videoUri || null,
    videoUrl: fir.videoUrl || null,
    videoHash: videoHashResult.hash,
    videoSize: videoHashResult.size,
    pdfUri: null,
    pdfFileName: null,
    pdfHash: null,
    pdfSize: null,
    packageHash,
    evidencePackage,
    uploadStatus: fir.videoUrl ? 'uploaded' : fir.videoUri ? 'local_only' : 'none',
    captureTimestamp: fir.filedAt || nowIso,
    reportingMode: fir.reportingMode === 'police' ? 'police' : 'citizen',
    officerBadgeNumber: fir.reportingMode === 'police' ? (fir.officerBadgeNumber || null) : null,
    completenessScore: completeness.score,
    completenessBreakdown: completeness.breakdown,
    integrityStatus: 'VERIFIED',
    lastVerificationResult: 'VERIFIED',
    lastVerifiedAt: nowIso,
    verificationHistory: [
      {
        timestamp: nowIso,
        status: 'VERIFIED',
        method: 'initial_local_hash',
      },
    ],
    auditTrail: initialAudit,
  };

  await storeEvidenceRecord(record);
  await saveFIRToHistory({
    ...fir,
    evidenceId,
    evidenceHash: packageHash,
    videoHash: videoHashResult.hash,
    videoSHA256: videoHashResult.hash,
    videoFileSize: fir.videoFileSize || videoHashResult.size || null,
    videoFileName: fir.videoFileName || videoHashResult.fileName || null,
  });

  return record;
};

/**
 * Verifies a stored evidence record by recalculating SHA-256 for its metadata package
 * and (when accessible) its local video file.
 * Returns VERIFIED | MODIFIED | UNAVAILABLE.
 */
export const verifyEvidenceIntegrity = async (evidenceId) => {
  try {
    const record = await getEvidenceRecord(evidenceId);
    if (!record) {
      return {
        status: 'UNAVAILABLE',
        detail: 'No local evidence integrity record found for this ID.',
      };
    }

    if (!record.evidencePackage || !record.packageHash) {
      return {
        status: 'UNAVAILABLE',
        detail: 'Stored metadata package or original hash is missing on this device.',
        evidenceId: record.evidenceId,
        firReferenceNumber: record.firReferenceNumber,
      };
    }

    const recomputedPackageHash = await hashEvidencePackage(record.evidencePackage);
    const pkgComparison = compareIntegrityHashes(record.packageHash, recomputedPackageHash);

    let videoComparison = null;
    if (record.videoHash && record.videoUri) {
      const currentVideo = await computeLocalFileHash(record.videoUri);
      videoComparison = currentVideo.available
        ? compareIntegrityHashes(record.videoHash, currentVideo.hash)
        : {
            status: 'UNAVAILABLE',
            match: false,
            explanation: `Local video file is unavailable for re-hashing (${currentVideo.reason}).`,
          };
    }

    let overallStatus = pkgComparison.status;
    let detail = pkgComparison.explanation;

    if (videoComparison?.status === 'MODIFIED') {
      overallStatus = 'MODIFIED';
      detail = 'Local video file SHA-256 hash no longer matches the hash recorded at capture time.';
    } else if (pkgComparison.status === 'VERIFIED' && videoComparison?.status === 'VERIFIED') {
      detail =
        'Both the incident metadata package and local video file match their original SHA-256 hashes. ' +
        'This is local application-level integrity checking and does not prove recording authenticity.';
    }

    const nowIso = new Date().toISOString();
    await updateEvidenceRecord(evidenceId, {
      integrityStatus: overallStatus,
      lastVerificationResult: overallStatus,
      lastVerifiedAt: nowIso,
      lastVerificationMethod: 'local_record_rehash',
      verificationHistory: [
        ...(record.verificationHistory || []),
        { timestamp: nowIso, status: overallStatus, method: 'local_record_rehash' },
      ].slice(-25),
    });

    return {
      status: overallStatus,
      detail,
      storedHash: record.packageHash,
      recomputedHash: recomputedPackageHash,
      videoHashStored: record.videoHash,
      videoStatus: videoComparison?.status || (record.videoUri ? 'UNAVAILABLE' : 'NONE'),
      evidenceId: record.evidenceId,
      firReferenceNumber: record.firReferenceNumber,
      reportingMode: record.reportingMode,
      officerBadgeNumber: record.officerBadgeNumber,
      completenessScore: record.completenessScore,
      verifiedAt: nowIso,
    };
  } catch (err) {
    return {
      status: 'UNAVAILABLE',
      detail: `Integrity check could not complete: ${err?.message || 'Unexpected error'}`,
    };
  }
};

/**
 * Verifies a user-selected PDF file against the SHA-256 hash stored when the PDF was generated.
 */
export const verifyPDFFileIntegrity = async (evidenceId, pickedPdfUri) => {
  try {
    const record = await getEvidenceRecord(evidenceId);
    if (!record) {
      return { status: 'UNAVAILABLE', detail: 'Selected evidence record could not be found.' };
    }
    if (!record.pdfHash) {
      return {
        status: 'UNAVAILABLE',
        detail: 'No original PDF SHA-256 hash is stored for this report yet. Generate a PDF from the report screen first.',
        evidenceId: record.evidenceId,
        firReferenceNumber: record.firReferenceNumber,
      };
    }

    const fileResult = await computeLocalFileHash(pickedPdfUri);
    if (!fileResult.available || !fileResult.hash) {
      return {
        status: 'UNAVAILABLE',
        detail: `Selected PDF could not be read: ${fileResult.reason || 'File inaccessible.'}`,
        evidenceId: record.evidenceId,
        firReferenceNumber: record.firReferenceNumber,
      };
    }

    const comparison = compareIntegrityHashes(record.pdfHash, fileResult.hash);
    const nowIso = new Date().toISOString();

    await updateEvidenceRecord(evidenceId, {
      integrityStatus: comparison.status,
      lastVerificationResult: comparison.status,
      lastVerifiedAt: nowIso,
      lastVerificationMethod: 'pdf_file_rehash',
      verificationHistory: [
        ...(record.verificationHistory || []),
        { timestamp: nowIso, status: comparison.status, method: 'pdf_file_rehash' },
      ].slice(-25),
    });

    return {
      status: comparison.status,
      detail: comparison.explanation,
      storedHash: record.pdfHash,
      recomputedHash: fileResult.hash,
      evidenceId: record.evidenceId,
      firReferenceNumber: record.firReferenceNumber,
      verifiedAt: nowIso,
    };
  } catch (err) {
    return {
      status: 'UNAVAILABLE',
      detail: `PDF integrity check failed: ${err?.message || 'Unexpected error'}`,
    };
  }
};

export const verifyEvidenceByFIR = async (firRef) => {
  const record = await getEvidenceByFIRReference(firRef);
  if (!record) {
    return { status: 'UNAVAILABLE', detail: `No local evidence record found for ${firRef}.` };
  }
  return verifyEvidenceIntegrity(record.evidenceId);
};

/**
 * Builds chronological timeline items from real recorded audit events.
 */
export const buildEvidenceTimeline = async (fir, evidenceRecord) => {
  const fmt = (iso) => {
    const d = iso ? new Date(iso) : new Date();
    if (Number.isNaN(d.getTime())) return 'Recorded';
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  };

  const iconMap = {
    incident_created: { icon: 'document-text', color: '#CC0000' },
    video_recorded: { icon: 'videocam', color: '#E65100' },
    gps_captured: { icon: 'location', color: '#1565C0' },
    upload_attempted: { icon: 'cloud-upload', color: '#4E67EB' },
    upload_succeeded: { icon: 'cloud-done', color: '#00A846' },
    upload_failed: { icon: 'cloud-offline', color: '#D97706' },
    upload_local_only: { icon: 'phone-portrait', color: '#6B7280' },
    soteai_analysis_completed: { icon: 'analytics', color: '#7C4DFF' },
    fallback_used: { icon: 'options', color: '#D97706' },
    pdf_generated: { icon: 'document', color: '#1565C0' },
    pdf_saved: { icon: 'download', color: '#00A846' },
    pdf_shared: { icon: 'share-social', color: '#4E67EB' },
    emergency_call_initiated: { icon: 'call', color: '#CC0000' },
    officer_reviewed: { icon: 'checkmark-done-circle', color: '#00A846' },
  };

  const persistedLogs = fir?.referenceNumber ? await getAuditEvents(fir.referenceNumber) : [];
  const combined = [
    ...(evidenceRecord?.auditTrail || []),
    ...persistedLogs,
  ];

  // Deduplicate by id
  const seen = new Set();
  const uniqueEvents = combined.filter((ev) => {
    if (!ev?.id || seen.has(ev.id)) return false;
    seen.add(ev.id);
    return true;
  });

  if (uniqueEvents.length > 0) {
    uniqueEvents.sort((a, b) => new Date(a.timestamp || 0) - new Date(b.timestamp || 0));
    return uniqueEvents.map((ev) => {
      const style = iconMap[ev.type] || { icon: 'ellipse', color: '#4E67EB' };
      return {
        time: fmt(ev.timestamp),
        event: ev.title || ev.type,
        detail: ev.detail || '',
        icon: style.icon,
        color: style.color,
        done: true,
      };
    });
  }

  // Fallback timeline for legacy records created before auditTrail existed
  const filedIso = fir?.filedAt || new Date().toISOString();
  return [
    {
      time: fmt(filedIso),
      event: 'Incident Draft Created',
      detail: `Reference: ${fir?.referenceNumber || 'Recorded'}`,
      icon: 'document-text',
      color: '#CC0000',
      done: true,
    },
    {
      time: fmt(filedIso),
      event: fir?.isFallback ? 'Local Rule-Based Fallback Analysis' : 'SoteAI Decision Support Analysis',
      detail: `Priority: ${fir?.severity || 'Medium'}`,
      icon: 'analytics',
      color: '#7C4DFF',
      done: true,
    },
    {
      time: fmt(evidenceRecord?.storedAt || filedIso),
      event: 'Local Evidence Integrity Record',
      detail: evidenceRecord?.packageHash
        ? `SHA-256: ${evidenceRecord.packageHash.slice(0, 14)}…`
        : 'Integrity hash pending',
      icon: 'shield-checkmark',
      color: '#00A846',
      done: Boolean(evidenceRecord?.packageHash),
    },
  ];
};

export { getEvidenceRecord, getEvidenceByFIRReference, getAllEvidenceRecords, appendAuditEvent };
