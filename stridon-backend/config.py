import os
from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))

MODEL_DIR = os.path.join(BASE_DIR, "models")
DATA_DIR = os.path.join(BASE_DIR, "data")
DATASET_PATH = os.path.join(DATA_DIR, "stridon_dataset.csv")
MODEL_PATH = os.path.join(MODEL_DIR, "stridon_model.joblib")
PREPROCESSOR_PATH = os.path.join(MODEL_DIR, "preprocessor.joblib")
LABEL_ENCODER_PATH = os.path.join(MODEL_DIR, "label_encoder.joblib")

_raw_fb_creds_path = os.getenv("FIREBASE_CREDENTIALS_PATH", "firebase_credentials.json")
FIREBASE_CREDENTIALS_PATH = (
    _raw_fb_creds_path
    if os.path.isabs(_raw_fb_creds_path)
    else os.path.join(BASE_DIR, _raw_fb_creds_path)
)
# Alternative to the file path above: paste the *entire contents* of the
# service-account JSON as one env var. Same credential, just easier to set
# on hosts like Render where uploading a file isn't straightforward — you
# paste the JSON directly into the dashboard's env var editor instead.
# If both are set, the file path wins; this is the fallback.
FIREBASE_CREDENTIALS_JSON = os.getenv("FIREBASE_CREDENTIALS_JSON", "")

# ── Admin dashboard ──────────────────────────────────────────────────────────
# Admin identity lives in Firebase now, not here — see admin_auth.py and
# stridon-backend/scripts/grant_admin.py. A signed-in Firebase user is an
# admin iff a doc with their uid exists in Firestore's `adminAccess`
# collection. The dashboard reads Firestore directly (firestore.rules'
# isAdmin() enforces this) and needs no backend to sign in or to view.
#
# This key is only for a handful of backend actions that need a privileged
# write (e.g. resetting resource-usage counters) — used by scripts/curl that
# don't want to run a Firebase sign-in flow. The dashboard itself sends a
# Firebase ID token instead; see admin_auth.check_request().
ADMIN_API_KEY = os.getenv("ADMIN_API_KEY", "")

# ── Email OTP (signup verification) ──────────────────────────────────────────
OTP_TTL_MINUTES = int(os.getenv("OTP_TTL_MINUTES", "10"))
OTP_MAX_ATTEMPTS = int(os.getenv("OTP_MAX_ATTEMPTS", "5"))
SMTP_HOST = os.getenv("SMTP_HOST", "")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
SMTP_FROM = os.getenv("SMTP_FROM", SMTP_USER)
# When SMTP isn't configured, dev mode returns the OTP straight in the API
# response instead of emailing it, so signup still works locally. Never do
# this in prod — set OTP_DEV_MODE=false there.
OTP_DEV_MODE = os.getenv("OTP_DEV_MODE", "true").lower() == "true"

# ── Gemini (server-side — dynamic syllabus question generation) ─────────────
# Deliberately kept server-side only (unlike the frontend's VITE_GEMINI_API_KEY
# used for the Study Planner/Mentor) so the key isn't shipped to the browser
# for this feature.
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
# "-latest" alias so this doesn't go stale again the way gemini-2.0-flash did
# (retired for new callers — dated model names get sunset over time).
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-flash-latest")

# ── Syllabus scraping / caching ──────────────────────────────────────────────
SYLLABUS_CACHE_TTL_DAYS = int(os.getenv("SYLLABUS_CACHE_TTL_DAYS", "30"))
QUESTION_CACHE_TTL_DAYS = int(os.getenv("QUESTION_CACHE_TTL_DAYS", "7"))
# Chapter explanations change far less often than practice questions do (the
# underlying syllabus topic doesn't shift week to week), so this gets a much
# longer TTL than QUESTION_CACHE_TTL_DAYS.
CHAPTER_EXPLANATION_CACHE_TTL_DAYS = int(os.getenv("CHAPTER_EXPLANATION_CACHE_TTL_DAYS", "60"))

STREAMS = ["Science", "Commerce", "Arts"]

NUMERICAL_FEATURES = [
    "analytical_score", "creativity_score", "leadership_score",
    "communication_score", "problem_solving_score",
    "interest_science", "interest_mathematics", "interest_arts_culture",
    "interest_business_economics", "interest_social_humanities", "interest_technology",
]

BINARY_FEATURES = [
    "extracurricular_sports", "extracurricular_music_dance",
    "extracurricular_debate_mun", "extracurricular_coding_robotics",
    "extracurricular_ngo_social", "extracurricular_science_club",
]

CATEGORICAL_FEATURES = ["personality", "learning_style"]

ALL_FEATURES = NUMERICAL_FEATURES + BINARY_FEATURES + CATEGORICAL_FEATURES
TARGET = "recommended_stream"
