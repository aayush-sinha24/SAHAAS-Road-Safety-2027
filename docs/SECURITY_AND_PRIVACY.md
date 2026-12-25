# SAHAAS — Security, Privacy, and Prototype Limitations

This document records the security posture, data-privacy boundaries, and mandatory production requirements for SAHAAS Road Safety Edition.

---

## 1. Mandatory Legal & Evidence Disclaimers

- **Preliminary Documentation Only:**  
  > AI-generated documentation is preliminary and requires review by the competent authority. It is not an officially registered FIR.

- **Local SHA-256 Integrity Scope:**  
  > SHA-256 hash comparison supports detection of changes after the reference hash was generated. It does not independently prove the authenticity of the original recording or legal admissibility.

---

## 2. Authentication Boundaries

- Police Authority mode uses **hardcoded local demonstration credentials** (`admin` / `1234`) solely for hackathon evaluation.
- These credentials are **not** real government or police credentials and are **not** connected to CCTNS, Parichay, or any identity provider.
- Passwords are validated in memory only and are **never** written to `AsyncStorage` or application logs.
- **Production Requirement:** Real deployment requires approved government/agency identity verification (e.g., OAuth2 / OIDC SSO with MFA, token expiry, and server-side session revocation).

---

## 3. Sensitive Accident Footage & Cloudinary Privacy Risks

Road accident videos and photographs may contain highly sensitive personal, medical, or evidentiary information (injured victims, faces, minors, license plates, bystanders, exact residential locations).

- **How Cloudinary Works in This Prototype:** When configured via `.env`, `src/services/videoUploadService.js` uploads video using an **unsigned** upload preset to `https://api.cloudinary.com/v1_1/{cloud_name}/video/upload`.
- **Public-Link Exposure Risk:** Standard unsigned Cloudinary video assets return a `secure_url` that may be accessible to anyone who obtains the URL or scans the PDF QR code.
- **Demonstration Safety Rule:** Always use **non-sensitive demonstration footage** (e.g., an empty desk, road model, or consenting sample scene) during testing and hackathon demos. **Never** upload real crash victim footage, private citizen identities, or real license plates to a public/demo Cloudinary account or commit them to Git.
- **Production Storage Requirements:**
  - Authenticated, encrypted private object storage (never public unsigned buckets).
  - Strict role-based access control (RBAC) enforcing case-level authorization.
  - Short-lived, signed, expiring media access URLs rather than permanent public links.
  - Immutable server-side access audit logging (who viewed/downloaded each asset and when).
  - Formal data-retention, legal-hold, and automated deletion policies aligned with Indian law (DPDP Act, IT Act, Bharatiya Sakshya Adhiniyam).

---

## 4. Client Bundle & Environment Variable Security

- All `EXPO_PUBLIC_*` environment variables are embedded into the compiled JavaScript bundle and are **publicly inspectable**.
- Therefore:
  - Only non-secret client configuration (`EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME`, `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET`, `EXPO_PUBLIC_SOTEAI_URL`) is permitted in `EXPO_PUBLIC_*`.
  - Private API secrets (such as `SOTEAI_API_KEY`) must live exclusively on the server side (`backend/soteai_proxy.py`).
  - `.env` is excluded via `.gitignore` and excluded from all release ZIP archives.
- **Prior Secret Hygiene:** All legacy third-party keys and personal contact details from earlier prototype iterations (Groq, Fast2SMS, EmailJS, personal phone/email) have been removed from the current source code and guarded by `tests/sahaas.test.js`. If any credentials were ever committed in the separate earlier SIH repository (`aayush-sinha24/SAHAAS`), they should be revoked/rotated in their respective provider dashboards (deleting a secret from a newer commit does not erase older Git history).

---

## 5. Local Evidence Integrity Limitations

- All blockchain/Algorand/wallet features have been removed.
- SHA-256 digests are calculated locally via `expo-crypto` and stored in on-device `AsyncStorage`.
- Local storage cannot defend against an actor with full device storage access rewriting both a local file and its stored hash simultaneously.
- Videos larger than 25 MB skip in-memory base64 SHA-256 hashing to prevent mobile out-of-memory crashes and honestly report `UNAVAILABLE`.

---

## 6. No Automated Dispatch or FIR Registration

- Emergency actions in `DispatchScreen.js` and `CallScreen.js` strictly hand off to the device's native telephone dialler (`tel:`) after confirmation or open a prefilled native SMS composer (`sms:`).
- SAHAAS does not dispatch real ambulances, police vehicles, or fire units and does not provide live arrival telemetry.
- Generated reports carry statuses `DRAFT`, `GENERATED`, `PENDING POLICE REVIEW`, and `REVIEWED` (demo officer review) and are never represented as officially filed FIRs.

---

## 7. Production Readiness Checklist (Required Before Any Real-World Pilot)

Before any deployment outside hackathon demonstration scope, SAHAAS requires:
1. Formal independent security and penetration review.
2. Approved government/police authentication and authorization backend.
3. Private encrypted evidence storage with RBAC, expiring signed links, and server-side audit logs.
4. Authorized integration agreements with 112 ERSS, eDAR/iRAD, and state police systems.
5. Data protection impact assessment (DPIA), retention schedule, and deletion workflows.
6. Clinical/operational validation of any ML triage or ETA model on authorized datasets.
