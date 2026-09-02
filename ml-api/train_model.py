"""
train_model.py — STRIDON Phase 10: Random Forest Stream Prediction Model
Generates synthetic student profiles, trains a Random Forest classifier,
cross-validates, and exports the trained model to stream_model.pkl.

Usage:
    python train_model.py

Output:
    stream_model.pkl   — Trained model
    Console            — Cross-validation accuracy report
"""

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import StratifiedKFold, cross_val_score
from sklearn.metrics import classification_report, confusion_matrix
import joblib
import os
import random

random.seed(42)
np.random.seed(42)

# ── Feature engineering ───────────────────────────────────────────────────────
# Each student profile has these features:
# 1. interest_stem, interest_arts, interest_commerce, interest_humanities (one-hot)
# 2. personality (6 categories → one-hot)
# 3. learning_style (4 categories → one-hot)
# 4. avg_test_score (0-100)
# 5. avg_engagement (0-100)
# 6. math_score, science_score, english_score, social_score (0-100)
# 7. study_hours_per_day (1-10)
# 8. goal_alignment (0-1 float)
# 9. test_count (0-50)

STREAMS = ['stem', 'arts', 'commerce', 'humanities']
PERSONALITIES = ['analytical', 'creative', 'methodical', 'logical', 'leader', 'empathetic']
LEARNING_STYLES = ['visual', 'auditory', 'reading', 'kinesthetic']

# ── Stream-personality affinity matrix ────────────────────────────────────────
# Higher value = stronger natural affinity
STREAM_PERSONALITY = {
    'stem':       {'analytical': 0.9, 'logical': 0.85, 'methodical': 0.7, 'creative': 0.4, 'leader': 0.3, 'empathetic': 0.2},
    'arts':       {'creative': 0.9, 'empathetic': 0.7, 'leader': 0.5, 'analytical': 0.2, 'logical': 0.25, 'methodical': 0.3},
    'commerce':   {'leader': 0.85, 'analytical': 0.75, 'logical': 0.7, 'methodical': 0.65, 'creative': 0.3, 'empathetic': 0.4},
    'humanities':  {'empathetic': 0.85, 'creative': 0.65, 'leader': 0.6, 'methodical': 0.5, 'analytical': 0.4, 'logical': 0.45},
}

# ── Subject score tendencies by stream ────────────────────────────────────────
SUBJECT_TENDENCIES = {
    'stem':      {'math': (72, 15), 'science': (75, 12), 'english': (55, 18), 'social': (50, 20)},
    'arts':      {'math': (45, 18), 'science': (50, 16), 'english': (72, 14), 'social': (65, 16)},
    'commerce':  {'math': (70, 14), 'science': (55, 16), 'english': (62, 15), 'social': (60, 17)},
    'humanities': {'math': (48, 18), 'science': (52, 17), 'english': (68, 14), 'social': (75, 12)},
}


def generate_student(stream_label):
    """Generate a synthetic student profile for a given stream."""
    profile = {}

    # Interest area (strongly correlated with stream)
    for s in STREAMS:
        if s == stream_label:
            profile[f'interest_{s}'] = 1
        else:
            # Small chance of cross-interest
            profile[f'interest_{s}'] = 1 if random.random() < 0.05 else 0

    # Personality — weighted by affinity
    affinities = STREAM_PERSONALITY[stream_label]
    weights = [affinities[p] for p in PERSONALITIES]
    total = sum(weights)
    probs = [w / total for w in weights]
    chosen_personality = np.random.choice(PERSONALITIES, p=probs)
    for p in PERSONALITIES:
        profile[f'personality_{p}'] = 1 if p == chosen_personality else 0

    # Learning style — slight variation
    style_probs = {
        'stem': [0.35, 0.15, 0.20, 0.30],
        'arts': [0.40, 0.20, 0.15, 0.25],
        'commerce': [0.25, 0.20, 0.35, 0.20],
        'humanities': [0.20, 0.25, 0.40, 0.15],
    }
    chosen_style = np.random.choice(LEARNING_STYLES, p=style_probs[stream_label])
    for ls in LEARNING_STYLES:
        profile[f'learning_{ls}'] = 1 if ls == chosen_style else 0

    # Subject scores
    for subj, (mean, std) in SUBJECT_TENDENCIES[stream_label].items():
        score = np.clip(np.random.normal(mean, std), 10, 100)
        profile[f'{subj}_score'] = round(score, 1)

    # Average test score
    subj_scores = [profile[f'{s}_score'] for s in ['math', 'science', 'english', 'social']]
    profile['avg_test_score'] = round(np.mean(subj_scores), 1)

    # Engagement score (correlated with performance)
    eng_base = 40 + (profile['avg_test_score'] - 50) * 0.5
    profile['avg_engagement'] = round(np.clip(eng_base + np.random.normal(0, 12), 15, 100), 1)

    # Study hours per day
    hours_map = {'stem': (3.5, 1.5), 'arts': (2.5, 1.2), 'commerce': (3.0, 1.3), 'humanities': (2.8, 1.4)}
    mean_h, std_h = hours_map[stream_label]
    profile['study_hours'] = round(np.clip(np.random.normal(mean_h, std_h), 0.5, 10), 1)

    # Goal alignment (higher for students who have clear goals matching their stream)
    profile['goal_alignment'] = round(np.clip(np.random.beta(4, 2), 0.1, 1.0), 2)

    # Test count
    profile['test_count'] = int(np.clip(np.random.poisson(8), 0, 50))

    return profile


