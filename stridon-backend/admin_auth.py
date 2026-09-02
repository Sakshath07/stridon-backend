"""
Admin authorization for backend endpoints.

Admin IDENTITY now lives entirely in Firebase — a signed-in Firebase user is
an admin iff a document with their uid exists in Firestore's `adminAccess`
collection (see firestore.rules' isAdmin(), and
stridon-backend/scripts/grant_admin.py, the only thing that creates one).
The dashboard reads Firestore directly for everything viewable, so it works
with no backend running at all.

This module exists for the small number of actions that still need the
backend specifically — ones that write somewhere a client can never be
trusted to write directly (e.g. resetting resource-usage counters). Two ways
to authorize such a request:

  1. A Firebase ID token (`Authorization: Bearer <token>`), verified against
     Google's keys via firebase-admin, then checked against `adminAccess`.
     This is what the admin dashboard sends — the same identity, re-checked
     server-side because a privileged write shouldn't trust a client-side
     rules pass alone.
  2. The legacy shared-secret `X-Admin-Key` header, for scripts/curl that
     don't want to run a Firebase sign-in flow.
"""

import hmac

from config import ADMIN_API_KEY
from firebase_admin_client import get_auth, get_db


class AdminAuthError(Exception):
    """Raised for any credential failure. Message is user-safe."""


def is_admin_uid(uid: str) -> bool:
    try:
        db = get_db()
    except RuntimeError as exc:
        raise AdminAuthError(str(exc)) from exc
    return db.collection("adminAccess").document(uid).get().exists


def verify_firebase_token(id_token: str) -> str:
    """Returns the uid encoded in a valid Firebase ID token, or raises."""
    try:
        auth = get_auth()
    except RuntimeError as exc:
        raise AdminAuthError(str(exc)) from exc
    try:
        decoded = auth.verify_id_token(id_token)
    except Exception as exc:  # noqa: BLE001 — firebase_admin's own token errors
        raise AdminAuthError("Invalid or expired sign-in — please sign in again.") from exc
    return decoded["uid"]


def check_request(bearer_token: str | None, admin_key: str | None) -> dict:
    """
    Authorizes one admin request by either accepted mechanism.

    Returns {"via": "firebase"|"key", "uid"|"username": ...}. Raises
    AdminAuthError with a message the frontend can show verbatim.
    """
    if bearer_token:
        uid = verify_firebase_token(bearer_token)
        if not is_admin_uid(uid):
            raise AdminAuthError("This account has no admin access granted.")
        return {"via": "firebase", "uid": uid}

    if admin_key:
        if not ADMIN_API_KEY:
            raise AdminAuthError("ADMIN_API_KEY is not set on the backend.")
        if not hmac.compare_digest(admin_key, ADMIN_API_KEY):
            raise AdminAuthError("Invalid admin key.")
        return {"via": "key", "username": "api-key"}

    raise AdminAuthError("Admin sign-in required.")
