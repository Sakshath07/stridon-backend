"""
Resource usage counters for the STRIDON admin dashboard.

WHY: the admin page listed the external resources the app depends on, but had
no idea whether any of them were actually being hit — "Groq: Configured" told
an operator that a key exists, not that a single request had ever gone
through it. This module keeps a real per-resource call counter so the
dashboard can show what is genuinely in use, what is configured-but-idle, and
what is failing.

Where the counts live: Firestore collection `resourceUsage`, one doc per
resource key, incremented atomically. Firestore is optional — with no service
account configured the counters fall back to an in-process dict so the
dashboard still works locally, but they reset when the server restarts (the
API response reports which mode is active so the UI can be honest about it).

Server-side resources are recorded by the routes that call them. Client-side
resources (Groq/Gemini from the browser, Firebase Auth, Firestore reads) are
reported by the frontend via POST /api/v1/usage — see src/lib/usageTracker.js.
Only keys in RESOURCE_CATALOG are accepted, so that endpoint can't be used to
write arbitrary documents.
"""

import threading
import time
from datetime import datetime, timezone

from firebase_admin_client import get_db

COLLECTION = "resourceUsage"

# The complete list of external resources STRIDON depends on. This is the
# single source of truth — the admin dashboard renders whatever is here, so
# adding a new provider/service means adding one row here plus a
# record_usage() call at the place that actually uses it.
RESOURCE_CATALOG = [
    {
        "key": "firebase_auth",
        "name": "Firebase Authentication",
        "category": "Auth & Identity",
        "provider": "Google Firebase",
        "side": "client",
        "purpose": "Email/password sign-in, session persistence, account creation.",
        "env": "VITE_FIREBASE_API_KEY",
    },
    {
        "key": "firestore",
        "name": "Cloud Firestore",
        "category": "Database",
        "provider": "Google Firebase",
        "side": "both",
        "purpose": "User profiles, test results, streaks, RL state, caches.",
        "env": "VITE_FIREBASE_PROJECT_ID",
    },
    {
        "key": "ml_predict",
        "name": "STRIDON ML model (/predict)",
        "category": "ML / Prediction",
        "provider": "self-hosted (FastAPI + scikit-learn)",
        "side": "server",
        "purpose": "Random Forest stream recommendation with SHAP reasoning.",
        "env": None,
    },
    {
        "key": "groq_chat",
        "name": "Groq API",
        "category": "AI Providers",
        "provider": "Groq",
        "side": "client",
        "purpose": "Study Plan / Mentor generation — primary provider.",
        "env": "VITE_GROQ_API_KEY",
    },
    {
        "key": "gemini_chat",
        "name": "Gemini API (browser)",
        "category": "AI Providers",
        "provider": "Google AI Studio",
        "side": "client",
        "purpose": "Study Plan / Mentor generation — fallback provider.",
        "env": "VITE_GEMINI_API_KEY",
    },
    {
        "key": "gemini_questions",
        "name": "Gemini API (server)",
        "category": "AI Providers",
        "provider": "Google AI Studio",
        "side": "server",
        "purpose": "Writes syllabus-grounded MCQs. Key stays server-side.",
        "env": "GEMINI_API_KEY",
    },
    {
        "key": "gemini_chapter_explanation",
        "name": "Gemini Chapter Tutor (server)",
        "category": "AI Providers",
        "provider": "Google AI Studio",
        "side": "server",
        "purpose": "Generates chapter explanations cached in Firestore. Key stays server-side.",
        "env": "GEMINI_API_KEY",
    },
    {
        "key": "syllabus_scrape",
        "name": "Board syllabus fetcher",
        "category": "Content Sources",
        "provider": "cbseacademic.nic.in / cisce.org",
        "side": "server",
        "purpose": "Live curriculum pages per board/class/subject, cached 30 days.",
        "env": None,
    },
    {
        "key": "smtp_otp",
        "name": "SMTP email delivery",
        "category": "Messaging",
        "provider": "configured SMTP host",
        "side": "server",
        "purpose": "Sends the 6-digit signup verification code.",
        "env": "SMTP_HOST",
    },
    {
        "key": "live_career_data",
        "name": "Live career data cache",
        "category": "Content Sources",
        "provider": "Firestore (liveCareerData)",
        "side": "client",
        "purpose": "Exam dates + hiring trends, 45-day staleness window.",
        "env": None,
    },
]

