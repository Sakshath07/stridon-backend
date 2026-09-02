"""
Minimal Gemini REST client — no google-generativeai SDK dependency.

The SDK pulls in grpc/protobuf/google-api-core, which pushed the deployed
Vercel function bundle over the platform's 500MB size limit. This hits the
same generateContent REST endpoint directly with `requests` (already a
dependency), mirroring the pattern the frontend already uses in
src/lib/providers/gemini.js.
"""

import requests

BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"


def call_gemini(prompt: str, generation_config: dict, timeout: float, api_key: str, model: str) -> str:
    """
    generation_config uses the REST API's camelCase keys directly, e.g.
    {"responseMimeType": "application/json", "temperature": 0.9}.
    Raises on any HTTP error, missing candidates, or empty text.
    """
    resp = requests.post(
        f"{BASE_URL}/{model}:generateContent",
        params={"key": api_key},
        json={
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": generation_config,
        },
        timeout=timeout,
    )
    resp.raise_for_status()
    data = resp.json()
    candidates = data.get("candidates") or []
    if not candidates:
        raise RuntimeError("Gemini returned no candidates")
    parts = candidates[0].get("content", {}).get("parts", [])
    text = "".join(p.get("text", "") for p in parts)
    if not text:
        raise RuntimeError("Gemini returned empty text")
    return text
