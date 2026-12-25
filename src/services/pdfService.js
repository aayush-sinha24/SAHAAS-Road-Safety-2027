import QRCode from 'qrcode';
import { APP_CONFIG } from '../constants';

/**
 * pdfService.js — SAHAAS Road Safety Edition v3
 *
 * Strictly 2-page A4 print-engineered PDF layout (zero empty trailing Page 3):
 *   - Page 1: Header, Legal Disclaimer, Role Attribution, Incident Overview, Location & Questionnaire.
 *   - Page 2: SoteAI Decision Support, Video Evidence Reference (Poster + Metadata + Link + QR Code),
 *             Evidence Checklist & Local SHA-256 Hashes, Legal Suggestions, and Pinned Footer.
 *
 * Cleanly separates four independent operations:
 *   A. PDF creation  (generateIncidentPDF)
 *   B. PDF saving    (saveIncidentPDF — Android SAF folder picker)
 *   C. PDF sharing   (shareIncidentPDF — Expo Sharing with scoped readable cache URI)
 *   D. PDF hashing   (SHA-256 computed from PDF base64 bytes)
 */

const escapeHtml = (value) => {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const formatDurationDisplay = (seconds) => {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
    return 'Not recorded';
  }
  const mins = Math.floor(seconds / 60);
  const rem = (seconds % 60).toFixed(1).replace(/\.0$/, '');
  return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
};

const formatBytesDisplay = (bytes) => {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
    return 'Not recorded';
  }
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const buildSafePdfFileName = (referenceNumber) => {
  const cleanRef = String(referenceNumber || `REPORT_${Date.now()}`)
    .replace(/[^A-Za-z0-9_-]/g, '_');
  return `SAHAAS_Preliminary_Report_${cleanRef}.pdf`;
};

export const generateVideoQRCodeSvg = async (secureUrl) => {
  if (!secureUrl || typeof secureUrl !== 'string' || !secureUrl.startsWith('https://')) {
    return null;
  }
  try {
    return await QRCode.toString(secureUrl, {
      type: 'svg',
      margin: 1,
      width: 112,
      errorCorrectionLevel: 'M',
    });
  } catch {
    return null;
  }
};

/**
 * Pure HTML builder engineered for strictly 2 crisp A4 pages with zero blank page 3.
 */
