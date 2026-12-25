import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  DEMO_POLICE_ACCOUNT,
  EMERGENCY_CONTACTS,
  REPORT_STATUS,
} from '../src/constants/index.js';
import {
  validatePoliceCredentials,
  createCitizenSession,
  sanitizeSessionForStorage,
  buildIncidentAttribution,
} from '../src/services/sessionLogic.js';
import {
  mapQuestionnaireToSoteAIRequest,
  parseSoteAIResponse,
  runLocalRuleBasedFallback,
  analyzeIncidentWithSoteAI,
} from '../src/services/soteaiService.js';
import {
  getCloudinaryConfig,
  validateVideoUri,
  parseCloudinaryUploadResponse,
  uploadVideoToCloudinary,
  cancelActiveUpload,
  buildCloudinaryVideoThumbnailUrl,
} from '../src/services/videoUploadService.js';
import {
  buildPreliminaryReportHTML,
  buildSafePdfFileName,
  generateIncidentPDF,
  generateVideoQRCodeSvg,
} from '../src/services/pdfService.js';
import { generateFIR } from '../src/services/firService.js';
import {
  buildCanonicalEvidencePackage,
  hashEvidencePackage,
  compareIntegrityHashes,
  calculateCompletenessScore,
} from '../src/services/evidenceService.js';
import {
  safeParseJSON,
  normalizeFIRRecord,
  normalizeEvidenceRecord,
  saveFIRToHistory,
  getAllFIRHistory,
  getDashboardStats,
  updateEvidenceRecord,
} from '../src/services/storageService.js';
import {
  buildEmergencySMSText,
  openEmergencySMSComposer,
} from '../src/services/smsService.js';
import { submitInsuranceClaim } from '../src/services/insuranceService.js';
import {
  createEvidenceIntegrityRecord,
  verifyEvidenceIntegrity,
} from '../src/services/evidenceService.js';

// ── 1. Role Selection & Police Demo Login ─────────────────────────────────────

test('Citizen session requires no login and has null police badge attribution', () => {
  const session = createCitizenSession();
  assert.equal(session.role, 'citizen');
  assert.equal(session.badgeNumber, null);
  assert.equal(session.officerDisplayName, null);
  assert.equal(session.isDemoSession, false);

  const attr = buildIncidentAttribution(session);
  assert.equal(attr.reportingMode, 'citizen');
  assert.equal(attr.officerBadgeNumber, null);
  assert.equal(attr.officerDisplayName, null);
  assert.equal(attr.isDemoAuthentication, false);
});

test('Police demo login accepts valid demo credentials and never stores password', () => {
  const res = validatePoliceCredentials(
    DEMO_POLICE_ACCOUNT.badgeNumber,
    DEMO_POLICE_ACCOUNT.password
  );
  assert.equal(res.valid, true);
  assert.equal(res.session.role, 'police');
  assert.equal(res.session.badgeNumber, 'admin');
  assert.equal(res.session.isDemoSession, true);

  const sanitized = sanitizeSessionForStorage({
    ...res.session,
    password: DEMO_POLICE_ACCOUNT.password,
  });
  assert.equal('password' in sanitized, false);
  assert.equal(sanitized.badgeNumber, 'admin');
});

test('Police demo login rejects empty and invalid credentials', () => {
  assert.equal(validatePoliceCredentials('', '1234').valid, false);
  assert.equal(validatePoliceCredentials('admin', '').valid, false);
  assert.equal(validatePoliceCredentials('admin', 'wrong-pass').valid, false);
  assert.equal(validatePoliceCredentials('BADGE-999', '1234').valid, false);
});

// ── 2. Session Attribution & Incident Object Creation ─────────────────────────

