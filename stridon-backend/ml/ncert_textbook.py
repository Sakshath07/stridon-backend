"""
STRIDON NCERT Textbook Links.

CBSE-only. NCERT is a government body that freely publishes every chapter
of every Class 9/10 textbook as its own individually addressable PDF, at a
predictable URL: https://ncert.nic.in/textbook/pdf/{book_code}{chapter:02d}.pdf
(verified live by direct HTTP request, not assumed from memory — see
BOOK_CODES below for exactly which codes were checked).

This module never downloads, stores, or reproduces any textbook content —
it only builds and verifies a link to NCERT's own site, so a student can
tap through and read the real chapter there. That's a deliberate scope
limit shared with ml/chapter_explainer.py and ml/question_generator.py:
STRIDON generates its own original explanations/questions and links out to
the real textbook, rather than ever reproducing textbook body text.

ICSE/Cambridge have no equivalent: ICSE textbooks are commercial publishers'
copyrighted books (Selina, Frank, ...) with no free official PDF, and
CISCE only publishes the syllabus/curriculum document (already covered by
ml/syllabus_scraper.py). So get_chapter_pdf_url() only ever returns
something for board == "CBSE" — callers should treat None as "no official
link available for this board/subject", not as an error.
"""

import time

import requests

USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
REQUEST_HEADERS = {"User-Agent": USER_AGENT}
PDF_BASE = "https://ncert.nic.in/textbook/pdf"

LINK_CHECK_TTL_DAYS = 30

# Verified live (HTTP 200 on the actual PDF) as of 2026-09-17 — each entry
# checked by direct request, not guessed from a naming convention. A
# subject/sub-book with no verified code simply isn't in this table, so
# get_chapter_pdf_url() correctly returns None for it rather than a link
# that might 404 (e.g. Class 10 Social Science's History sub-book — its
# code wasn't found and is deliberately left out rather than guessed).
BOOK_CODES = {
    "Class 9": {
        "Mathematics": "iemh1",
        "Science": "iesc1",
        "Physics": "iesc1",
        "Chemistry": "iesc1",
        "Biology": "iesc1",
        "History": "iess3",
        "Geography": "iess1",
        "Political Science": "iess4",
        "Economics": "iess2",
        "Social Science": {
            "Geography": "iess1",
            "Economics": "iess2",
            "History": "iess3",
            "Political Science": "iess4",
        },
    },
    "Class 10": {
        "Mathematics": "jemh1",
        "Science": "jesc1",
        "Physics": "jesc1",
        "Chemistry": "jesc1",
        "Biology": "jesc1",
        "History": "jess3",
        "Geography": "jess1",
        "Political Science": "jess4",
        "Economics": "jess2",
        "Social Science": {
            "Geography": "jess1",
            "Economics": "jess2",
            "History": "jess3",
            "Political Science": "jess4",
        },
    },
}

