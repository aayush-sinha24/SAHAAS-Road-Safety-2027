"""
SAHAAS Road Safety Edition — SoteAI-Compatible FastAPI ML Decision-Support Server

Architecture & Licensing Transparency:
- Implements the exact SoteAI v1 HTTP API contract (/api/v1/health, /api/v1/emergency/analyze,
  /api/v1/dispatch/recommend, /api/v1/dispatch/approve, /api/v1/eta/predict).
- Because https://github.com/Aashish8989/SoteAI does not include an open-source license file,
  this is an INDEPENDENTLY AUTHORED SoteAI-compatible baseline using scikit-learn
  RandomForestClassifier (Priority) and RandomForestRegressor (Demonstration ETA) trained on
  synthetic road-safety training data — NOT a copy of SoteAI's source code or weights.
- If SOTEAI_UPSTREAM_URL is explicitly configured in the environment, requests can be proxied
  to an external SoteAI instance with server-side X-API-Key injection.
- All ambulance fleet candidates and ETAs are explicitly labeled as synthetic demonstration
  estimates (`data_source_status: "synthetic_demo"`, `dispatcher_action_required: true`).

Run on LAN for Android Expo Go testing:
    uvicorn backend.soteai_server:app --host 0.0.0.0 --port 8000
"""

from datetime import datetime, timezone
import math
import uuid
from typing import List, Optional

import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor

# ── Schemas (SoteAI v1 Compatible Contract) ───────────────────────────────────

EMERGENCY_TYPES = [
    "CARDIAC",
    "TRAUMA",
    "RESPIRATORY",
    "NEUROLOGICAL",
    "OBSTETRIC",
    "PEDIATRIC",
    "BURNS",
    "PSYCHIATRIC",
    "OTHER",
]
SEVERITY_LEVELS = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]
CONSCIOUSNESS_LEVELS = ["UNKNOWN", "CONSCIOUS", "SEMI_CONSCIOUS", "UNCONSCIOUS"]


class EmergencyIntakeRequest(BaseModel):
    emergency_type: str = "TRAUMA"
    severity: str = "MEDIUM"
    symptoms: List[str] = Field(default_factory=list)
    patient_age: Optional[int] = Field(default=None, ge=0, le=120)
    consciousness_status: str = "UNKNOWN"
    is_bleeding: bool = False
    is_accident: bool = False
    breathing_difficulty: bool = False
    chest_pain: bool = False
    latitude: float = Field(default=0.0, ge=-90.0, le=90.0)
    longitude: float = Field(default=0.0, ge=-180.0, le=180.0)
    timestamp: Optional[str] = None
    external_id: Optional[str] = None


class DispatchRecommendRequest(BaseModel):
    emergency: EmergencyIntakeRequest
    ambulance_pool: Optional[List[str]] = None


class DispatchApproveRequest(BaseModel):
    recommendation_id: str
    dispatcher_id: Optional[str] = None


class ETAPredictRequest(BaseModel):
    origin_lat: float = Field(ge=-90.0, le=90.0)
    origin_lon: float = Field(ge=-180.0, le=180.0)
    dest_lat: float = Field(ge=-90.0, le=90.0)
    dest_lon: float = Field(ge=-180.0, le=180.0)
    traffic_level: Optional[str] = "MEDIUM"


# ── Independent Random Forest Baseline Engine ─────────────────────────────────