export const buildPreliminaryReportHTML = (fir = {}, options = {}) => {
  const safeFir = fir || {};
  const { qrSvg = null, posterDataUri = null } = options;

  const isPolice = safeFir.reportingMode === 'police';
  const refNum = escapeHtml(safeFir.referenceNumber || safeFir.incidentReference || 'UNASSIGNED');
  const incidentType = escapeHtml(safeFir.incidentType || 'Road Safety Incident');
  const severity = escapeHtml(safeFir.severity || 'Medium');
  const severityClass = ['Critical', 'High', 'Medium', 'Low'].includes(safeFir.severity)
    ? `sev-${safeFir.severity.toLowerCase()}`
    : 'sev-medium';
  const incidentTime = escapeHtml(safeFir.incidentTime || safeFir.filedAtFormatted || 'Recorded at submission');
  const filedAtFormatted = escapeHtml(safeFir.filedAtFormatted || new Date().toLocaleString('en-IN'));
  const policeStation = escapeHtml(safeFir.policeStation || APP_CONFIG.policeStation);
  const district = escapeHtml(safeFir.district || APP_CONFIG.city);
  const state = escapeHtml(safeFir.state || APP_CONFIG.state);
  const address = escapeHtml(safeFir.location?.address || 'GPS location unavailable');
  const hasCoords =
    typeof safeFir.location?.latitude === 'number' &&
    typeof safeFir.location?.longitude === 'number' &&
    Number.isFinite(safeFir.location.latitude) &&
    Number.isFinite(safeFir.location.longitude);
  const coordsText = hasCoords
    ? `${safeFir.location.latitude.toFixed(6)}, ${safeFir.location.longitude.toFixed(6)}`
    : 'Unavailable';
  const mapsUrl = hasCoords
    ? escapeHtml(
        safeFir.location?.googleMapsUrl ||
          `https://maps.google.com/?q=${safeFir.location.latitude},${safeFir.location.longitude}`
      )
    : 'Not available';

  const summary = escapeHtml(safeFir.summary || 'No summary provided.');
  const statement = escapeHtml(safeFir.complainantStatement || safeFir.description || 'No statement entered.');
  const vehicleNumber = escapeHtml(safeFir.vehicleNumber || 'Not provided');
  const peopleCount = escapeHtml(String(safeFir.peopleCount ?? 1));
  const aiEngineLabel = escapeHtml(safeFir.aiEngineLabel || 'SoteAI Decision Support');
  const aiExplanation = escapeHtml(safeFir.aiExplanation || safeFir.aiInsights || 'No AI explanation recorded.');
  const recommendation = escapeHtml(
    safeFir.recommendedAction || 'Review incident and coordinate emergency response as needed.'
  );
  const statusLabel = escapeHtml(safeFir.status || 'GENERATED');
  const confidenceDisplay =
    typeof safeFir.confidenceScore === 'number'
      ? `${safeFir.confidenceScore}% (uncalibrated estimate)`
      : 'Not applicable (rule-based fallback)';

  const attributionBlock = isPolice
    ? `
      <div class="grid-4">
        <div class="field">
          <div class="field-label">Reporting Mode</div>
          <div class="field-value"><strong>Police Authority</strong></div>
        </div>
        <div class="field">
          <div class="field-label">Officer Badge ID</div>
          <div class="field-value mono">${escapeHtml(safeFir.officerBadgeNumber || 'N/A')}</div>
        </div>
        <div class="field">
          <div class="field-label">Officer Identity</div>
          <div class="field-value">${escapeHtml(safeFir.officerDisplayName || 'Demo Police Officer')}</div>
        </div>
        <div class="field">
          <div class="field-label">Authentication</div>
          <div class="field-value">Demonstration Mode</div>
        </div>
      </div>`
    : `
      <div class="grid-2">
        <div class="field">
          <div class="field-label">Reporting Mode</div>
          <div class="field-value"><strong>Citizen</strong></div>
        </div>
        <div class="field">
          <div class="field-label">Officer Badge ID</div>
          <div class="field-value">Not Applicable</div>
        </div>
      </div>`;

  // ── Video Evidence Reference Section ───────────────────────────────────────
  const secureUrl =
    typeof (safeFir.cloudinarySecureUrl || safeFir.videoUrl) === 'string' &&
    (safeFir.cloudinarySecureUrl || safeFir.videoUrl).startsWith('https://')
      ? safeFir.cloudinarySecureUrl || safeFir.videoUrl
      : null;

  const hasLocalVideo = Boolean(safeFir.videoUri || safeFir.hasVideo);
  const videoFileName = escapeHtml(safeFir.videoFileName || 'sahaas_incident.mp4');
  const videoFormat = escapeHtml((safeFir.videoFormat || 'mp4').toUpperCase());
  const videoDurationStr = escapeHtml(formatDurationDisplay(safeFir.videoDuration));
  const videoSizeStr = escapeHtml(formatBytesDisplay(safeFir.videoFileSize));
  const videoHashStr = escapeHtml(safeFir.videoSHA256 || safeFir.videoHash || 'Not generated');
  const posterSrc = posterDataUri || (secureUrl && safeFir.videoThumbnailUrl ? escapeHtml(safeFir.videoThumbnailUrl) : null);

  let videoSection = '';
  if (secureUrl) {
    const escapedUrl = escapeHtml(secureUrl);
    videoSection = `
      <div class="video-card cloud">
        <div class="video-badge-row">
          <span class="badge-cloud">CLOUD VIDEO EVIDENCE (CLOUDINARY)</span>
          <span class="badge-meta">${videoFormat}  •  ${videoDurationStr}  •  ${videoSizeStr}</span>
        </div>

        <div class="video-flex">
          ${
            posterSrc
              ? `<div class="poster-wrap">
                   <img src="${posterSrc}" alt="Recorded video frame" class="poster-img" />
                   <div class="poster-caption">Captured frame</div>
                 </div>`
              : ''
          }
          <div style="flex:1;min-width:0;">
            <div class="grid-2">
              <div class="field">
                <div class="field-label">File Name</div>
                <div class="field-value mono-sm">${videoFileName}</div>
              </div>
              <div class="field">
                <div class="field-label">Format &amp; Duration</div>
                <div class="field-value">${videoFormat} — ${videoDurationStr}</div>
              </div>
              <div class="field">
                <div class="field-label">File Size</div>
                <div class="field-value">${videoSizeStr}</div>
              </div>
              <div class="field">
                <div class="field-label">Capture GPS</div>
                <div class="field-value mono-sm">${coordsText}</div>
              </div>
            </div>

            <div class="video-link-box">
              <a href="${escapedUrl}" class="video-link-btn">Open Original Video Evidence</a>
              <div class="video-raw-url">
                <a href="${escapedUrl}" style="color:#1565c0;word-break:break-all;">${escapedUrl}</a>
              </div>
            </div>
          </div>

          ${
            qrSvg
              ? `<div class="qr-box">
                   ${qrSvg}
                   <div class="qr-caption">Scan to play video</div>
                 </div>`
              : ''
          }
        </div>
      </div>`;
  } else if (hasLocalVideo) {
    videoSection = `
      <div class="video-card local">
        <div class="video-badge-row">
          <span class="badge-local">LOCAL VIDEO EVIDENCE — NOT CLOUD UPLOADED</span>
          <span class="badge-meta">${videoFormat}  •  ${videoDurationStr}  •  ${videoSizeStr}</span>
        </div>
        <div class="video-flex">
          ${
            posterSrc
              ? `<div class="poster-wrap">
                   <img src="${posterSrc}" alt="Local recorded video frame" class="poster-img" />
                   <div class="poster-caption">Local captured frame</div>
                 </div>`
              : ''
          }
          <div style="flex:1;min-width:0;">
            <div class="grid-2">
              <div class="field">
                <div class="field-label">File Name</div>
                <div class="field-value mono-sm">${videoFileName}</div>
              </div>
              <div class="field">
                <div class="field-label">Format &amp; Duration</div>
                <div class="field-value">${videoFormat} — ${videoDurationStr}</div>
              </div>
              <div class="field">
                <div class="field-label">File Size</div>
                <div class="field-value">${videoSizeStr}</div>
              </div>
              <div class="field">
                <div class="field-label">Capture GPS</div>
                <div class="field-value mono-sm">${coordsText}</div>
              </div>
            </div>
            <p class="local-only-warning">
              <strong>Device-Only Evidence:</strong> Cloud upload was not completed or Cloudinary is not configured. The original video remains stored on the reporting device and <strong>cannot be accessed by PDF recipients on other devices</strong>.
            </p>
          </div>
        </div>
      </div>`;
  } else {
    videoSection = `
      <div class="info-box muted">
        No video recording was attached to this incident report.
      </div>`;
  }

  const evidenceItems = (safeFir.evidenceList || [])
    .slice(0, 5)
    .map(
      (item, idx) =>
        `<span class="ev-pill">${idx + 1}. ${escapeHtml(item)}</span>`
    )
    .join('');

  const legalSuggestions =
    Array.isArray(safeFir.sectionsApplicable) && safeFir.sectionsApplicable.length > 0
      ? `
      <div class="section">
        <div class="section-title">Suggested Legal References (For Police / Legal Review Only)</div>
        <div class="section-body">
          <div class="chips-wrap">
            ${safeFir.sectionsApplicable.map((s) => `<span class="chip">${escapeHtml(s)}</span>`).join('')}
          </div>
          <p class="small-note">Non-binding preliminary suggestions only — requires review by a competent police or legal authority.</p>
        </div>
      </div>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Preliminary Incident Report - ${refNum}</title>
<style>
  @page {
    size: A4 portrait;
    margin: 9mm 10mm;
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    width: 100%;
    font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
    color: #1f2937;
    background: #ffffff;
    font-size: 11.2px;
    line-height: 1.42;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .sheet {
    width: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    height: 274mm;
    max-height: 274mm;
    overflow: hidden;
  }
  .page-one {
    page-break-after: always;
    break-after: page;
  }
  .page-two {
    page-break-after: avoid;
    break-after: avoid;
  }
  .sheet-body {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  /* Header */
  .header {
    background: linear-gradient(135deg, #1A1A2E 0%, #0F172A 100%);
    color: #ffffff;
    padding: 16px 20px;
    border-radius: 9px;
    border-bottom: 3px solid #CC0000;
  }
  .header-top { display: flex; justify-content: space-between; align-items: center; gap: 14px; }
  .brand { font-size: 22px; font-weight: 900; letter-spacing: 2.5px; }
  .brand-sub { font-size: 10px; color: #cbd5e1; margin-top: 2px; }
  .doc-title { font-size: 12.5px; font-weight: 800; letter-spacing: 0.9px; color: #FFA500; margin-top: 7px; }
  .ref-box { background: rgba(255,255,255,0.11); border: 1px solid rgba(255,255,255,0.18); padding: 8px 13px; border-radius: 7px; text-align: right; }
  .ref-label { font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.9px; color: #cbd5e1; }
  .ref-val { font-size: 13px; font-weight: 800; color: #ffffff; margin-top: 2px; font-family: monospace; }

  .page2-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #1A1A2E;
    color: #ffffff;
    padding: 9px 16px;
    border-radius: 7px;
    font-size: 10.5px;
    font-weight: 700;
  }
  .page2-bar-ref { color: #FFA500; font-family: monospace; font-size: 11.5px; }

  /* Disclaimer */
  .disclaimer {
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-left: 4px solid #cc0000;
    border-radius: 7px;
    padding: 9px 12px;
    color: #7f1d1d;
    font-size: 10.8px;
  }

  /* Sections */
  .section {
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    overflow: hidden;
    background: #ffffff;
  }
  .section-title {
    background: #f3f4f6;
    color: #111827;
    padding: 7px 13px;
    font-size: 10.5px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    border-bottom: 1px solid #e5e7eb;
  }
  .section-body { padding: 11px 13px; }

  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 14px; }
  .grid-4 { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 8px 10px; }
  .field { min-width: 0; }
  .field-label { font-size: 8.8px; color: #6b7280; text-transform: uppercase; font-weight: 700; letter-spacing: 0.45px; }
  .field-value { font-size: 11.3px; color: #111827; margin-top: 2px; word-break: break-word; }

  .sev-badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 10px; font-weight: 800; text-transform: uppercase; }
  .sev-critical { background: #fee2e2; color: #b91c1c; }
  .sev-high { background: #ffedd5; color: #c2410c; }
  .sev-medium { background: #fef3c7; color: #92400e; }
  .sev-low { background: #dcfce7; color: #15803d; }

  .mono { font-family: monospace; font-weight: 700; background: #f3f4f6; padding: 1px 6px; border-radius: 4px; display: inline-block; }
  .mono-sm { font-family: monospace; font-size: 9.5px; word-break: break-all; color: #374151; }
  .statement {
    background: #f9fafb;
    border-left: 3px solid #1A1A2E;
    padding: 8px 11px;
    border-radius: 0 5px 5px 0;
    margin-top: 3px;
    font-size: 11px;
    color: #1f2937;
  }

  /* Video Card */
  .video-card { border-radius: 7px; padding: 10px 12px; }
  .video-card.cloud { background: #f0fdf4; border: 1px solid #86efac; }
  .video-card.local { background: #fffbeb; border: 1px solid #fcd34d; }
  .video-badge-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; gap: 6px; }
  .badge-cloud { background: #15803d; color: #ffffff; font-size: 9px; font-weight: 800; padding: 2px 7px; border-radius: 4px; letter-spacing: 0.4px; }
  .badge-local { background: #b45309; color: #ffffff; font-size: 9px; font-weight: 800; padding: 2px 7px; border-radius: 4px; letter-spacing: 0.4px; }
  .badge-meta { font-size: 10px; color: #374151; font-weight: 700; }
  .video-flex { display: flex; gap: 12px; align-items: flex-start; }
  .poster-wrap { width: 132px; flex-shrink: 0; text-align: center; }
  .poster-img { width: 132px; height: 88px; object-fit: cover; border-radius: 6px; border: 1px solid #d1d5db; background: #111827; display: block; }
  .poster-caption { font-size: 8.5px; color: #6b7280; margin-top: 3px; }
  .video-link-box { margin-top: 7px; }
  .video-link-btn { display: inline-block; background: #1565c0; color: #ffffff !important; text-decoration: none; font-weight: 800; font-size: 10.8px; padding: 6px 12px; border-radius: 5px; margin-bottom: 4px; }
  .video-raw-url { font-size: 9.2px; color: #374151; font-family: monospace; word-break: break-all; }
  .qr-box { width: 118px; flex-shrink: 0; background: #ffffff; border: 1px solid #d1d5db; border-radius: 7px; padding: 5px; text-align: center; }
  .qr-box svg { width: 104px; height: 104px; display: block; margin: 0 auto; }
  .qr-caption { font-size: 8.5px; color: #4b5563; font-weight: 700; margin-top: 3px; }
  .local-only-warning { font-size: 10.3px; color: #92400e; margin-top: 6px; line-height: 1.4; }
  .info-box.muted { background: #f9fafb; border: 1px solid #e5e7eb; color: #4b5563; padding: 9px 11px; border-radius: 6px; font-size: 11px; }

  .ev-pills { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 8px; }
  .ev-pill { background: #f3f4f6; border: 1px solid #e5e7eb; color: #374151; border-radius: 4px; padding: 2px 7px; font-size: 9.8px; font-weight: 600; }

  .chips-wrap { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { display: inline-block; background: #fffbeb; border: 1px solid #fcd34d; color: #92400e; padding: 2px 8px; border-radius: 4px; font-size: 10px; font-weight: 600; }
  .small-note { font-size: 9.5px; color: #6b7280; margin-top: 5px; line-height: 1.35; }

  .page-footer {
    border-top: 1px solid #e5e7eb;
    padding-top: 7px;
    margin-top: 8px;
    display: flex;
    justify-content: space-between;
    font-size: 9.5px;
    color: #6b7280;
  }
</style>
</head>
<body>

<!-- ==================== PAGE 1 OF 2 ==================== -->
<div class="sheet page-one">
  <div class="sheet-body">
    <div class="header">
      <div class="header-top">
        <div>
          <div class="brand">SAHAAS</div>
          <div class="brand-sub">Road Safety Edition  •  ${policeStation}, ${district}, ${state}</div>
          <div class="doc-title">PRELIMINARY INCIDENT REPORT / FIR DRAFT</div>
        </div>
        <div class="ref-box">
          <div class="ref-label">Reference Number</div>
          <div class="ref-val">${refNum}</div>
          <div class="ref-label" style="margin-top:4px;">Status: ${statusLabel}</div>
        </div>
      </div>
    </div>

    <div class="disclaimer">
      <strong>IMPORTANT LEGAL NOTICE:</strong> AI-generated preliminary documentation. This document is not an officially registered FIR and requires review and action by the competent police authority.
    </div>

    <div class="section">
      <div class="section-title">1. Role &amp; Submission Attribution</div>
      <div class="section-body">
        ${attributionBlock}
      </div>
    </div>

    <div class="section">
      <div class="section-title">2. Incident Overview</div>
      <div class="section-body">
        <div class="grid-2" style="margin-bottom:8px;">
          <div class="field">
            <div class="field-label">Incident Type</div>
            <div class="field-value"><strong>${incidentType}</strong></div>
          </div>
          <div class="field">
            <div class="field-label">Recommended Severity</div>
            <div class="field-value"><span class="sev-badge ${severityClass}">${severity} Priority</span></div>
          </div>
          <div class="field">
            <div class="field-label">Incident Timestamp</div>
            <div class="field-value">${incidentTime}</div>
          </div>
          <div class="field">
            <div class="field-label">Report Generated At</div>
            <div class="field-value">${filedAtFormatted}</div>
          </div>
        </div>
        <div class="field">
          <div class="field-label">Incident Summary</div>
          <div class="statement">${summary}</div>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">3. Location &amp; Structured Questionnaire Details</div>
      <div class="section-body">
        <div class="grid-2" style="margin-bottom:8px;">
          <div class="field">
            <div class="field-label">Address</div>
            <div class="field-value">${address}</div>
          </div>
          <div class="field">
            <div class="field-label">GPS Coordinates</div>
            <div class="field-value mono">${coordsText}</div>
          </div>
          <div class="field">
            <div class="field-label">Injuries Reported</div>
            <div class="field-value">${safeFir.injured ? 'Yes — medical attention recommended' : 'No injuries reported'}</div>
          </div>
          <div class="field">
            <div class="field-label">Vehicle Number</div>
            <div class="field-value mono">${vehicleNumber}</div>
          </div>
          <div class="field">
            <div class="field-label">People Involved</div>
            <div class="field-value">${peopleCount} person(s)</div>
          </div>
          <div class="field">
            <div class="field-label">Map Reference</div>
            <div class="field-value mono-sm">${mapsUrl}</div>
          </div>
        </div>
        <div class="field">
          <div class="field-label">Submitter Statement / Description</div>
          <div class="statement">${statement}</div>
        </div>
      </div>
    </div>
  </div>

  <div class="page-footer">
    <div>SAHAAS Road Safety Edition v${escapeHtml(APP_CONFIG.version)}  •  Ref ${refNum}</div>
    <div>Page 1 of 2</div>
  </div>
</div>

<!-- ==================== PAGE 2 OF 2 ==================== -->
<div class="sheet page-two">
  <div class="sheet-body">
    <div class="page2-bar">
      <div>SAHAAS — PRELIMINARY INCIDENT REPORT / FIR DRAFT (CONTINUED)</div>
      <div class="page2-bar-ref">${refNum}</div>
    </div>

    <div class="section">
      <div class="section-title">4. SoteAI Decision-Support Analysis</div>
      <div class="section-body">
        <div class="grid-2" style="margin-bottom:7px;">
          <div class="field">
            <div class="field-label">Analysis Engine / Source</div>
            <div class="field-value"><strong>${aiEngineLabel}</strong></div>
          </div>
          <div class="field">
            <div class="field-label">Priority Estimate</div>
            <div class="field-value">${confidenceDisplay}</div>
          </div>
        </div>
        <div class="field" style="margin-bottom:6px;">
          <div class="field-label">Decision Explanation</div>
          <div class="statement">${aiExplanation}</div>
        </div>
        <div class="field">
          <div class="field-label">Recommended Next Step</div>
          <div class="field-value"><strong>${recommendation}</strong></div>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">5. Video Evidence Reference</div>
      <div class="section-body">
        ${videoSection}
      </div>
    </div>

    <div class="section">
      <div class="section-title">6. Evidence Checklist &amp; Local SHA-256 Integrity Hashes</div>
      <div class="section-body">
        ${evidenceItems ? `<div class="ev-pills">${evidenceItems}</div>` : ''}
        <div class="grid-2">
          <div class="field">
            <div class="field-label">Video SHA-256 Hash</div>
            <div class="field-value mono-sm">${videoHashStr}</div>
          </div>
          <div class="field">
            <div class="field-label">Metadata Package SHA-256</div>
            <div class="field-value mono-sm">${escapeHtml(safeFir.evidenceHash || 'Computed locally upon save')}</div>
          </div>
        </div>
        <p class="small-note">
          Local application-level SHA-256 hashes detect post-capture file modification on device. They are not an immutable ledger and do not prove capture authenticity.
        </p>
      </div>
    </div>

    ${legalSuggestions}
  </div>

  <div class="page-footer">
    <div>Preliminary Draft — Requires Review by Competent Police Authority</div>
    <div>Page 2 of 2</div>
  </div>
</div>

</body>
</html>`;
};

