# SAHAAS — Clean Screenshot Capture Checklist

No synthetic, mocked, or outdated SIH screenshots are bundled in `docs/screenshots/`. Use this checklist to capture clean, privacy-safe screenshots from the **current Field Operations UI** on a physical Android device before final review or presentation.

---

## Privacy & Redaction Rules (Mandatory Before Capturing)

Before taking any screenshot:
- [ ] **No real accident victims, faces, or identifiable bystanders** anywhere in preview frames or camera view.
- [ ] **No exact personal home GPS coordinates or home street address** (use a neutral public landmark or turn off location to show the honest `Location unavailable` state, or redact coordinates cleanly).
- [ ] **No real vehicle registration numbers** (use a clearly synthetic placeholder such as `DEMO 00 XX 0000` or leave blank).
- [ ] **Do not reveal the demo password** in plain text on the Police Login screenshot (keep password masked with dots).
- [ ] **No public Cloudinary URLs or scannable video QR codes** pointing to private test footage.

---

## Recommended 13-Screen Capture Set (`docs/screenshots/`)

Save cropped Android screenshots (PNG or JPEG) with these exact filenames:

| # | Filename | Screen & State to Capture |
|---|---|---|
| 1 | `01_role_selection.png` | **Role Selection** — clean light-first entry showing `Police authority` and `Citizen` cards |
| 2 | `02_police_login.png` | **Police Login** — badge filled (`admin`), password masked (`••••`), `Demo mode` badge visible |
| 3 | `03_police_home.png` | **Police Home** — `Incident overview`, `Police · Demo`, `Badge admin`, local counts, `Record incident` |
| 4 | `04_citizen_home.png` | **Citizen Home** — `Report a road incident`, safety caution notice, `Record incident`, helplines |
| 5 | `05_capture_camera.png` | **Incident Capture** — non-sensitive demo scene in `#101418` camera viewport |
| 6 | `06_video_preview.png` | **Recorded Video Preview** — `IncidentVideoPlayer` with duration readout & upload/local status notice |
| 7 | `07_questionnaire.png` | **Incident Details** — 4 structured questions filled with synthetic test data |
| 8 | `08_soteai_analysis.png` | **Analysis** — 5-step progress list showing `SoteAI analysis` (or `Local analysis`) |
| 9 | `09_preliminary_report.png` | **Preliminary Report** — legal disclaimer, priority/status badges, attribution, SoteAI summary |
| 10 | `10_evidence_integrity.png` | **Evidence Integrity** — `Verified` result with wrapped SHA-256 comparison |
| 11 | `11_audit_timeline.png` | **Audit Timeline** — vertical chronological local event trail |
| 12 | `12_dashboard.png` | **Incident Dashboard** — 2×2 real local metrics, `All`/`Police`/`Citizen` filter, saved reports |
| 13 | `13_emergency_coordination.png` | **Emergency Coordination** — manual dialler notice, `112`/`100`/`108`/`101` cards, SMS composer |

Once captured, you may reference 4–6 representative images in Section 10 of `README.md` using a clean 2-column Markdown table.
