# SAHAAS — Evaluator Demonstration Guide

This 12-step walkthrough lets a hackathon reviewer evaluate both **Police Authority** and **Citizen** workflows end to end on Android using Expo Go (SDK 58).

> **Safety & Privacy Rules Before Starting:**
> - Record **only non-sensitive demonstration footage** (e.g., a desk, toy car, or outdoor empty pavement). Do not record real accident victims, uninvolved bystanders, or real vehicle registration plates.
> - When testing **Emergency coordination**, stop at the confirmation dialog or native phone dialler preview—**do not place an actual test call to 112, 100, 108, or 101**.

---

## Step 1: Launch SAHAAS

- **Windows (recommended):** Double-click `START_EXPO.bat` (same Wi-Fi/hotspot) or `START_EXPO_TUNNEL.bat` (works on 5G or restricted college/office Wi-Fi).
- **Cross-platform CLI:**
  ```bash
  # Optional: start SoteAI-compatible ML server in Terminal 1
  uvicorn backend.soteai_server:app --host 0.0.0.0 --port 8000

  # Start Expo Metro in Terminal 2
  npx expo start --lan --clear
  ```
- Scan the displayed QR code in **Expo Go (SDK 58)** on Android.
- **Expected output:** The clean light-first **Role Selection** screen (`SAHAAS — Road incident response`) appears with two options: **Police authority** and **Citizen**.

---

## Step 2: Select Police Authority (or Citizen)

- Tap **Police authority** to test officer-attributed workflows first (you will also test the no-login **Citizen** mode in Step 12).
- **Expected output:** Opens the **Police authority — Sign in** screen with a `Demo mode` badge and clear demonstration-authentication disclosure.

---

## Step 3: Sign In with Demonstration Credentials

- Optionally test validation by tapping **Sign in** with empty or invalid credentials (displays clean inline validation/error notice).
- Tap **Fill demo credentials** (or type Badge number `admin` and Password `1234` — **insecure demo-only credentials**).
- Toggle the password visibility eye icon if desired, then tap **Sign in**.
- **Expected output:** Navigates to **Police Home** (`Incident overview`), displaying `Police · Demo`, `Badge admin`, real on-device counts (`Reports`, `Pending review`, `Verified`), and **Sign out**.
- **Known limitation:** Local prototype authentication only; not connected to any police directory.

---

## Step 4: Start a New Incident

- Tap **Record incident** on the Home screen.
- Grant **Camera**, **Microphone**, and **Location** permissions when prompted (or tap **Continue without video** to verify the video-optional path).
- **Expected output:** Opens the dark functional camera viewport (`#101418`) displaying live location status at the top and a red record button below.

---

## Step 5: Verify Location and Timestamp Acquisition

- Observe the top status bar on the Capture screen updating from `Acquiring location` to the reverse-geocoded address and GPS coordinates (or `Location unavailable` if location is disabled—never fabricated).
- **Expected output:** Accurate device timestamp and real GPS metadata attached automatically to the recording session.

---

## Step 6: Record a Non-Sensitive Demo Video & Check Full Playback

- Tap the record shutter and record **10–25 seconds** of a non-sensitive sample scene, then tap stop (recording auto-stops at 30 s).
- On the **Incident video** preview screen:
  - Play the video from `00:00` to full duration using the built-in `IncidentVideoPlayer` (`play/pause`, `restart`, `-5s`, `+5s`, timeline scrubber).
  - Observe the upload status notice:
    - If `.env` has a valid Cloudinary cloud name and unsigned video preset: live upload progress appears, finishing with **Upload complete**.
    - If Cloudinary is unconfigured or offline: **Video stored on this device** notice appears and the local recording remains preserved.
- Tap **Continue**.

---

## Step 7: Complete the Structured Incident Questionnaire

- Fill in the 4 fields:
  1. **Is anyone injured?** Select **Yes** or **No**.
  2. **Vehicle registration number (optional):** Enter a synthetic test plate (e.g., `DEMO 00 XX 0000`) or leave blank.
  3. **Number of people involved:** Adjust using the `-` / `+` stepper.
  4. **Describe what happened:** Enter a brief synthetic test description (>5 characters).
