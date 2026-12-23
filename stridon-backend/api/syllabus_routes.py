"""
STRIDON Syllabus & Dynamic Questions API.
See ml/syllabus_scraper.py and ml/question_generator.py for the honest
scope notes on "real" and "dynamic" here.
"""

import os
import sys
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from ml.syllabus_scraper import get_syllabus
from ml.question_generator import generate_questions
from ml.chapter_explainer import generate_explanation
from ml.ncert_textbook import get_chapter_pdf_url
from firebase_admin_client import get_db
from usage import record_usage

# NCERT chapter-PDF links are wired up for CBSE subjects whose chapters have
# verified exact PDF mappings in ml/ncert_textbook.py (single-book subjects
# fall back to 1-based chapter indexing; Social Science and its 4 sub-books
# use EXACT_CHAPTER_PDF_MAP so they never guess across book codes).
NCERT_LINKABLE_SUBJECTS = {
    "Mathematics", "Science", "Physics", "Chemistry", "Biology",
    "Social Science", "History", "Geography", "Political Science", "Economics"
}

router = APIRouter()


def _db_or_none():
    try:
        return get_db()
    except RuntimeError:
        return None  # syllabus/questions still work without Firestore — just uncached


@router.get("/syllabus/{board}/{class_level}/{subject}", tags=["Syllabus"])
def syllabus(board: str, class_level: str, subject: str, state: str | None = None):
    db = _db_or_none()
    result = get_syllabus(db, board, class_level, subject, state=state)
    # `dynamic` is False when the board site couldn't be fetched/parsed and
    # the curated fallback chapter list was served instead — that's a failed
    # use of the scraper, so the dashboard should count it as one.
    record_usage("syllabus_scrape", ok=result.dynamic)

    # Official NCERT chapter-PDF links — CBSE, single-book subjects only
    # (see NCERT_LINKABLE_SUBJECTS above). Never guessed: each URL is
    # verified live (HEAD/GET) before being handed to the frontend, and a
    # chapter with no verified link is simply absent from the map rather
    # than included with a possibly-broken URL.
    chapter_resources = {}
    if board == "CBSE" and subject in NCERT_LINKABLE_SUBJECTS:
        from concurrent.futures import ThreadPoolExecutor
        def _check(item):
            idx, ch = item
            u = get_chapter_pdf_url(db, board, class_level, subject, idx, chapter_title=ch)
            return ch, u

        with ThreadPoolExecutor(max_workers=6) as executor:
            for ch, u in executor.map(_check, enumerate(result.chapters, start=1)):
                if u:
                    chapter_resources[ch] = u

    return {
        "board": result.board, "classLevel": result.class_level, "subject": result.subject,
        "chapters": result.chapters, "sourceUrl": result.source_url,
        "dynamic": result.dynamic, "note": result.note,
        "chapterResources": chapter_resources,
    }


class GenerateQuestionsRequest(BaseModel):
    board: str
    classLevel: str
    subject: str
    chapter: str | None = None
    count: int = 10
    forceRefresh: bool = False
    # Which of THIS student's already-seen question hashes to exclude (see
    # src/lib/questionHistory.js) and which way RLContext's per-subject
    # Q-learning recommendation is currently leaning — both optional so
    # older callers/tests keep working unchanged.
    excludeHashes: list[str] = []
    difficultyBias: str | None = None
    # The student's actual state (only meaningful for board == "State
    # Board") — see get_syllabus()'s docstring.
    state: str | None = None


@router.post("/questions/generate", tags=["Syllabus"])
def questions_generate(req: GenerateQuestionsRequest):
    db = _db_or_none()
    syl = get_syllabus(db, req.board, req.classLevel, req.subject, state=req.state)
    try:
        questions, freshly_generated = generate_questions(
            db, req.board, req.classLevel, req.subject, syl.chapters,
            chapter=req.chapter, count=max(1, min(req.count, 20)),
            force_refresh=req.forceRefresh,
            exclude_hashes=req.excludeHashes,
            difficulty_bias=req.difficultyBias,
        )
    except RuntimeError as e:
        record_usage("gemini_questions", ok=False)
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:  # noqa: BLE001 — Gemini/JSON errors, keep the frontend fallback path simple
        record_usage("gemini_questions", ok=False)
        raise HTTPException(status_code=502, detail=f"Question generation failed: {e}")

    # Only a fresh generation actually called Gemini; a cache hit didn't.
    if freshly_generated:
        record_usage("gemini_questions", ok=True)

    return {
        "board": req.board, "classLevel": req.classLevel, "subject": req.subject,
        "chapter": req.chapter, "questions": questions,
        "freshlyGenerated": freshly_generated,
        "groundedIn": syl.chapters, "syllabusSourceUrl": syl.source_url,
        "syllabusDynamic": syl.dynamic,
    }


@router.get("/chapter-explanation/{board}/{class_level}/{subject}/{chapter}", tags=["Syllabus"])
def chapter_explanation(board: str, class_level: str, subject: str, chapter: str, forceRefresh: bool = False, state: str | None = None):
    db = _db_or_none()
    # Grounds the explanation in the same real chapter-list context the
    # question generator uses — not strictly required for the Gemini call
    # itself, but keeps this endpoint consistent with /questions/generate's
    # shape and gives the frontend the syllabus source/dynamic flag for free.
    syl = get_syllabus(db, board, class_level, subject, state=state)
    try:
        explanation = generate_explanation(db, board, class_level, subject, chapter, force_refresh=forceRefresh)
    except RuntimeError as e:
        record_usage("gemini_chapter_explanation", ok=False)
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:  # noqa: BLE001 — Gemini/JSON errors, keep the frontend fallback path simple
        record_usage("gemini_chapter_explanation", ok=False)
        raise HTTPException(status_code=502, detail=f"Chapter explanation failed: {e}")

    if not explanation.get("cached"):
        record_usage("gemini_chapter_explanation", ok=True)

    return {
        "board": board, "classLevel": class_level, "subject": subject, "chapter": chapter,
        **explanation,
        "syllabusSourceUrl": syl.source_url, "syllabusDynamic": syl.dynamic,
    }
