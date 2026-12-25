# SAHAAS — UI Redesign Baseline Audit

**Recorded:** 2026-12-25  
**Target Redesign Direction:** SAHAAS — Field Operations (light-first, institutional, high-legibility public-safety mobile product)  
**Project Root:** `<project-root>`

---

## 1. Existing Runtime & Package Baseline

| Component | Version / Value |
|---|---|
| Application Name | `Sahaas` (`incident`) v`3.0.0` (`package.json` `1.0.0`) |
| Entry Point | `index.js` -> `App.js` (`registerRootComponent`) |
| Expo SDK | `expo@~58.1.2` |
| React Native | `react-native@0.88.2` |
| React | `react@19.3.0` |
| Navigation | `@react-navigation/native@^7.5.3`, `@react-navigation/stack@^7.12.3` |
| Icons | `@expo/vector-icons@^15.0.3` (`Ionicons`, mixed `MaterialCommunityIcons` & `FontAwesome5`) |
| Safe Area | `react-native-safe-area-context@~5.11.1` |
| Fonts | `expo-font@~58.0.12` (installed, previously unused) |
| Functional Media | `expo-camera@~58.0.14`, `expo-video@~58.0.14`, `expo-video-thumbnails@~58.0.3`, `expo-location@~58.0.24`, `expo-print@~58.0.9`, `expo-sharing@~58.0.24`, `expo-file-system@~58.0.17`, `expo-document-picker@~58.0.5`, `expo-crypto@~58.0.9` |
| Storage | `@react-native-async-storage/async-storage@2.2.0` |
| QR Generation | `qrcode@^1.5.4` |
| Decorative Gradients | `expo-linear-gradient@~58.0.4` (previously used across buttons, banners, and scrims) |

## 2. Version Control & Backup Status

- **Shell Environment Note:** The automated tool shell was bound to a prior path before workspace relocation; therefore `git` / `npm` checks are run via the local verification checklist on the developer workstation.
- **Preservation Actions:**
  - Zero files in `src/services/`, `src/context/`, `backend/`, `.env`, or `scripts/` have their functional contracts altered.
  - Existing `.env` file contents are left completely untouched.
  - Pre-redesign backup copies of the previous UI configuration and prior snapshot remain preserved outside the active source tree (see `IMPLEMENTATION_REPORT.md` for rollback instructions).

## 3. Active Navigation Stack & Screens (13 Screens)

1. `RoleSelection` -> `src/screens/RoleSelectionScreen.js`
2. `PoliceLogin` -> `src/screens/PoliceLoginScreen.js`
3. `Home` -> `src/screens/HomeScreen.js` (serves both Police Authority and Normal Citizen modes via `SessionContext`)
4. `Capture` -> `src/screens/CaptureScreen.js` (camera permissions, live recording, recorded video preview, Cloudinary upload)
5. `Questionnaire` -> `src/screens/QuestionnaireScreen.js`
6. `Analysis` -> `src/screens/AnalysisScreen.js`
7. `FIR` -> `src/screens/FIRScreen.js`
8. `Dispatch` -> `src/screens/DispatchScreen.js`
9. `Call` -> `src/screens/CallScreen.js`
10. `Dashboard` -> `src/screens/DashboardScreen.js`
11. `EvidenceIntegrity` -> `src/screens/EvidenceIntegrityScreen.js`
12. `InsuranceClaim` -> `src/screens/InsuranceClaimScreen.js`
13. `Timeline` -> `src/screens/TimelineScreen.js`

## 4. Services Consumed by UI (Preserved Intact)

- `src/context/SessionContext.js` + `src/services/sessionLogic.js` (demo Police auth `admin`/`1234`, Citizen zero-login, attribution)
- `src/services/videoUploadService.js` (Cloudinary unsigned video upload + real XHR progress + local video preservation)
- `src/services/soteaiService.js` (SoteAI `/api/v1/emergency/analyze`, `/api/v1/dispatch/recommend`, `/api/v1/dispatch/approve`, plus transparent local rule-based fallback)
- `src/services/firService.js` (structured preliminary report assembly)
- `src/services/pdfService.js` (strict 2-page A4 PDF generation, Android SAF save, scoped-cache share, clickable video link, SVG QR)
- `src/services/evidenceService.js` (local SHA-256 package/video/PDF hashing + verification + local audit log)
- `src/services/storageService.js` (versioned AsyncStorage persistence + legacy migration)
- `src/services/smsService.js` (prefilled native SMS composer handoff)
- `src/services/insuranceService.js` (local demo insurance claim draft builder with integrity verification gate)

## 5. Pre-Redesign Visual Issues Identified

1. **Decorative Backgrounds:** `AmbientVideoBackground.js` loaded 5 bundled full-screen photographs (`assets/backgrounds/*.jpg`, ~2.4 MB) behind gradient scrims on every screen; `ParticleBackground.js` remained in `src/components/` with animated floating blobs/sparkles.
2. **Typography & Microcopy:** Heavy `800`/`900` weights, widespread ALL-CAPS labels (`POLICE AUTHORITY — DEMO MODE`, `CAPTURE INCIDENT`, `PRELIMINARY REPORT READY`), inconsistent font sizes (`9.5`, `11.5`, `13.5`, `16.5`, `17.5`), artificial letter spacing, and dramatic/marketing wording.
3. **Decorative UI Patterns:** Pulsing capture orb rings, scrolling red emergency ticker, animated rotating/scanning AI brain orb on `AnalysisScreen`, gradient buttons across every screen, oversized score gauge circle (`RiskScoreGauge`), bouncing verification shield (`VerificationShield`), emoji logos on insurance providers, and decorative license-plate chrome on vehicle number input.
4. **Inconsistent Iconography:** Three different icon families mixed arbitrarily (`Ionicons`, `MaterialCommunityIcons`, `FontAwesome5`), frequently wrapped inside oversized colored circles.
5. **No Consolidated Theme or UI Component Layer:** Colors, radii, spacing, and button/card/header styles were duplicated inline across all 13 screens.

## 6. Baseline Tests & Limitations

- **Test Command:** `npm test` (`node --import ./tests/node-loader.mjs --test tests/sahaas.test.js`) — 15 automated unit tests covering session/auth, FIR generation, storage migration, SoteAI mapping/parsing/fallback, Cloudinary parsing/upload lifecycle, PDF video metadata/QR/local-only behavior, SHA-256 verification, SMS composer, and static regression guards.
- **Note:** Automated test execution and `npx expo-doctor` should be verified locally by running `npm test` and `npx expo-doctor` inside the project root directory.