const loadLocalPosterDataUri = async (localThumbnailUri) => {
  if (!localThumbnailUri) return null;
  try {
    const { File } = require('expo-file-system');
    const thumbFile = new File(localThumbnailUri);
    if (!thumbFile.exists) return null;
    const b64 = await thumbFile.base64();
    return b64 ? `data:image/jpeg;base64,${b64}` : null;
  } catch {
    return null;
  }
};

export const generateIncidentPDF = async (fir) => {
  if (!fir || typeof fir !== 'object') {
    throw new Error('Cannot generate PDF: incident report data is missing.');
  }

  const { printToFileAsync } = require('expo-print');
  const { File, Paths } = require('expo-file-system');
  const Crypto = require('expo-crypto');

  const fileName = buildSafePdfFileName(fir.referenceNumber || fir.incidentReference);
  const secureUrl =
    typeof (fir.cloudinarySecureUrl || fir.videoUrl) === 'string' &&
    (fir.cloudinarySecureUrl || fir.videoUrl).startsWith('https://')
      ? fir.cloudinarySecureUrl || fir.videoUrl
      : null;

  const [qrSvg, posterDataUri] = await Promise.all([
    generateVideoQRCodeSvg(secureUrl),
    loadLocalPosterDataUri(fir.localThumbnailUri),
  ]);

  const html = buildPreliminaryReportHTML(fir, { qrSvg, posterDataUri });

  let printResult;
  try {
    printResult = await printToFileAsync({
      html,
      base64: true,
    });
  } catch (err) {
    throw new Error(`PDF rendering failed: ${err?.message || 'expo-print error'}`);
  }

  if (!printResult?.uri) {
    throw new Error('PDF rendering completed without returning a file URI.');
  }

  const cachedFile = new File(Paths.cache, fileName);
  let pdfBase64 = printResult.base64 || null;

  try {
    if (cachedFile.exists) {
      cachedFile.delete();
    }
    if (pdfBase64) {
      cachedFile.create({ overwrite: true });
      cachedFile.write(pdfBase64, { encoding: 'base64' });
    } else {
      const sourceFile = new File(printResult.uri);
      sourceFile.copy(cachedFile);
    }
  } catch (copyErr) {
    throw new Error(`PDF generated but could not be stored in readable app cache: ${copyErr?.message}`);
  }

  let pdfHash = null;
  let pdfSize = cachedFile.size || 0;
  try {
    if (!pdfBase64) {
      pdfBase64 = await cachedFile.base64();
    }
    if (pdfBase64) {
      pdfHash = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        pdfBase64
      );
      if (!pdfSize) pdfSize = Math.floor((pdfBase64.length * 3) / 4);
    }
  } catch {
    pdfHash = null;
  }

  return {
    uri: cachedFile.uri,
    fileName,
    pdfHash,
    pdfSize,
    hasCloudVideoLink: Boolean(secureUrl),
    hasQRCode: Boolean(qrSvg),
    generatedAt: new Date().toISOString(),
  };
};