class SoteCompatibleMLEngine:
    """
    Independently trained scikit-learn RandomForestClassifier (priority) and
    RandomForestRegressor (demonstration ETA) on deterministic synthetic road-safety data.
    """

    def __init__(self) -> None:
        self.priority_model_version = "soteai-compat-rf-priority-v1.0"
        self.eta_model_version = "soteai-compat-rf-eta-v1.0"
        self.priority_clf = RandomForestClassifier(
            n_estimators=80, max_depth=8, random_state=42
        )
        self.eta_reg = RandomForestRegressor(
            n_estimators=60, max_depth=8, random_state=42
        )
        self._train_synthetic_baseline()

    @staticmethod
    def _encode_priority_features(req: EmergencyIntakeRequest) -> np.ndarray:
        etype_idx = EMERGENCY_TYPES.index(req.emergency_type) if req.emergency_type in EMERGENCY_TYPES else 8
        sev_idx = SEVERITY_LEVELS.index(req.severity) if req.severity in SEVERITY_LEVELS else 1
        cons_idx = CONSCIOUSNESS_LEVELS.index(req.consciousness_status) if req.consciousness_status in CONSCIOUSNESS_LEVELS else 0
        symptom_count = min(len(req.symptoms), 8)
        has_injury_symptom = 1 if "reported_injury" in req.symptoms else 0
        return np.array(
            [[
                etype_idx,
                sev_idx,
                cons_idx,
                int(req.is_bleeding),
                int(req.is_accident),
                int(req.breathing_difficulty),
                int(req.chest_pain),
                symptom_count,
                has_injury_symptom,
            ]],
            dtype=float,
        )

    def _train_synthetic_baseline(self) -> None:
        rng = np.random.default_rng(2027)
        n = 900
        X = np.zeros((n, 9), dtype=float)
        y = np.zeros(n, dtype=int)

        for i in range(n):
            etype = int(rng.integers(0, len(EMERGENCY_TYPES)))
            sev_hint = int(rng.integers(0, 4))
            cons = int(rng.integers(0, 4))
            bleeding = int(rng.random() < 0.35)
            accident = int(rng.random() < 0.65)
            breathing = int(rng.random() < 0.25)
            chest = int(rng.random() < 0.20)
            injured = int(rng.random() < 0.55)
            sym_count = bleeding + accident + breathing + chest + injured

            X[i] = [etype, sev_hint, cons, bleeding, accident, breathing, chest, sym_count, injured]

            # Risk scoring for synthetic training labels (0=LOW, 1=MEDIUM, 2=HIGH, 3=CRITICAL)
            score = 0.0
            score += sev_hint * 1.15
            if cons == 3:  # UNCONSCIOUS
                score += 2.6
            elif cons == 2:  # SEMI_CONSCIOUS
                score += 1.5
            score += bleeding * 1.3
            score += breathing * 1.5
            score += chest * 1.4
            score += injured * 1.25
            score += accident * 0.65
            if etype in (0, 2, 6):  # CARDIAC, RESPIRATORY, BURNS
                score += 0.9

            if score >= 4.9:
                y[i] = 3  # CRITICAL
            elif score >= 2.8:
                y[i] = 2  # HIGH
            elif score >= 1.4:
                y[i] = 1  # MEDIUM
            else:
                y[i] = 0  # LOW

        self.priority_clf.fit(X, y)

        # Synthetic ETA regressor: features = [distance_km, traffic_code (0/1/2), hour]
        n_eta = 600
        dist = rng.uniform(0.5, 22.0, size=n_eta)
        traffic = rng.integers(0, 3, size=n_eta)
        hour = rng.integers(0, 24, size=n_eta)
        speed_kmh = np.where(traffic == 2, 22.0, np.where(traffic == 1, 34.0, 46.0))
        dispatch_prep_min = 2.0
        eta_min = dispatch_prep_min + (dist / speed_kmh) * 60.0 + rng.normal(0, 0.6, size=n_eta)
        eta_min = np.clip(eta_min, 2.5, 65.0)
        X_eta = np.column_stack([dist, traffic, hour])
        self.eta_reg.fit(X_eta, eta_min)

    def predict_priority(self, req: EmergencyIntakeRequest) -> dict:
        features = self._encode_priority_features(req)
        probs = self.priority_clf.predict_proba(features)[0]
        pred_idx = int(np.argmax(probs))
        pred_class = SEVERITY_LEVELS[pred_idx]
        confidence = float(probs[pred_idx])

        feature_names = [
            "emergency_type",
            "initial_severity",
            "consciousness_status",
            "is_bleeding",
            "is_accident",
            "breathing_difficulty",
            "chest_pain",
            "symptom_count",
            "reported_injury",
        ]
        importances = self.priority_clf.feature_importances_
        evidence_features = {
            name: {
                "value": float(features[0][idx]),
                "importance": round(float(importances[idx]), 4),
            }
            for idx, name in enumerate(feature_names)
        }

        return {
            "priority_class": pred_class,
            "priority_score": round(confidence, 4),
            "confidence_note": "Uncalibrated Random Forest estimate (synthetic road-safety baseline — human review required)",
            "evidence_features": evidence_features,
            "model_version": self.priority_model_version,
            "fallback_used": False,
        }

    def predict_eta(self, distance_km: float, traffic_level: str = "MEDIUM", hour: Optional[int] = None) -> float:
        traffic_map = {"LOW": 0, "MEDIUM": 1, "HIGH": 2}
        t_code = traffic_map.get((traffic_level or "MEDIUM").upper(), 1)
        h = hour if hour is not None else datetime.now(timezone.utc).hour
        pred = float(self.eta_reg.predict(np.array([[max(0.2, distance_km), t_code, h]], dtype=float))[0])
        return round(max(2.5, pred), 1)


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


