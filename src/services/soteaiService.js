import { ENV_CONFIG, APP_CONFIG } from '../constants';

/**
 * SoteAI Decision-Support Service Adapter for SAHAAS Road Safety Edition.
 *
 * Integrates with the SoteAI FastAPI v1 API contract:
 *   GET  /api/v1/health
 *   POST /api/v1/emergency/analyze
 *   POST /api/v1/dispatch/recommend
 *   POST /api/v1/dispatch/approve
 *
 * Source repository audited: https://github.com/Aashish8989/SoteAI
 * Note: SoteAI has no explicit open-source license file in its repository, so NO SoteAI
 * source code is copied here. This adapter implements the public HTTP schema cleanly and
 * falls back to an independent, transparent deterministic rule-based baseline whenever
 * the SoteAI backend is unconfigured or unavailable.
 */

const REQUEST_TIMEOUT_MS = 8000;

const SEVERITY_DISPLAY_MAP = {
  CRITICAL: 'Critical',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
};

const PRIORITY_TO_RECOMMENDATION = {
  Critical: 'Immediate emergency medical and police coordination strongly recommended. Call 108 / 112 immediately.',
  High: 'Prompt medical assessment and police assistance recommended. Contact 108 / 100.',
  Medium: 'Police documentation and on-scene safety assessment recommended. Contact 100 / 112 if needed.',
  Low: 'Document incident details and contact local traffic police if road safety hazard persists.',
};

/**
 * Detects factual indicators strictly from user-entered text without fabricating unknown medical facts.
 */
export const extractObservedIndicators = (answers = {}) => {
  const text = String(answers.description || '').toLowerCase();
  const injured = Boolean(answers.injured);

  const hasFireOrBurns = /\b(fire|burn|flame|smoke|explosion|burning)\b/.test(text);
  const hasBleeding = /\b(bleed|bleeding|blood|hemorrhage)\b/.test(text);
  const hasBreathing = /\b(breath|breathing|chok|suffocat|asthma|airway)\b/.test(text);
  const hasChestPain = /\b(chest pain|heart attack|cardiac)\b/.test(text);
  const mentionsUnconscious = /\b(unconscious|unresponsive|not breathing|fainted|passed out)\b/.test(text);
  const mentionsConscious = /\b(conscious|awake|talking|alert)\b/.test(text) && !mentionsUnconscious;
  const mentionsCrash = /\b(accident|crash|collision|hit|rammed|overturn|skid|bike|car|truck|bus|auto|vehicle|road|highway)\b/.test(text) || Boolean(answers.vehicleNumber);
  const mentionsSevereTrauma = /\b(fatal|death|dead|trapped|crushed|multi-vehicle|pileup|head injury|fracture|severe)\b/.test(text);

  let emergencyType = 'OTHER';
  if (hasFireOrBurns) emergencyType = 'BURNS';
  else if (hasChestPain) emergencyType = 'CARDIAC';
  else if (hasBreathing) emergencyType = 'RESPIRATORY';
  else if (mentionsCrash || injured || hasBleeding) emergencyType = 'TRAUMA';

  let initialSeverity = 'LOW';
  if (mentionsUnconscious || mentionsSevereTrauma || (hasFireOrBurns && injured)) {
    initialSeverity = 'CRITICAL';
  } else if (injured || hasBleeding || hasBreathing || hasChestPain || hasFireOrBurns) {
    initialSeverity = 'HIGH';
  } else if (mentionsCrash || (answers.peopleCount || 1) > 1) {
    initialSeverity = 'MEDIUM';
  }

  let consciousnessStatus = 'UNKNOWN';
  if (mentionsUnconscious) consciousnessStatus = 'UNCONSCIOUS';
  else if (mentionsConscious) consciousnessStatus = 'CONSCIOUS';

  const symptoms = [];
  if (injured) symptoms.push('reported_injury');
  if (hasBleeding) symptoms.push('bleeding_mentioned');
  if (hasBreathing) symptoms.push('breathing_difficulty_mentioned');
  if (hasChestPain) symptoms.push('chest_pain_mentioned');
  if (hasFireOrBurns) symptoms.push('fire_or_burns_mentioned');
  if (mentionsCrash) symptoms.push('road_collision_mentioned');

  let incidentType = 'Road Safety Incident';
  if (hasFireOrBurns) incidentType = 'Vehicle / Road Fire';
  else if (mentionsCrash) incidentType = 'Road Traffic Accident';
  else if (injured) incidentType = 'Medical / Injury Emergency';

  return {
    emergencyType,
    initialSeverity,
    consciousnessStatus,
    isBleeding: hasBleeding,
    isAccident: mentionsCrash,
    breathingDifficulty: hasBreathing,
    chestPain: hasChestPain,
    symptoms,
    incidentType,
  };
};