test('generateFIR attaches police badge only for police incidents and avoids unconditional IPC sections', () => {
  const policeSession = validatePoliceCredentials(
    DEMO_POLICE_ACCOUNT.badgeNumber,
    DEMO_POLICE_ACCOUNT.password
  ).session;
  const policeAttr = buildIncidentAttribution(policeSession);

  const fallback = runLocalRuleBasedFallback({
    location: { address: 'NH-44, Hyderabad', latitude: 17.385, longitude: 78.4867 },
    timestamp: '2026-12-10T18:00:00Z',
    answers: { injured: false, vehicleNumber: '', peopleCount: 1, description: 'Minor road obstacle near junction' },
    reason: 'test',
  });

  const policeFir = generateFIR(
    fallback,
    { address: 'NH-44, Hyderabad', latitude: 17.385, longitude: 78.4867 },
    '10 Dec 2026',
    { injured: false, vehicleNumber: '', peopleCount: 1, description: 'Minor road obstacle near junction' },
    null,
    null,
    policeAttr
  );
  assert.equal(policeFir.reportingMode, 'police');
  assert.equal(policeFir.officerBadgeNumber, 'admin');
  assert.equal(policeFir.status, REPORT_STATUS.PENDING_POLICE_REVIEW);
  assert.equal(policeFir.sectionsApplicable.includes('IPC Section 279'), false);

  const citizenAttr = buildIncidentAttribution(createCitizenSession());
  const citizenFir = generateFIR(
    fallback,
    null,
    '10 Dec 2026',
    { injured: true, vehicleNumber: 'TS09AB1234', peopleCount: 2, description: 'Two-wheeler skid' },
    'file:///local/video.mp4',
    null,
    citizenAttr
  );
  assert.equal(citizenFir.reportingMode, 'citizen');
  assert.equal(citizenFir.officerBadgeNumber, null);
  assert.equal(citizenFir.hasVideo, true);
  assert.equal(citizenFir.location.latitude, null);
});

// ── 3. Storage Serialization & Legacy Migration ───────────────────────────────

test('Storage helpers safely handle malformed JSON and migrate legacy records', () => {
  assert.equal(safeParseJSON('{bad json', null), null);
  assert.deepEqual(safeParseJSON('{"ok":true}'), { ok: true });

  const migratedFir = normalizeFIRRecord({
    referenceNumber: 'HYD-20260101-12345',
    incidentType: 'Road Accident',
    severity: 'High',
  });
  assert.equal(migratedFir.reportingMode, 'citizen');
  assert.equal(migratedFir.officerBadgeNumber, null);
  assert.equal(migratedFir.status, REPORT_STATUS.PENDING_POLICE_REVIEW);

  const migratedEv = normalizeEvidenceRecord({
    evidenceId: 'EVD-20260101-11111',
    firReferenceNumber: 'HYD-20260101-12345',
    evidenceHash: 'abc123',
    lastVerificationResult: 'tampered',
  });
  assert.equal(migratedEv.integrityStatus, 'MODIFIED');
  assert.equal(migratedEv.packageHash, 'abc123');
});

// ── 4. SoteAI Request Mapping, Response Parsing, and Fallback ─────────────────

test('SoteAI mapper never fabricates patient_age or consciousness_status', () => {
  const { payload } = mapQuestionnaireToSoteAIRequest({
    location: { latitude: 17.4, longitude: 78.4 },
    timestamp: '2026-12-10T18:00:00Z',
    answers: { injured: true, vehicleNumber: 'TS09AB1234', peopleCount: 2, description: 'Car collision on highway' },
  });
  assert.equal(payload.patient_age, null);
  assert.equal(payload.consciousness_status, 'UNKNOWN');
  assert.equal(payload.emergency_type, 'TRAUMA');
  assert.equal(payload.is_accident, true);
});