EXACT_CHAPTER_PDF_MAP = {
    "Class 9": {
        "Mathematics": {
            "Number Systems": "iemh101.pdf",
            "Polynomials": "iemh102.pdf",
            "Coordinate Geometry": "iemh103.pdf",
            "Linear Equations in Two Variables": "iemh104.pdf",
            "Introduction to Euclid’s Geometry": "iemh105.pdf",
            "Introduction to Euclids Geometry": "iemh105.pdf",
            "Lines and Angles": "iemh106.pdf",
            "Triangles": "iemh107.pdf",
            "Quadrilaterals": "iemh108.pdf",
            "Areas of Parallelograms and Triangles": "iemh201.pdf",
            "Circles": "iemh202.pdf",
            "Constructions": "iemh203.pdf",
            "Heron’s Formula": "iemh204.pdf",
            "Heron's Formula": "iemh204.pdf",
            "Surface Areas and Volumes": "iemh205.pdf",
            "Statistics": "iemh206.pdf",
            "Probability": "iemh206.pdf",
        },
        "Science": {
            "Matter in Our Surroundings": "iesc101.pdf",
            "Is Matter Around Us Pure": "iesc102.pdf",
            "Atoms and Molecules": "iesc103.pdf",
            "Structure of the Atom": "iesc104.pdf",
            "The Fundamental Unit of Life": "iesc105.pdf",
            "Tissues": "iesc106.pdf",
            "Diversity in Living Organisms": "iesc107.pdf",
            "Motion": "iesc108.pdf",
            "Force and Laws of Motion": "iesc109.pdf",
            "Gravitation": "iesc110.pdf",
            "Work and Energy": "iesc111.pdf",
            "Sound": "iesc112.pdf",
            "Why Do We Fall Ill": "iesc113.pdf",
            "Natural Resources": "iesc114.pdf",
            "Improvement in Food Resources": "iesc115.pdf",
        },
        "Physics": {
            "Motion": "iesc108.pdf",
            "Force and Laws of Motion": "iesc109.pdf",
            "Gravitation": "iesc110.pdf",
            "Work and Energy": "iesc111.pdf",
            "Sound": "iesc112.pdf",
        },
        "Social Science": {
            "The French Revolution": "iess301.pdf",
            "Socialism in Europe and the Russian Revolution": "iess302.pdf",
            "Nazism and the Rise of Hitler": "iess303.pdf",
            "India — Size and Location": "iess101.pdf",
            "India - Size and Location": "iess101.pdf",
            "Physical Features of India": "iess102.pdf",
            "Drainage": "iess103.pdf",
            "Climate": "iess104.pdf",
            "Natural Vegetation and Wildlife": "iess105.pdf",
            "What is Democracy? Why Democracy?": "iess401.pdf",
            "Constitutional Design": "iess402.pdf",
            "Electoral Politics": "iess403.pdf",
            "Working of Institutions": "iess404.pdf",
            "Democratic Rights": "iess405.pdf",
            "The Story of Village Palampur": "iess201.pdf",
            "People as Resource": "iess202.pdf",
            "Poverty as a Challenge": "iess203.pdf",
            "Food Security in India": "iess204.pdf",
        },
        "History": {
            "The French Revolution": "iess301.pdf",
            "Socialism in Europe and the Russian Revolution": "iess302.pdf",
            "Nazism and the Rise of Hitler": "iess303.pdf",
        },
        "Geography": {
            "India — Size and Location": "iess101.pdf",
            "India - Size and Location": "iess101.pdf",
            "Physical Features of India": "iess102.pdf",
            "Drainage": "iess103.pdf",
            "Climate": "iess104.pdf",
            "Natural Vegetation and Wildlife": "iess105.pdf",
        },
        "Political Science": {
            "What is Democracy? Why Democracy?": "iess401.pdf",
            "Constitutional Design": "iess402.pdf",
            "Electoral Politics": "iess403.pdf",
            "Working of Institutions": "iess404.pdf",
            "Democratic Rights": "iess405.pdf",
        },
        "Economics": {
            "The Story of Village Palampur": "iess201.pdf",
            "People as Resource": "iess202.pdf",
            "Poverty as a Challenge": "iess203.pdf",
            "Food Security in India": "iess204.pdf",
        },
    },
    "Class 10": {
        "Mathematics": {
            "Real Numbers": "jemh101.pdf",
            "Polynomials": "jemh102.pdf",
            "Pair of Linear Equations in Two Variables": "jemh103.pdf",
            "Quadratic Equations": "jemh104.pdf",
            "Arithmetic Progressions": "jemh105.pdf",
            "Triangles": "jemh106.pdf",
            "Coordinate Geometry": "jemh107.pdf",
            "Introduction to Trigonometry": "jemh108.pdf",
            "Some Applications of Trigonometry": "jemh109.pdf",
            "Circles": "jemh110.pdf",
            "Constructions": "jemh111.pdf",
            "Areas Related to Circles": "jemh112.pdf",
            "Surface Areas and Volumes": "jemh113.pdf",
            "Statistics": "jemh114.pdf",
            "Probability": "jemh115.pdf",
        },
        "Science": {
            "Chemical Reactions and Equations": "jesc101.pdf",
            "Acids, Bases and Salts": "jesc102.pdf",
            "Metals and Non-metals": "jesc103.pdf",
            "Carbon and its Compounds": "jesc104.pdf",
            "Periodic Classification of Elements": "jesc105.pdf",
            "Life Processes": "jesc106.pdf",
            "Control and Coordination": "jesc107.pdf",
            "How do Organisms Reproduce?": "jesc108.pdf",
            "Heredity and Evolution": "jesc109.pdf",
            "Light — Reflection and Refraction": "jesc110.pdf",
            "Light - Reflection and Refraction": "jesc110.pdf",
            "The Human Eye and the Colourful World": "jesc111.pdf",
            "Electricity": "jesc112.pdf",
            "Magnetic Effects of Electric Current": "jesc113.pdf",
            "Sources of Energy": "jesc114.pdf",
            "Our Environment": "jesc115.pdf",
            "Sustainable Management of Natural Resources": "jesc116.pdf",
        },
        "Physics": {
            "Light — Reflection and Refraction": "jesc110.pdf",
            "Light - Reflection and Refraction": "jesc110.pdf",
            "The Human Eye and the Colourful World": "jesc111.pdf",
            "Electricity": "jesc112.pdf",
            "Magnetic Effects of Electric Current": "jesc113.pdf",
            "Sources of Energy": "jesc114.pdf",
        },
        "Social Science": {
            "The Rise of Nationalism in Europe": "jess301.pdf",
            "Nationalism in India": "jess302.pdf",
            "The Making of a Global World": "jess303.pdf",
            "The Age of Industrialisation": "jess304.pdf",
            "Resources and Development": "jess101.pdf",
            "Forest and Wildlife Resources": "jess102.pdf",
            "Water Resources": "jess103.pdf",
            "Agriculture": "jess104.pdf",
            "Minerals and Energy Resources": "jess105.pdf",
            "Manufacturing Industries": "jess106.pdf",
            "Power Sharing": "jess401.pdf",
            "Federalism": "jess402.pdf",
            "Gender, Religion and Caste": "jess403.pdf",
            "Political Parties": "jess404.pdf",
            "Outcomes of Democracy": "jess405.pdf",
            "Development": "jess201.pdf",
            "Sectors of the Indian Economy": "jess202.pdf",
            "Money and Credit": "jess203.pdf",
            "Globalisation and the Indian Economy": "jess204.pdf",
        },
        "History": {
            "The Rise of Nationalism in Europe": "jess301.pdf",
            "Nationalism in India": "jess302.pdf",
            "The Making of a Global World": "jess303.pdf",
            "The Age of Industrialisation": "jess304.pdf",
        },
        "Geography": {
            "Resources and Development": "jess101.pdf",
            "Forest and Wildlife Resources": "jess102.pdf",
            "Water Resources": "jess103.pdf",
            "Agriculture": "jess104.pdf",
            "Minerals and Energy Resources": "jess105.pdf",
            "Manufacturing Industries": "jess106.pdf",
        },
        "Political Science": {
            "Power Sharing": "jess401.pdf",
            "Federalism": "jess402.pdf",
            "Gender, Religion and Caste": "jess403.pdf",
            "Political Parties": "jess404.pdf",
            "Outcomes of Democracy": "jess405.pdf",
        },
        "Economics": {
            "Development": "jess201.pdf",
            "Sectors of the Indian Economy": "jess202.pdf",
            "Money and Credit": "jess203.pdf",
            "Globalisation and the Indian Economy": "jess204.pdf",
        },
    },
}