RESOURCE_KEYS = {r["key"] for r in RESOURCE_CATALOG}

# In-process fallback, used when Firestore isn't reachable. Not durable —
# reported as such by get_usage()["storage"].
_lock = threading.Lock()
_memory: dict[str, dict] = {}


def _now_iso():
    return datetime.now(timezone.utc).isoformat()


def _record_memory(key: str, ok: bool):
    with _lock:
        row = _memory.setdefault(
            key,
            {"count": 0, "ok": 0, "fail": 0, "firstUsedAt": _now_iso(), "lastUsedAt": None},
        )
        row["count"] += 1
        row["ok" if ok else "fail"] += 1
        row["lastUsedAt"] = _now_iso()


def record_usage(key: str, ok: bool = True) -> None:
    """
    Count one call to `key`. Never raises: a counter failing must not take
    down the feature being counted, so every error path degrades to the
    in-memory store and moves on.
    """
    if key not in RESOURCE_KEYS:
        return
    try:
        from firebase_admin import firestore

        db = get_db()
        db.collection(COLLECTION).document(key).set(
            {
                "count": firestore.Increment(1),
                "ok": firestore.Increment(1 if ok else 0),
                "fail": firestore.Increment(0 if ok else 1),
                "lastUsedAt": _now_iso(),
                "lastUsedTs": time.time(),
            },
            merge=True,
        )
    except Exception:  # noqa: BLE001 — Firestore down, no creds, quota, anything
        _record_memory(key, ok)


def _read_counts() -> tuple[dict, str]:
    """Returns (counts_by_key, storage_mode)."""
    try:
        db = get_db()
        counts = {}
        for doc in db.collection(COLLECTION).stream():
            counts[doc.id] = doc.to_dict() or {}
        # Merge anything recorded in-memory before Firestore came up.
        with _lock:
            for key, row in _memory.items():
                if key not in counts:
                    counts[key] = dict(row)
                else:
                    counts[key]["count"] = counts[key].get("count", 0) + row["count"]
        return counts, "firestore"
    except Exception:  # noqa: BLE001
        with _lock:
            return {k: dict(v) for k, v in _memory.items()}, "memory"


def get_usage() -> dict:
    """Catalog + live counts, shaped for the admin dashboard."""
    counts, storage = _read_counts()

    resources = []
    for entry in RESOURCE_CATALOG:
        row = counts.get(entry["key"], {})
        count = int(row.get("count", 0) or 0)
        fail = int(row.get("fail", 0) or 0)
        resources.append(
            {
                **entry,
                "count": count,
                "ok": int(row.get("ok", 0) or 0),
                "fail": fail,
                "lastUsedAt": row.get("lastUsedAt"),
                # An operator's three questions answered in one field: is it
                # wired up, is it working, is anything actually touching it.
                "status": (
                    "failing"
                    if (count and fail and fail / count > 0.25)
                    else "active"
                    if count
                    else "idle"
                ),
            }
        )

    resources.sort(key=lambda r: (-r["count"], r["name"]))
    return {
        "resources": resources,
        "totalCalls": sum(r["count"] for r in resources),
        "totalFailures": sum(r["fail"] for r in resources),
        "activeCount": sum(1 for r in resources if r["count"] > 0),
        "resourceCount": len(resources),
        "storage": storage,
    }


def reset_usage() -> int:
    """Zeroes every counter. Returns how many resource docs were cleared."""
    cleared = 0
    try:
        db = get_db()
        for doc in db.collection(COLLECTION).stream():
            doc.reference.delete()
            cleared += 1
    except Exception:  # noqa: BLE001
        pass
    with _lock:
        cleared += len(_memory)
        _memory.clear()
    return cleared