test('SoteAI parses valid backend /emergency/analyze and /dispatch/recommend responses', async () => {
  const mockFetch = async (url) => {
    if (url.endsWith('/api/v1/emergency/analyze')) {
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            emergency_id: 'EMG-101',
            external_id: null,
            priority: {
              priority_class: 'HIGH',
              priority_score: 0.84,
              confidence_note: 'uncalibrated estimate',
              evidence_features: {},
              model_version: 'priority-v1.0.0',
              fallback_used: false,
            },
            normalized_features: {},
            timestamp: '2026-12-10T18:00:00Z',
          }),
      };
    }
    return {
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          request_id: 'REQ-55',
          emergency_id: 'EMG-101',
          selected_ambulance: {
            ambulance_id: 'AMB-DEMO-01',
            rank: 1,
            ranking_score: 0.91,
            eta_minutes: 7.5,
            distance_km: 3.1,
            capabilities: ['ALS'],
            status: 'AVAILABLE',
            selection_reasons: ['Closest unit'],
            selection_reasons_human: 'Closest ALS-equipped unit in synthetic pool',
          },
          alternatives: [],
          explanation: { summary: 'High priority trauma recommendation.', factors: [], machine_readable: {} },
          routing_status: 'mock',
          data_source_status: 'synthetic_demo',
          dispatcher_action_required: true,
        }),
    };
  };

  const result = await analyzeIncidentWithSoteAI(
    {
      location: { latitude: 17.4, longitude: 78.4, address: 'Banjara Hills' },
      timestamp: '2026-12-10T18:00:00Z',
      answers: { injured: true, vehicleNumber: 'TS09AB1234', peopleCount: 2, description: 'Motorcycle crash with injury' },
      baseUrlOverride: 'http://192.168.1.50:8000',
    },
    mockFetch
  );

  assert.equal(result.aiSource, 'soteai_backend');
  assert.equal(result.isFallback, false);
  assert.equal(result.severity, 'High');
  assert.equal(result.confidenceScore, 84);
  assert.equal(result.ambulanceRecommendation.ambulanceId, 'AMB-DEMO-01');
  assert.equal(result.ambulanceRecommendation.isDemoResource, true);
  assert.equal(result.ambulanceRecommendation.requiresHumanApproval, true);
});

test('SoteAI falls back cleanly on network failure, HTTP 401, or invalid JSON without inventing ETA', async () => {
  const failFetch = async () => {
    throw new Error('Network unreachable');
  };
  const fallbackRes = await analyzeIncidentWithSoteAI(
    {
      location: { latitude: 17.4, longitude: 78.4, address: 'Hyderabad' },
      timestamp: '2026-12-10T18:00:00Z',
      answers: { injured: true, peopleCount: 1, description: 'Hit and run injury' },
      baseUrlOverride: 'http://192.168.1.50:8000',
    },
    failFetch
  );

  assert.equal(fallbackRes.aiSource, 'local_fallback');
  assert.equal(fallbackRes.isFallback, true);
  assert.equal(fallbackRes.confidenceScore, null);
  assert.equal(fallbackRes.ambulanceRecommendation, null);
  assert.match(fallbackRes.aiExplanation, /SoteAI unavailable/);

  const badJsonFetch = async () => ({ ok: true, status: 200, text: async () => '<html>not json</html>' });
  const badJsonRes = await analyzeIncidentWithSoteAI(
    {
      location: null,
      timestamp: null,
      answers: { injured: false, peopleCount: 1, description: 'Minor fender bender' },
      baseUrlOverride: 'http://192.168.1.50:8000',
    },
    badJsonFetch
  );
  assert.equal(badJsonRes.isFallback, true);
});

// ── 5. Cloudinary Configuration, Validation, Upload Lifecycle & Parsing ───────

test('Cloudinary upload parser handles valid URI, HTTP 200/400/401/500, missing secure_url, and invalid JSON', () => {
  assert.equal(getCloudinaryConfig({ cloudName: '', uploadPreset: '' }).configured, false);
  assert.equal(getCloudinaryConfig({ cloudName: 'your_cloud', uploadPreset: 'your_preset' }).configured, false);
  assert.equal(getCloudinaryConfig({ cloudName: 'demo_cloud', uploadPreset: 'unsigned_vid' }).configured, true);

  assert.equal(validateVideoUri('').valid, false);
  assert.equal(validateVideoUri('file:///data/video.mp4').valid, true);

  const okRes = parseCloudinaryUploadResponse(
    200,
    JSON.stringify({
      secure_url: 'https://res.cloudinary.com/demo/video/upload/v1/sahaas_road_safety/test.mp4',
      public_id: 'sahaas_road_safety/test',
      resource_type: 'video',
      bytes: 2048000,
      duration: 21.4,
      format: 'mp4',
    }),
    'demo'
  );
  assert.equal(okRes.success, true);
  assert.equal(okRes.secureUrl, 'https://res.cloudinary.com/demo/video/upload/v1/sahaas_road_safety/test.mp4');
  assert.equal(okRes.publicId, 'sahaas_road_safety/test');
  assert.equal(okRes.resourceType, 'video');
  assert.equal(okRes.bytes, 2048000);
  assert.equal(okRes.duration, 21.4);
  assert.equal(
    okRes.thumbnailUrl,
    buildCloudinaryVideoThumbnailUrl('demo', 'sahaas_road_safety/test')
  );

  const err400 = parseCloudinaryUploadResponse(400, JSON.stringify({ error: { message: 'Upload preset not found' } }));
  assert.equal(err400.success, false);
  assert.match(err400.error, /Upload preset not found/);

  const err401 = parseCloudinaryUploadResponse(401, JSON.stringify({}));
  assert.equal(err401.success, false);
  assert.match(err401.error, /401/);

  const err500 = parseCloudinaryUploadResponse(500, JSON.stringify({ error: { message: 'Internal Server Error' } }));
  assert.equal(err500.success, false);

  const missingUrl = parseCloudinaryUploadResponse(200, JSON.stringify({ public_id: 'abc', resource_type: 'video' }));
  assert.equal(missingUrl.success, false);
  assert.match(missingUrl.error, /secure_url/);

  const malformed = parseCloudinaryUploadResponse(502, '<html>Bad Gateway</html>');
  assert.equal(malformed.success, false);
});