def generate_dataset(n_samples=800):
    """Generate balanced synthetic dataset."""
    samples_per_stream = n_samples // len(STREAMS)
    data = []

    for stream in STREAMS:
        for _ in range(samples_per_stream):
            profile = generate_student(stream)
            profile['stream'] = stream
            data.append(profile)

    # Add some noise: 5% of samples have misaligned interest vs stream
    for i in range(len(data)):
        if random.random() < 0.05:
            other_stream = random.choice([s for s in STREAMS if s != data[i]['stream']])
            data[i][f'interest_{data[i]["stream"]}'] = 0
            data[i][f'interest_{other_stream}'] = 1

    random.shuffle(data)
    return pd.DataFrame(data)


def train_model():
    print("=" * 60)
    print("  STRIDON — Random Forest Stream Prediction Model")
    print("  Phase 10: ML Model Training")
    print("=" * 60)

    # Generate dataset
    print("\n📊 Generating synthetic dataset...")
    df = generate_dataset(800)
    print(f"   Dataset: {len(df)} samples, {len(STREAMS)} classes")
    print(f"   Class distribution:\n{df['stream'].value_counts().to_string()}")

    # Prepare features and labels
    feature_cols = [c for c in df.columns if c != 'stream']
    X = df[feature_cols].values
    y = df['stream'].values

    print(f"\n📐 Feature count: {len(feature_cols)}")
    print(f"   Features: {feature_cols}")

    # Train Random Forest
    print("\n🌳 Training Random Forest...")
    model = RandomForestClassifier(
        n_estimators=100,
        max_depth=10,
        min_samples_leaf=3,
        min_samples_split=5,
        class_weight='balanced',
        random_state=42,
        n_jobs=-1,
    )
    model.fit(X, y)
    print("   ✓ Model trained successfully")

    # Cross-validation
    print("\n🔄 5-Fold Stratified Cross-Validation...")
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    scores = cross_val_score(model, X, y, cv=cv, scoring='accuracy')
    print(f"   Fold scores: {[f'{s:.3f}' for s in scores]}")
    print(f"   Mean accuracy: {scores.mean():.3f} ± {scores.std():.3f}")

    if scores.mean() < 0.80:
        print("   ⚠  Accuracy below 80% target — consider tuning hyperparameters")
    else:
        print("   ✅ Accuracy above 80% target — PASS")

    # Detailed classification report
    y_pred = model.predict(X)
    print(f"\n📋 Classification Report (on full training set):")
    print(classification_report(y, y_pred, target_names=STREAMS))

    # Feature importances
    importances = sorted(zip(feature_cols, model.feature_importances_), key=lambda x: -x[1])
    print("🔍 Top 10 Feature Importances:")
    for feat, imp in importances[:10]:
        bar = '█' * int(imp * 50)
        print(f"   {feat:25s} {imp:.4f}  {bar}")

    # Save model
    model_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'stream_model.pkl')
    model_data = {
        'model': model,
        'feature_columns': feature_cols,
        'classes': STREAMS,
        'version': '1.0.0',
        'accuracy': float(scores.mean()),
        'n_estimators': 100,
        'max_depth': 10,
    }
    joblib.dump(model_data, model_path)
    print(f"\n💾 Model saved to: {model_path}")
    print(f"   File size: {os.path.getsize(model_path) / 1024:.1f} KB")
    print("\n✅ Training complete!")
    return model_data


if __name__ == '__main__':
    train_model()
