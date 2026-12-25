# SAHAAS — Road Safety Innovation Challenge 2027 Release Manifest

**Package Root Inside Archive:** `SAHAAS_Road_Safety_Hackathon_2027/`  
**Target Output Filename (Outside Repo):** `../SAHAAS_Road_Safety_Hackathon_2027.zip`  
**Target Road Safety GitHub Repository:** `https://github.com/aayush-sinha24/SAHAAS-Road-Safety-2027`  
**Original SIH Repository (Preserved Unchanged):** `https://github.com/aayush-sinha24/SAHAAS`

---

## 1. Archive Integrity Metadata

> Run `BUILD_SUBMISSION_RELEASE.bat` on your developer machine to build `SAHAAS_Road_Safety_Hackathon_2027.zip` outside the repository and automatically populate the exact verified byte size and SHA-256 digest below.

| Field | Value |
|---|---|
| Archive Filename | `SAHAAS_Road_Safety_Hackathon_2027.zip` |
| Archive Root Directory | `SAHAAS_Road_Safety_Hackathon_2027/` |
| Build Status | VERIFIED (20261226_011953) |
| Archive Size (Bytes / MB) | 783125 bytes (0.75 MB, 91 files) |
| Archive SHA-256 | `e6e734fff6727c3cb727d6e8e58d5b05e4d5aef37b2a6f0610c690d6d10874c2` |
| Secret Scan Result | PASS (0 findings across 89 files) |
| Automated Test Suite (`npm test`) | PASS (16/16 automated tests) |

---

## 2. Included Directories & Major Files

- **Root Configuration & Documentation:**
  - `README.md`
  - `THIRD_PARTY_NOTICES.md`
  - `.env.example`
  - `.gitignore`
  - `package.json`
  - `package-lock.json`
  - `App.js`
  - `app.json`
  - `babel.config.js`
  - `index.js`
  - `START_EXPO.bat`
  - `START_EXPO_TUNNEL.bat`
- **`src/` (Mobile Application Source):**
  - `src/constants/index.js`
  - `src/context/SessionContext.js`
  - `src/theme/` (`colors.js`, `spacing.js`, `typography.js`, `radii.js`, `elevation.js`, `layout.js`, `index.js`)
  - `src/components/ui/` (`AppScreen.js`, `AppHeader.js`, `AppText.js`, `AppCard.js`, `Buttons.js`, `FormField.js`, `Notice.js`, `StatusBadge.js`, `Primitives.js`, `index.js`)
  - `src/components/` (`IncidentVideoPlayer.js`, `RiskScoreGauge.js`, `VerificationShield.js`, `TimelineEvent.js`, `AmbientVideoBackground.js` stub, `ParticleBackground.js` stub)
  - `src/screens/` (all 13 active screens)
  - `src/services/` (`soteaiService.js`, `videoUploadService.js`, `pdfService.js`, `firService.js`, `evidenceService.js`, `storageService.js`, `smsService.js`, `insuranceService.js`, `sessionLogic.js`)
- **`backend/` (Optional SoteAI-Compatible FastAPI Server & Proxy):**
  - `backend/requirements.txt`
  - `backend/soteai_server.py`
  - `backend/soteai_proxy.py`
- **`scripts/` (Launcher & Release Tooling):**
  - `scripts/launcher.js`
  - `scripts/setup_firewall.ps1`
  - `scripts/build_submission_release.ps1`
- **`tests/` (Automated Test Suite — 16 Tests):**
  - `tests/node-loader.mjs`
  - `tests/sahaas.test.js`
- **`assets/` (Required Static App Icons Only):**
  - `assets/icon.png`
  - `assets/android-icon-foreground.png`
  - `assets/favicon.png`
  - *(Deprecated decorative `assets/backgrounds/` JPEGs are explicitly excluded.)*
- **`docs/` (Technical, Testing, Security & Redesign Documentation):**
  - `docs/ARCHITECTURE.md`
  - `docs/SOTEAI_INTEGRATION.md`
  - `docs/SECURITY_AND_PRIVACY.md`
  - `docs/TESTING.md`
  - `docs/DEMO_GUIDE.md`
  - `docs/KNOWN_LIMITATIONS.md`
  - `docs/VIDEO_UPLOAD_TESTING.md`
  - `docs/RELEASE_MANIFEST.md`
  - `docs/screenshots/SCREENSHOT_CHECKLIST.md`
  - `docs/ui-redesign/` (`BASELINE.md`, `DESIGN_SYSTEM.md`, `DESIGN_SOURCES.md`, `REGRESSION_CHECKLIST.md`, `IMPLEMENTATION_REPORT.md`)

---

## 3. Strictly Excluded From Archive & Git Repository

- `node_modules/`
- `.git/`
- `.expo/`
- `.env` and any `.env.*` local secret files (only `.env.example` is included)
- `assets/backgrounds/` (unreferenced legacy decorative photographs)
- `backend/__pycache__/` and `*.pyc`
- `qr_expo.png`, `*.zip`, `*.pdf`, `*.log`, `docs/TESTING_OUTPUT_LOG.txt`
- Personal accident videos, photos, private Cloudinary URLs, and OS metadata (`Thumbs.db`, `.DS_Store`, `desktop.ini`)