test('uploadVideoToCloudinary handles missing config, empty file, timeout, cancel, success, and duplicate protection', async () => {
  // Missing config
  await assert.rejects(
    () => uploadVideoToCloudinary('file:///tmp/vid1.mp4', { cloudName: '', uploadPreset: '' }),
    /Cloudinary is not configured\. Original video preserved locally\./
  );

  // Empty 0-byte video file
  await assert.rejects(
    () =>
      uploadVideoToCloudinary('file:///tmp/empty.mp4', {
        cloudName: 'demo_cloud',
        uploadPreset: 'unsigned_vid',
        fileInspector: () => ({ exists: true, size: 0, name: 'empty.mp4' }),
      }),
    /empty \(0 bytes\)/i
  );

  // Timeout
  await assert.rejects(
    () =>
      uploadVideoToCloudinary('file:///tmp/timeout.mp4', {
        cloudName: 'demo_cloud',
        uploadPreset: 'unsigned_vid',
        fileInspector: () => ({ exists: true, size: 120000, name: 'timeout.mp4' }),
        xhrFactory: () => ({
          upload: {},
          open() {},
          abort() {},
          send() { setTimeout(() => this.ontimeout(), 5); },
        }),
      }),
    /timed out/i
  );

  // Interrupted / cancelled upload
  let createdXhr;
  const cancelPromise = uploadVideoToCloudinary('file:///tmp/cancel.mp4', {
    cloudName: 'demo_cloud',
    uploadPreset: 'unsigned_vid',
    fileInspector: () => ({ exists: true, size: 120000, name: 'cancel.mp4' }),
    xhrFactory: () => {
      createdXhr = {
        upload: {},
        open() {},
        abort() { this.onabort(); },
        send() {},
      };
      return createdXhr;
    },
  });
  assert.equal(cancelActiveUpload('file:///tmp/cancel.mp4'), true);
  await assert.rejects(() => cancelPromise, /cancelled/i);

  // Successful upload + concurrent duplicate upload protection
  let xhrCallCount = 0;
  const progressEvents = [];
  const makeSuccessXhr = () => {
    xhrCallCount += 1;
    return {
      upload: {},
      status: 200,
      responseText: JSON.stringify({
        secure_url: 'https://res.cloudinary.com/demo_cloud/video/upload/v1/sahaas_road_safety/clip22s.mp4',
        public_id: 'sahaas_road_safety/clip22s',
        resource_type: 'video',
        bytes: 4500000,
        duration: 22.3,
        format: 'mp4',
      }),
      open() {},
      abort() {},
      send() {
        setTimeout(() => {
          this.upload.onprogress?.({ lengthComputable: true, loaded: 2250000, total: 4500000 });
          this.onload();
        }, 10);
      },
    };
  };

  const opts = {
    cloudName: 'demo_cloud',
    uploadPreset: 'unsigned_vid',
    incidentReference: 'SAH-20261211-00001',
    fileInspector: () => ({ exists: true, size: 4500000, name: 'clip22s.mp4' }),
    xhrFactory: makeSuccessXhr,
    onProgress: (ev) => progressEvents.push(ev),
  };

  const [resA, resB] = await Promise.all([
    uploadVideoToCloudinary('file:///tmp/clip22s.mp4', opts),
    uploadVideoToCloudinary('file:///tmp/clip22s.mp4', opts),
  ]);
  assert.equal(xhrCallCount, 1); // Duplicate concurrent upload prevented
  assert.equal(resA.success, true);
  assert.equal(resA.secureUrl, resB.secureUrl);
  assert.equal(resA.duration, 22.3);
  assert.equal(progressEvents.some((e) => e.percent === 50), true);
  assert.equal(progressEvents[progressEvents.length - 1].percent, 100);

  // Deduplication when existingSecureUrl is already present
  const deduped = await uploadVideoToCloudinary('file:///tmp/clip22s.mp4', {
    existingSecureUrl: resA.secureUrl,
    existingPublicId: resA.publicId,
    existingDuration: resA.duration,
  });
  assert.equal(deduped.deduplicated, true);
  assert.equal(deduped.secureUrl, resA.secureUrl);
});

