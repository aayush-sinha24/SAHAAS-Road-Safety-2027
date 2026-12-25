# SAHAAS Road Safety Edition — Known Limitations

This document explicitly discloses the boundaries and prototype limitations of SAHAAS Road Safety Edition so hackathon evaluators and stakeholders have an accurate technical picture.

## 1. Demonstration Authentication (Police Authority)
- Police Authority login uses **hardcoded local demonstration credentials** (`admin` / `1234`, updated per user request for quick hackathon demonstrations).
- It is **not** connected to any government police directory, CCTNS, or OAuth/OIDC provider.
- Session state is stored locally on-device without passwords.

## 2. SoteAI Integration & Synthetic Data
- The audited SoteAI repository (`https://github.com/Aashish8989/SoteAI`) has **no open-source license file**; therefore, none of its source code or trained `.joblib` weights are bundled inside this repository.
- SAHAAS implements the exact SoteAI FastAPI v1 HTTP schemas (`src/services/soteaiService.js`) and includes an independent FastAPI proxy (`backend/soteai_proxy.py`) so evaluators can connect a running SoteAI server while keeping `SOTEAI_API_KEY` server-side.
- When no SoteAI server is configured or reachable, SAHAAS runs an **independent deterministic local rule-based fallback** — clearly labeled as rule-based and never presented as a Random Forest ML prediction.
- SoteAI's own documentation states its fleet/ETA models are trained on **synthetic demonstration data** (simulated Nairobi geography). Any ambulance ranking returned by SoteAI is explicitly labeled `DEMO RESOURCES` and `DEMONSTRATION ESTIMATE` and must never be treated as real Indian ambulance availability or live traffic telemetry.

## 3. No Real Emergency-Service Dispatch Integration
- SAHAAS does **not** automatically dispatch police vehicles, ambulances, or fire engines.
- Emergency buttons open the device's native phone dialer (`tel:112`, `100`, `108`, `101`) after user confirmation, or open a prefilled native SMS composer (`sms:`).
- Automated SMS gateways are not configured; SAHAAS never claims an SMS was delivered.

## 4. No Automatic Legal FIR Registration
- Generated documents are titled **PRELIMINARY INCIDENT REPORT / FIR DRAFT** and include an explicit legal disclaimer stating they are **not** officially registered FIRs.
- Legal provisions are not unconditionally assigned; any suggested references are non-binding and require review by competent police authorities.

## 5. Local Evidence Integrity Limitations
- All blockchain/Algorand integrations have been removed.
- SHA-256 integrity hashes are stored locally in on-device AsyncStorage.
- Local hashes can detect post-capture file modification on the device, but they are **not** an immutable external ledger, do not protect against someone with full device storage access rewriting both file and hash, and do **not** prove the authenticity of the underlying video/event.
- Very large local videos (>25 MB) skip in-memory SHA-256 hashing to avoid mobile out-of-memory crashes and report `UNAVAILABLE` honestly.

## 6. Cloudinary Configuration Requirement
- Cloud video upload requires setting `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME` and an **unsigned** `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET` in `.env`.
- Without these values, recorded videos remain stored locally on the device and the full reporting workflow continues cleanly without cloud upload.

## 7. Expo SDK Version Note (SDK 58 vs Prompt Baseline SDK 54)
- The original repository was on Expo SDK 54 (`react-native@0.81.5`), which was rejected at launch by the physical test phone's installed **Expo Go SDK 58** app.
- The project was upgraded to **Expo SDK 58** (`expo@~58.1.2`, `react-native@0.88.2`, `@react-navigation/native@7.5.3`, `@react-navigation/stack@7.12.3`) so it runs immediately on the user's Android Expo Go client.

## 8. Insurance Claim Drafts
- The Insurance Claim screen saves **local demonstration claim drafts** in AsyncStorage after running a local SHA-256 integrity check. It is not connected to live insurer portals or APIs.

## 9. Manual Physical Device Testing Pending
- Automated service/logic tests (14/14), `expo-doctor`, and full Android JS + Hermes bytecode Metro bundling are verified on the host machine. Hardware-dependent flows (camera capture, physical GPS, Android SAF folder saving, native Share Sheet, and phone dialer) should be walked through on the physical Android device using `docs/DEMO_GUIDE.md`.
