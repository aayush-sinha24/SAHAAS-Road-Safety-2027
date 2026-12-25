import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS, STORAGE_SCHEMA_VERSION, REPORT_STATUS } from '../constants';

/**
 * storageService.js — SAHAAS Road Safety Edition
 *
 * Safe, schema-versioned AsyncStorage persistence layer.
 * - Preserves historical incident reports and insurance records across schema upgrades.
 * - Handles empty storage, malformed JSON, missing fields, and write errors gracefully.
 * - Never stores passwords or large base64 video payloads.
 * - Never logs secrets or sensitive incident descriptions.
 */

const MAX_HISTORY_RECORDS = 150;

export const safeParseJSON = (raw, fallback = null) => {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed !== null && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
};

export const normalizeFIRRecord = (record) => {
  if (!record || typeof record !== 'object' || !record.referenceNumber) return null;
  const reportingMode = record.reportingMode === 'police' ? 'police' : 'citizen';
  return {
    ...record,
    schemaVersion: STORAGE_SCHEMA_VERSION,
    incidentId: record.incidentId || record.referenceNumber,
    incidentReference: record.incidentReference || record.referenceNumber,
    reportingMode,
    officerBadgeNumber: reportingMode === 'police' ? (record.officerBadgeNumber || null) : null,
    officerDisplayName: reportingMode === 'police' ? (record.officerDisplayName || 'Demo Police Officer') : null,
    isDemoAuthentication: reportingMode === 'police' ? Boolean(record.isDemoAuthentication ?? true) : false,
    reportedAt: record.reportedAt || record.filedAt || record.savedAt || new Date().toISOString(),
    cloudinarySecureUrl: record.cloudinarySecureUrl || record.videoUrl || null,
    cloudinaryPublicId: record.cloudinaryPublicId || null,
    videoUrl: record.videoUrl || record.cloudinarySecureUrl || null,
    videoUri: record.videoUri || null,
    videoDuration: typeof record.videoDuration === 'number' ? record.videoDuration : null,
    videoFileSize: typeof record.videoFileSize === 'number' ? record.videoFileSize : null,
    videoFormat: record.videoFormat || null,
    videoFileName: record.videoFileName || null,
    videoUploadStatus:
      record.videoUploadStatus ||
      (record.cloudinarySecureUrl || record.videoUrl ? 'uploaded' : record.videoUri ? 'local_only' : 'none'),
    videoSHA256: record.videoSHA256 || record.videoHash || null,
    videoHash: record.videoHash || record.videoSHA256 || null,
    incidentType: record.incidentType || 'Road Safety Incident',
    severity: record.severity || 'Medium',
    status: Object.values(REPORT_STATUS).includes(record.status)
      ? record.status
      : REPORT_STATUS.PENDING_POLICE_REVIEW,
    location: {
      address: record.location?.address || 'Location unavailable',
      latitude: typeof record.location?.latitude === 'number' ? record.location.latitude : null,
      longitude: typeof record.location?.longitude === 'number' ? record.location.longitude : null,
      googleMapsUrl: record.location?.googleMapsUrl || null,
    },
    evidenceList: Array.isArray(record.evidenceList) ? record.evidenceList : [],
    timeline: Array.isArray(record.timeline) ? record.timeline : [],
    sectionsApplicable: Array.isArray(record.sectionsApplicable) ? record.sectionsApplicable : [],
  };
};