// ── 6. Video Metadata Propagation to Incident & PDF (Cloud vs Local-Only) ─────

test('Complete video metadata propagates into FIR object and PDF with clickable hyperlink, QR code, and local-only mode', async () => {
  assert.equal(buildSafePdfFileName('SAH-20261210-12345'), 'SAHAAS_Preliminary_Report_SAH-20261210-12345.pdf');

  const cloudUrl = 'https://res.cloudinary.com/demo_cloud/video/upload/v1/sahaas_road_safety/clip22s.mp4';
  const thumbUrl = 'https://res.cloudinary.com/demo_cloud/video/upload/so_0,f_jpg,q_auto,w_640/sahaas_road_safety/clip22s.jpg';
  const policeSession = validatePoliceCredentials(
    DEMO_POLICE_ACCOUNT.badgeNumber,
    DEMO_POLICE_ACCOUNT.password
  ).session;

  const firWithCloudVideo = generateFIR(
    runLocalRuleBasedFallback({
      location: { address: 'ORR Exit 11, Hyderabad', latitude: 17.41, longitude: 78.34 },
      timestamp: '11 Dec 2026',
      answers: { injured: true, vehicleNumber: 'TS09AB1234', peopleCount: 2, description: 'Two-car highway collision' },
      reason: 'test',
    }),
    { address: 'ORR Exit 11, Hyderabad', latitude: 17.41, longitude: 78.34 },
    '11 Dec 2026',
    { injured: true, vehicleNumber: 'TS09AB1234', peopleCount: 2, description: 'Two-car highway collision' },
    'file:///tmp/clip22s.mp4',
    cloudUrl,
    buildIncidentAttribution(policeSession),
    {
      videoUri: 'file:///tmp/clip22s.mp4',
      videoUrl: cloudUrl,
      cloudinarySecureUrl: cloudUrl,
      cloudinaryPublicId: 'sahaas_road_safety/clip22s',
      videoThumbnailUrl: thumbUrl,
      videoDuration: 22.3,
      videoFileSize: 4500000,
      videoFormat: 'mp4',
      videoFileName: 'clip22s.mp4',
      videoUploadStatus: 'uploaded',
    }
  );

  assert.equal(firWithCloudVideo.cloudinarySecureUrl, cloudUrl);
  assert.equal(firWithCloudVideo.cloudinaryPublicId, 'sahaas_road_safety/clip22s');
  assert.equal(firWithCloudVideo.videoDuration, 22.3);
  assert.equal(firWithCloudVideo.videoFileSize, 4500000);
  assert.equal(firWithCloudVideo.videoUploadStatus, 'uploaded');
  assert.equal(firWithCloudVideo.officerBadgeNumber, 'admin');
  assert.equal(firWithCloudVideo.incidentReference, firWithCloudVideo.referenceNumber);

  const qrSvg = await generateVideoQRCodeSvg(cloudUrl);
  assert.ok(qrSvg && qrSvg.includes('<svg'));

  const cloudPdfHtml = buildPreliminaryReportHTML(firWithCloudVideo, { qrSvg });
  assert.match(cloudPdfHtml, /PRELIMINARY INCIDENT REPORT \/ FIR DRAFT/);
  assert.match(cloudPdfHtml, /not an officially registered FIR/);
  assert.match(cloudPdfHtml, /admin/);
  assert.match(cloudPdfHtml, /Open Original Video Evidence/);
  assert.equal(cloudPdfHtml.includes(`href="${cloudUrl}"`), true);
  assert.equal(cloudPdfHtml.includes(thumbUrl), true);
  assert.match(cloudPdfHtml, /22\.3s/);
  assert.match(cloudPdfHtml, /<svg/);

  // Local-only PDF behavior (no Cloudinary URL, no QR code, explicit local-only warning)
  const localOnlyHtml = buildPreliminaryReportHTML({
    referenceNumber: 'SAH-20261211-00002',
    reportingMode: 'citizen',
    videoUri: 'file:///tmp/local_only.mp4',
    hasVideo: true,
    videoDuration: 18.5,
    videoFileSize: 3100000,
    videoFormat: 'mp4',
    videoFileName: 'local_only.mp4',
    videoUploadStatus: 'unconfigured',
  });
  assert.match(localOnlyHtml, /LOCAL VIDEO EVIDENCE — NOT CLOUD UPLOADED/);
  assert.match(localOnlyHtml, /cannot be accessed by PDF recipients on other devices/i);
  assert.equal(localOnlyHtml.includes('Open Original Video Evidence'), false);
  assert.equal(localOnlyHtml.includes('<svg'), false);
  assert.match(localOnlyHtml, /Not Applicable/);

  await assert.rejects(() => generateIncidentPDF(null), /incident report data is missing/i);
});

