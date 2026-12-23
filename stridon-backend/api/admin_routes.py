"""
STRIDON Admin API — resource-usage administration and (legacy) user lookups.

Admin IDENTITY is Firebase now (see admin_auth.py): the dashboard reads the
`users`, `testResults`, `streaks`, `dailyTasks`, `improvement` and
`resourceUsage` Firestore collections directly, with firestore.rules'
isAdmin() as the enforcement boundary — so viewing the dashboard needs no
backend running at all. The two endpoints in this file are for the small
set of actions that DO need the backend specifically: resetting usage
counters (a write no client is trusted to make itself) — plus the original
`/admin/users*` lookups, kept for scripts/automation even though the
frontend no longer calls them.

Every route here accepts a Firebase ID token (what the frontend sends) or
the legacy X-Admin-Key shared secret (for curl/scripts) — see
admin_auth.check_request().
"""

import os
import sys
from fastapi import APIRouter, HTTPException, Header

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import admin_auth
from firebase_admin_client import get_auth, get_db
from usage import get_usage, reset_usage

router = APIRouter()


def _require_admin(
    authorization: str | None = None,
    x_admin_key: str | None = None,
):
    """Authorizes an admin request, or raises 401/503 with a usable message."""
    bearer = None
    if authorization and authorization.lower().startswith("bearer "):
        bearer = authorization[7:].strip()

    try:
        return admin_auth.check_request(bearer, x_admin_key)
    except admin_auth.AdminAuthError as e:
        status = 503 if "not set on the backend" in str(e) else 401
        raise HTTPException(status_code=status, detail=str(e))


def _serialize(v):
    """Firestore returns DatetimeWithNanoseconds etc — make everything JSON-safe."""
    if hasattr(v, "isoformat"):
        return v.isoformat()
    if isinstance(v, dict):
        return {k: _serialize(x) for k, x in v.items()}
    if isinstance(v, list):
        return [_serialize(x) for x in v]
    return v


# ── Resource usage ───────────────────────────────────────────────────────────


@router.get("/admin/resources", tags=["Admin"])
def admin_resources(
    authorization: str | None = Header(default=None),
    x_admin_key: str | None = Header(default=None),
):
    """
    Every external resource STRIDON uses, with how many times each has
    actually been called. Catalog and counters both live in usage.py.
    The dashboard normally reads Firestore's resourceUsage collection
    directly instead — this exists for scripts/curl.
    """
    _require_admin(authorization, x_admin_key)
    return get_usage()


@router.post("/admin/resources/reset", tags=["Admin"])
def admin_resources_reset(
    authorization: str | None = Header(default=None),
    x_admin_key: str | None = Header(default=None),
):
    """Zeroes every usage counter (e.g. to measure a fresh window)."""
    _require_admin(authorization, x_admin_key)
    return {"cleared": reset_usage()}


# ── User directory (legacy — the dashboard reads Firestore directly now) ────


@router.get("/admin/users", tags=["Admin"])
def list_users(
    authorization: str | None = Header(default=None),
    x_admin_key: str | None = Header(default=None),
):
    """One Firestore read per user doc — fine at student-project scale."""
    _require_admin(authorization, x_admin_key)
    try:
        db = get_db()
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))

    users = []
    for doc in db.collection("users").stream():
        d = doc.to_dict() or {}
        users.append(_serialize({
            "uid": doc.id,
            "name": d.get("name"),
            "email": d.get("email"),
            "board": d.get("board"),
            "class": d.get("class"),
            "city": d.get("city"),
            "profileCompleted": d.get("profileCompleted", False),
            "questionnaireCompleted": d.get("questionnaireCompleted", False),
            "emailVerified": d.get("emailVerified", False),
            "phoneVerified": d.get("phoneVerified", False),
            "recommendedStream": d.get("recommendedStream"),
            "createdAt": d.get("createdAt"),
            "updatedAt": d.get("updatedAt"),
        }))

    users.sort(key=lambda u: u.get("createdAt") or "", reverse=True)
    return {"count": len(users), "users": users}


