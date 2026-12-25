# SAHAAS — SoteAI-Compatible Decision Support Integration

This document explains the actual AI decision-support architecture implemented in SAHAAS Road Safety Edition, its exact request/response schemas, synthetic-data boundaries, offline fallback behavior, and security controls.

---

## 1. Provenance & Licensing Transparency

- **Referenced Upstream Project:** `https://github.com/Aashish8989/SoteAI`
- **No Copied Upstream Code or Weights:** Because the upstream SoteAI repository root did not expose an open-source `LICENSE` file during inspection, **no upstream SoteAI source files, datasets, or trained `.joblib` weights are copied into this repository**.
- **What Is Shipped Here:**
  1. `src/services/soteaiService.js` — Mobile client adapter implementing SoteAI's documented FastAPI v1 HTTP schemas.
  2. `backend/soteai_server.py` — Independently authored FastAPI server using `scikit-learn` (`RandomForestClassifier` for priority classification + `RandomForestRegressor` for demonstration ETA estimation) trained deterministically on synthetic road-safety records.
  3. `backend/soteai_proxy.py` — Independent server-side proxy that forwards validated requests to a separately hosted SoteAI server while injecting `X-API-Key` strictly on the server side.
  4. Deterministic local rule-based fallback inside `src/services/soteaiService.js` whenever no backend is configured or reachable.

---

## 2. Supported API Endpoints

All endpoints follow SoteAI's `/api/v1/*` contract:

| Method & Path | Purpose |
|---|---|
| `GET /api/v1/health` | Service liveness, loaded model versions, and `data_source_status` |
| `GET /api/v1/ready` | Readiness check |
| `POST /api/v1/emergency/analyze` | Priority classification (`LOW` / `MEDIUM` / `HIGH` / `CRITICAL`) + feature importances |
| `POST /api/v1/dispatch/recommend` | Priority + synthetic demonstration ambulance ranking + explanation |
| `POST /api/v1/dispatch/approve` | Human-in-the-loop demonstration approval logging (does not dispatch a real vehicle) |
| `POST /api/v1/eta/predict` | Demonstration Haversine + synthetic Random Forest ETA estimate |

---

## 3. Input Schema & Honest Field Mapping

`mapQuestionnaireToSoteAIRequest()` in `src/services/soteaiService.js` builds `EmergencyIntakeRequest` strictly from user-entered questionnaire fields and captured GPS:

| Request Field | Source in SAHAAS | Fabrication Guard |
|---|---|---|
| `emergency_type` | Keyword indicators from description (`TRAUMA`, `BURNS`, `CARDIAC`, `RESPIRATORY`, `OTHER`) | Derived only from user text / vehicle entry |
| `severity` | Initial rule hint from `injured`, `peopleCount`, and description keywords | Clearly marked as intake hint |
| `symptoms` | Observed indicator flags (`reported_injury`, `bleeding_mentioned`, etc.) | Never invents clinical symptoms |
| `patient_age` | Always `null` | **Never fabricated** |
| `consciousness_status` | `"UNKNOWN"` unless explicitly stated in description | **Never fabricated** |
| `is_bleeding`, `is_accident`, `breathing_difficulty`, `chest_pain` | Boolean regex indicators from description | Strictly observed text only |
| `latitude`, `longitude` | Device GPS (`0.0, 0.0` flagged when GPS unavailable) | Never invents real coordinates |
| `timestamp` | Validated ISO-8601 capture timestamp | Device clock |

---

## 4. Output Fields & User Disclosure

When `EXPO_PUBLIC_SOTEAI_URL` responds cleanly (`HTTP 200`, valid JSON):

- `aiSource`: `"soteai_backend"` (`isFallback: false`)
- `severity`: Mapped display priority (`Critical`, `High`, `Medium`, `Low`)
- `confidenceScore`: Uncalibrated model score (integer `0–100`, only populated when returned by backend)
- `confidenceNote`: Explicitly notes uncalibrated synthetic baseline requiring human review
- `aiExplanation`: Human-readable summary from backend explanation engine
- `ambulanceRecommendation` (if returned): Explicitly tagged `isDemoResource: true`, `requiresHumanApproval: true`, and rendered in the UI with a **Demo resources** badge and synthetic-fleet disclaimer

---

## 5. Offline, Error & Missing-Backend Behavior

SAHAAS never crashes or blocks incident documentation if the backend fails. On any of the following conditions:

- `EXPO_PUBLIC_SOTEAI_URL` is blank/unconfigured
- Network timeout (`8000 ms`) or unreachable LAN IP
- HTTP `401` / `403` / `404` / `500` / `503`
- Malformed or non-JSON response
- Missing `priority_class` in response payload

SAHAAS runs `runLocalRuleBasedFallback()` and returns:

- `aiSource`: `"local_fallback"` (`isFallback: true`)
- `confidenceScore`: `null` (never invents an ML confidence score)
- `ambulanceRecommendation`: `null` (never invents an ambulance unit or ETA)
- `aiExplanation`: Begins with `"SoteAI unavailable — using local rule-based fallback (...)"` and states explicitly that it is **not** a Random Forest ML prediction.

The UI displays a **Local analysis** warning notice on both `AnalysisScreen` and `FIRScreen`.

---

## 6. Running the Backend or Proxy Locally

### A. Built-in SoteAI-Compatible ML Server (`backend/soteai_server.py`)

```bash
pip install -r backend/requirements.txt
uvicorn backend.soteai_server:app --host 0.0.0.0 --port 8000
```

Set `EXPO_PUBLIC_SOTEAI_URL=http://<YOUR_PC_LAN_IP>:8000` in `.env` (never `localhost` when testing from a physical Android phone) and restart Expo with `--clear`.

### B. Upstream SoteAI Proxy (`backend/soteai_proxy.py`)

If you separately host `Aashish8989/SoteAI` (e.g., on `http://127.0.0.1:8001`), set server-side environment variables in `.env`:

```env
SOTEAI_UPSTREAM_URL=http://127.0.0.1:8001
SOTEAI_API_KEY=your_server_side_key
```

Then run:

```bash
uvicorn backend.soteai_proxy:app --host 0.0.0.0 --port 8000
```

`SOTEAI_API_KEY` is never prefixed with `EXPO_PUBLIC_` and is never bundled into the mobile app.

---

## 7. Explicit Limitations & Non-Claims

- **Synthetic Training Data Only:** `backend/soteai_server.py` trains at startup on 900 synthetic priority records and 600 synthetic ETA records generated from deterministic risk heuristics (`seed = 2027`). No clinical or operational Indian EMS dataset was used.
- **No Accuracy Claims:** This prototype makes **no** claims of real-world medical triage accuracy, clinical validation, or Indian ambulance dispatch validation.
- **No Live Telemetry:** No live ambulance GPS fleet, live traffic API, or hospital bed-capacity integration exists.
- **No Automated Medical Diagnosis or Dispatch:** SAHAAS does not diagnose injuries and does not dispatch ambulances. All recommendations are assistive only and require review and action by authorized human personnel and official emergency helplines (`112` / `108` / `100`).
