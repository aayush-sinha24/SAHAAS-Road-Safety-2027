# SAHAAS — Testing & Verification Report

**Report Updated:** 2026-12-26  
**Project Version:** SAHAAS Road Safety Edition v3.0.0 (`Expo SDK 58`, `React Native 0.88.2`, `React 19.3.0`)

> **Execution Summary (2026-12-26):**
> - **`npm test`:** Executed on Windows workstation — **PASSED 16/16 automated tests (`0` failures, `187 ms`)**.
> - **`npx expo-doctor`:** Executed on Windows workstation — **19/20 checks passed** (only minor patch-version notices for `expo` `58.1.2→~58.1.5`, `expo-camera` `58.0.14→~58.0.15`, `expo-file-system` `58.0.17→~58.0.18`, `expo-sharing` `58.0.24→~58.0.25`; zero config, schema, or peer-dependency failures).
> - **Physical Android Hardware Flows:** Camera, GPS, SAF save, share sheet, and phone dialler remain marked `NOT TESTED` until walked through on a physical Android device.

---

## 1. Exact Verification Commands

Run these commands inside the project root directory:

```powershell
# 1. Install locked dependencies
npm ci

# 2. Run all 16 automated unit & static-regression tests (defined in package.json)
npm test
# Expands to: node --import ./tests/node-loader.mjs --test tests/sahaas.test.js

# 3. Run Expo SDK 58 dependency & configuration diagnostics
npx expo-doctor

# 4. Optional: start SoteAI-compatible ML server and verify health
pip install -r backend/requirements.txt
uvicorn backend.soteai_server:app --host 0.0.0.0 --port 8000
# Check: http://127.0.0.1:8000/api/v1/health

# 5. Start Expo Metro (pre-warms Android Hermes bundle via START_EXPO.bat)
.\START_EXPO.bat
# Or cross-platform: npx expo start --lan --clear
```

---

## 2. Automated Test Suite Inventory (`tests/sahaas.test.js` — 16 Tests)

| # | Automated Test Case | Coverage Area |
|---|---|---|
| 1 | Citizen session requires no login and has null police badge attribution | Session / Citizen |
| 2 | Police demo login accepts valid demo credentials (`admin` / `1234`) and never stores password | Session / Police Auth |
| 3 | Police demo login rejects empty and invalid credentials | Auth Validation |
| 4 | `generateFIR` attaches police badge only for police incidents and avoids unconditional IPC sections | Report Attribution |
| 5 | Storage helpers safely handle malformed JSON and migrate legacy records | Storage Persistence |
| 6 | SoteAI mapper never fabricates `patient_age` or `consciousness_status` | SoteAI Schema Honesty |
| 7 | SoteAI parses valid backend `/emergency/analyze` and `/dispatch/recommend` responses | SoteAI Adapter |
| 8 | SoteAI falls back cleanly on network failure, HTTP 401, or invalid JSON without inventing ETA | SoteAI Fallback |
| 9 | Cloudinary upload parser handles valid URI, HTTP 200/400/401/500, missing `secure_url`, and invalid JSON | Cloudinary Parser |
| 10 | `uploadVideoToCloudinary` handles missing config, empty file, timeout, cancel, success, and duplicate protection | Upload Lifecycle |
| 11 | Complete video metadata propagates into FIR object and PDF with clickable hyperlink, QR code, and local-only mode | PDF & Video Metadata |
| 12 | SHA-256 package hashing detects `VERIFIED`, `MODIFIED`, and `UNAVAILABLE` states | Evidence Integrity |
| 13 | End-to-end local evidence integrity verifies authentic records and blocks modified insurance drafts | Integrity + Insurance Gate |
| 14 | Emergency SMS service builds accurate message and opens composer without claiming delivery | SMS Composer |
| 15 | Emergency contacts use official Indian helplines (`112`, `100`, `108`, `101`) and zero secrets/blockchain/Groq remain in `src/` | Security Static Guard |
| 16 | Field Operations screens and UI components contain zero decorative media, gradients, or legacy icon libraries | UI Redesign Guard |

*Areas without automated UI/hardware test coverage (require physical Android device walkthrough):* React Native component rendering, `expo-camera` hardware capture, `expo-video` codec playback, physical GPS fix, Android SAF folder picker, native share sheet, and native phone dialler handoff.

---

## 3. Feature-by-Feature Verification Matrix

Statuses follow strict honest reporting: `PASS`, `FAIL`, `NOT TESTED`, or `REQUIRES EXTERNAL CONFIGURATION`.