export const normalizeEvidenceRecord = (record) => {
  if (!record || typeof record !== 'object' || !record.evidenceId) return null;

  // Map any legacy status values cleanly into VERIFIED | MODIFIED | UNAVAILABLE | PENDING
  let integrityStatus = record.integrityStatus;
  if (!integrityStatus) {
    if (record.lastVerificationResult === 'tampered' || record.lastVerificationResult === 'MODIFIED') {
      integrityStatus = 'MODIFIED';
    } else if (record.evidenceHash || record.packageHash) {
      integrityStatus = 'VERIFIED';
    } else {
      integrityStatus = 'UNAVAILABLE';
    }
  }

  return {
    evidenceId: record.evidenceId,
    incidentId: record.incidentId || record.firReferenceNumber || record.evidenceId,
    firReferenceNumber: record.firReferenceNumber || record.incidentId || 'UNKNOWN',
    fileName: record.fileName || null,
    videoUri: record.videoUri || null,
    videoUrl: record.videoUrl || null,
    videoHash: record.videoHash || null,
    videoSize: typeof record.videoSize === 'number' ? record.videoSize : null,
    pdfUri: record.pdfUri || null,
    pdfFileName: record.pdfFileName || null,
    pdfHash: record.pdfHash || null,
    pdfSize: typeof record.pdfSize === 'number' ? record.pdfSize : null,
    pdfGeneratedAt: record.pdfGeneratedAt || null,
    packageHash: record.packageHash || record.evidenceHash || null,
    evidencePackage: record.evidencePackage || null,
    uploadStatus: record.uploadStatus || (record.videoUrl ? 'uploaded' : record.videoUri ? 'local_only' : 'none'),
    captureTimestamp: record.captureTimestamp || record.storedAt || new Date().toISOString(),
    reportingMode: record.reportingMode === 'police' ? 'police' : 'citizen',
    officerBadgeNumber: record.reportingMode === 'police' ? (record.officerBadgeNumber || null) : null,
    completenessScore: typeof record.completenessScore === 'number'
      ? record.completenessScore
      : (typeof record.riskScore === 'number' ? record.riskScore : 0),
    completenessBreakdown: record.completenessBreakdown || record.riskBreakdown || {},
    integrityStatus,
    lastVerificationResult: integrityStatus,
    lastVerifiedAt: record.lastVerifiedAt || null,
    lastVerificationMethod: record.lastVerificationMethod || null,
    verificationHistory: Array.isArray(record.verificationHistory) ? record.verificationHistory : [],
    auditTrail: Array.isArray(record.auditTrail) ? record.auditTrail : [],
    storedAt: record.storedAt || new Date().toISOString(),
    updatedAt: record.updatedAt || null,
    schemaVersion: STORAGE_SCHEMA_VERSION,
  };
};

const getJSON = async (key) => {
  try {
    const raw = await AsyncStorage.getItem(key);
    return safeParseJSON(raw, null);
  } catch {
    return null;
  }
};