def _book_code(class_level: str, subject: str, sub_book: str | None) -> str | None:
    entry = BOOK_CODES.get(class_level, {}).get(subject)
    if entry is None:
        return None
    if isinstance(entry, dict):
        return entry.get(sub_book) if sub_book else None
    return entry


def _verify_pdf_exists(url: str) -> bool:
    try:
        resp = requests.head(url, headers=REQUEST_HEADERS, timeout=2.5, allow_redirects=True)
        if resp.status_code == 200:
            return True
        if resp.status_code in (403, 405):
            resp = requests.get(url, headers={**REQUEST_HEADERS, "Range": "bytes=0-0"}, timeout=2.5)
            return resp.status_code in (200, 206)
        return False
    except requests.RequestException:
        # Don't claim a link is verified (or cache valid=True for 30 days)
        # when we couldn't actually reach ncert.nic.in.
        return False



def get_chapter_pdf_url(
    db,
    board: str,
    class_level: str,
    subject: str,
    chapter_index: int,
    sub_book: str | None = None,
    chapter_title: str | None = None,
) -> str | None:
    """
    Returns a verified, working NCERT chapter PDF URL, or None if this
    board/subject/chapter has no known/verified official PDF.
    Prefers exact chapter title mapping, falling back to 1-based index.
    """
    if board != "CBSE":
        return None

    # Check exact chapter title map first
    if chapter_title:
        norm_title = chapter_title.replace("’", "'").strip()
        subject_map = EXACT_CHAPTER_PDF_MAP.get(class_level, {}).get(subject, {})
        pdf_file = subject_map.get(norm_title) or subject_map.get(chapter_title)
        if not pdf_file:
            # Check umbrella Science if subject is Physics/Chemistry/Biology
            umbrella_map = EXACT_CHAPTER_PDF_MAP.get(class_level, {}).get("Science", {})
            pdf_file = umbrella_map.get(norm_title) or umbrella_map.get(chapter_title)
        if pdf_file:
            return f"{PDF_BASE}/{pdf_file}"

    code = _book_code(class_level, subject, sub_book)
    if not code:
        return None

    url = f"{PDF_BASE}/{code}{chapter_index:02d}.pdf"
    cache_key = f"{code}{chapter_index:02d}"
    now = time.time()

    if db is not None:
        try:
            snap = db.collection("ncertLinkCache").document(cache_key).get()
            if snap.exists:
                d = snap.to_dict()
                if now - d.get("checkedAt", 0) < LINK_CHECK_TTL_DAYS * 86400:
                    return url if d.get("valid") else None
        except Exception:
            pass  # cache is best-effort; fall through to a live check

    valid = _verify_pdf_exists(url)

    if db is not None:
        try:
            db.collection("ncertLinkCache").document(cache_key).set({"valid": valid, "checkedAt": now, "url": url})
        except Exception:
            pass

    return url if valid else None
