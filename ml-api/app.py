"""
app.py — STRIDON Phase 10: Flask ML API Server
Serves Random Forest stream predictions via REST API.

Endpoints:
    POST /predict  — Predict stream from student features
    GET  /health   — Health check + model info

Usage:
    python train_model.py   # First, train the model
    python app.py           # Then start the server
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import joblib
import numpy as np
import os

app = Flask(__name__)
CORS(app, origins=['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'])

# ── Load model ────────────────────────────────────────────────────────────────
MODEL_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'stream_model.pkl')
model_data = None

def load_model():
    global model_data
    if os.path.exists(MODEL_PATH):
        model_data = joblib.load(MODEL_PATH)
        print(f"✅ Model loaded: v{model_data.get('version','?')} | Accuracy: {model_data.get('accuracy',0):.3f}")
    else:
        print("⚠  stream_model.pkl not found — run train_model.py first")

STREAMS = ['stem', 'arts', 'commerce', 'humanities']
PERSONALITIES = ['analytical', 'creative', 'methodical', 'logical', 'leader', 'empathetic']
LEARNING_STYLES = ['visual', 'auditory', 'reading', 'kinesthetic']
STREAM_LABELS = {
    'stem': 'Science (PCM/PCB)',
    'arts': 'Arts',
    'commerce': 'Commerce',
    'humanities': 'Humanities',
}

def build_feature_vector(data):
    """Convert JSON request body into the feature vector expected by the model."""
    features = {}

    # Interest area (one-hot)
    interest = data.get('interestArea', 'stem')
    for s in STREAMS:
        features[f'interest_{s}'] = 1 if s == interest else 0

    # Personality (one-hot)
    personality = data.get('personality', 'analytical')
    for p in PERSONALITIES:
        features[f'personality_{p}'] = 1 if p == personality else 0

    # Learning style (one-hot)
    style = data.get('learningStyle', 'visual')
    for ls in LEARNING_STYLES:
        features[f'learning_{ls}'] = 1 if ls == style else 0

    # Subject scores
    features['math_score'] = float(data.get('mathScore', 50))
    features['science_score'] = float(data.get('scienceScore', 50))
    features['english_score'] = float(data.get('englishScore', 50))
    features['social_score'] = float(data.get('socialScore', 50))

    # Derived
    subj_scores = [features['math_score'], features['science_score'],
                   features['english_score'], features['social_score']]
    features['avg_test_score'] = float(data.get('avgTestScore', np.mean(subj_scores)))
    features['avg_engagement'] = float(data.get('avgEngagement', 50))
    features['study_hours'] = float(data.get('studyHours', 2))
    features['goal_alignment'] = float(data.get('goalAlignment', 0.5))
    features['test_count'] = int(data.get('testCount', 0))

    return features


@app.route('/predict', methods=['POST'])
def predict():
    """Predict stream from student profile features."""
    if model_data is None:
        return jsonify({'error': 'Model not loaded. Run train_model.py first.'}), 503

    try:
        data = request.get_json(force=True)
    except Exception:
        return jsonify({'error': 'Invalid JSON body'}), 400

    try:
        features = build_feature_vector(data)
        feature_cols = model_data['feature_columns']

        # Build feature array in the correct column order
        X = np.array([[features.get(col, 0) for col in feature_cols]])

        model = model_data['model']
        prediction = model.predict(X)[0]
        probabilities = model.predict_proba(X)[0]

        # Map probabilities to stream names
        classes = model.classes_
        prob_map = {}
        for cls, prob in zip(classes, probabilities):
            prob_map[cls] = round(float(prob) * 100, 1)

        confidence = round(float(max(probabilities)) * 100, 1)

        # Feature importances
        importances = dict(zip(feature_cols, model.feature_importances_))
        top_features = sorted(importances.items(), key=lambda x: -x[1])[:5]

        return jsonify({
            'stream': prediction,
            'streamLabel': STREAM_LABELS.get(prediction, prediction),
            'confidence': confidence,
            'probabilities': prob_map,
            'topFeatures': [{'feature': f, 'importance': round(float(v), 4)} for f, v in top_features],
            'modelInfo': f"RF v{model_data.get('version', '1.0')} | {model_data.get('n_estimators', 100)} trees | acc={model_data.get('accuracy', 0):.2f}",
        })

    except Exception as e:
        return jsonify({'error': f'Prediction failed: {str(e)}'}), 500


@app.route('/health', methods=['GET'])
def health():
    """Health check endpoint."""
    return jsonify({
        'status': 'ok' if model_data else 'no_model',
        'model_loaded': model_data is not None,
        'version': model_data.get('version', 'N/A') if model_data else 'N/A',
        'accuracy': model_data.get('accuracy', 0) if model_data else 0,
        'n_estimators': model_data.get('n_estimators', 0) if model_data else 0,
        'features': len(model_data.get('feature_columns', [])) if model_data else 0,
        'classes': model_data.get('classes', []) if model_data else [],
    })


if __name__ == '__main__':
    load_model()
    print("\n🚀 STRIDON ML API starting on http://localhost:5000")
    print("   POST /predict  — Predict stream")
    print("   GET  /health   — Health check\n")
    app.run(host='0.0.0.0', port=5000, debug=True)