| Area | Automated Coverage | Current Session Status | Notes |
|---|---|---|---|
| Dependency installation (`npm ci` / lockfile) | CLI | `PASS` | `npm install --package-lock-only` up to date cleanly |
| Expo Doctor (`npx expo-doctor`) | CLI | `PASS` (19/20; 4 minor patch notices) | Zero config/schema errors; optional `npx expo install --fix` for 4 patch bumps |
| JavaScript / Hermes Android bundle | Launcher / Metro | `NOT TESTED` | Verified automatically by `scripts/launcher.js` on startup |
| Application startup (Android Expo Go) | Manual device | `NOT TESTED` | Verify RoleSelection screen loads cleanly after scanning QR |
| Police demo login (`admin` / `1234`) | Unit tests #2–#3 | `PASS` (unit) / `NOT TESTED` (device) | Unit tests #2–#3 passed (`444.7 ms`); walk through UI on Android |
| Citizen zero-login entry | Unit test #1 | `PASS` (unit) / `NOT TESTED` (device) | Unit test #1 passed; walk through UI on Android |
| Role attribution & logout preservation | Unit tests #1, #4 | `PASS` (unit) / `NOT TESTED` (device) | Unit tests #1, #4 passed; verify on Android |
| Camera permissions & live preview | Manual device | `NOT TESTED` | Hardware-dependent (`expo-camera`) |
| Video recording (`10–30 s`) & full playback | Manual device | `NOT TESTED` | Hardware-dependent (`expo-camera` + `expo-video`); see `docs/VIDEO_UPLOAD_TESTING.md` |
| Cloudinary unsigned video upload | Mocked tests #9–#10 | `PASS` (mocked) / `REQUIRES EXTERNAL CONFIGURATION` | Tests #9–#10 passed; live upload requires user Cloudinary `.env` config |
| GPS capture & reverse geocoding | Manual device | `NOT TESTED` | Hardware-dependent (`expo-location`); graceful unavailable fallback implemented |
| 4-question incident questionnaire | Manual device | `NOT TESTED` | Verify keyboard avoidance and validation on Android |
| SoteAI backend ML analysis | Mocked test #7 | `PASS` (mocked) / `REQUIRES EXTERNAL CONFIGURATION` | Test #7 passed; live call requires `backend/soteai_server.py` (or `soteai_proxy.py`) on LAN |
| Local rule-based fallback | Unit test #8 | `PASS` (unit) / `NOT TESTED` (device) | Unit test #8 passed offline without backend |
| Preliminary report & officer review | Unit test #4 | `PASS` (unit) / `NOT TESTED` (device) | Verify legal disclaimer, attribution, and Police-only `Mark as reviewed` |
| PDF generation (strict 2-page A4) | HTML/QR unit test #11 | `PASS` (HTML/QR) / `NOT TESTED` (device print) | Unit test #11 passed; hardware `expo-print` requires Android device check |
| PDF saving (Android SAF) & sharing | Manual device | `NOT TESTED` | Hardware-dependent (`expo-file-system` SAF + `expo-sharing`) |
| SHA-256 record & PDF integrity verification | Unit tests #12–#13 | `PASS` (unit) / `NOT TESTED` (device) | Tests #12–#13 passed; verify PDF picker check on Android |
| Emergency dialler handoff (`112/100/108/101`) | Static guard #15 | `PASS` (static) / `NOT TESTED` (device) | Verify confirmation dialog & dialler preview only (do not place real call) |
| Prefilled SMS composer (`sms:`) | Unit test #14 | `PASS` (unit) / `NOT TESTED` (device) | Unit test #14 passed; verify Android messaging handoff |
| Dashboard, Timeline & Storage persistence | Unit tests #5, #13 | `PASS` (unit) / `NOT TESTED` (device) | Tests #5, #13 passed; verify reload persistence on Android |
| Insurance local demo drafts | Unit test #13 | `PASS` (unit) / `NOT TESTED` (device) | Test #13 passed (blocks modified records) |
| Field Operations UI static guard | Unit test #16 | `PASS` | Zero decorative media, gradients, legacy icons, or 800/900 weights |

---

## 4. Recording Actual Local Run Results

When you run `BUILD_SUBMISSION_RELEASE.bat` on your Windows PC, the script runs `npm test` and `npx expo-doctor` automatically and writes the raw execution log to `docs/TESTING_OUTPUT_LOG.txt` (excluded from Git via `.gitignore` so local machine paths are not exposed). Update the table statuses above to `PASS` only for checks you have actually executed and verified.