@router.get("/admin/users/{uid}", tags=["Admin"])
def get_user_detail(
    uid: str,
    authorization: str | None = Header(default=None),
    x_admin_key: str | None = Header(default=None),
):
    """Everything STRIDON knows about one user, assembled in one call."""
    _require_admin(authorization, x_admin_key)
    try:
        db = get_db()
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))

    profile_ref = db.collection("users").document(uid)
    profile_snap = profile_ref.get()
    if not profile_snap.exists:
        raise HTTPException(status_code=404, detail=f"No user with uid={uid}")

    def single(collection):
        snap = db.collection(collection).document(uid).get()
        return _serialize(snap.to_dict()) if snap.exists else None

    test_results = []
    for doc in db.collection("testResults").where("uid", "==", uid).stream():
        d = doc.to_dict() or {}
        d["id"] = doc.id
        test_results.append(_serialize(d))
    test_results.sort(key=lambda r: r.get("completedAt") or r.get("createdAt") or "", reverse=True)

    return {
        "uid": uid,
        "profile": _serialize(profile_snap.to_dict()),
        "streak": single("streaks"),
        "dailyTasks": single("dailyTasks"),
        "improvement": single("improvement"),
        "testResults": test_results,
        "testResultsCount": len(test_results),
    }


# Every collection keyed uid == doc id, deleted outright.
_UID_KEYED_COLLECTIONS = (
    "users", "streaks", "dailyTasks", "rl_state", "achievements",
    "confidence", "questionHistory", "emailOtps", "improvement",
    "streamHistory", "scenarioChallenge", "skillProgress", "schoolDirectory",
)
# Collections where a field equals the student's uid — every matching doc
# across these gets deleted too.
_UID_FIELD_QUERIES = (
    ("testResults", "uid"),
    ("pulseChecks", "uid"),
    ("shareLinks", "uid"),
    ("predictionFeedback", "uid"),
    ("taskCompletions", "uid"),
    ("classInvites", "studentUid"),
    ("parentLinks", "studentUid"),
    ("familyCodes", "studentUid"),
)


@router.delete("/admin/users/{uid}", tags=["Admin"])
def delete_user(
    uid: str,
    authorization: str | None = Header(default=None),
    x_admin_key: str | None = Header(default=None),
):
    """
    Permanently removes one student: their Firebase Auth account (so they
    can't just sign back in and regenerate a `users/{uid}` doc) plus every
    Firestore document keyed to their uid — profile, tests, streaks, daily
    tasks, adaptive-difficulty state, achievements, confidence scores,
    question history, pulse checks, share links, stream history, scenario
    challenge, skill progress, school directory entry, invites, parent links,
    family codes, task completions, prediction feedback, message threads,
    and any pending email OTP.
    Irreversible — the dashboard confirms with the admin before calling this.
    """
    _require_admin(authorization, x_admin_key)
    try:
        db = get_db()
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))

    deleted_docs = 0
    for coll in _UID_KEYED_COLLECTIONS:
        ref = db.collection(coll).document(uid)
        if ref.get().exists:
            ref.delete()
            deleted_docs += 1

    for coll, field in _UID_FIELD_QUERIES:
        for snap in db.collection(coll).where(field, "==", uid).stream():
            snap.reference.delete()
            deleted_docs += 1

    for snap in db.collection("messageThreads").where("participants", "array_contains", uid).stream():
        snap.reference.delete()
        deleted_docs += 1

    try:
        fb_auth = get_auth()
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))

    auth_account_deleted = False
    try:
        fb_auth.delete_user(uid)
        auth_account_deleted = True
    except fb_auth.UserNotFoundError:
        # No Auth account for this uid (already gone, or a Firestore-only
        # test doc) — the end state is the same either way, not an error.
        pass
    except Exception as e:  # noqa: BLE001 — surface any other Admin SDK failure
        raise HTTPException(
            status_code=502,
            detail=f"Deleted {deleted_docs} Firestore document(s), but removing the Auth account failed: {e}",
        )

    return {"uid": uid, "deletedDocs": deleted_docs, "authAccountDeleted": auth_account_deleted}
