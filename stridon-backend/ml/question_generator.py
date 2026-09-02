"""
STRIDON Dynamic Question Generator.

Important scope note: this does NOT reproduce real board exam-paper
questions verbatim — those are the board's copyrighted material, and
scraping/republishing them isn't something STRIDON does. What this module
does instead is generate *original* practice MCQs written fresh by Gemini,
constrained to the real chapter list from ml/syllabus_scraper.py, so the
questions stay syllabus-accurate without copying anyone's exam paper.

No-repeat + adaptive difficulty (see stridon-backend/api/syllabus_routes.py's
`/questions/generate` and src/lib/questionHistory.js on the frontend):
each question gets a stable hash of its own text. A caller can pass
`exclude_hashes` (the specific student's already-seen question hashes for
this board/class/subject) — those are filtered out of what's returned, and
if too few remain, Gemini is asked to top up the pool (appended to the
Firestore cache, never overwriting it, so the pool only grows over time
instead of being regenerated from scratch on every request). `difficulty_bias`
(driven by RLContext's per-subject Q-learning recommendation) shifts the
easy/medium/hard mix of whatever's selected, mirroring the same difficulty
tiers the local fallback bank uses in src/data/testQuestions.js.
"""

import hashlib
import json
import random
import time

from config import GEMINI_API_KEY, GEMINI_MODEL, QUESTION_CACHE_TTL_DAYS

PROMPT_TEMPLATE = """You are writing ORIGINAL practice multiple-choice questions for Indian {board} Class {class_level} students, subject: {subject}{chapter_clause}.

Real syllabus topics to draw from (do not go outside these):
{topics}

Write {count} original MCQs. Do not copy or closely paraphrase any real exam paper, textbook passage, or question bank you may have seen — write fresh questions that test the same concepts.{avoid_clause}

{difficulty_clause}

Respond ONLY with a JSON array, no markdown fences, no commentary. Each item:
{{"q": "question text", "options": ["A text","B text","C text","D text"], "answer": "A"|"B"|"C"|"D", "explanation": "one sentence why", "difficulty": "easy"|"medium"|"hard", "topic": "which topic above this covers"}}
"""

DEFAULT_DIFFICULTY_CLAUSE = "Mix difficulty: roughly a third easy, a third medium, a third hard."
DIFFICULTY_PROMPT_CLAUSE = {
    "increase_difficulty": "This student has been doing well — skew the mix noticeably harder: roughly 15% easy, 30% medium, 55% hard.",
    "decrease_difficulty": "This student has been struggling — skew the mix noticeably easier: roughly 50% easy, 35% medium, 15% hard.",
    "maintain_difficulty": DEFAULT_DIFFICULTY_CLAUSE,
}

# Mirrors the tier shape in src/data/testQuestions.js's selectAdaptiveQuestions
# so a student sees a consistent difficulty philosophy whether they're served
# from the local bank or the backend.
DIFFICULTY_TIERS = {
    "increase_difficulty": {"easy": 1, "medium": 3, "hard": 6},
    "decrease_difficulty": {"easy": 5, "medium": 4, "hard": 1},
    "maintain_difficulty": {"easy": 3, "medium": 4, "hard": 3},
}


def _cache_key(board, class_level, subject, chapter):
    raw = f"{board}|{class_level}|{subject}|{chapter or ''}"
    return hashlib.sha256(raw.encode()).hexdigest()[:24]


def _question_hash(text: str) -> str:
    """Stable identity for a question, independent of its (regenerable) `id`."""
    return hashlib.sha256(text.strip().lower().encode()).hexdigest()[:16]


def _call_gemini(prompt: str) -> str:
    if not GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY not set on the backend.")
    import google.generativeai as genai
    genai.configure(api_key=GEMINI_API_KEY)
    model = genai.GenerativeModel(GEMINI_MODEL)
    # request_options timeout is not optional — without it, an unreachable
    # or slow Gemini backend hangs this call (and the whole /questions/
    # generate request) indefinitely rather than failing fast into the
    # frontend's local-bank fallback (see Tests.jsx's questionMeta.loading
    # gate, which now blocks Start until this either succeeds or errors).
    #
    # 20s used to be that bound — measured against the real MCQ-writing
    # prompt (not a trivial one-liner), that consistently wasn't enough:
    # calls to generativelanguage.googleapis.com from this network are
    # noticeably flaky/slow (confirmed against a generic slow endpoint,
    # which was fine — this looks specific to this API host, likely
    # network/ISP-level rather than a code issue). A single 20s deadline
    # made every real generation fail and fall back to the local bank 100%
    # of the time. Two attempts at 35s each gives a flaky connection a
    # second chance — in testing, a retry after a stalled first attempt
    # often got through when the first didn't.
    last_err = None
    for attempt in range(2):
        try:
            resp = model.generate_content(
                prompt,
                generation_config={"response_mime_type": "application/json", "temperature": 0.9},
                request_options={"timeout": 35},
            )
            return resp.text
        except Exception as e:  # noqa: BLE001 — retry once regardless of error shape, then surface it
            last_err = e
    raise last_err