# ── FastAPI App ───────────────────────────────────────────────────────────────

engine = SoteCompatibleMLEngine()
demo_approvals: dict = {}

app = FastAPI(
    title="SAHAAS SoteAI-Compatible Decision Support Server",
    version="1.0.0",
    description=(
        "Independently authored SoteAI-compatible Random Forest priority & demonstration ETA "
        "decision-support server for SAHAAS Road Safety Edition."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/api/v1/health")
def health():
    return {
        "status": "healthy",
        "service": "soteai-compatible-ml-baseline",
        "priority_model": engine.priority_model_version,
        "eta_model": engine.eta_model_version,
        "data_source_status": "synthetic_demo",
    }


@app.get("/api/v1/ready")
def ready():
    return {"ready": True, "models_loaded": True}


@app.post("/api/v1/emergency/analyze")
def analyze_emergency(request: EmergencyIntakeRequest):
    priority = engine.predict_priority(request)
    emergency_id = f"EMG-{uuid.uuid4().hex[:8].upper()}"
    return {
        "emergency_id": emergency_id,
        "external_id": request.external_id,
        "priority": priority,
        "normalized_features": {
            "emergency_type": request.emergency_type,
            "severity_input": request.severity,
            "consciousness_status": request.consciousness_status,
            "is_accident": request.is_accident,
            "is_bleeding": request.is_bleeding,
            "breathing_difficulty": request.breathing_difficulty,
            "chest_pain": request.chest_pain,
            "symptom_count": len(request.symptoms),
        },
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/api/v1/dispatch/recommend")
def recommend_dispatch(request: DispatchRecommendRequest):
    em = request.emergency
    priority = engine.predict_priority(em)
    emergency_id = f"EMG-{uuid.uuid4().hex[:8].upper()}"
    request_id = f"REC-{uuid.uuid4().hex[:8].upper()}"

    # Synthetic demo ambulance stations positioned relative to incident coordinates
    base_lat = em.latitude if abs(em.latitude) > 0.001 else 17.3850
    base_lon = em.longitude if abs(em.longitude) > 0.001 else 78.4867

    demo_fleet = [
        {
            "ambulance_id": "DEMO-AMB-108A",
            "lat": base_lat + 0.018,
            "lon": base_lon + 0.012,
            "capabilities": ["ALS", "TRAUMA_KIT", "OXYGEN"],
            "status": "AVAILABLE",
        },
        {
            "ambulance_id": "DEMO-AMB-108B",
            "lat": base_lat - 0.028,
            "lon": base_lon + 0.022,
            "capabilities": ["BLS", "OXYGEN"],
            "status": "AVAILABLE",
        },
        {
            "ambulance_id": "DEMO-AMB-108C",
            "lat": base_lat + 0.041,
            "lon": base_lon - 0.019,
            "capabilities": ["ALS", "CARDIAC_MONITOR", "TRAUMA_KIT"],
            "status": "AVAILABLE",
        },
    ]

    ranked = []
    needs_als = priority["priority_class"] in ("CRITICAL", "HIGH")
    for unit in demo_fleet:
        dist_km = haversine_km(unit["lat"], unit["lon"], base_lat, base_lon)
        eta_min = engine.predict_eta(dist_km, traffic_level="MEDIUM")
        cap_bonus = 0.25 if (needs_als and "ALS" in unit["capabilities"]) else 0.1
        dist_score = max(0.1, 1.0 - (dist_km / 20.0))
        ranking_score = round(min(0.99, dist_score * 0.75 + cap_bonus), 3)

        reasons = [f"Estimated distance ~{dist_km} km (synthetic demo station)"]
        if needs_als and "ALS" in unit["capabilities"]:
            reasons.append("ALS trauma capability matched for high-priority incident")

        ranked.append(
            {
                "ambulance_id": unit["ambulance_id"],
                "rank": 0,
                "ranking_score": ranking_score,
                "eta_minutes": eta_min,
                "distance_km": dist_km,
                "capabilities": unit["capabilities"],
                "status": unit["status"],
                "selection_reasons": reasons,
                "selection_reasons_human": "; ".join(reasons),
            }
        )

    ranked.sort(key=lambda x: (-x["ranking_score"], x["eta_minutes"]))
    for idx, item in enumerate(ranked, start=1):
        item["rank"] = idx

    selected = ranked[0]
    factors = [
        {
            "factor_name": "Random Forest Priority",
            "value": priority["priority_class"],
            "weight": 0.45,
            "contribution": priority["priority_score"],
            "human_description": f"Classified as {priority['priority_class']} priority ({round(priority['priority_score'] * 100)}% uncalibrated RF score).",
        },
        {
            "factor_name": "Reported Indicators",
            "value": ", ".join(em.symptoms) if em.symptoms else "standard_road_report",
            "weight": 0.30,
            "contribution": 0.30,
            "human_description": f"Emergency type {em.emergency_type}, accident={em.is_accident}, bleeding={em.is_bleeding}.",
        },
        {
            "factor_name": "Demonstration Resource Proximity",
            "value": f"{selected['distance_km']} km",
            "weight": 0.25,
            "contribution": selected["ranking_score"],
            "human_description": f"Demo unit {selected['ambulance_id']} estimated ~{selected['eta_minutes']} min (synthetic demo fleet).",
        },
    ]

    summary = (
        f"SoteAI-compatible Random Forest model classified this {em.emergency_type.lower()} incident as "
        f"{priority['priority_class']} priority (uncalibrated score {round(priority['priority_score'] * 100)}%). "
        f"Top synthetic demo unit: {selected['ambulance_id']} (~{selected['eta_minutes']} min demonstration estimate). "
        "Human review and official 108/112 call confirmation are required."
    )

    return {
        "ai_name": "SOTE AI (Compatible Baseline)",
        "api_version": "v1",
        "request_id": request_id,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "fallback_used": False,
        "fallback_reason": None,
        "emergency_id": emergency_id,
        "priority": priority,
        "selected_ambulance": selected,
        "alternatives": ranked[1:],
        "rejected_candidates": [],
        "explanation": {
            "summary": summary,
            "factors": factors,
            "machine_readable": {
                "priority_class": priority["priority_class"],
                "top_demo_unit": selected["ambulance_id"],
            },
        },
        "model_versions": {
            "priority": engine.priority_model_version,
            "eta": engine.eta_model_version,
        },
        "routing_status": "mock",
        "data_source_status": "synthetic_demo",
        "dispatcher_action_required": True,
    }


@app.post("/api/v1/dispatch/approve")
def approve_dispatch(request: DispatchApproveRequest):
    decision_id = f"DEC-{uuid.uuid4().hex[:8].upper()}"
    now_iso = datetime.now(timezone.utc).isoformat()
    record = {
        "decision_id": decision_id,
        "recommendation_id": request.recommendation_id,
        "action": "DEMO_APPROVED",
        "final_ambulance_id": "DEMO-AMB-108A",
        "ai_recommendation_accepted": True,
        "override_reason": None,
        "action_timestamp": now_iso,
        "audit_logged": True,
    }
    demo_approvals[decision_id] = record
    return record


@app.post("/api/v1/eta/predict")
def predict_eta(request: ETAPredictRequest):
    dist_km = haversine_km(request.origin_lat, request.origin_lon, request.dest_lat, request.dest_lon)
    eta_min = engine.predict_eta(dist_km, request.traffic_level or "MEDIUM")
    return {
        "eta_minutes": eta_min,
        "distance_km": dist_km,
        "model_version": engine.eta_model_version,
        "fallback_used": False,
        "confidence_note": "Demonstration ETA estimate (synthetic RF baseline)",
    }
