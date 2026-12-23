"""
STRIDON ML Backend
FastAPI application entry point.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import os
import sys

# Windows' default console codepage (cp1252) can't encode the emoji in the
# startup log lines below, which crashes `uvicorn main:app` before it ever
# binds a port — every local run failed with UnicodeEncodeError, which also
# took the OTP endpoints down since they never got a chance to start.
# reconfigure() is Python 3.7+; harmless no-op on hosts already using UTF-8.
for _stream in (sys.stdout, sys.stderr):
    if hasattr(_stream, "reconfigure"):
        _stream.reconfigure(encoding="utf-8")

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from api.routes import router
from api.admin_routes import router as admin_router
from api.otp_routes import router as otp_router
from api.syllabus_routes import router as syllabus_router
from api.usage_routes import router as usage_router
from config import MODEL_PATH, DATASET_PATH, DATA_DIR


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Auto-train on startup if no model exists."""
    if not os.path.exists(MODEL_PATH):
        print("⚠️  No trained model found. Auto-training with synthetic dataset...")
        from ml.dataset_generator import generate_dataset
        from ml.trainer import train

        os.makedirs(DATA_DIR, exist_ok=True)
        if not os.path.exists(DATASET_PATH):
            df = generate_dataset(1200)
            df.to_csv(DATASET_PATH, index=False)
            print(f"✅ Realistic synthetic dataset generated: {len(df)} rows")

        metrics = train(DATASET_PATH)
        print(f"✅ Model trained. Test accuracy: {metrics['test_accuracy']:.4f}")
    else:
        print("✅ Pre-trained model found. Ready to serve.")

    yield  # App runs here

    print("👋 STRIDON backend shutting down.")


app = FastAPI(
    title="STRIDON ML Backend",
    description=(
        "AI-powered stream recommendation and student guidance engine. "
        "Provides Science / Commerce / Arts recommendations with detailed "
        "reasoning derived from ML model internals — no external AI APIs."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# ── CORS ──────────────────────────────────────────────────────────────────────
# ALLOWED_ORIGINS is a comma-separated list of exact origins (e.g.
# "https://stridon.web.app,https://stridon.firebaseapp.com"). When unset,
# falls back to "*" with allow_credentials=False (browsers reject the
# wildcard+credentials combination).
_allowed_origins_env = os.getenv("ALLOWED_ORIGINS", "").strip()
_parsed_origins = [o.strip() for o in _allowed_origins_env.split(",") if o.strip()]
ALLOWED_ORIGINS = _parsed_origins or ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=bool(_parsed_origins),
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routes ─────────────────────────────────────────────────────────────────────
app.include_router(router, prefix="/api/v1")
app.include_router(admin_router, prefix="/api/v1")
app.include_router(otp_router, prefix="/api/v1")
app.include_router(syllabus_router, prefix="/api/v1")
app.include_router(usage_router, prefix="/api/v1")


@app.get("/", tags=["System"])
def root():
    return {
        "message": "STRIDON ML Backend is running 🚀",
        "docs": "/docs",
        "health": "/api/v1/health",
        "predict": "POST /api/v1/predict",
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
