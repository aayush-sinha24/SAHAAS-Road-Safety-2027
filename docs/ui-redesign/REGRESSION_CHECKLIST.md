# SAHAAS — Field Operations Regression Verification Checklist

**Audit Date:** 2026-12-25  
**Important Honesty Notice:** Automated test commands (`npm test`, `npx expo-doctor`), Metro bundling, and physical Android device walkthroughs should be executed locally on the target workstation and physical Android device. Items below distinguish **Static Code Audit Verified** from **Pending Local / Physical Device Execution**.

---

## A. Automated & Host Diagnostics (Run Locally Inside Project Root)

Run inside the project root directory:

- [ ] `npm test` — Execute all 16 automated unit & static-guard tests in `tests/sahaas.test.js` (including the new Field Operations UI static guard).
- [ ] `npx expo-doctor` — Verify Expo SDK 58 dependency and config health.
- [ ] `START_EXPO.bat` — Verify SoteAI FastAPI backend + Expo Metro startup, Android manifest check, Hermes bundle pre-warm, and QR rendering.

---

## B. Role Selection, Auth & Session Attribution

| Feature | Static Code Audit | Device Test |
|---|---|---|
| Role selection screen displays `Police authority` and `Citizen` options cleanly | Verified (`RoleSelectionScreen.js`) | [ ] Pending device check |
| Police mode opens `PoliceLogin` with Badge number, Password, visibility toggle, validation, loading state, and `Fill demo credentials` (`admin` / `1234`) | Verified (`PoliceLoginScreen.js`) | [ ] Pending device check |
| Incorrect Police credentials show error without crashing | Verified (`PoliceLoginScreen.js`, `sessionLogic.js`) | [ ] Pending device check |
| Citizen mode skips login and opens `Home` directly | Verified (`RoleSelectionScreen.js`) | [ ] Pending device check |
| Police Home shows `Police · Demo`, badge ID, real stored counts, and `Sign out` | Verified (`HomeScreen.js`) | [ ] Pending device check |
| Citizen Home shows `Citizen`, safety notice, and `Switch role` | Verified (`HomeScreen.js`) | [ ] Pending device check |
| Logging out clears Police session and returns cleanly to `RoleSelection` | Verified (`HomeScreen.js`, `SessionContext.js`) | [ ] Pending device check |
| Historical incidents retain original attribution after switching roles | Verified (`storageService.js`, `firService.js`) | [ ] Pending device check |

---

## C. Camera Capture, Evidence Playback & Cloudinary Upload

| Feature | Static Code Audit | Device Test |
|---|---|---|
| Camera & microphone permission request and fallback `Continue without video` | Verified (`CaptureScreen.js`) | [ ] Pending device check |
| Live 720p video recording (`10–30 s`), real GPS acquisition, clean `#101418` viewport without decorative brackets | Verified (`CaptureScreen.js`) | [ ] Pending device check |
| Full recorded video playback via `IncidentVideoPlayer` (`expo-video`), play/pause/seek/restart, real duration & position | Verified (`IncidentVideoPlayer.js`, `CaptureScreen.js`) | [ ] Pending device check |
| Re-record resets state safely without crashing | Verified (`CaptureScreen.js`) | [ ] Pending device check |
| Cloudinary upload progress, cancel, retry, and unconfigured local preservation | Verified (`CaptureScreen.js`, `videoUploadService.js`) | [ ] Pending device check |
| Local video preserved when offline or when Cloudinary fails | Verified (`CaptureScreen.js`, `videoUploadService.js`) | [ ] Pending device check |

---

## D. Questionnaire & SoteAI Analysis

