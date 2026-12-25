# SAHAAS — Technical Architecture

This document describes the **actual implemented architecture** of SAHAAS Road Safety Edition v3.0.0 based strictly on the current codebase (`App.js`, `src/`, and `backend/`). Proposed future institutional integrations are explicitly separated in Section 11.

---

## 1. End-to-End System Flow

Emergency calling (`112`, `100`, `108`, `101`) is exposed as a direct, immediate action from the Home screen and Emergency Coordination screen—documentation and assistive analysis never block calling emergency services.

```mermaid
flowchart TD
    User["Citizen (No Login) / Police Authority (Demo Login)"]
    App["SAHAAS Mobile App (Expo SDK 58 / React Native 0.88)"]
    Emerg["Immediate Emergency Action (tel: 112 / 100 / 108 / 101 & sms:)"]
    Session["SessionContext (Role & Badge Attribution)"]
    Capture["CaptureScreen (expo-camera 720p + expo-location GPS + Timestamp)"]
    Player["IncidentVideoPlayer (expo-video Full Playback)"]
    Cloud["Cloudinary Unsigned Video API (Optional — Local Video Preserved)"]
    Form["QuestionnaireScreen (4 Structured Fields)"]
    Analysis["AnalysisScreen -> soteaiService.js"]
    SoteServer["SoteAI-Compatible FastAPI Server / Proxy (Optional LAN Backend)"]
    Fallback["Deterministic Local Rule-Based Fallback"]
    Review["FIRScreen (Preliminary Incident Report / FIR Draft + Human Review)"]
    PDF["pdfService.js (2-Page A4 Print / Android SAF Save / Share / SHA-256)"]
    Integrity["evidenceService.js (Local SHA-256 Verification & Audit Trail)"]
    Storage["storageService.js (AsyncStorage Schema v2)"]

    User --> App
    App --> Emerg
    App --> Session
    Session --> Capture
    Capture --> Player
    Capture --> Cloud
    Capture --> Form
    Form --> Analysis
    Analysis -->|Configured & Reachable| SoteServer
    Analysis -->|Offline or Unconfigured| Fallback
    SoteServer --> Review
    Fallback --> Review
    Review --> PDF
    Review --> Integrity
    Review --> Emerg
    PDF --> Integrity
    Review --> Storage
    Integrity --> Storage
```

---

## 2. Application Entry & Navigation Graph

- **Entry Point:** `index.js` invokes `registerRootComponent(App)`.
- **Root Shell (`App.js`):** Wraps the tree in:
  1. `GestureHandlerRootView` (`react-native-gesture-handler`)
  2. `SafeAreaProvider` with `initialMetrics={initialWindowMetrics}` (`react-native-safe-area-context`)
  3. `AppErrorBoundary` (in-app display recovery fallback)
  4. `SessionProvider` (`src/context/SessionContext.js`)
  5. `NavigationContainer` + `@react-navigation/stack` (`createStackNavigator`)
- **Registered Routes (13 Active Screens):**
  - `RoleSelection` (`src/screens/RoleSelectionScreen.js`) — initial route
  - `PoliceLogin` (`src/screens/PoliceLoginScreen.js`)
  - `Home` (`src/screens/HomeScreen.js`) — role-aware Citizen Home & Police Home
  - `Capture` (`src/screens/CaptureScreen.js`) — permissions, camera capture, preview & upload
  - `Questionnaire` (`src/screens/QuestionnaireScreen.js`)
  - `Analysis` (`src/screens/AnalysisScreen.js`)
  - `FIR` (`src/screens/FIRScreen.js`)
  - `Dispatch` (`src/screens/DispatchScreen.js`)
  - `Call` (`src/screens/CallScreen.js`)
  - `Dashboard` (`src/screens/DashboardScreen.js`)
  - `EvidenceIntegrity` (`src/screens/EvidenceIntegrityScreen.js`)
  - `Timeline` (`src/screens/TimelineScreen.js`)
  - `InsuranceClaim` (`src/screens/InsuranceClaimScreen.js`)

---

## 3. Session Management & Role Attribution

