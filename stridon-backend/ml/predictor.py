"""
STRIDON Predictor
Loads the trained model, runs prediction, extracts SHAP values,
and calls the reasoning engine to produce a full student report.
"""

import os
import sys
import joblib
import numpy as np
import pandas as pd

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from config import (
    MODEL_PATH, PREPROCESSOR_PATH, LABEL_ENCODER_PATH,
    NUMERICAL_FEATURES, BINARY_FEATURES, CATEGORICAL_FEATURES,
)
from ml.reasoning_engine import build_reasoning

ALL_FEATURES = NUMERICAL_FEATURES + BINARY_FEATURES + CATEGORICAL_FEATURES


class STRIDONPredictor:
    """Singleton-style predictor. Load once, predict many times."""

    def __init__(self):
        self._pipeline = None
        self._label_encoder = None
        self._baseline: np.ndarray | None = None
        self._feature_names: list[str] = []

    def _ensure_loaded(self):
        if self._pipeline is not None:
            return
        if not os.path.exists(MODEL_PATH):
            raise RuntimeError(
                "Model not found. Please train the model first by calling POST /api/v1/train "
                "or running: python ml/trainer.py"
            )
        self._pipeline = joblib.load(MODEL_PATH)
        self._label_encoder = joblib.load(LABEL_ENCODER_PATH)

        preprocessor = self._pipeline.named_steps["preprocessor"]

        # Reference/baseline row used for per-feature attribution below
        # (median-ish values — same reference point the old SHAP explainer used).
        bg = pd.DataFrame(
            [[3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 0, 0, 0, 0, 0, 0, "ambivert", "visual"]],
            columns=ALL_FEATURES,
        )
        self._baseline = np.asarray(preprocessor.transform(bg))[0]
        self._feature_names = ALL_FEATURES
        print("✅ STRIDON predictor loaded.")

    def _df_from_input(self, features: dict) -> pd.DataFrame:
        row = {f: features.get(f, 0) for f in ALL_FEATURES}
        return pd.DataFrame([row])

    def predict(self, features: dict) -> dict:
        """
        Run full prediction + SHAP reasoning for a student.

        Args:
            features: dict with all student feature values from the quiz.

        Returns:
            Full prediction result including recommendation, confidence,
            SHAP values, career paths, issues, and detailed reasoning.
        """
        self._ensure_loaded()

        df = self._df_from_input(features)

        # ── Model prediction ───────────────────────────────
        probs = self._pipeline.predict_proba(df)[0]
        classes = self._label_encoder.classes_
        predicted_idx = int(np.argmax(probs))
        predicted_stream = classes[predicted_idx]
        confidence = float(probs[predicted_idx])
        all_probs = {cls: float(p) for cls, p in zip(classes, probs)}

        # ── Per-feature attribution ────────────────────────
        # For each feature, swap in the baseline value and see how much the
        # predicted class's probability drops — the difference is that
        # feature's contribution (positive = its actual value pushed the
        # probability up toward the predicted stream; negative = pushed it
        # down). This is a leave-one-out ablation against the RandomForest
        # directly, not true Shapley decomposition (interactions between
        # features aren't split out), but it's a fast, dependency-free stand-in
        # for the SHAP explainer this used to use — SHAP's numba/llvmlite
        # dependencies pushed the deployed function bundle over the platform's
        # size limit, so this needed to go.
        preprocessor = self._pipeline.named_steps["preprocessor"]
        rf_model = self._pipeline.named_steps["classifier"].estimators_[0]
        gbm_model = self._pipeline.named_steps["classifier"].estimators_[1]

        X_row = np.asarray(preprocessor.transform(df))[0]
        actual_prob = float(rf_model.predict_proba(X_row.reshape(1, -1))[0][predicted_idx])

        # ── Ensemble transparency ──────────────────────────
        # The VotingClassifier only ever surfaces its combined, weighted
        # verdict — a student never sees that it's actually two separate
        # models (RandomForest + GradientBoosting) voting, or whether they
        # agreed. Reporting both individually here lets the UI show genuine
        # "2 models agree" / "models disagree, RF weighted higher" framing
        # instead of a single opaque number.
        rf_probs_full = rf_model.predict_proba(X_row.reshape(1, -1))[0]
        gbm_probs_full = gbm_model.predict_proba(X_row.reshape(1, -1))[0]
        rf_idx = int(np.argmax(rf_probs_full))
        gbm_idx = int(np.argmax(gbm_probs_full))
        model_votes = {
            "random_forest": {
                "stream": str(classes[rf_idx]),
                "confidence": round(float(rf_probs_full[rf_idx]), 4),
                "weight": 2,
            },
            "gradient_boosting": {
                "stream": str(classes[gbm_idx]),
                "confidence": round(float(gbm_probs_full[gbm_idx]), 4),
                "weight": 1,
            },
            "agreement": bool(classes[rf_idx] == classes[gbm_idx]),
        }

        contributions = []
        for i in range(len(X_row)):
            perturbed = X_row.copy()
            perturbed[i] = self._baseline[i]
            perturbed_prob = float(rf_model.predict_proba(perturbed.reshape(1, -1))[0][predicted_idx])
            contributions.append(actual_prob - perturbed_prob)

        # Build (feature, contribution, actual_value) tuples
        shap_tuples = [
            (self._feature_names[i], float(contributions[i]), features.get(self._feature_names[i], 0))
            for i in range(len(self._feature_names))
        ]

        # ── Reasoning ─────────────────────────────────────
        reasoning = build_reasoning(
            stream=predicted_stream,
            confidence=confidence,
            features=features,
            shap_values=shap_tuples,
            all_probabilities=all_probs,
        )

        # Top feature importances (for UI display)
        top_features = sorted(shap_tuples, key=lambda x: abs(x[1]), reverse=True)[:8]
        feature_importance_display = [
            {
                "feature": feat,
                "shap_value": round(sv, 4),
                "actual_value": av,
                "impact": "positive" if sv > 0 else "negative",
            }
            for feat, sv, av in top_features
        ]

        return {
            "recommended_stream": predicted_stream,
            "confidence": round(confidence, 4),
            "all_probabilities": {k: round(v, 4) for k, v in all_probs.items()},
            "reasoning": reasoning,
            "feature_importance": feature_importance_display,
            "model_votes": model_votes,
        }


# Global singleton
_predictor_instance: STRIDONPredictor | None = None


def get_predictor() -> STRIDONPredictor:
    global _predictor_instance
    if _predictor_instance is None:
        _predictor_instance = STRIDONPredictor()
    return _predictor_instance