/**
 * Maps SAHAAS questionnaire + GPS inputs to SoteAI's exact EmergencyIntakeRequest Pydantic schema.
 * Unknown medical attributes (patient_age, consciousness_status) remain null / UNKNOWN.
 */
export const mapQuestionnaireToSoteAIRequest = ({ location, timestamp, answers, externalId }) => {
  const indicators = extractObservedIndicators(answers);
  const hasValidCoords =
    typeof location?.latitude === 'number' &&
    typeof location?.longitude === 'number' &&
    Number.isFinite(location.latitude) &&
    Number.isFinite(location.longitude) &&
    location.latitude >= -90 &&
    location.latitude <= 90 &&
    location.longitude >= -180 &&
    location.longitude <= 180;

  let isoTimestamp = new Date().toISOString();
  if (timestamp) {
    const parsed = new Date(timestamp);
    if (!Number.isNaN(parsed.getTime())) {
      isoTimestamp = parsed.toISOString();
    }
  }

  return {
    payload: {
      emergency_type: indicators.emergencyType,
      severity: indicators.initialSeverity,
      symptoms: indicators.symptoms,
      patient_age: null, // Never fabricated when unknown
      consciousness_status: indicators.consciousnessStatus,
      is_bleeding: indicators.isBleeding,
      is_accident: indicators.isAccident,
      breathing_difficulty: indicators.breathingDifficulty,
      chest_pain: indicators.chestPain,
      latitude: hasValidCoords ? location.latitude : 0,
      longitude: hasValidCoords ? location.longitude : 0,
      timestamp: isoTimestamp,
      external_id: externalId || null,
    },
    hasValidCoords,
    indicators,
  };
};

/**
 * Fetch wrapper with AbortController timeout and safe JSON parsing.
 */