const setJSON = async (key, value) => {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

const pruneOldestMapEntries = (mapObj, maxEntries = MAX_HISTORY_RECORDS) => {
  const entries = Object.entries(mapObj || {});
  if (entries.length <= maxEntries) return mapObj;
  entries.sort(([, a], [, b]) => {
    const ta = new Date(a?.savedAt || a?.storedAt || a?.filedAt || 0).getTime();
    const tb = new Date(b?.savedAt || b?.storedAt || b?.filedAt || 0).getTime();
    return tb - ta;
  });
  return Object.fromEntries(entries.slice(0, maxEntries));
};

export const ensureStorageMigrated = async () => {
  try {
    const current = await AsyncStorage.getItem(STORAGE_KEYS.schemaVersion);
    if (String(current) === String(STORAGE_SCHEMA_VERSION)) return true;

    // Remove legacy blockchain wallet key if present, without touching user incident history
    try {
      await AsyncStorage.removeItem('@saahas_x_wallet');
    } catch {
      // ignore
    }

    await AsyncStorage.setItem(STORAGE_KEYS.schemaVersion, String(STORAGE_SCHEMA_VERSION));
    return true;
  } catch {
    return false;
  }
};

// ── Evidence Integrity Records ───────────────────────────────────────────────

export const storeEvidenceRecord = async (record) => {
  await ensureStorageMigrated();
  const normalized = normalizeEvidenceRecord({
    ...record,
    storedAt: record.storedAt || new Date().toISOString(),
  });
  if (!normalized) return false;
  const all = (await getJSON(STORAGE_KEYS.evidence)) || {};
  all[normalized.evidenceId] = normalized;
  return setJSON(STORAGE_KEYS.evidence, pruneOldestMapEntries(all));
};

export const getEvidenceRecord = async (evidenceId) => {
  if (!evidenceId) return null;
  const all = (await getJSON(STORAGE_KEYS.evidence)) || {};
  return normalizeEvidenceRecord(all[evidenceId]);
};

export const getEvidenceByFIRReference = async (firReferenceNumber) => {
  if (!firReferenceNumber) return null;
  const all = await getAllEvidenceRecords();
  return all.find((r) => r.firReferenceNumber === firReferenceNumber) || null;
};

export const getAllEvidenceRecords = async () => {
  const all = (await getJSON(STORAGE_KEYS.evidence)) || {};
  return Object.values(all)
    .map(normalizeEvidenceRecord)
    .filter(Boolean)
    .sort((a, b) => new Date(b.storedAt || 0) - new Date(a.storedAt || 0));
};

export const updateEvidenceRecord = async (evidenceId, updates) => {
  if (!evidenceId || !updates) return false;
  const all = (await getJSON(STORAGE_KEYS.evidence)) || {};
  const existing = normalizeEvidenceRecord(all[evidenceId]);
  if (!existing) return false;
  all[evidenceId] = normalizeEvidenceRecord({
    ...existing,
    ...updates,
    updatedAt: new Date().toISOString(),
  });
  return setJSON(STORAGE_KEYS.evidence, all);
};

// ── Audit Trail Events ───────────────────────────────────────────────────────

export const appendAuditEvent = async (referenceNumber, event) => {
  if (!referenceNumber || !event?.type) return false;
  const entry = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: event.type,
    title: event.title || event.type,
    detail: event.detail || '',
    timestamp: event.timestamp || new Date().toISOString(),
    actorRole: event.actorRole || null,
    actorBadge: event.actorBadge || null,
  };

  // Store in dedicated audit log keyed by referenceNumber
  const allLogs = (await getJSON(STORAGE_KEYS.auditLog)) || {};
  const list = Array.isArray(allLogs[referenceNumber]) ? allLogs[referenceNumber] : [];
  allLogs[referenceNumber] = [...list, entry].slice(-50);
  await setJSON(STORAGE_KEYS.auditLog, pruneOldestMapEntries(allLogs));

  // Also mirror into matching evidence record if one exists
  const ev = await getEvidenceByFIRReference(referenceNumber);
  if (ev) {
    const nextTrail = [...(ev.auditTrail || []), entry].slice(-50);
    await updateEvidenceRecord(ev.evidenceId, { auditTrail: nextTrail });
  }
  return true;
};

export const getAuditEvents = async (referenceNumber) => {
  if (!referenceNumber) return [];
  const allLogs = (await getJSON(STORAGE_KEYS.auditLog)) || {};
  return Array.isArray(allLogs[referenceNumber]) ? allLogs[referenceNumber] : [];
};

// ── FIR / Preliminary Incident Report History ────────────────────────────────

export const saveFIRToHistory = async (fir) => {
  await ensureStorageMigrated();
  const normalized = normalizeFIRRecord({
    ...fir,
    savedAt: fir?.savedAt || new Date().toISOString(),
  });
  if (!normalized) return false;
  const all = (await getJSON(STORAGE_KEYS.firHistory)) || {};
  all[normalized.referenceNumber] = normalized;
  return setJSON(STORAGE_KEYS.firHistory, pruneOldestMapEntries(all));
};

export const updateFIRInHistory = async (referenceNumber, updates) => {
  if (!referenceNumber || !updates) return false;
  const all = (await getJSON(STORAGE_KEYS.firHistory)) || {};
  const existing = normalizeFIRRecord(all[referenceNumber]);
  if (!existing) return false;
  all[referenceNumber] = normalizeFIRRecord({
    ...existing,
    ...updates,
    updatedAt: new Date().toISOString(),
  });
  return setJSON(STORAGE_KEYS.firHistory, all);
};