def _validate(items) -> list:
    out = []
    for i, it in enumerate(items):
        if not isinstance(it, dict):
            continue
        opts = it.get("options")
        ans = it.get("answer")
        q = it.get("q")
        if not (q and isinstance(opts, list) and len(opts) == 4 and ans in ("A", "B", "C", "D")):
            continue
        out.append({
            "id": f"gen_{i}_{int(time.time())}",
            "hash": _question_hash(q),
            "q": q, "options": opts, "answer": ans,
            "explanation": it.get("explanation", ""),
            "difficulty": it.get("difficulty", "medium"),
            "topic": it.get("topic", ""),
        })
    return out


def _ensure_hash(item: dict) -> dict:
    """Cached questions written before hashing existed won't have one yet."""
    if not item.get("hash"):
        item = {**item, "hash": _question_hash(item.get("q", ""))}
    return item


def _pick_by_difficulty(pool: list, count: int, difficulty_bias: str | None) -> list:
    """Same tier-count + shuffle approach as the JS local bank's
    selectAdaptiveQuestions, so both paths reason about difficulty the same way."""
    tiers = DIFFICULTY_TIERS.get(difficulty_bias, DIFFICULTY_TIERS["maintain_difficulty"])
    by_diff = {"easy": [], "medium": [], "hard": []}
    for q in pool:
        by_diff.setdefault(q.get("difficulty", "medium"), by_diff["medium"]).append(q)
    for bucket in by_diff.values():
        random.shuffle(bucket)

    picked, picked_hashes = [], set()
    for diff, n in tiers.items():
        for q in by_diff[diff][:n]:
            picked.append(q)
            picked_hashes.add(q["hash"])

    if len(picked) < count:
        leftover = [q for q in pool if q["hash"] not in picked_hashes]
        random.shuffle(leftover)
        picked.extend(leftover[: count - len(picked)])

    random.shuffle(picked)
    return picked[:count]


def generate_questions(
    db, board, class_level, subject, chapters, chapter=None, count=10,
    force_refresh=False, exclude_hashes=None, difficulty_bias=None,
):
    key = _cache_key(board, class_level, subject, chapter)
    now = time.time()
    exclude_hashes = set(exclude_hashes or [])

    cached_questions = []
    if db is not None and not force_refresh:
        try:
            snap = db.collection("questionCache").document(key).get()
            if snap.exists:
                d = snap.to_dict()
                if now - d.get("generatedAt", 0) < QUESTION_CACHE_TTL_DAYS * 86400:
                    cached_questions = [_ensure_hash(dict(q)) for q in d.get("questions", [])]
        except Exception:
            pass

    available = [q for q in cached_questions if q["hash"] not in exclude_hashes]
    freshly_generated = False

    if len(available) < count:
        # Top up the pool rather than just filling the shortfall, so repeat
        # callers exhaust it more slowly over time.
        needed = max(count - len(available), 5)
        avoid_texts = [q["q"] for q in cached_questions][-15:]
        topics = chapters if not chapter else [chapter]
        prompt = PROMPT_TEMPLATE.format(
            board=board, class_level=class_level, subject=subject,
            chapter_clause=f", chapter: {chapter}" if chapter else "",
            topics="\n".join(f"- {t}" for t in topics),
            count=needed,
            avoid_clause=(
                " Also avoid writing anything too similar to these already-used questions:\n"
                + "\n".join(f"- {t}" for t in avoid_texts)
            ) if avoid_texts else "",
            difficulty_clause=DIFFICULTY_PROMPT_CLAUSE.get(difficulty_bias, DEFAULT_DIFFICULTY_CLAUSE),
        )
        raw = _call_gemini(prompt)
        parsed = json.loads(raw)
        new_items = _validate(parsed)

        if not new_items and not available:
            raise RuntimeError("Gemini returned no valid questions.")
        freshly_generated = bool(new_items)

        seen_hashes, merged = set(), []
        for q in cached_questions + new_items:
            if q["hash"] in seen_hashes:
                continue
            seen_hashes.add(q["hash"])
            merged.append(q)

        if db is not None:
            try:
                db.collection("questionCache").document(key).set({
                    "questions": merged, "generatedAt": now,
                    "board": board, "classLevel": class_level, "subject": subject, "chapter": chapter,
                })
            except Exception:
                pass

        available = [q for q in merged if q["hash"] not in exclude_hashes]

    selected = _pick_by_difficulty(available, count, difficulty_bias)
    return selected, freshly_generated
