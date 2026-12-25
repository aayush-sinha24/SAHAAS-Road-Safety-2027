# SAHAAS
## Police-First AI-Assisted Road Accident Response and Evidence Management

A role-aware mobile incident intake and evidence-linked preliminary documentation companion.

- **Team:** TEAM_LOGIX
- **Competition:** Road Safety Innovation Challenge and Hackathon 2027 — IIT Madras
- **Selected Theme:** Emergency Care that Saves Crash Victims
- **Target Road Safety Repository:** `https://github.com/aayush-sinha24/SAHAAS-Road-Safety-2027`
- **Earlier Project-History Reference:** `https://github.com/aayush-sinha24/SAHAAS` *(preserved separately; see [Project Evolution](#project-evolution))*

---

## 1. Project Overview

**SAHAAS** (Road Safety Edition v3.0.0) is a React Native + Expo mobile prototype designed to help traffic police personnel and everyday citizens document road incidents rapidly, preserve geo-tagged video evidence, run assistive priority analysis with transparent offline fallback, generate structured preliminary incident report PDFs, verify local SHA-256 file integrity, and initiate official emergency helpline calls without unnecessary friction.

The application supports two entry paths within **one shared reporting workflow**:

- **Police Authority:** Demonstration badge authentication (`admin` / `1234`), officer-attributed incident records, officer review status transitions, and structured operational overview.
- **Citizen:** Direct zero-login entry so witnesses or road users can capture scene evidence immediately without creating an account, producing citizen-attributed preliminary records.

Both roles share the exact same camera capture, GPS/timestamp logging, 4-question structured intake, SoteAI-compatible assistive analysis, preliminary report / FIR draft generator, PDF export, local SHA-256 evidence integrity tools, and emergency dialler handoff.

---

## 2. The Road-Safety Problem

During the immediate aftermath of a road crash, bystanders and first responders frequently face fragmented tools and high cognitive load:

- Recording clear, timestamped, geo-tagged video evidence while staying safe and calm is difficult under stress.
- Communicating structured facts (injuries, number of people involved, vehicle registration, exact GPS coordinates) accurately to emergency helpline operators is error-prone.
- Turning raw scene details and video clips into organized preliminary documentation—while checking whether exported files or records changed afterward—remains manual and inconsistent.

---

## 3. Proposed Solution

SAHAAS consolidates scene capture, structured intake, assistive prioritization, preliminary report drafting, local SHA-256 integrity checking, and official emergency dialler handoff into a single, calm, light-first mobile interface (**SAHAAS — Field Operations**):

1. **Immediate Emergency Access:** Official Indian helplines (`112`, `100`, `108`, `101`) are accessible from the Home screen and Emergency Coordination screen with explicit confirmation before handing off to the phone's native dialler—documentation or AI analysis never blocks calling `112` or `108`.
2. **Role-Aware Shared Workflow:** Citizens enter immediately with zero login; Police Authority users enter via demonstration badge login so reports preserve accurate role and badge attribution.
3. **Resilient Media & Offline Operation:** Local 720p video recordings (`10–30 s`) remain preserved on-device even when offline or when Cloudinary is unconfigured; SoteAI analysis gracefully degrades to a clearly labelled deterministic rule-based fallback when the backend is unavailable.
4. **Honest Prototype Boundaries:** Preliminary documents explicitly state they are **not** officially registered FIRs, local SHA-256 hashes are explicitly described as device-level integrity checks (not blockchain), and simulated dispatch units are explicitly labelled as synthetic demonstration resources requiring human review.

---

## 4. What Makes SAHAAS Different

SAHAAS combines a no-login citizen reporting path and a demonstration-authenticated police entry path within one shared mobile workflow, producing role-attributed preliminary incident records that link structured scene information, media evidence and assistive analysis for human review.

---

## 5. Existing National Ecosystem Context

India already operates critical public road-safety and emergency platforms, including:

- **112 ERSS** (Emergency Response Support System) for unified emergency calling.
- **eDAR / iRAD** (Electronic Detailed Accident Report / Integrated Road Accident Database) for official multi-agency crash reporting, including GPS and scene media capture.
- **TMS 2.0** (Transaction Management System) and **PM RAHAT** / cashless trauma-care initiatives for hospital emergency coordination.

> **Prototype Boundary Disclosure:** SAHAAS is an independent hackathon prototype companion. It is **not** integrated with 112 ERSS CAD backends, eDAR/iRAD, CCTNS, TMS 2.0, PM RAHAT, or any government identity or hospital system, and has not been deployed or endorsed by IIT Madras, CoERS, or any police department.

---

## 6. Police Authority Workflow

1. On **Role Selection**, choose **Police authority**.
2. On **Police Login**, enter demonstration credentials (`admin` / `1234`, or tap **Fill demo credentials**). Passwords are validated locally and never stored in AsyncStorage.
3. **Police Home** displays `Police · Demo`, the active badge number, real on-device counts (`Reports`, `Pending review`, `Verified`), and **Sign out**.
4. Record a geo-tagged incident video (or continue without video), complete the 4-question intake, run SoteAI-compatible analysis, and open the **Preliminary Report**.
5. Every created report and exported PDF records `reportingMode: "police"`, `officerBadgeNumber`, `officerDisplayName`, and `Authentication: Demonstration Mode`.
6. Police sessions unlock **Mark as reviewed**, transitioning status from `PENDING POLICE REVIEW` to `REVIEWED` and recording a timestamped local audit event.
7. Tapping **Sign out** clears active police identity from memory and storage while preserving attribution on historical reports.

---

## 7. Citizen Workflow

1. On **Role Selection**, choose **Citizen** — **no login, badge number, or password is required**.
2. **Citizen Home** displays `Citizen`, a road-safety caution notice, a direct **Record incident** action, quick access to official helplines (`112`, `100`, `108`, `101`), and a **Switch role** control.
3. Complete the exact same Capture → Questionnaire → Analysis → Preliminary Report → PDF / Emergency Coordination workflow.
4. Every citizen report and PDF records `reportingMode: "citizen"` and `Officer Badge ID: Not applicable`.

---

## 8. Complete Incident Workflow

```text
Role Selection
  ├── Police Authority ──► Police Demo Login ──┐
  └── Citizen (No Login) ──────────────────────┴──► Home Screen (Emergency 112/100/108/101 always accessible)
                                                        │
                                                        ▼
                                                 Capture Screen (10–30 s Video + GPS + Timestamp)
                                                        │
                                                        ├──► Video Preview (Full expo-video Playback)
                                                        ├──► Optional Cloudinary Unsigned Upload (Local Video Always Preserved)
                                                        ▼
                                                 Incident Details Questionnaire (4 Structured Questions)
                                                        │
                                                        ▼
                                                 SoteAI-Compatible Analysis (ML Server or Transparent Local Fallback)
                                                        │
                                                        ▼
                                                 Preliminary Incident Report / FIR Draft (Human Review Required)
                                                        ├──► 2-Page A4 PDF (Download via Android SAF / Share / SHA-256 Hash)
                                                        ├──► Evidence Integrity (Local SHA-256 Record & PDF Verification)
                                                        ├──► Audit Timeline & Incident Dashboard
                                                        └──► Emergency Coordination (Native Phone Dialler & SMS Composer)
```

---

## 9. Feature List

- **Dual-Mode Role & Session Management:** Shared `SessionContext` with Police demo authentication (`admin` / `1234`), Citizen zero-login access, role-aware Home screen, role switching, logout, and immutable per-incident attribution.
- **Incident Video Capture & Full Playback:** `expo-camera` 720p recording (`10–30 s`), real foreground GPS + reverse geocoding, local thumbnail extraction (`expo-video-thumbnails`), and full-duration in-app playback via `expo-video` (`IncidentVideoPlayer`) with pause/resume, restart, ±5 s seek, interactive scrubber, and fullscreen.
- **Resilient Cloudinary Upload:** Unsigned multipart video upload with real `XMLHttpRequest` progress, timeout, cancellation, duplicate-upload protection, retry, and automatic local-video preservation when unconfigured or offline.
- **Structured 4-Question Intake:** Injury status, optional vehicle registration, people count stepper, and incident description with validation and captured metadata summary.
- **SoteAI-Compatible Decision Support:** FastAPI v1 schema adapter (`src/services/soteaiService.js`), independently authored local scikit-learn Random Forest baseline server (`backend/soteai_server.py`), server-side API-key proxy (`backend/soteai_proxy.py`), and transparent local rule-based fallback.
- **Preliminary Report & 2-Page A4 PDF Export:** Strict 2-page A4 print layout with mandatory non-FIR legal disclaimer, role attribution, SoteAI explanation, clickable Cloudinary video link + inline SVG QR code (or explicit `LOCAL VIDEO EVIDENCE — NOT CLOUD UPLOADED` notice), separate PDF generation, Android SAF folder save, native share sheet, and SHA-256 PDF hashing.
- **Local Evidence Integrity & Audit Timeline:** Independent SHA-256 verification of incident metadata packages, locally accessible videos (≤ 25 MB), and saved PDF files returning `VERIFIED`, `MODIFIED`, or `UNAVAILABLE`, plus chronological local audit trails.
- **Incident Dashboard & Local Insurance Drafts:** Pull-to-refresh local counts, `All` / `Police` / `Citizen` filtering, and local demonstration insurance claim drafts gated by SHA-256 integrity checks.
- **Honest Emergency Coordination:** Confirmation dialogs before handing off to `tel:112`, `tel:100`, `tel:108`, and `tel:101`, operator read-out reference screen (`CallScreen`), and prefilled native SMS composer (`sms:`).
- **Multilingual Support:** English, Hindi (`हिंदी`), Telugu (`తెలుగు`), and Gujarati (`ગુજરાતી`) key labels.
- **Field Operations UI System:** Clean, light-first institutional design system (`src/theme/` + `src/components/ui/`) with WCAG 2.1 AA/AAA verified contrast, zero decorative backgrounds, zero gradients, and outline Ionicons.

---

## 10. Application Screenshots

Clean screenshots from the redesigned **Field Operations** UI on a physical Android device were not captured inside this non-GUI workstation environment, so no synthetic or outdated SIH screenshots are included in `docs/screenshots/`.

To populate `docs/screenshots/` before final review without exposing private GPS coordinates, real plates, or demo passwords, follow the exact 13-screen capture guide in [docs/screenshots/SCREENSHOT_CHECKLIST.md](docs/screenshots/SCREENSHOT_CHECKLIST.md).

---

## 11. Technical Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the complete code-verified architecture, module dependency map, navigation graph, storage schema, and Mermaid system diagram.

---

## 12. Technology Stack

| Layer | Technologies (Verified from `package.json` & `backend/requirements.txt`) |
|---|---|
| Mobile Runtime | Expo SDK 58 (`expo@~58.1.2`), React Native `0.88.2`, React `19.3.0` |
| Navigation | `@react-navigation/native@^7.5.3`, `@react-navigation/stack@^7.12.3`, `react-native-gesture-handler@~3.3.0`, `react-native-safe-area-context@~5.11.1`, `react-native-screens@~4.31.0` |
| Camera & Video | `expo-camera@~58.0.14`, `expo-video@~58.0.14`, `expo-video-thumbnails@~58.0.3` |
| Location & Crypto | `expo-location@~58.0.24`, `expo-crypto@~58.0.9` |
| PDF, Files & Sharing | `expo-print@~58.0.9`, `expo-file-system@~58.0.17`, `expo-sharing@~58.0.24`, `expo-document-picker@~58.0.5`, `qrcode@^1.5.4` |
| Local Storage | `@react-native-async-storage/async-storage@2.2.0` (schema v2) |
| Icons & UI | `@expo/vector-icons@^15.0.3` (outline `Ionicons`), custom `src/theme/` & `src/components/ui/` |
| Optional AI Backend | Python 3.11+, FastAPI, Uvicorn, Pydantic, scikit-learn, NumPy, httpx, python-dotenv |
| Testing | Node.js built-in test runner (`node --import ./tests/node-loader.mjs --test tests/sahaas.test.js`) |

---

## 13. SoteAI-Compatible Architecture

SAHAAS replaces all prior Groq usage with a **SoteAI-compatible demonstration integration**:

- **Client Adapter:** `src/services/soteaiService.js` calls `/api/v1/emergency/analyze`, `/api/v1/dispatch/recommend`, and `/api/v1/dispatch/approve`.
- **Independent Local ML Baseline:** `backend/soteai_server.py` implements an independently authored `scikit-learn` `RandomForestClassifier` (priority) and `RandomForestRegressor` (demonstration ETA) trained on synthetic data—no source code or model weights are copied from `https://github.com/Aashish8989/SoteAI`.
- **Optional Upstream Proxy:** `backend/soteai_proxy.py` forwards requests to a separately hosted SoteAI instance while keeping `SOTEAI_API_KEY` strictly server-side.
- **Offline Fallback:** If `EXPO_PUBLIC_SOTEAI_URL` is blank or unreachable, SAHAAS runs a deterministic local rule-based fallback explicitly labelled `"SoteAI unavailable — using local rule-based fallback"`.

Full schema, synthetic-data disclosures, and safety boundaries are documented in [docs/SOTEAI_INTEGRATION.md](docs/SOTEAI_INTEGRATION.md).

---

## 14. Cloudinary Video Storage

- Implemented in `src/services/videoUploadService.js`.
- Uploads the original recorded local video file to `https://api.cloudinary.com/v1_1/{cloud_name}/video/upload` using an **unsigned** video preset (`EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME` and `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET`).
- Never requires or embeds a Cloudinary API secret in the mobile bundle.
- Validates HTTP status, `secure_url`, `public_id`, `resource_type === "video"`, `bytes`, `duration`, and `format`.
- If Cloudinary is unconfigured, offline, cancelled, or fails, the original local video remains preserved on-device and the reporting workflow continues without interruption.

---

## 15. Evidence Integrity

All legacy blockchain/Algorand/wallet code has been completely removed and replaced with an independent **Local Evidence Integrity Service** (`src/services/evidenceService.js` + `src/screens/EvidenceIntegrityScreen.js`):

- Computes SHA-256 digests of canonical incident metadata packages, locally accessible video files (≤ 25 MB safety cap), and generated PDFs.
- Recalculates hashes on demand and returns `VERIFIED`, `MODIFIED`, or `UNAVAILABLE`.
- **Explicit Limitation:** SHA-256 hash comparison supports detection of changes after the reference hash was generated. It does not independently prove the authenticity of the original recording or legal admissibility.

---

## 16. PDF Generation

Implemented in `src/services/pdfService.js` as four independent stages so a sharing or saving cancellation never masks PDF creation:

1. **Generate (`generateIncidentPDF`):** Renders a strict 2-page A4 `PRELIMINARY INCIDENT REPORT / FIR DRAFT` via `expo-print` into Expo's scoped cache directory.
2. **Hash:** Computes a local SHA-256 hash of the PDF bytes and stores it against the incident's evidence record.
3. **Save (`saveIncidentPDF`):** Uses Android Storage Access Framework (`Directory.pickDirectoryAsync()`) so the user chooses the save folder.
4. **Share (`shareIncidentPDF`):** Verifies file readability and opens Android/iOS native sharing via `expo-sharing`.

When Cloudinary upload succeeds, Page 2 includes a video frame poster, metadata, clickable **Open Original Video Evidence** link, and inline SVG QR code. When unconfigured or local-only, Page 2 clearly displays `LOCAL VIDEO EVIDENCE — NOT CLOUD UPLOADED`.

---

## 17. Emergency Coordination

- Uses official Indian emergency numbers (`112`, `100`, `108`, `101`) defined centrally in `src/constants/index.js`.
- Requires user confirmation before opening `tel:<number>`.
- Provides a prefilled native SMS draft (`sms:`) via `src/services/smsService.js` without ever claiming automated SMS delivery.
- Displays an operator read-out summary (`CallScreen.js`) with reference number, incident type, address, GPS coordinates, injury status, and vehicle number.
- Never fabricates ambulance dispatch confirmations or live ETAs.

---

## 18. Data Storage

- Persisted locally via `@react-native-async-storage/async-storage` (`src/services/storageService.js`) with schema version `2` and backward-compatible normalization for historical records.
- Stores incident reports, local evidence integrity records, local audit trails, local demonstration insurance drafts, and sanitized session metadata (passwords are **never** stored).
- No remote database is connected in this prototype.

---

## 19. Project Structure

```text
SAHAAS_Road_Safety_Hackathon_2027/
├── App.js                         # Root stack navigator, SafeAreaProvider, AppErrorBoundary
├── index.js                       # Expo registerRootComponent entry
├── app.json                       # Expo SDK 58 app configuration & permissions
├── babel.config.js                # Babel preset for Expo
├── package.json                   # Runtime dependencies & test/start scripts
├── package-lock.json              # Locked npm dependency graph
├── .env.example                   # Placeholder environment configuration template
├── .gitignore                     # Excludes .env, node_modules, .expo, zips, logs
├── README.md                      # Main project documentation
├── THIRD_PARTY_NOTICES.md         # Third-party libraries & SoteAI provenance disclosure
├── START_EXPO.bat                 # Windows LAN launcher (SoteAI + Expo Metro + CMD QR)
├── START_EXPO_TUNNEL.bat          # Windows Tunnel launcher (works on 5G / isolated Wi-Fi)
├── assets/                        # App icons & favicon
├── backend/
│   ├── requirements.txt           # Python FastAPI / scikit-learn dependencies
│   ├── soteai_server.py           # Independent SoteAI-compatible RF baseline server
│   └── soteai_proxy.py            # Optional server-side X-API-Key proxy for external SoteAI
├── scripts/
│   ├── launcher.js                # Node.js orchestrator for SoteAI + Metro + QR + pre-warm
│   ├── setup_firewall.ps1         # Optional Windows Defender inbound rule helper
│   └── build_submission_release.ps1 # Reproducible ZIP & new-repo release builder
├── src/
│   ├── constants/index.js         # Env config, helplines, demo credentials, languages
│   ├── context/SessionContext.js  # Shared Police/Citizen role & attribution context
│   ├── theme/                     # Field Operations colour, spacing, typography, radii, layout
│   ├── components/
│   │   ├── ui/                    # AppScreen, AppHeader, AppText, AppCard, Buttons, FormField, Notice, StatusBadge, Primitives
│   │   ├── IncidentVideoPlayer.js # Full-duration expo-video evidence player
│   │   ├── RiskScoreGauge.js      # Local metadata completeness checklist
│   │   ├── VerificationShield.js  # Local SHA-256 verification status card
│   │   └── TimelineEvent.js       # Static audit trail timeline item
│   ├── screens/                   # 13 active screens (RoleSelection -> PoliceLogin -> Home -> Capture -> Questionnaire -> Analysis -> FIR -> Dispatch -> Call -> EvidenceIntegrity -> Timeline -> Dashboard -> InsuranceClaim)
│   └── services/                  # soteaiService, videoUploadService, pdfService, firService, evidenceService, storageService, smsService, insuranceService, sessionLogic
├── tests/
│   ├── node-loader.mjs            # ESM test loader for RN/Expo module stubs
│   └── sahaas.test.js             # 16 automated unit & static-regression tests
└── docs/
    ├── ARCHITECTURE.md
    ├── SOTEAI_INTEGRATION.md
    ├── SECURITY_AND_PRIVACY.md
    ├── TESTING.md
    ├── DEMO_GUIDE.md
    ├── KNOWN_LIMITATIONS.md
    ├── VIDEO_UPLOAD_TESTING.md
    ├── RELEASE_MANIFEST.md
    ├── screenshots/SCREENSHOT_CHECKLIST.md
    └── ui-redesign/               # Baseline, Design System, Design Sources, Checklist, Report
```

---

## 20. Prerequisites

- **Node.js:** v20 LTS or v22+ (with `npm`)
- **Expo Go (Android):** Installed on a physical Android phone matching **Expo SDK 58**
- **Python (Optional — for SoteAI ML server/proxy):** Python 3.11+ with `pip`
- **Network:** Phone and computer on the same Wi-Fi/hotspot for LAN mode (or internet access for `--tunnel` mode)

---

## 21. Installation

```bash
# 1. Clone the Road Safety Hackathon repository (or extract the submission ZIP)
git clone https://github.com/aayush-sinha24/SAHAAS-Road-Safety-2027.git
cd SAHAAS-Road-Safety-2027

# 2. Install locked JavaScript dependencies
npm ci
# (Or `npm install` if modifying dependencies)

# 3. Optional: install Python dependencies for the local SoteAI-compatible ML server
pip install -r backend/requirements.txt
```

---

## 22. Environment Configuration

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Edit `.env` (never commit `.env`):

```env
# Optional: Cloudinary unsigned video upload (leave blank for local-only video)
EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME=your_cloud_name
EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET=your_unsigned_upload_preset

# Optional: SoteAI backend URL using your computer's LAN IP (NEVER localhost on a phone)
# Example: http://192.168.1.50:8000
# Leave blank to use the built-in local rule-based fallback
EXPO_PUBLIC_SOTEAI_URL=
```

---

## 23. Running the Mobile Application

### Option A — Standard Expo CLI (Cross-Platform)

```bash
# Run automated tests first
npm test

# Start Metro bundler over LAN (use your PC's Wi-Fi/Hotspot LAN IP)
npx expo start --lan --clear

# Or use Tunnel mode if on college/corporate Wi-Fi with AP isolation or 5G
npx expo start --tunnel --clear
```

### Option B — Windows One-Click Launchers

- **Same Wi-Fi / Hotspot:** Double-click `START_EXPO.bat` (auto-detects active LAN IP, updates `EXPO_PUBLIC_SOTEAI_URL` in `.env`, starts `backend/soteai_server.py` on port `8000`, starts Expo Metro on port `8081`, pre-warms the Android bundle, and displays a CMD QR code).
- **Isolated Wi-Fi / 5G Phone:** Double-click `START_EXPO_TUNNEL.bat`.

---

## 24. Running the Backend / Proxy (Optional)

- **Built-in SoteAI-compatible synthetic RF baseline server (recommended for quick demo):**
  ```bash
  uvicorn backend.soteai_server:app --host 0.0.0.0 --port 8000
  ```
  Verify health at `http://<YOUR_LAN_IP>:8000/api/v1/health`.
- **Connecting to a separate upstream SoteAI server (server-side API key proxy):**
  Set `SOTEAI_UPSTREAM_URL` and `SOTEAI_API_KEY` in `.env` and run:
  ```bash
  uvicorn backend.soteai_proxy:app --host 0.0.0.0 --port 8000
  ```
- Without any backend running, SAHAAS continues working end-to-end using its transparent local rule-based fallback.

---

## 25. Android Testing

1. Open **Expo Go (SDK 58)** on your Android phone and scan the Metro QR code.
2. Grant **Camera**, **Microphone**, and **Foreground Location** permissions when prompted on the Capture screen (or test the graceful permission-denied / continue-without-video fallback).
3. Test both **Police authority** and **Citizen** paths using non-sensitive demonstration scenes only.
4. See [docs/TESTING.md](docs/TESTING.md) for the complete verification matrix and exact commands.

---

## 26. Demo Login Credentials

> **INSECURE DEMONSTRATION-ONLY CREDENTIALS — LOCAL PROTOTYPE ACCESS ONLY**
>
> - **Badge Number / Username:** `admin`
> - **Password:** `1234`
>
> These credentials exist solely for hackathon evaluator convenience. They are not connected to any real police or government identity directory, and passwords are never written to device storage.

---

## 27. Demo Workflow

Follow the complete 12-step evaluator walkthrough in [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md).

---

## 28. Current Limitations

A complete, honest disclosure of prototype boundaries (demo auth, synthetic SoteAI training data, no automatic FIR registration, no real CAD/112 dispatch, local SHA-256 scope, Cloudinary unsigned public-link caveats, Expo SDK 58 alignment, and pending physical-device checks) is maintained in [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md).

---

## 29. Security and Privacy

See [docs/SECURITY_AND_PRIVACY.md](docs/SECURITY_AND_PRIVACY.md) for full threat disclosures, accident-footage sensitivity guidance, Cloudinary public-link risks, local hash boundaries, and production security prerequisites.

---

## 30. Third-Party Attribution

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for full package licenses and the SoteAI technical reference disclosure.

---

## 31. Future Scope

- Approved government identity integration (OAuth2 / OIDC / CCTNS officer verification) replacing demonstration login.
- Encrypted, private institutional media storage with role-based access control, expiring signed URLs, retention policies, and server-side audit logging.
- Authorized read/write integration pathways with 112 ERSS, eDAR/iRAD, and EMS dispatch workflows subject to formal governance and security review.
- Clinically and operationally validated Indian road-trauma triage models trained on properly licensed, real-world regional datasets.

---

## 32. Project Evolution

SAHAAS originated as an earlier incident-response prototype and has evolved into a dual-mode citizen/police road-safety application for the **Road Safety Innovation Challenge 2027**.

- **Earlier Project-History Repository (Preserved Unchanged):** `https://github.com/aayush-sinha24/SAHAAS`
- **Road Safety Innovation Challenge 2027 Repository:** `https://github.com/aayush-sinha24/SAHAAS-Road-Safety-2027`

Key upgrades in the 2027 Road Safety Edition include complete removal of legacy blockchain/Groq components, introduction of dual Police/Citizen role attribution over a single shared workflow, SoteAI-compatible FastAPI decision support with honest offline fallback, full in-app `expo-video` playback and Cloudinary upload repair, strict 2-page A4 PDF export with Android SAF save/share, independent local SHA-256 Evidence Integrity, honest dialler/SMS emergency coordination, and the **Field Operations** light-first UI redesign.

---

## 33. Team & Competition Information

- **Team Name:** TEAM_LOGIX
- **Event:** Road Safety Innovation Challenge and Hackathon 2027 — IIT Madras
- **Theme:** Emergency Care that Saves Crash Victims