const fetchWithTimeout = async (url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS, fetchImpl = fetch) => {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const response = await fetchImpl(url, {
      ...options,
      signal: controller ? controller.signal : undefined,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(options.headers || {}),
      },
    });

    const rawText = await response.text();
    let json = null;
    if (rawText) {
      try {
        json = JSON.parse(rawText);
      } catch {
        return {
          ok: false,
          status: response.status,
          errorCode: 'INVALID_JSON',
          error: 'SoteAI returned an invalid JSON response.',
        };
      }
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        return {
          ok: false,
          status: response.status,
          errorCode: 'AUTH_FAILED',
          error: 'SoteAI backend authentication failed. Check server-side SOTEAI_API_KEY configuration.',
        };
      }
      return {
        ok: false,
        status: response.status,
        errorCode: `HTTP_${response.status}`,
        error: json?.detail || `SoteAI backend returned HTTP ${response.status}.`,
      };
    }

    return { ok: true, status: response.status, data: json };
  } catch (err) {
    if (err?.name === 'AbortError') {
      return {
        ok: false,
        status: 0,
        errorCode: 'TIMEOUT',
        error: `SoteAI backend timed out after ${timeoutMs / 1000}s.`,
      };
    }
    return {
      ok: false,
      status: 0,
      errorCode: 'NETWORK_ERROR',
      error: err?.message || 'Unable to reach SoteAI backend.',
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
};

/**
 * Validates and normalizes a SoteAI /api/v1/emergency/analyze + optional /api/v1/dispatch/recommend response.
 */
export const parseSoteAIResponse = (analyzeData, dispatchData, { location, timestamp, answers, indicators }) => {
  if (!analyzeData || !analyzeData.priority || typeof analyzeData.priority.priority_class !== 'string') {
    throw new Error('Malformed SoteAI analysis payload: missing priority classification.');
  }

  const rawClass = analyzeData.priority.priority_class.toUpperCase();
  const severity = SEVERITY_DISPLAY_MAP[rawClass] || SEVERITY_DISPLAY_MAP[indicators.initialSeverity] || 'Medium';

  const rawScore = analyzeData.priority.priority_score;
  const confidenceScore =
    typeof rawScore === 'number' && Number.isFinite(rawScore)
      ? Math.max(0, Math.min(100, Math.round(rawScore <= 1 ? rawScore * 100 : rawScore)))
      : null;

  const modelFallbackUsed = Boolean(analyzeData.priority.fallback_used);
  const modelVersion = analyzeData.priority.model_version || 'soteai-v1';

  let ambulanceRecommendation = null;
  if (dispatchData && dispatchData.selected_ambulance) {
    const sel = dispatchData.selected_ambulance;
    ambulanceRecommendation = {
      recommendationId: dispatchData.request_id || dispatchData.emergency_id || null,
      ambulanceId: sel.ambulance_id || 'DEMO-UNIT',
      etaMinutes: typeof sel.eta_minutes === 'number' ? Number(sel.eta_minutes.toFixed(1)) : null,
      distanceKm: typeof sel.distance_km === 'number' ? Number(sel.distance_km.toFixed(2)) : null,
      capabilities: Array.isArray(sel.capabilities) ? sel.capabilities : [],
      reasons: sel.selection_reasons_human || (Array.isArray(sel.selection_reasons) ? sel.selection_reasons.join('; ') : 'Ranked by SoteAI backend'),
      alternativesCount: Array.isArray(dispatchData.alternatives) ? dispatchData.alternatives.length : 0,
      isDemoResource: true,
      dataSourceLabel: 'DEMO RESOURCES (Synthetic SoteAI Fleet)',
      etaLabel: 'DEMONSTRATION ESTIMATE',
      requiresHumanApproval: dispatchData.dispatcher_action_required !== false,
      routingStatus: dispatchData.routing_status || 'mock',
      dataSourceStatus: dispatchData.data_source_status || 'synthetic_demo',
    };
  }

  const explanationSummary =
    dispatchData?.explanation?.summary ||
    (modelFallbackUsed
      ? `SoteAI backend used its internal rule-based fallback (${modelVersion}) because trained model weights were unavailable.`
      : `SoteAI classified this incident as ${severity.toUpperCase()} priority (${modelVersion}). ${analyzeData.priority.confidence_note || 'Uncalibrated decision-support estimate; subject to human review.'}`);

  const baseNarrative = buildFactualNarrative(location, timestamp, answers, indicators, severity);

  return {
    ...baseNarrative,
    severity,
    confidenceScore,
    confidenceNote: analyzeData.priority.confidence_note || 'Uncalibrated estimate — human review required',
    aiEngine: APP_CONFIG.aiEngineName,
    aiSource: modelFallbackUsed ? 'soteai_backend_fallback' : 'soteai_backend',
    aiEngineLabel: modelFallbackUsed
      ? `SoteAI Backend (Model Fallback: ${modelVersion})`
      : `SoteAI Backend (${modelVersion})`,
    isFallback: modelFallbackUsed,
    fallbackReason: modelFallbackUsed ? 'SoteAI model weights unavailable on backend' : null,
    soteaiEmergencyId: analyzeData.emergency_id || null,
    modelVersion,
    aiExplanation: explanationSummary,
    aiInsights: explanationSummary,
    recommendedAction: PRIORITY_TO_RECOMMENDATION[severity] || PRIORITY_TO_RECOMMENDATION.Medium,
    ambulanceRecommendation,
    requiresHumanReview: true,
  };
};

/**
 * Deterministic, transparent local rule-based fallback when SoteAI backend is unavailable.
 * Never claims to be a Random Forest prediction and never fabricates ETA or ambulance fleet data.
 */
export const runLocalRuleBasedFallback = ({ location, timestamp, answers, reason }) => {
  const indicators = extractObservedIndicators(answers);
  const severity = SEVERITY_DISPLAY_MAP[indicators.initialSeverity] || 'Medium';
  const baseNarrative = buildFactualNarrative(location, timestamp, answers, indicators, severity);

  const explanation =
    `SoteAI unavailable — using local rule-based fallback (${reason || 'backend not configured'}). ` +
    `Priority set to ${severity.toUpperCase()} based strictly on reported answers (` +
    `injuries: ${answers?.injured ? 'Yes' : 'No'}, people involved: ${answers?.peopleCount || 1}` +
    `${indicators.isAccident ? ', road collision indicators noted' : ''}). ` +
    'This is NOT a Random Forest ML prediction; human review is required.';

  return {
    ...baseNarrative,
    severity,
    confidenceScore: null, // Honest: rule-based fallback has no ML confidence score
    confidenceNote: 'Rule-based fallback — no ML confidence score',
    aiEngine: APP_CONFIG.aiEngineName,
    aiSource: 'local_fallback',
    aiEngineLabel: 'Local Rule-Based Fallback (SoteAI Unavailable)',
    isFallback: true,
    fallbackReason: reason || 'SoteAI backend URL is not configured or unreachable.',
    soteaiEmergencyId: null,
    modelVersion: 'local-rules-v1',
    aiExplanation: explanation,
    aiInsights: explanation,
    recommendedAction: PRIORITY_TO_RECOMMENDATION[severity] || PRIORITY_TO_RECOMMENDATION.Medium,
    ambulanceRecommendation: null, // Never fabricate ETA or ambulance availability
    requiresHumanReview: true,
  };
};

const buildFactualNarrative = (location, timestamp, answers, indicators, severity) => {
  const locText = location?.address || 'location not resolved (GPS unavailable)';
  const timeText = timestamp || new Date().toLocaleString('en-IN');
  const desc = (answers?.description || '').trim();
  const people = answers?.peopleCount || 1;
  const vehicle = (answers?.vehicleNumber || '').trim();

  const summary =
    `${indicators.incidentType} reported at ${locText} (${timeText}). ` +
    `${answers?.injured ? 'Injuries were reported by the submitter.' : 'No immediate injuries were reported by the submitter.'} ` +
    `${people} person(s) noted.${vehicle ? ` Vehicle recorded: ${vehicle}.` : ''}` +
    `${desc ? ` Statement: "${desc}"` : ''}`;

  const nowTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  const evidenceList = [
    'GPS coordinates & location metadata',
    'Incident submission timestamp',
    'Structured questionnaire statement',
  ];

  // Legal provisions are strictly optional guidance — never unconditional accusations
  const suggestedLegalReferences = [];
  if (indicators.isAccident) {
    suggestedLegalReferences.push('Motor Vehicles Act / BNS traffic provisions (subject to police legal review)');
  }
  if (answers?.injured) {
    suggestedLegalReferences.push('Injury / road negligence review (subject to competent police authority)');
  }

  return {
    incidentType: indicators.incidentType,
    severity,
    summary,
    timeline: [
      { time: nowTime, event: 'Incident details submitted in SAHAAS' },
      { time: nowTime, event: `Priority evaluated as ${severity} (human review required)` },
    ],
    injuries: answers?.injured
      ? 'Submitter reported injuries — medical attention recommended.'
      : 'Submitter reported no injuries.',
    vehicleDetails: vehicle || 'Not provided',
    witnesses: `${people} person(s) reported involved`,
    evidenceList,
    firContent: {
      complainantStatement:
        desc || 'No narrative statement entered by submitter. Officer to record detailed statement.',
      accusedDetails: vehicle
        ? `Vehicle registration noted by submitter: ${vehicle} (unverified)`
        : 'Not provided — requires investigation by competent authority',
      sectionsApplicable: suggestedLegalReferences,
      policeStation: APP_CONFIG.policeStation,
    },
  };
};

/**
 * Checks SoteAI backend health (/api/v1/health).
 */
export const checkSoteAIHealth = async (baseUrlOverride, fetchImpl = fetch) => {
  const baseUrl = (baseUrlOverride ?? ENV_CONFIG.soteaiBaseUrl ?? '').trim().replace(/\/+$/, '');
  if (!baseUrl) {
    return { available: false, reason: 'EXPO_PUBLIC_SOTEAI_URL is not configured.' };
  }
  const res = await fetchWithTimeout(`${baseUrl}/api/v1/health`, { method: 'GET' }, 4000, fetchImpl);
  if (!res.ok) {
    return { available: false, reason: res.error, status: res.status };
  }
  return { available: true, data: res.data };
};

/**
 * Main entry point: analyzes an incident via SoteAI backend with guaranteed transparent fallback.
 */
export const analyzeIncidentWithSoteAI = async (
  { location, timestamp, displayTimestamp, answers, externalId, baseUrlOverride },
  fetchImpl = fetch
) => {
  const humanTimestamp = displayTimestamp || formatHumanTimestamp(timestamp);
  const baseUrl = (baseUrlOverride ?? ENV_CONFIG.soteaiBaseUrl ?? '').trim().replace(/\/+$/, '');
  const { payload, hasValidCoords, indicators } = mapQuestionnaireToSoteAIRequest({
    location,
    timestamp,
    answers,
    externalId,
  });

  if (!baseUrl) {
    return runLocalRuleBasedFallback({
      location,
      timestamp: humanTimestamp,
      answers,
      reason: 'EXPO_PUBLIC_SOTEAI_URL not configured (running offline-safe local fallback)',
    });
  }

  // Step 1: Call POST /api/v1/emergency/analyze
  const analyzeRes = await fetchWithTimeout(
    `${baseUrl}/api/v1/emergency/analyze`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    REQUEST_TIMEOUT_MS,
    fetchImpl
  );

  if (!analyzeRes.ok) {
    return runLocalRuleBasedFallback({
      location,
      timestamp: humanTimestamp,
      answers,
      reason: analyzeRes.error || `HTTP ${analyzeRes.status}`,
    });
  }

  // Step 2: Request SoteAI ambulance ranking when coordinates are valid
  let dispatchData = null;
  if (hasValidCoords) {
    const dispatchRes = await fetchWithTimeout(
      `${baseUrl}/api/v1/dispatch/recommend`,
      {
        method: 'POST',
        body: JSON.stringify({ emergency: payload }),
      },
      REQUEST_TIMEOUT_MS,
      fetchImpl
    );
    if (dispatchRes.ok && dispatchRes.data) {
      dispatchData = dispatchRes.data;
    }
  }

  try {
    return parseSoteAIResponse(analyzeRes.data, dispatchData, {
      location,
      timestamp: humanTimestamp,
      answers,
      indicators,
    });
  } catch (parseErr) {
    return runLocalRuleBasedFallback({
      location,
      timestamp: humanTimestamp,
      answers,
      reason: parseErr.message,
    });
  }
};

const formatHumanTimestamp = (raw) => {
  if (!raw) {
    return new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    });
  }
  const str = String(raw);
  // Convert raw ISO-8601 strings to clean human-readable Indian date/time
  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    const d = new Date(str);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      });
    }
  }
  return str;
};