- **Files:** `src/context/SessionContext.js`, `src/services/sessionLogic.js`, `src/constants/index.js`
- **State Model:** Persists sanitized session metadata under `@sahaas_session` (`role`, `badgeNumber`, `officerDisplayName`, `unit`, `sessionCreatedAt`, `isDemoSession`). Passwords are validated in memory only and **stripped** by `sanitizeSessionForStorage()` before storage.
- **Incident Attribution:** `buildIncidentAttribution(session, reportedAt)` attaches:
  - Police mode: `{ reportingMode: "police", officerBadgeNumber, officerDisplayName, isDemoAuthentication: true, reportedAt }`
  - Citizen mode: `{ reportingMode: "citizen", officerBadgeNumber: null, officerDisplayName: null, isDemoAuthentication: false, reportedAt }`
- Signing out clears the active session without modifying historical reports stored on-device.

---

## 4. Camera Capture, Playback, GPS & Cloudinary Pipeline

- **Capture (`src/screens/CaptureScreen.js`):**
  - Requests `expo-camera` and microphone permissions; allows `Continue without video` if denied or skipped.
  - Requests foreground location via `expo-location` with a 10 s timeout and reverse geocoding; records an honest unavailable state if denied/offline.
  - Records `10–30 s` 720p MP4 via `CameraView.recordAsync({ maxDuration: 30 })`, unmounts the camera during preview to free hardware decoders, verifies `file.exists && file.size > 0` via `inspectLocalVideoFile`, and extracts a frame thumbnail via `expo-video-thumbnails`.
- **Playback (`src/components/IncidentVideoPlayer.js`):**
  - Uses `expo-video` (`useVideoPlayer` + `VideoView`, `contentFit="contain"`, `allowsFullscreen`) on both `CaptureScreen` and `FIRScreen`.
  - Reports actual encoded duration, supports play/pause/restart/±5 s seek/scrubber, and pauses/releases listeners on unmount.
- **Cloud Upload (`src/services/videoUploadService.js`):**
  - Reads public config `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME` and `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET` from `.env`.
  - Uploads the original local video file to `https://api.cloudinary.com/v1_1/{cloud_name}/video/upload` via `XMLHttpRequest` multipart `FormData` with real progress events, 90 s timeout, concurrent duplicate-upload protection, deduplication by existing `secure_url`, cancellation, and retry.
  - Preserves the local video URI untouched on missing config, error, or cancellation.

---

## 5. SoteAI-Compatible Analysis & Fallback

- **Mobile Adapter (`src/services/soteaiService.js`):**
  - Maps the 4 questionnaire fields and GPS coordinates into the SoteAI v1 `EmergencyIntakeRequest` schema without fabricating unknown fields (`patient_age: null`, `consciousness_status: "UNKNOWN"` unless explicitly stated).
  - Calls `POST /api/v1/emergency/analyze` and `POST /api/v1/dispatch/recommend` (8 s timeout each) when `EXPO_PUBLIC_SOTEAI_URL` is configured.
  - Falls back to `runLocalRuleBasedFallback()` on missing URL, network error, timeout, HTTP error, or malformed JSON.
- **Optional Python Services (`backend/`):**
  - `backend/soteai_server.py`: Independent `scikit-learn` Random Forest priority classifier and demonstration ETA regressor trained on synthetic data.
  - `backend/soteai_proxy.py`: Server-side proxy that injects `SOTEAI_API_KEY` (`X-API-Key`) when connecting to a separately hosted SoteAI instance.

---

## 6. Report Assembly & 4-Stage PDF Pipeline

- **Assembly (`src/services/firService.js`):** Creates a normalized `SAH-YYYYMMDD-XXXXX` report object carrying role attribution, SoteAI/fallback fields, full video metadata, safe defaults, and initial status `PENDING POLICE REVIEW`.
- **PDF Service (`src/services/pdfService.js`):**
  1. **Generate (`generateIncidentPDF`):** Builds a strict 2-page A4 HTML document titled `PRELIMINARY INCIDENT REPORT / FIR DRAFT` (embedding video poster, clickable Cloudinary link, and `qrcode` SVG when uploaded, or an explicit `LOCAL VIDEO EVIDENCE — NOT CLOUD UPLOADED` block), prints via `expo-print`, and writes to Expo's scoped `Paths.cache`.
  2. **Hash:** Computes SHA-256 over PDF base64 bytes independently.
  3. **Save (`saveIncidentPDF`):** Opens Android SAF directory picker (`Directory.pickDirectoryAsync()`).
  4. **Share (`shareIncidentPDF`):** Validates file readability and triggers `expo-sharing`.

