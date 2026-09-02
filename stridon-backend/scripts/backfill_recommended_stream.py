"""
One-time backfill: compute and save `recommendedStream` for students who
completed the questionnaire before Questionnaire.jsx started persisting it.

Not a data-loss situation — every affected student's raw answers
(`questionnaireAnswers`) and derived profile (`learningStyle`, `personality`,
`oceanProfile`, ...) are already in Firestore, saved at submission time.
`recommendedStream` was simply never written alongside them (the prediction
only ever lived in the browser's localStorage). This script re-derives the
same ML input Questionnaire.jsx would build today (see
computeMLFeatures in src/data/questionnaire.js — ported here line-for-line)
from those already-stored answers, runs it through the SAME trained model
`/predict` uses, and writes the result back.

Usage:
    cd stridon-backend
    python scripts/backfill_recommended_stream.py           # dry run, prints only
    python scripts/backfill_recommended_stream.py --apply   # writes to Firestore
"""

import os
import sys

# Windows' default console codepage (cp1252) can't encode the emoji this
# script and ml/predictor.py print — same workaround as main.py.
for _stream in (sys.stdout, sys.stderr):
    if hasattr(_stream, "reconfigure"):
        _stream.reconfigure(encoding="utf-8")

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from firebase_admin_client import get_db
from ml.predictor import get_predictor

BACKEND_TO_KEY = {"science": "stem", "commerce": "commerce", "arts": "arts"}


def to_score(raw):
    return min(5, max(1, round(1 + (raw / 100) * 4)))


def clamp0to100(v):
    return min(100, max(0, v))


def vark_tally(answers):
    t = {"visual": 0, "auditory": 0, "reading": 0, "kinesthetic": 0}
    for qid in ("1", "2", "3", "4", "5"):
        a = answers.get(qid)
        if a in t:
            t[a] += 1
    return t


def interest_tally(answers):
    t = {"stem": 0, "arts": 0, "humanities": 0, "commerce": 0, "science": 0}
    for qid in ("17", "18", "19"):
        a = answers.get(qid)
        if a in t:
            t[a] += 1
    return t


def compute_ml_features(answers, ocean):
    """Mirrors computeMLFeatures() in src/data/questionnaire.js exactly.

    Uses the student's ALREADY-STORED oceanProfile rather than re-deriving
    it from raw Likert answers — same numbers either way (both trace back to
    the same computeOceanProfile formula run once at submission time), but
    this avoids re-porting the reverse-item scoring logic for no benefit.
    """
    stability = 50 - ocean["neuroticism"]
    it = interest_tally(answers)
    vt = vark_tally(answers)
    pct3 = lambda n: (n / 3) * 100  # noqa: E731
    stem100 = pct3(it["stem"] + it["science"])
    arts100 = pct3(it["arts"])
    human100 = pct3(it["humanities"])
    comm100 = pct3(it["commerce"])

    habit = answers.get("16")
    habit_bonus = {"consistent": 8, "practitioner": 12, "binge": 0, "crammer": -8}.get(habit, 0)
    habit_bonus_ps = {"consistent": 5, "practitioner": 10, "binge": 0, "crammer": -5}.get(habit, 0)

    personality_literal = (
        "extrovert" if ocean["extraversion"] >= 65
        else "introvert" if ocean["extraversion"] <= 35
        else "ambivert"
    )
    vark_winner = max(vt, key=vt.get)
    learning_style_literal = "reading_writing" if vark_winner == "reading" else vark_winner

    return {
        "personality": personality_literal,
        "learning_style": learning_style_literal,
        "analytical_score": to_score(clamp0to100(ocean["conscientiousness"] * 0.5 + stability * 0.3 + habit_bonus)),
        "creativity_score": to_score(clamp0to100(ocean["openness"] * 0.65 + arts100 * 0.35)),
        "leadership_score": to_score(clamp0to100(ocean["extraversion"] * 0.7 + comm100 * 0.3)),
        "communication_score": to_score(clamp0to100(ocean["agreeableness"] * 0.45 + ocean["extraversion"] * 0.35 + human100 * 0.2)),
        "problem_solving_score": to_score(clamp0to100(ocean["conscientiousness"] * 0.3 + ocean["openness"] * 0.2 + stem100 * 0.4 + habit_bonus_ps)),
        "interest_science": to_score(pct3(it["science"] + it["stem"] * 0.4)),
        "interest_mathematics": to_score(pct3(it["stem"])),
        "interest_arts_culture": to_score(pct3(it["arts"])),
        "interest_business_economics": to_score(pct3(it["commerce"])),
        "interest_social_humanities": to_score(pct3(it["humanities"])),
        "interest_technology": to_score(pct3(it["stem"] * 0.6 + it["science"] * 0.4)),
        "extracurricular_sports": 1 if vt["kinesthetic"] >= 3 else 0,
        "extracurricular_music_dance": 1 if it["arts"] >= 1 else 0,
        "extracurricular_debate_mun": 1 if (ocean["extraversion"] >= 55 and it["humanities"] >= 1) else 0,
        "extracurricular_coding_robotics": 1 if (it["stem"] + it["science"]) >= 2 else 0,
        "extracurricular_ngo_social": 1 if ocean["agreeableness"] >= 60 else 0,
        "extracurricular_science_club": 1 if it["science"] >= 1 else 0,
    }


def main():
    apply = "--apply" in sys.argv
    db = get_db()
    predictor = get_predictor()

    candidates = []
    for doc in db.collection("users").stream():
        d = doc.to_dict() or {}
        if not d.get("questionnaireCompleted"):
            continue
        if d.get("recommendedStream"):
            continue  # already has one — nothing to backfill
        if not d.get("questionnaireAnswers") or not d.get("oceanProfile"):
            continue  # can't recompute without these
        candidates.append((doc.id, d))

    print(f"{len(candidates)} student(s) completed the questionnaire but have no recommendedStream.\n")

    for uid, d in candidates:
        try:
            features = compute_ml_features(d["questionnaireAnswers"], d["oceanProfile"])
            result = predictor.predict(features)
        except Exception as e:  # noqa: BLE001
            print(f"  ✗ {d.get('email', uid)}: prediction failed — {e}")
            continue

        key = BACKEND_TO_KEY.get(result["recommended_stream"].lower())
        confidence = round(result["confidence"] * 100)
        print(f"  {d.get('email', uid):40s} -> {result['recommended_stream']:10s} ({confidence}%)"
              f"{'  [WRITING]' if apply else '  [dry run]'}")

        if apply and key:
            db.collection("users").document(uid).set({
                "recommendedStream": key,
                "recommendedStreamConfidence": confidence,
            }, merge=True)

    if not apply:
        print("\nDry run only — nothing written. Re-run with --apply to save these.")


if __name__ == "__main__":
    main()
