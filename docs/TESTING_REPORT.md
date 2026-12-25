# SAHAAS Road Safety Edition — Testing Report

## 1. Automated Unit & Regression Tests Executed

**Command:** `npm test` (`node --import ./tests/node-loader.mjs --test tests/sahaas.test.js`)

| # | Test Case | Status |
|---|---|---|
| 1 | Citizen session requires no login and has null police badge attribution | PASS |
| 2 | Police demo login accepts valid demo credentials and never stores password | PASS |
| 3 | Police demo login rejects empty and invalid credentials | PASS |
| 4 | `generateFIR` attaches police badge only for police incidents and avoids unconditional IPC sections | PASS |
| 5 | Storage helpers safely handle malformed JSON and migrate legacy records | PASS |
| 6 | SoteAI mapper never fabricates `patient_age` or `consciousness_status` | PASS |
| 7 | SoteAI parses valid backend `/emergency/analyze` and `/dispatch/recommend` responses | PASS |
| 8 | SoteAI falls back cleanly on network failure, HTTP 401, or invalid JSON without inventing ETA | PASS |
| 9 | Cloudinary upload parser handles success, HTTP error, and invalid JSON | PASS |
| 10 | PDF HTML includes legal disclaimer, police/citizen attribution, and handles missing fields | PASS |
| 11 | SHA-256 package hashing detects `VERIFIED`, `MODIFIED`, and `UNAVAILABLE` states | PASS |
| 12 | End-to-end local evidence integrity verifies authentic records and blocks modified insurance drafts | PASS |
| 13 | Emergency SMS service builds accurate message and opens composer without claiming delivery | PASS |
| 14 | Official emergency helplines verified and zero secrets/blockchain/Groq references remain in `src/` & `App.js` | PASS |

**Automated Test Summary:** 14 passed, 0 failed.

## 2. Build, Dependency & Static Diagnostics

- `npx expo-doctor`: Executed after final edits (see final engineering report for pass count).
- Full Android Metro JS bundle (`lazy=false`) & Hermes bytecode bundle (`transform.bytecode=1`): Compiled against running Metro server to verify zero missing modules, zero syntax errors, and zero unguarded removed React Native 0.88 APIs.

## 3. Unverified / Device-Dependent Functionality

Because automated tests run on the developer PC without an interactive Android device harness attached via ADB, the following hardware/OS-specific behaviors require manual confirmation on the physical Android device in Expo Go:
- Live camera hardware recording (`expo-camera` 10–30s capture + flip) and microphone audio capture.
- Physical GPS lock and reverse geocoding in outdoor/indoor conditions.
- Live Cloudinary network upload once valid `.env` values are supplied.
- Android Storage Access Framework folder picker (`Directory.pickDirectoryAsync()`) and Android Share Sheet (`expo-sharing`).
- Physical phone dialer (`tel:112`/`100`/`108`/`101`) and native SMS app (`sms:`) handoff.
- Live SoteAI FastAPI backend round-trip when `backend/soteai_proxy.py` + SoteAI upstream server are running on LAN.

## 4. Manual Android Testing Checklist

- [ ] Launch app in Expo Go (SDK 58) — Role Selection screen opens cleanly.
- [ ] Test **Police Authority** → empty credentials rejected → invalid credentials rejected → valid demo credentials (`SAHAAS-DEMO-001` / `SahaasDemo@2026`) open Home with `POLICE AUTHORITY — DEMO MODE`.
- [ ] Complete an incident as Police: record video → test retry/continue with local video → answer 4 questions → verify SoteAI analysis (or fallback banner) → verify Police badge attribution on Preliminary Report → tap **Mark Preliminary Report as Reviewed**.
- [ ] Tap **Save PDF** (pick Downloads/Documents via Android picker) and **Share PDF** (verify share sheet opens without URI read error).
- [ ] Open **Evidence Integrity** → run Incident Record Check (`VERIFIED`) → run PDF File Check by picking the saved PDF (`VERIFIED`).
- [ ] Open **Emergency Coordination** → tap a helpline → confirm dialog → verify phone dialer opens → tap **Open Prefilled SMS Composer**.
- [ ] Tap **Logout** on Home → confirm return to Role Selection → enter **Normal Citizen** without login → confirm no previous Police badge is attached to a new Citizen report.
- [ ] Test **Dashboard** filters (`All`, `Police`, `Citizen`), **Timeline** audit events, and **Insurance Draft** creation.
- [ ] Test offline / airplane mode to verify graceful SoteAI fallback and local video preservation.
