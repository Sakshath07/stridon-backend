"""
STRIDON Chapter Explainer.

Same scope note as ml/question_generator.py: this does NOT reproduce real
textbook chapter text verbatim — that's the board/publisher's copyrighted
material. What this generates instead is an *original* explanation of the
chapter's concepts, written fresh by Gemini and grounded in the real chapter
title (from ml/syllabus_scraper.py's board-accurate syllabus data), the way
a knowledgeable tutor would teach the topic — not a scrape-and-republish of
NCERT/ICSE/Cambridge's own text.

Cached in Firestore (`chapterExplanations`), keyed by board/class/subject/
chapter — every student asking about the same chapter shares one generation
instead of each triggering a fresh Gemini call, mirroring the caching
pattern question_generator.py and syllabus_scraper.py already use.
"""

import hashlib
import json
import time

from config import GEMINI_API_KEY, GEMINI_MODEL, CHAPTER_EXPLANATION_CACHE_TTL_DAYS
from ml.gemini_client import call_gemini

PROMPT_TEMPLATE = """You are an expert tutor explaining a single chapter to an Indian {board} Class {class_level} student, subject: {subject}, chapter: "{chapter}".

Explain the concepts genuinely taught under this chapter title, the way a knowledgeable tutor would teach it fresh — in your own words. Do not copy or closely paraphrase any specific textbook's exact wording or passages; write an original explanation of the same underlying concepts.

Formatting rule — this renders as plain text in a student's browser, with NO math-typesetting support: never use LaTeX syntax of any kind (no $...$, no \\(...\\), no \\[...\\], no \\times, \\div, \\frac, \\sqrt, \\boxed, \\text{{}}, superscript/subscript commands, or any other backslash command). Write every expression in plain readable text instead — e.g. "a = bq + r", "2^2 x 3 x 5" or "2 to the power 2 times 3 times 5", "the square root of 2", "HCF x LCM = a x b". If you catch yourself typing a backslash or a dollar sign for math, stop and rewrite it in plain words/symbols.

Respond ONLY with a JSON object, no markdown fences, no commentary, in exactly this shape:
{{
  "overview": "1-2 sentence summary of what this chapter covers",
  "sections": [
    {{"heading": "a key concept or sub-topic name", "explanation": "a clear, exam-appropriate explanation of it, 2-5 sentences, with a concrete example where it helps understanding"}}
  ],
  "keyTerms": [
    {{"term": "an important term from this chapter", "definition": "a concise, student-friendly definition"}}
  ],
  "examples": ["one worked example or illustrative scenario relevant to this chapter", "..."],
  "summary": "a concise wrap-up of the chapter's key takeaways, 2-4 sentences"
}}

Include 3-7 items in "sections", 3-8 in "keyTerms", and 1-3 in "examples". Keep the whole thing focused and exam-relevant, not exhaustive.
"""


def _cache_key(board, class_level, subject, chapter):
    raw = f"{board}|{class_level}|{subject}|{chapter}"
    return hashlib.sha256(raw.encode()).hexdigest()[:24]


def _call_gemini_for_explanation(prompt: str) -> str:
    if not GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY not set on the backend.")
    # Same reasoning as question_generator.py's _call_gemini: a single short
    # timeout isn't a reliable bound against this network's real latency to
    # generativelanguage.googleapis.com, so two attempts at 35s each gives a
    # flaky connection a second chance rather than failing the whole request.
    last_err = None
    for attempt in range(2):
        try:
            return call_gemini(
                prompt,
                generation_config={"responseMimeType": "application/json", "temperature": 0.4},
                timeout=35,
                api_key=GEMINI_API_KEY,
                model=GEMINI_MODEL,
            )
        except Exception as e:  # noqa: BLE001 — retry once regardless of error shape, then surface it
            last_err = e
    raise last_err


def _validate(parsed: dict) -> dict:
    if not isinstance(parsed, dict):
        raise ValueError("Gemini response was not a JSON object.")
    overview = parsed.get("overview")
    sections = parsed.get("sections")
    if not (isinstance(overview, str) and overview.strip()):
        raise ValueError("Missing or empty 'overview'.")
    if not (isinstance(sections, list) and len(sections) > 0):
        raise ValueError("Missing or empty 'sections'.")
    clean_sections = []
    for s in sections:
        if isinstance(s, dict) and s.get("heading") and s.get("explanation"):
            clean_sections.append({"heading": str(s["heading"]).strip(), "explanation": str(s["explanation"]).strip()})
    if not clean_sections:
        raise ValueError("No valid items in 'sections'.")

    key_terms = []
    for t in parsed.get("keyTerms") or []:
        if isinstance(t, dict) and t.get("term") and t.get("definition"):
            key_terms.append({"term": str(t["term"]).strip(), "definition": str(t["definition"]).strip()})

    examples = [str(e).strip() for e in (parsed.get("examples") or []) if isinstance(e, (str, int, float)) and str(e).strip()]

    return {
        "overview": overview.strip(),
        "sections": clean_sections,
        "keyTerms": key_terms,
        "examples": examples,
        "summary": str(parsed.get("summary") or "").strip(),
    }


def generate_explanation(db, board: str, class_level: str, subject: str, chapter: str, force_refresh: bool = False) -> dict:
    """
    Returns {..explanation fields.., "cached": bool}. Raises RuntimeError/
    ValueError on total failure (no Gemini key, or Gemini never returns
    something usable after retries) — the route layer turns that into a
    503/502, same as question_generator.py's generate_questions does.
    """
    key = _cache_key(board, class_level, subject, chapter)
    now = time.time()

    if db is not None and not force_refresh:
        try:
            snap = db.collection("chapterExplanations").document(key).get()
            if snap.exists:
                d = snap.to_dict()
                if now - d.get("generatedAt", 0) < CHAPTER_EXPLANATION_CACHE_TTL_DAYS * 86400:
                    return {**d.get("explanation", {}), "cached": True}
        except Exception:
            pass  # cache is best-effort; fall through to a fresh generation

    prompt = PROMPT_TEMPLATE.format(board=board, class_level=class_level, subject=subject, chapter=chapter)
    raw = _call_gemini_for_explanation(prompt)
    explanation = _validate(json.loads(raw))

    if db is not None:
        try:
            db.collection("chapterExplanations").document(key).set({
                "explanation": explanation, "generatedAt": now,
                "board": board, "classLevel": class_level, "subject": subject, "chapter": chapter,
            })
        except Exception:
            pass

    return {**explanation, "cached": False}
