"""
SAHAAS Road Safety Edition — Lightweight SoteAI Integration Proxy (FastAPI)

Purpose:
- Keeps the SoteAI `X-API-Key` secret strictly server-side (never bundled into the Expo app).
- Forwards validated mobile requests from SAHAAS to a running SoteAI FastAPI backend
  (https://github.com/Aashish8989/SoteAI).
- Does NOT copy any source code or trained model weights from SoteAI.

Run locally on your PC (accessible to your physical Android phone over LAN):
    pip install -r backend/requirements.txt
    uvicorn backend.soteai_proxy:app --host 0.0.0.0 --port 8000
"""

import os
from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import httpx
from dotenv import load_dotenv

load_dotenv()

SOTEAI_UPSTREAM_URL = os.getenv("SOTEAI_UPSTREAM_URL", "http://127.0.0.1:8001").rstrip("/")
SOTEAI_API_KEY = os.getenv("SOTEAI_API_KEY", "").strip()
UPSTREAM_TIMEOUT = float(os.getenv("SOTEAI_PROXY_TIMEOUT", "10.0"))

ALLOWED_PATHS = {
    "/api/v1/health",
    "/api/v1/ready",
    "/api/v1/emergency/analyze",
    "/api/v1/dispatch/recommend",
    "/api/v1/dispatch/approve",
    "/api/v1/dispatch/override",
    "/api/v1/eta/predict",
}

app = FastAPI(
    title="SAHAAS → SoteAI Integration Proxy",
    version="1.0.0",
    description=(
        "Server-side proxy that injects SOTEAI_API_KEY and forwards validated "
        "requests from the SAHAAS mobile prototype to a running SoteAI server."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)


def _upstream_headers() -> dict:
    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    if SOTEAI_API_KEY:
        headers["X-API-Key"] = SOTEAI_API_KEY
    return headers


@app.get("/api/v1/health")
async def proxy_health():
    try:
        async with httpx.AsyncClient(timeout=UPSTREAM_TIMEOUT) as client:
            resp = await client.get(f"{SOTEAI_UPSTREAM_URL}/api/v1/health")
        return JSONResponse(
            status_code=resp.status_code,
            content={
                "proxy": "online",
                "upstream_url": SOTEAI_UPSTREAM_URL,
                "upstream_status": resp.status_code,
                "upstream_body": resp.json() if resp.headers.get("content-type", "").startswith("application/json") else resp.text,
            },
        )
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"SoteAI upstream server unreachable at {SOTEAI_UPSTREAM_URL}: {exc}",
        )


@app.post("/api/v1/{subpath:path}")
async def proxy_post(subpath: str, request: Request):
    full_path = f"/api/v1/{subpath}"
    if full_path not in ALLOWED_PATHS:
        raise HTTPException(status_code=404, detail="Endpoint not permitted by SAHAAS proxy.")

    try:
        body = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON request body.")

    try:
        async with httpx.AsyncClient(timeout=UPSTREAM_TIMEOUT) as client:
            resp = await client.post(
                f"{SOTEAI_UPSTREAM_URL}{full_path}",
                json=body,
                headers=_upstream_headers(),
            )
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="SoteAI upstream timed out.")
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"SoteAI upstream connection failed: {exc}")

    try:
        data = resp.json()
    except Exception:
        data = {"detail": resp.text}

    return JSONResponse(status_code=resp.status_code, content=data)