/**
 * Human-in-the-loop demonstration approval for a SoteAI dispatch recommendation.
 * Clearly marked as demo-only and never dispatches a real ambulance.
 */
export const approveDemoDispatchRecommendation = async (
  { recommendationId, dispatcherId, baseUrlOverride },
  fetchImpl = fetch
) => {
  const baseUrl = (baseUrlOverride ?? ENV_CONFIG.soteaiBaseUrl ?? '').trim().replace(/\/+$/, '');
  if (!recommendationId) {
    return { approved: false, error: 'Missing recommendation ID.' };
  }
  if (!baseUrl) {
    return {
      approved: true,
      localDemoOnly: true,
      note: 'Recorded locally in demo mode (no live dispatch backend connected).',
      approvedAt: new Date().toISOString(),
    };
  }

  const res = await fetchWithTimeout(
    `${baseUrl}/api/v1/dispatch/approve`,
    {
      method: 'POST',
      body: JSON.stringify({
        recommendation_id: recommendationId,
        dispatcher_id: dispatcherId || 'SAHAAS-DEMO-OPERATOR',
      }),
    },
    REQUEST_TIMEOUT_MS,
    fetchImpl
  );

  if (!res.ok) {
    return { approved: false, error: res.error || 'Could not record demo approval on SoteAI backend.' };
  }

  return {
    approved: true,
    localDemoOnly: false,
    decision: res.data,
    approvedAt: new Date().toISOString(),
  };
};