export const saveIncidentPDF = async (sourceUri, fileName) => {
  if (!sourceUri) {
    return { saved: false, cancelled: false, error: 'Generate the PDF first before saving.' };
  }

  try {
    const { File, Directory } = require('expo-file-system');
    const srcFile = new File(sourceUri);
    if (!srcFile.exists) {
      return {
        saved: false,
        cancelled: false,
        error: 'Generated PDF file was not found in cache. Please regenerate.',
      };
    }

    const pickedDir = await Directory.pickDirectoryAsync();
    if (!pickedDir) {
      return { saved: false, cancelled: true };
    }

    const safeName = fileName || `SAHAAS_Report_${Date.now()}.pdf`;
    const pdfBytes = await srcFile.bytes();
    const targetFile = pickedDir.createFile(safeName, 'application/pdf');
    targetFile.write(pdfBytes);

    return {
      saved: true,
      cancelled: false,
      uri: targetFile.uri,
      fileName: safeName,
    };
  } catch (err) {
    const msg = String(err?.message || '');
    if (/cancel|abort|dismiss/i.test(msg)) {
      return { saved: false, cancelled: true };
    }
    return {
      saved: false,
      cancelled: false,
      error: `Could not save PDF to selected folder: ${msg || 'Storage access error'}`,
    };
  }
};