- Confirm captured metadata (Location, Timestamp, Video status) at the bottom, then tap **Analyse incident**.

---

## Step 8: Observe SoteAI-Compatible Demonstration Analysis

- Watch the 5 calm processing stages on **AnalysisScreen**.
- **Expected output:**
  - If `backend/soteai_server.py` (or `soteai_proxy.py`) is running on your LAN IP: shows **SoteAI analysis** (`SoteAI analysis completed.`) and opens the report with an uncalibrated Random Forest priority score and synthetic demo ambulance recommendation.
  - If no backend is configured/reachable: transparently displays **Local analysis** (`SoteAI unavailable — using local rule-based fallback.`) and proceeds cleanly without blocking.
- **Known limitation:** The built-in ML server uses synthetic road-safety training data and simulated demo resources—not clinical validation or live EMS fleets.

---

## Step 9: Inspect the Preliminary Incident Report & Officer Review

- On **Preliminary report**, verify:
  - Prominent amber legal notice: *"AI-generated preliminary documentation. This document is not an officially registered FIR..."*
  - Reference number (`SAH-YYYYMMDD-XXXXX`), priority badge, and `Police review pending` status badge.
  - Role attribution: `Police authority · Demo mode (Badge admin)`.
  - Incident summary, SoteAI/local explanation, recommended action, and optional non-binding legal references.
  - Built-in video player + metadata (and **Open original video** if Cloudinary upload succeeded).
- Tap **Mark as reviewed** (visible only in Police mode) and confirm status updates to **Reviewed**.

---

## Step 10: Verify Evidence Integrity & Audit Timeline

- Tap **Evidence integrity** on the report screen.
- On the **Incident record** tab, tap **Verify record integrity** → verify status returns **Verified** with wrapped monospaced `Originally stored SHA-256` and `Recalculated SHA-256`.
- Return and tap **Audit timeline** to inspect chronological local events (capture, analysis, PDF actions, officer review).
- **Known limitation:** Local AsyncStorage SHA-256 checking only (no blockchain); does not independently prove original recording authenticity.

---

## Step 11: Generate, Save, Share & Verify the 2-Page PDF

- Back on **Preliminary report**, tap **Download report**:
  - Generates the strict 2-page A4 PDF, records its SHA-256 hash, and opens Android's folder picker (SAF) to save the file.
- Tap **Share report** to verify the native Android share sheet opens cleanly with the readable scoped PDF file.
- Open the saved PDF in a PDF viewer to verify 2 clean pages, legal disclaimer, role attribution, and clickable **Open Original Video Evidence** link + QR code (when Cloudinary is configured) or **LOCAL VIDEO EVIDENCE — NOT CLOUD UPLOADED** notice (when local-only).
- Optionally open **Evidence integrity → PDF file**, select the saved PDF, and tap **Verify PDF integrity** to confirm **Verified**.

---

## Step 12: Test Emergency Coordination & Citizen Zero-Login Mode

- Tap **Emergency coordination** on the report screen (or Home):
  - Review the honest manual-dialler notice and optional SoteAI **Demo resources** card (if backend returned one; tap **Approve recommendation in demo** to confirm human-in-the-loop demo logging—never claims live dispatch).
  - Tap **Open emergency dialler (112)** (or `100` / `108` / `101`) to verify the confirmation dialog appears. **Tap Cancel** (or if you inspect the phone dialler preview, **do not press Call**).
  - Tap **Open SMS composer** to verify a prefilled draft opens in your phone's messaging app without claiming automated delivery.
- Return to Home, tap **Sign out**, and select **Citizen**:
  - Confirm immediate entry into **Citizen Home** with **no login prompt**, safety caution notice, and `Citizen` attribution (`Officer badge ID: Not applicable`) on new reports.
  - Open **Incident dashboard** (`Previous reports`) to verify historical Police and Citizen reports preserve their distinct attributions independently.