| Feature | Static Code Audit | Device Test |
|---|---|---|
| All 4 incident questions preserved (`injured`, `vehicleNumber`, `peopleCount`, `description`) with keyboard avoidance | Verified (`QuestionnaireScreen.js`) | [ ] Pending device check |
| Required validation disables `Analyse incident` until injury + description (>5 chars) are entered | Verified (`QuestionnaireScreen.js`) | [ ] Pending device check |
| `AnalysisScreen` executes real 5-step pipeline with `analyzeIncidentWithSoteAI`, `generateFIR`, and `createEvidenceIntegrityRecord` | Verified (`AnalysisScreen.js`) | [ ] Pending device check |
| Honest `SoteAI analysis` vs `Local analysis` (rule-based fallback) disclosure and error retry | Verified (`AnalysisScreen.js`, `soteaiService.js`) | [ ] Pending device check |

---

## E. Preliminary Report, PDF Export & Emergency Coordination

| Feature | Static Code Audit | Device Test |
|---|---|---|
| Preliminary report displays legal disclaimer, priority, review status, role attribution, summary, SoteAI explanation, and optional suggested legal references | Verified (`FIRScreen.js`) | [ ] Pending device check |
| Police mode shows `Mark as reviewed` action; Citizen mode hides it | Verified (`FIRScreen.js`) | [ ] Pending device check |
| Built-in `IncidentVideoPlayer`, `Open original video` (when uploaded), and `Upload video to Cloudinary` (when local-only) | Verified (`FIRScreen.js`) | [ ] Pending device check |
| Separate `Download report` (SAF save) and `Share report` (Expo Sharing) actions with independent error/status notices | Verified (`FIRScreen.js`, `pdfService.js`) | [ ] Pending device check |
| Emergency coordination confirms before opening native dialler (`112`, `100`, `108`, `101`) and logs audit event | Verified (`DispatchScreen.js`) | [ ] Pending device check |
| Optional SoteAI synthetic dispatch card labeled `Demo resources` with `Approve recommendation in demo` | Verified (`DispatchScreen.js`) | [ ] Pending device check |
| Prefilled SMS composer opens without claiming automated SMS delivery | Verified (`DispatchScreen.js`, `CallScreen.js`, `smsService.js`) | [ ] Pending device check |
| Call coordination summary shows operator read-out sheet and `Open dialler again` | Verified (`CallScreen.js`) | [ ] Pending device check |

---

## F. Evidence Integrity, Timeline, Dashboard & Insurance Drafts

| Feature | Static Code Audit | Device Test |
|---|---|---|
| `EvidenceIntegrityScreen` supports both `Incident record` and `PDF file` SHA-256 verification with `VERIFIED` / `MODIFIED` / `UNAVAILABLE` states and selectable hashes | Verified (`EvidenceIntegrityScreen.js`) | [ ] Pending device check |
| `TimelineScreen` switches between saved reports, renders vertical audit timeline and integrity metadata | Verified (`TimelineScreen.js`, `TimelineEvent.js`) | [ ] Pending device check |
| `DashboardScreen` displays real local counts, pull-to-refresh, `All`/`Police`/`Citizen` filter, and opens `FIR` / `Timeline` | Verified (`DashboardScreen.js`) | [ ] Pending device check |
| `InsuranceClaimScreen` uses `provider.code` (zero emojis), runs local SHA-256 verification before saving demo drafts, and blocks modified records | Verified (`InsuranceClaimScreen.js`, `constants/index.js`) | [ ] Pending device check |

---

## G. Visual & Accessibility Checks (Android Expo Go)

- [ ] Zero decorative photos, videos, gradients, particles, or glowing orbs visible on any of the 13 screens.
- [ ] All text readable outdoors with Android system font size set to Default and Large (`130%`).
- [ ] Android back gesture, software navigation bar, and status bar (`dark-content`) align cleanly without clipping or overlap on every screen.
- [ ] Keyboard remains clear of inputs and primary submit actions on `PoliceLogin`, `Questionnaire`, and `InsuranceClaim`.
- [ ] Multilingual labels (`English`, `हिंदी`, `తెలుగు`, `ગુજરાતી`) render cleanly without glyph clipping.
