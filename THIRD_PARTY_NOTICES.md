# Third-Party Notices and Attribution

SAHAAS — Road Safety Edition builds upon open-source mobile, backend, and utility packages. This document records the third-party software components, external service integrations, and technical references used by the project, along with their verified licenses and provenance boundaries.

> **Repository License Notice:** No project-wide open-source license has been added automatically to this repository. All rights in original SAHAAS source files remain with the project authors (**TEAM_LOGIX**) unless explicitly granted by the repository owner.

---

## 1. Core Mobile Framework & Navigation

| Package | Installed Version | License | Source / Publisher |
|---|---|---|---|
| `expo` | `~58.1.2` | MIT | Expo (`https://github.com/expo/expo`) |
| `react` | `19.3.0` | MIT | Meta Platforms, Inc. (`https://github.com/facebook/react`) |
| `react-native` | `0.88.2` | MIT | Meta Platforms, Inc. (`https://github.com/facebook/react-native`) |
| `@react-navigation/native` | `^7.5.3` | MIT | React Navigation (`https://github.com/react-navigation/react-navigation`) |
| `@react-navigation/stack` | `^7.12.3` | MIT | React Navigation (`https://github.com/react-navigation/react-navigation`) |
| `react-native-gesture-handler` | `~3.3.0` | MIT | Software Mansion (`https://github.com/software-mansion/react-native-gesture-handler`) |
| `react-native-safe-area-context` | `~5.11.1` | MIT | AppAndFlow (`https://github.com/AppAndFlow/react-native-safe-area-context`) |
| `react-native-screens` | `~4.31.0` | MIT | Software Mansion (`https://github.com/software-mansion/react-native-screens`) |
| `@react-native-async-storage/async-storage` | `2.2.0` | MIT | React Native Community (`https://github.com/react-native-async-storage/async-storage`) |

## 2. Camera, Video, Location, PDF, Storage & Utility Packages

| Package | Installed Version | License | Purpose |
|---|---|---|---|
| `expo-camera` | `~58.0.14` | MIT | Live incident video capture and camera/microphone permissions |
| `expo-video` | `~58.0.14` | MIT | Full-duration in-app incident video evidence playback |
| `expo-video-thumbnails` | `~58.0.3` | MIT | Local keyframe extraction for evidence previews and reports |
| `expo-location` | `~58.0.24` | MIT | Foreground GPS coordinate capture and reverse geocoding |
| `expo-crypto` | `~58.0.9` | MIT | Local SHA-256 digest generation for metadata, video, and PDFs |
| `expo-print` | `~58.0.9` | MIT | HTML-to-PDF rendering for preliminary incident report drafts |
| `expo-sharing` | `~58.0.24` | MIT | Native Android/iOS share sheet handoff for generated PDFs |
| `expo-file-system` | `~58.0.17` | MIT | Scoped cache storage, file inspection, and Android SAF folder save |
| `expo-document-picker` | `~58.0.5` | MIT | User PDF selection for local SHA-256 file integrity checks |
| `expo-image-manipulator` | `~58.0.16` | MIT | Image processing support for evidence thumbnails |
| `expo-media-library` | `~58.0.15` | MIT | Media utility dependency |
| `expo-sensors` | `~58.0.5` | MIT | Device sensor dependency |
| `expo-status-bar` | `~58.0.6` | MIT | Status bar presentation control |
| `expo-font` | `~58.0.12` | MIT | Runtime font-loading support |
| `expo-linear-gradient` | `~58.0.4` | MIT | Legacy dependency retained in `package.json`; unused in Field Operations UI |
| `react-native-svg` | `15.16.0` | MIT | SVG rendering support |
| `qrcode` | `^1.5.4` | MIT | Inline SVG QR code generation for cloud video links in PDFs and CLI launcher QR codes (`https://github.com/soldair/node-qrcode`) |

## 3. Icons & Typography

- **Ionicons (`@expo/vector-icons@^15.0.3`):** MIT License (`https://github.com/ionic-team/ionicons`). SAHAAS uses outline Ionicons consistently across all screens.
- **Typography:** Currently uses native OS sans-serif fonts (Android **Roboto** / iOS **SF Pro**) and OS monospace for technical hashes and reference identifiers, requiring no bundled third-party font binaries. Optional Inter upgrade instructions reference **Inter** (`https://github.com/rsms/inter`, SIL Open Font License 1.1) in `docs/ui-redesign/DESIGN_SOURCES.md`.

## 4. Optional Python Decision-Support Server & Proxy Dependencies (`backend/requirements.txt`)

| Package | Version Constraint | License | Purpose |
|---|---|---|---|
| `fastapi` | `>=0.111.0` | MIT | HTTP API framework for the SoteAI-compatible baseline server and proxy |
| `uvicorn` | `>=0.29.0` | BSD-3-Clause | ASGI server |
| `httpx` | `>=0.27.0` | BSD-3-Clause | Async HTTP client in `backend/soteai_proxy.py` |
| `python-dotenv` | `>=1.0.0` | BSD-3-Clause | Server-side `.env` loader |
| `scikit-learn` | `>=1.5.0` | BSD-3-Clause | Independent synthetic Random Forest classifier/regressor in `backend/soteai_server.py` |
| `numpy` | `>=1.26.0` | BSD-3-Clause | Numerical array operations for feature encoding |

## 5. External Cloud Service Integration

- **Cloudinary Video Upload API:** Optional unsigned video upload via `https://api.cloudinary.com/v1_1/{cloud_name}/video/upload` (`src/services/videoUploadService.js`). Requires a user-supplied Cloudinary account and unsigned upload preset configured via `.env`. Governed by Cloudinary's Terms of Service. No Cloudinary API secret is stored in or required by the mobile application.

## 6. SoteAI Technical Reference & Provenance Disclosure

- **Referenced Project:** SoteAI (`https://github.com/Aashish8989/SoteAI`)
- **Attribution & Scope:** SAHAAS credits SoteAI's public FastAPI v1 endpoint documentation (`/api/v1/health`, `/api/v1/ready`, `/api/v1/emergency/analyze`, `/api/v1/dispatch/recommend`, `/api/v1/dispatch/approve`, `/api/v1/eta/predict`) as a technical architectural reference.
- **Licensing & Independence Disclosure:** During inspection of the upstream SoteAI repository root, **no open-source `LICENSE` file was exposed**. Accordingly:
  - **No source code, dataset files, or trained model weights from `Aashish8989/SoteAI` are copied or redistributed in this repository.**
  - `src/services/soteaiService.js`, `backend/soteai_server.py`, and `backend/soteai_proxy.py` constitute an **independently implemented SoteAI-compatible demonstration integration** (using synthetic training data for demonstration priority and ETA estimation) plus a deterministic local rule-based fallback.
  - TEAM_LOGIX makes no claim of affiliation with, endorsement by, or reuse permission from the upstream SoteAI maintainers. Any future reuse of upstream SoteAI code or trained weights requires explicit license verification or written permission from its authors.