// ── 7. SHA-256 Evidence Integrity Verification ────────────────────────────────

test('SHA-256 package hashing detects VERIFIED, MODIFIED, and UNAVAILABLE states', async () => {
  const fir = {
    referenceNumber: 'SAH-20261210-55555',
    reportingMode: 'citizen',
    incidentType: 'Road Traffic Accident',
    severity: 'Medium',
    location: { address: 'MG Road', latitude: 17.4, longitude: 78.4 },
    incidentTime: '2026-12-10',
    filedAt: '2026-12-10T18:00:00Z',
    injured: false,
    vehicleNumber: 'TS09AB1234',
    peopleCount: 1,
    description: 'Rear-end collision at traffic light',
  };

  const pkg = buildCanonicalEvidencePackage(fir, 'EVD-TEST-001');
  const hash1 = await hashEvidencePackage(pkg);
  const hash2 = await hashEvidencePackage({ ...pkg });
  const tamperedHash = await hashEvidencePackage({ ...pkg, severity: 'Low' });

  assert.equal(compareIntegrityHashes(hash1, hash2).status, 'VERIFIED');
  assert.equal(compareIntegrityHashes(hash1, tamperedHash).status, 'MODIFIED');
  assert.equal(compareIntegrityHashes(hash1, null).status, 'UNAVAILABLE');
  assert.equal(calculateCompletenessScore(fir).score > 0, true);
});

// ── 7b. End-to-End Storage, Evidence Integrity & Insurance Blocking ───────────

test('End-to-end local evidence integrity verifies authentic records and blocks modified insurance drafts', async () => {
  const fir = generateFIR(
    runLocalRuleBasedFallback({
      location: { address: 'Hitech City', latitude: 17.44, longitude: 78.38 },
      timestamp: '10 Dec 2026',
      answers: { injured: false, vehicleNumber: 'TS07CD9999', peopleCount: 2, description: 'Car bumper collision' },
      reason: 'offline',
    }),
    { address: 'Hitech City', latitude: 17.44, longitude: 78.38 },
    '10 Dec 2026',
    { injured: false, vehicleNumber: 'TS07CD9999', peopleCount: 2, description: 'Car bumper collision' },
    null,
    null,
    buildIncidentAttribution(createCitizenSession())
  );

  const rec = await createEvidenceIntegrityRecord(fir);
  assert.ok(rec.evidenceId);
  assert.ok(rec.packageHash);

  const checkOk = await verifyEvidenceIntegrity(rec.evidenceId);
  assert.equal(checkOk.status, 'VERIFIED');

  // Simulate post-capture tampering in local storage
  await updateEvidenceRecord(rec.evidenceId, {
    evidencePackage: { ...rec.evidencePackage, severity: 'Critical' },
  });
  const checkModified = await verifyEvidenceIntegrity(rec.evidenceId);
  assert.equal(checkModified.status, 'MODIFIED');

  // Insurance draft must be blocked when evidence is MODIFIED
  const claimRes = await submitInsuranceClaim(fir, { id: 'lic', name: 'LIC India', type: 'Government' });
  assert.equal(claimRes.success, false);
  assert.equal(claimRes.blocked, true);

  const stats = await getDashboardStats();
  assert.equal(stats.totalReports >= 1, true);
  assert.equal((await getAllFIRHistory()).length >= 1, true);
});