export const getAllFIRHistory = async () => {
  const all = (await getJSON(STORAGE_KEYS.firHistory)) || {};
  return Object.values(all)
    .map(normalizeFIRRecord)
    .filter(Boolean)
    .sort((a, b) => new Date(b.savedAt || b.filedAt || 0) - new Date(a.savedAt || a.filedAt || 0));
};

export const getFIRFromHistory = async (referenceNumber) => {
  if (!referenceNumber) return null;
  const all = (await getJSON(STORAGE_KEYS.firHistory)) || {};
  return normalizeFIRRecord(all[referenceNumber]);
};

// ── Insurance Claims (Local Demonstration Drafts) ────────────────────────────

export const storeClaim = async (claim) => {
  if (!claim?.claimId) return false;
  const all = (await getJSON(STORAGE_KEYS.claims)) || {};
  all[claim.claimId] = { ...claim, isDemoRecord: true, storedAt: new Date().toISOString() };
  return setJSON(STORAGE_KEYS.claims, pruneOldestMapEntries(all));
};

export const getAllClaims = async () => {
  const all = (await getJSON(STORAGE_KEYS.claims)) || {};
  return Object.values(all)
    .filter((c) => c && c.claimId)
    .sort((a, b) => new Date(b.storedAt || 0) - new Date(a.storedAt || 0));
};

export const getClaimsByFIR = async (firRef) => {
  const all = await getAllClaims();
  return all.filter((c) => c.firReferenceNumber === firRef);
};

// ── Dashboard Statistics ─────────────────────────────────────────────────────

export const getDashboardStats = async () => {
  try {
    const [reports, evidence, claims] = await Promise.all([
      getAllFIRHistory(),
      getAllEvidenceRecords(),
      getAllClaims(),
    ]);

    const totalReports = reports.length;
    const integrityVerified = evidence.filter((e) => e.integrityStatus === 'VERIFIED').length;
    const modifiedDetected = evidence.filter((e) => e.integrityStatus === 'MODIFIED').length;
    const pendingReview = reports.filter((r) => r.status !== REPORT_STATUS.REVIEWED).length;
    const reviewedReports = reports.filter((r) => r.status === REPORT_STATUS.REVIEWED).length;
    const policeReports = reports.filter((r) => r.reportingMode === 'police').length;
    const citizenReports = reports.filter((r) => r.reportingMode !== 'police').length;

    const recentActivity = [];
    reports.slice(0, 8).forEach((r) => {
      recentActivity.push({
        id: `rep_${r.referenceNumber}`,
        type: 'report_created',
        referenceNumber: r.referenceNumber,
        label: `${r.incidentType} (${r.referenceNumber})`,
        sublabel: r.reportingMode === 'police'
          ? `Police Mode • ${r.officerBadgeNumber || 'Demo Officer'}`
          : 'Citizen Mode',
        time: r.savedAt || r.filedAt,
        icon: 'document-text',
        color: r.reportingMode === 'police' ? '#1565C0' : '#CC0000',
      });
    });

    claims.slice(0, 4).forEach((c) => {
      recentActivity.push({
        id: `clm_${c.claimId}`,
        type: 'claim_draft',
        referenceNumber: c.firReferenceNumber,
        label: `Insurance Draft: ${c.provider} (Local Demo)`,
        sublabel: `Ref ${c.firReferenceNumber}`,
        time: c.storedAt,
        icon: 'medical',
        color: '#4E67EB',
      });
    });

    recentActivity.sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0));

    return {
      totalReports,
      integrityVerified,
      pendingReview,
      reviewedReports,
      modifiedDetected,
      policeReports,
      citizenReports,
      insuranceClaims: claims.length,
      reports,
      recentActivity: recentActivity.slice(0, 10),
    };
  } catch {
    return {
      totalReports: 0,
      integrityVerified: 0,
      pendingReview: 0,
      reviewedReports: 0,
      modifiedDetected: 0,
      policeReports: 0,
      citizenReports: 0,
      insuranceClaims: 0,
      reports: [],
      recentActivity: [],
    };
  }
};
