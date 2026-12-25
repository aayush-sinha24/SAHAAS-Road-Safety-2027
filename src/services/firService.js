import { APP_CONFIG, REPORT_STATUS, STORAGE_SCHEMA_VERSION } from '../constants';

/**
 * firService.js — Preliminary Incident Report / FIR Draft Generator
 *
 * Produces a complete, backwards-compatible incident report object with:
 *   - Role attribution (police badge vs citizen)
 *   - SoteAI analysis & honest fallback metadata
 *   - Safe defaults so missing/undefined fields never crash PDF or UI rendering
 *   - Honest preliminary statuses (never claims an official FIR was registered)
 */

export const generateReferenceNumber = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const random = Math.floor(Math.random() * 99999).toString().padStart(5, '0');
  return `SAH-${year}${month}${day}-${random}`;
};

export const generateFIR = (
  aiData = {},
  location = null,
  timestamp = null,
  answers = {},
  videoUri = null,
  videoUrl = null,
  attribution = null,
  videoMetadata = null
) => {
  const refNumber = generateReferenceNumber();
  const now = new Date();
  const isoNow = now.toISOString();

  const isPolice = attribution?.reportingMode === 'police' && Boolean(attribution?.officerBadgeNumber);

  const hasValidCoords =
    typeof location?.latitude === 'number' &&
    typeof location?.longitude === 'number' &&
    Number.isFinite(location.latitude) &&
    Number.isFinite(location.longitude);

  const safeAnswers = answers || {};
  const safeAi = aiData || {};
  const vm = videoMetadata || {};

  const resolvedVideoUri = vm.videoUri || videoUri || null;
  const resolvedSecureUrl = vm.cloudinarySecureUrl || vm.videoUrl || videoUrl || null;
  const resolvedUploadStatus =
    vm.videoUploadStatus ||
    (resolvedSecureUrl ? 'uploaded' : resolvedVideoUri ? 'local_only' : 'none');

  const evidenceList = [
    ...(Array.isArray(safeAi.evidenceList) ? safeAi.evidenceList : []),
  ];
  if (resolvedSecureUrl) {
    evidenceList.unshift('Cloud-hosted incident video (Cloudinary)');
  } else if (resolvedVideoUri) {
    evidenceList.unshift('Locally recorded incident video (stored on device)');
  }

  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,

    // Identity & Timestamps
    incidentId: refNumber,
    incidentReference: refNumber,
    referenceNumber: refNumber,
    filedAt: isoNow,
    reportedAt: attribution?.reportedAt || isoNow,
    filedAtFormatted: now.toLocaleString('en-IN', {
      dateStyle: 'full',
      timeStyle: 'medium',
      timeZone: 'Asia/Kolkata',
    }),
    incidentTime: timestamp || now.toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata',
    }),

    // Role Attribution (strictly preserves police vs citizen identity)
    reportingMode: isPolice ? 'police' : 'citizen',
    officerBadgeNumber: isPolice ? attribution.officerBadgeNumber : null,
    officerDisplayName: isPolice ? (attribution.officerDisplayName || 'Demo Police Officer') : null,
    isDemoAuthentication: isPolice ? Boolean(attribution.isDemoAuthentication ?? true) : false,

    // Jurisdiction context
    policeStation: safeAi.firContent?.policeStation || APP_CONFIG.policeStation,
    district: APP_CONFIG.city,
    state: APP_CONFIG.state,

    // Incident Classification
    incidentType: safeAi.incidentType || 'Road Safety Incident',
    severity: safeAi.severity || (safeAnswers.injured ? 'High' : 'Medium'),
    confidenceScore: typeof safeAi.confidenceScore === 'number' ? safeAi.confidenceScore : null,
    confidenceNote: safeAi.confidenceNote || null,

    // SoteAI Metadata
    aiEngine: safeAi.aiEngine || APP_CONFIG.aiEngineName,
    aiSource: safeAi.aiSource || 'local_fallback',
    aiEngineLabel: safeAi.aiEngineLabel || 'Local Rule-Based Fallback',
    isFallback: Boolean(safeAi.isFallback ?? true),
    fallbackReason: safeAi.fallbackReason || null,
    modelVersion: safeAi.modelVersion || null,
    soteaiEmergencyId: safeAi.soteaiEmergencyId || null,
    aiExplanation: safeAi.aiExplanation || safeAi.aiInsights || '',
    aiInsights: safeAi.aiInsights || safeAi.aiExplanation || '',
    recommendedAction: safeAi.recommendedAction || 'Review incident and coordinate emergency response.',
    ambulanceRecommendation: safeAi.ambulanceRecommendation || null,

    // Location
    location: {
      address: location?.address || 'GPS location unavailable',
      latitude: hasValidCoords ? location.latitude : null,
      longitude: hasValidCoords ? location.longitude : null,
      googleMapsUrl: hasValidCoords
        ? `https://maps.google.com/?q=${location.latitude},${location.longitude}`
        : null,
    },

    // Questionnaire Answers
    injured: Boolean(safeAnswers.injured),
    vehicleNumber: (safeAnswers.vehicleNumber || '').trim() || 'Not provided',
    peopleCount: Math.max(1, Number(safeAnswers.peopleCount) || 1),
    description: (safeAnswers.description || '').trim(),

    // Structured Content
    summary: safeAi.summary || 'Preliminary incident draft created in SAHAAS.',
    timeline: Array.isArray(safeAi.timeline) ? safeAi.timeline : [],
    injuries: safeAi.injuries || (safeAnswers.injured ? 'Injuries reported by submitter.' : 'No injuries reported.'),
    vehicleDetails: safeAi.vehicleDetails || (safeAnswers.vehicleNumber || 'Not provided'),
    witnesses: safeAi.witnesses || `${Math.max(1, Number(safeAnswers.peopleCount) || 1)} person(s) reported involved`,
    evidenceList,

    // Preliminary Legal Content (NO unconditional IPC defaults)
    complainantStatement:
      safeAi.firContent?.complainantStatement ||
      (safeAnswers.description || '').trim() ||
      'No detailed statement entered.',
    accusedDetails: safeAi.firContent?.accusedDetails || 'Under review by competent authority',
    sectionsApplicable: Array.isArray(safeAi.firContent?.sectionsApplicable)
      ? safeAi.firContent.sectionsApplicable
      : [],

    // Complete Video Evidence Metadata (preserved across navigation, storage & PDF)
    videoUri: resolvedVideoUri,
    videoUrl: resolvedSecureUrl,
    cloudinarySecureUrl: resolvedSecureUrl,
    cloudinaryPublicId: vm.cloudinaryPublicId || null,
    videoThumbnailUrl: vm.videoThumbnailUrl || null,
    localThumbnailUri: vm.localThumbnailUri || null,
    videoDuration: typeof vm.videoDuration === 'number' ? vm.videoDuration : null,
    videoLocalDuration: typeof vm.videoLocalDuration === 'number' ? vm.videoLocalDuration : null,
    videoCloudDuration: typeof vm.videoCloudDuration === 'number' ? vm.videoCloudDuration : null,
    videoFileSize: typeof vm.videoFileSize === 'number' ? vm.videoFileSize : null,
    videoFormat: vm.videoFormat || (resolvedVideoUri || resolvedSecureUrl ? 'mp4' : null),
    videoFileName: vm.videoFileName || (resolvedVideoUri || resolvedSecureUrl ? 'sahaas_incident.mp4' : null),
    videoUploadStatus: resolvedUploadStatus,
    hasVideo: Boolean(resolvedVideoUri || resolvedSecureUrl),
    videoHash: null,
    videoSHA256: null,
    pdfHash: null,
    evidenceId: null,
    evidenceHash: null,

    // Processing Status (never claims an FIR was officially registered)
    status: REPORT_STATUS.PENDING_POLICE_REVIEW,
    reviewedAt: null,
    reviewedByBadge: null,
    submittedVia: `SAHAAS Road Safety Edition v${APP_CONFIG.version}`,
  };
};
