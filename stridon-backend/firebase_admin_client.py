"""
Lazy firebase-admin bootstrap.

Server-side Firestore/Auth access (bypasses client security rules) — used by
the admin dashboard, OTP verification, and syllabus/question caching. Any
route that needs it should call get_db() / get_auth() rather than importing
firebase_admin directly, so a missing/invalid service account degrades to a
clear 503 instead of crashing the whole app at import time.
"""

import json
import os
import threading

_lock = threading.Lock()
_app = None
_init_error = None


def _init():
    global _app, _init_error
    if _app is not None or _init_error is not None:
        return
    with _lock:
        if _app is not None or _init_error is not None:
            return
        try:
            import firebase_admin
            from firebase_admin import credentials

            from config import FIREBASE_CREDENTIALS_PATH, FIREBASE_CREDENTIALS_JSON

            if os.path.exists(FIREBASE_CREDENTIALS_PATH):
                cred = credentials.Certificate(FIREBASE_CREDENTIALS_PATH)
                _app = firebase_admin.initialize_app(cred)
            elif FIREBASE_CREDENTIALS_JSON.strip():
                # Pasted-as-env-var service account (Render/Railway-friendly —
                # no file upload needed). Accepts either raw JSON or the same
                # JSON base64-encoded, since some hosts mangle raw newlines
                # inside env var values.
                raw = FIREBASE_CREDENTIALS_JSON.strip()
                try:
                    info = json.loads(raw)
                except json.JSONDecodeError:
                    import base64
                    info = json.loads(base64.b64decode(raw).decode("utf-8"))
                cred = credentials.Certificate(info)
                _app = firebase_admin.initialize_app(cred)
            elif os.getenv("GOOGLE_APPLICATION_CREDENTIALS"):
                _app = firebase_admin.initialize_app(credentials.ApplicationDefault())
            else:
                _init_error = (
                    "No Firebase service account found. Set FIREBASE_CREDENTIALS_PATH "
                    "to a service-account JSON file, FIREBASE_CREDENTIALS_JSON to its "
                    "raw contents, or GOOGLE_APPLICATION_CREDENTIALS."
                )
        except Exception as e:  # noqa: BLE001
            _init_error = f"firebase-admin init failed: {e}"


def get_db():
    """Returns a Firestore client, or raises RuntimeError with a clear reason."""
    _init()
    if _init_error:
        raise RuntimeError(_init_error)
    from firebase_admin import firestore
    return firestore.client(_app)


def get_auth():
    """Returns the firebase_admin.auth module, bound to the initialized app."""
    _init()
    if _init_error:
        raise RuntimeError(_init_error)
    from firebase_admin import auth
    return auth


def status():
    _init()
    return {"available": _init_error is None, "error": _init_error}