---

## 7. Local Evidence Integrity & Audit Trail

- **Service (`src/services/evidenceService.js`):**
  - Serializes canonical report metadata with sorted keys and hashes via `expo-crypto` (`SHA-256`).
  - Hashes local video files when accessible (capped at 25 MB to prevent mobile OOM) and stores generated PDF SHA-256 digests.
  - Verification (`verifyEvidenceIntegrity`, `verifyPDFFileIntegrity`) recalculates SHA-256 and returns `VERIFIED`, `MODIFIED`, or `UNAVAILABLE`.
  - Records chronological local audit events (`report_created`, `pdf_generated`, `pdf_saved`, `pdf_shared`, `officer_reviewed`, `emergency_call_initiated`, `upload_succeeded`) displayed in `TimelineScreen.js`.

---

## 8. Emergency Coordination & Insurance Drafts

- **Emergency Coordination (`DispatchScreen.js`, `CallScreen.js`, `src/services/smsService.js`):**
  - Confirms with the user before opening `Linking.openURL('tel:<number>')` for `112`, `100`, `108`, or `101`.
  - Opens prefilled native `sms:` drafts without claiming delivery.
  - Optional SoteAI demo ambulance approval (`POST /api/v1/dispatch/approve`) is explicitly labelled as synthetic demonstration mode.
- **Local Insurance Drafts (`InsuranceClaimScreen.js`, `src/services/insuranceService.js`):**
  - Verifies local SHA-256 integrity before saving a local demonstration draft; blocks creation if status is `MODIFIED`.

---

## 9. Local Persistence Schema (`src/services/storageService.js`)

All persistence uses `@react-native-async-storage/async-storage` (schema version `2` with backward-compatible normalizers):

| Storage Key | Purpose |
|---|---|
| `@sahaas_schema_version` | Schema version marker (`2`) |
| `@sahaas_session` | Sanitized active Police/Citizen session (no password) |
| `@saahas_x_fir_history` | Normalized incident report list (capped at 150 records) |
| `@saahas_x_evidence` | Local SHA-256 hashes, canonical packages, verification history |
| `@sahaas_audit_log` | Per-report chronological local event records |
| `@saahas_x_claims` | Local demonstration insurance claim drafts |

---

## 10. UI Presentation Layer (`src/theme/` & `src/components/ui/`)

All 13 screens consume centralized Field Operations tokens (`colors`, `spacing`, `typography`, `radii`, `elevation`, `layout`) and shared primitives (`AppScreen`, `AppHeader`, `AppText`, `AppCard`, `Buttons`, `FormField`, `Notice`, `StatusBadge`, `Primitives`). See `docs/ui-redesign/DESIGN_SYSTEM.md`.

---

## 11. Implemented vs. Proposed Future Integrations

| Capability | Current Status in This Repository | Proposed Future Production Scope |
|---|---|---|
| Police Login | Local demo credentials (`admin` / `1234`) | Official SSO / OAuth2 / CCTNS officer identity |
| Media Storage | Local device + optional unsigned Cloudinary | Private encrypted institutional vault + expiring signed URLs |
| AI Priority & ETA | Independent synthetic RF baseline + local rule fallback | Clinically validated regional models on authorized datasets |
| Emergency Dispatch | Native phone dialler (`tel:`) & SMS composer (`sms:`) | Authenticated ERSS-112 / 108 CAD integration |
| FIR / Crash Registry | Preliminary draft PDF (not an official FIR) | Authorized eDAR / iRAD / CCTNS API integration |
| Evidence Integrity | Local on-device AsyncStorage SHA-256 check | Server-side tamper-evident institutional WORM audit log |