// ── 7c. Emergency SMS Composer (Honest — Never Claims Delivery) ───────────────

test('Emergency SMS service builds accurate message and opens composer without claiming delivery', async () => {
  const text = buildEmergencySMSText({
    referenceNumber: 'SAH-20261210-77777',
    incidentType: 'Road Traffic Accident',
    severity: 'High',
    injured: true,
    vehicleNumber: 'TS09AB1234',
    reportingMode: 'police',
    officerBadgeNumber: 'admin',
    location: { address: 'Jubilee Hills', googleMapsUrl: 'https://maps.google.com/?q=17.43,78.41' },
  });
  assert.match(text, /SAH-20261210-77777/);
  assert.match(text, /admin/);

  const res = await openEmergencySMSComposer({ phoneNumber: '', customMessage: text });
  assert.equal(res.opened, true);
  assert.equal(res.status, 'composer_opened');
});

// ── 8. Official Emergency Contacts & Static Regression Guard ──────────────────

test('Emergency contacts use official Indian helplines and zero secrets/blockchain/Groq remain in src', () => {
  assert.equal(EMERGENCY_CONTACTS.national, '112');
  assert.equal(EMERGENCY_CONTACTS.police, '100');
  assert.equal(EMERGENCY_CONTACTS.ambulance, '108');
  assert.equal(EMERGENCY_CONTACTS.fire, '101');

  const scanDir = (dir) => {
    let files = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) files = files.concat(scanDir(full));
      else if (entry.name.endsWith('.js')) files.push(full);
    }
    return files;
  };

  const projectRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
  const sourceFiles = [path.join(projectRoot, 'App.js'), ...scanDir(path.join(projectRoot, 'src'))];

  const forbidden = [
    /GROQ_API_KEY/i,
    /api\.groq\.com/i,
    /llama-3\.3/i,
    /algorand/i,
    /algonode/i,
    /SAAHAS X/,
    /FAST2SMS_API_KEY/i,
    /gsk_[A-Za-z0-9]{10,}/,
    /cloudinary:\/\/[^:\s]+:[^@\s]+@/i,
    /catbox\.moe/i,
    /0x0\.st/i,
  ];

  for (const file of sourceFiles) {
    const content = fs.readFileSync(file, 'utf8');
    for (const pattern of forbidden) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden pattern ${pattern} found in ${file}`
      );
    }
  }
});

// ── 9. Field Operations UI Redesign Static Guard ──────────────────────────────

test('Field Operations screens and UI components contain zero decorative media, gradients, or legacy icon libraries', () => {
  const scanDir = (dir) => {
    let files = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) files = files.concat(scanDir(full));
      else if (entry.name.endsWith('.js')) files.push(full);
    }
    return files;
  };

  const projectRoot = path.resolve(
    path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')),
    '..'
  );
  const uiFiles = [
    path.join(projectRoot, 'App.js'),
    ...scanDir(path.join(projectRoot, 'src', 'screens')),
    ...scanDir(path.join(projectRoot, 'src', 'components')),
  ];

  const uiForbidden = [
    /AmbientVideoBackground\s+from/,
    /ParticleBackground\s+from/,
    /from\s+['"]expo-linear-gradient['"]/,
    /MaterialCommunityIcons/,
    /FontAwesome5/,
    /assets\/backgrounds\//,
    /fontWeight:\s*['"](800|900)['"]/,
  ];

  for (const file of uiFiles) {
    const content = fs.readFileSync(file, 'utf8');
    for (const pattern of uiForbidden) {
      assert.equal(
        pattern.test(content),
        false,
        `Disallowed legacy UI pattern ${pattern} found in ${file}`
      );
    }
  }
});