export const shareIncidentPDF = async (sourceUri, fileName) => {
  if (!sourceUri) {
    return { shared: false, error: 'No generated PDF URI to share.' };
  }

  try {
    const Sharing = require('expo-sharing');
    const { File, Paths } = require('expo-file-system');

    const available = await Sharing.isAvailableAsync();
    if (!available) {
      return {
        shared: false,
        unavailable: true,
        error: 'System sharing is not available on this device. Use "Save PDF to Device" instead.',
      };
    }

    let shareUri = sourceUri;
    const srcFile = new File(sourceUri);
    if (!srcFile.exists) {
      return {
        shared: false,
        error: 'PDF file could not be read on device. Please regenerate the PDF and try again.',
      };
    }

    const cacheRoot = Paths.cache?.uri || '';
    if (!shareUri.startsWith('file://') || (cacheRoot && !shareUri.startsWith(cacheRoot))) {
      const target = new File(Paths.cache, fileName || `SAHAAS_Share_${Date.now()}.pdf`);
      if (target.exists) target.delete();
      const bytes = await srcFile.bytes();
      target.create({ overwrite: true });
      target.write(bytes);
      shareUri = target.uri;
    }

    await Sharing.shareAsync(shareUri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Share Preliminary Incident Report PDF',
      UTI: 'com.adobe.pdf',
    });

    return { shared: true, uri: shareUri };
  } catch (err) {
    const msg = String(err?.message || '');
    if (/cancel/i.test(msg)) {
      return { shared: false, cancelled: true };
    }
    return {
      shared: false,
      error: `PDF sharing failed: ${msg || 'Unable to share file.'}`,
    };
  }
};
