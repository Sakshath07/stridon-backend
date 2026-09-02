"""
STRIDON Syllabus Source.

Goal: ground test subjects/chapters in each board's *real* Class 9/10
curriculum instead of one generic question bank for everyone.

How the live path actually works (verified against the real sites, not
assumed): official boards publish syllabi as PDFs, not HTML, so a page
scrape alone can only ever confirm a syllabus PDF exists and find its URL.
What makes this genuinely "dynamic" is the next step — the found PDF is
downloaded, its text extracted (pdfplumber), and that raw extracted text is
handed to Gemini with instructions to pull out ONLY the ordered chapter/unit
list, ignoring cover pages, assessment schemes, and page furniture. If that
whole chain succeeds, `dynamic=True` and `chapters` are the real, current
chapter titles from the board's own published document — not curated by
hand. Every step degrades gracefully: PDF link not found -> curated
fallback; PDF fetch/parse fails -> curated fallback; Gemini unavailable or
returns something that doesn't look like a chapter list -> curated fallback.

Per-board scraping notes (each site structures its syllabus pages
differently, confirmed by hand):
- CBSE (cbseacademic.nic.in/curriculum.html): plain <a href="...pdf"> links,
  one page lists every subject.
- ICSE (cisce.org): syllabus PDFs are NOT plain <a href> links on the
  current site — they're wired through onClick="window.open('...pdf')" and
  a data-ra-element-link="{...}" JSON attribute (Elementor page builder).
  Both patterns are scanned for.
- Cambridge (IGCSE): subjects don't share one index page with their PDFs —
  you have to find the subject's own page first, then its syllabus PDF is a
  plain <a href> there. Two-hop scrape.
- IB (MYP) and India's State Boards: no board-wide, publicly scrapable
  chapter-level document exists (IB's detailed curriculum guides sit behind
  a school-login programme resource centre; "state board" isn't one board,
  it's 28+ different state boards). Rather than fake a source for either,
  both honestly use the curated/generic fallback and say so in `note`.
"""

import io
import json
import re
import time
from dataclasses import dataclass, field

import requests
from bs4 import BeautifulSoup

from config import SYLLABUS_CACHE_TTL_DAYS, GEMINI_API_KEY, GEMINI_MODEL

USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
REQUEST_HEADERS = {"User-Agent": USER_AGENT}

# Official curriculum index pages we attempt to scrape. Only boards that
# actually publish a scrapable, board-wide syllabus document are listed
# here — see module docstring for why IB/State Board are deliberately not.
BOARD_SOURCES = {
    "CBSE": "https://cbseacademic.nic.in/curriculum.html",
    "ICSE": "https://cisce.org/regulations-and-syllabus-icse-2027/",
    "Cambridge (IGCSE)": "https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-upper-secondary/cambridge-igcse/subjects",
}

# Curated fallback — real NCERT chapter titles CBSE prescribes for Class 9/10
# (as of recent CBSE academic sessions). Used only when the live scrape+AI
# extraction above fails.
CBSE_FALLBACK = {
    "Class 9": {
        "Mathematics": ["Number Systems", "Polynomials", "Coordinate Geometry", "Linear Equations in Two Variables",
                         "Introduction to Euclid's Geometry", "Lines and Angles", "Triangles", "Quadrilaterals",
                         "Circles", "Heron's Formula", "Surface Areas and Volumes", "Statistics", "Probability"],
        "Science": ["Matter in Our Surroundings", "Is Matter Around Us Pure", "Atoms and Molecules",
                    "Structure of the Atom", "The Fundamental Unit of Life", "Tissues", "Motion", "Force and Laws of Motion",
                    "Gravitation", "Work and Energy", "Sound", "Improvement in Food Resources"],
        "Social Studies": ["The French Revolution", "Socialism in Europe and the Russian Revolution",
                            "Nazism and the Rise of Hitler", "India — Size and Location", "Physical Features of India",
                            "Drainage", "Climate", "Natural Vegetation and Wildlife", "Democracy in the Contemporary World",
                            "What is Democracy? Why Democracy?", "Poverty as a Challenge", "People as Resource"],
    },
    "Class 10": {
        "Mathematics": ["Real Numbers", "Polynomials", "Pair of Linear Equations in Two Variables",
                         "Quadratic Equations", "Arithmetic Progressions", "Triangles", "Coordinate Geometry",
                         "Introduction to Trigonometry", "Applications of Trigonometry", "Circles",
                         "Areas Related to Circles", "Surface Areas and Volumes", "Statistics", "Probability"],
        "Science": ["Chemical Reactions and Equations", "Acids, Bases and Salts", "Metals and Non-metals",
                    "Carbon and its Compounds", "Life Processes", "Control and Coordination",
                    "How do Organisms Reproduce?", "Heredity and Evolution", "Light — Reflection and Refraction",
                    "The Human Eye and the Colourful World", "Electricity", "Magnetic Effects of Electric Current",
                    "Our Environment"],
        "Social Studies": ["The Rise of Nationalism in Europe", "Nationalism in India",
                            "The Making of a Global World", "Resources and Development", "Water Resources",
                            "Agriculture", "Minerals and Energy Resources", "Power-sharing", "Federalism",
                            "Political Parties", "Development", "Sectors of the Indian Economy"],
    },
}

GENERIC_FALLBACK = {
    "mathematics": ["Number systems & algebra", "Geometry & mensuration", "Trigonometry basics",
                     "Statistics & probability", "Coordinate geometry"],
    "science": ["Matter & its structure", "Physical world & forces", "Life processes", "Chemical reactions",
                "Natural resources & environment"],
    "english": ["Grammar & usage", "Reading comprehension", "Vocabulary & word forms", "Prose & poetry appreciation",
                "Writing skills"],
    "social_studies": ["History — modern world", "Geography — physical & human", "Civics & governance",
                        "Economics fundamentals"],
    "computer": ["Computer fundamentals", "Number systems & logic", "Programming basics", "Networking basics",
                 "Data representation"],
}


@dataclass
class SyllabusResult:
    board: str
    class_level: str
    subject: str
    chapters: list = field(default_factory=list)
    source_url: str | None = None
    dynamic: bool = False  # True only if this came from a live scrape + AI extraction, not the fallback
    note: str = ""


def _cache_key(board, class_level, subject):
    return f"{board}__{class_level}__{subject}".replace(" ", "_")


def _absolute(url, base):
    if url.startswith("http"):
        return url
    m = re.match(r"https?://[^/]+", base)
    root = m.group(0) if m else ""
    return root + ("/" + url.lstrip("/"))


def _find_pdf_link_cbse(html: str, base_url: str, subject: str) -> str | None:
    soup = BeautifulSoup(html, "html.parser")
    subject_key = subject.lower().split()[0]
    for a in soup.find_all("a", href=True):
        text = a.get_text(strip=True).lower()
        href = a["href"]
        if subject_key in text.replace("_", " ") or subject_key in href.lower():
            if ".pdf" in href.lower():
                return _absolute(href, base_url)
    return None


def _find_pdf_link_icse(html: str, base_url: str, subject: str) -> str | None:
    subject_key = subject.lower().split()[0]
    # Plain <a href="...pdf"> first, in case the site's markup changes back.
    soup = BeautifulSoup(html, "html.parser")
    for a in soup.find_all("a", href=True):
        href = a["href"]
        if ".pdf" in href.lower() and subject_key in href.lower():
            return _absolute(href, base_url)
    # Elementor pattern actually in use as of writing: the PDF URL sits in a
    # data-ra-element-link="{...&quot;url&quot;:&quot;https:\/\/...pdf&quot;...}"
    # attribute and/or an onClick="window.open('...pdf', ...)" handler —
    # neither is a real <a href>, so scan the raw HTML text for both.
    for pattern in (
        r'onClick="window\.open\(&#039;([^&\']+\.pdf)&#039;',
        r'onClick="window\.open\(\'([^\']+\.pdf)\'',
        r'"url":\s*"([^"]+\.pdf)"',
        r'&quot;url&quot;:&quot;([^&]+\.pdf)&quot;',
    ):
        for m in re.finditer(pattern, html, re.IGNORECASE):
            url = m.group(1).replace("\\/", "/")
            if subject_key in url.lower():
                return _absolute(url, base_url)
    return None


def _find_pdf_link_cambridge(subject: str) -> str | None:
    """Two-hop: subjects index -> that subject's own page -> its syllabus PDF."""
    try:
        index = requests.get(BOARD_SOURCES["Cambridge (IGCSE)"], headers=REQUEST_HEADERS, timeout=12)
        index.raise_for_status()
    except requests.RequestException:
        return None
    soup = BeautifulSoup(index.text, "html.parser")
    subject_key = subject.lower().split()[0]
    subject_page = None
    for a in soup.find_all("a", href=True):
        text = a.get_text(strip=True).lower()
        href = a["href"]
        if "igcse" in href.lower() and subject_key in (text + " " + href.lower()):
            subject_page = _absolute(href, BOARD_SOURCES["Cambridge (IGCSE)"])
            break
    if not subject_page:
        return None
    try:
        page = requests.get(subject_page, headers=REQUEST_HEADERS, timeout=12)
        page.raise_for_status()
    except requests.RequestException:
        return None
    subj_soup = BeautifulSoup(page.text, "html.parser")
    # Multiple syllabus versions are often listed (different exam windows) —
    # prefer whichever has the latest year range in its filename.
    candidates = []
    for a in subj_soup.find_all("a", href=True):
        href = a["href"]
        if "syllabus" in href.lower() and ".pdf" in href.lower():
            candidates.append(_absolute(href, subject_page))
    if not candidates:
        return None
    def year_key(url):
        m = re.search(r"(20\d\d)-(20\d\d)", url)
        return int(m.group(1)) if m else 0
    candidates.sort(key=year_key, reverse=True)
    return candidates[0]


def _try_scrape(board: str, subject: str) -> str | None:
    """Best-effort live find of the official syllabus PDF URL for this board/subject."""
    url = BOARD_SOURCES.get(board)
    if not url:
        return None
    try:
        if board == "Cambridge (IGCSE)":
            return _find_pdf_link_cambridge(subject)
        resp = requests.get(url, headers=REQUEST_HEADERS, timeout=12)
        resp.raise_for_status()
    except requests.RequestException:
        return None

    if board == "CBSE":
        return _find_pdf_link_cbse(resp.text, url, subject)
    if board == "ICSE":
        return _find_pdf_link_icse(resp.text, url, subject)
    return None


def _extract_pdf_text(pdf_url: str, max_pages: int = 8, max_chars: int = 9000) -> str | None:
    try:
        import pdfplumber
        resp = requests.get(pdf_url, headers=REQUEST_HEADERS, timeout=25)
        resp.raise_for_status()
        text = ""
        with pdfplumber.open(io.BytesIO(resp.content)) as pdf:
            for page in pdf.pages[:max_pages]:
                text += (page.extract_text() or "") + "\n"
                if len(text) >= max_chars:
                    break
        return text[:max_chars].strip() or None
    except Exception:
        return None


def _structure_chapters_via_ai(raw_text: str, board: str, class_level: str, subject: str) -> list | None:
    """Turns messy extracted PDF text into a clean ordered chapter list."""
    if not GEMINI_API_KEY or not raw_text:
        return None
    try:
        import google.generativeai as genai
        genai.configure(api_key=GEMINI_API_KEY)
        model = genai.GenerativeModel(GEMINI_MODEL)
        prompt = (
            f"Below is raw text extracted from the official {board} syllabus document for "
            f"{subject}, {class_level}. Extract ONLY the ordered list of chapter/unit/topic "
            "titles actually taught in this course. Ignore cover pages, aims, assessment "
            "schemes, page numbers, and copyright notices.\n\n"
            "Respond ONLY with a JSON array of short chapter-title strings (5-20 items). "
            "If you cannot find a clear chapter list in this text, respond with [].\n\n"
            f"TEXT:\n{raw_text}"
        )
        # Same reasoning as ml/question_generator.py's _call_gemini (see its
        # longer comment): 20s wasn't a reliable bound against this network's
        # actual latency to generativelanguage.googleapis.com, so real calls
        # here degraded to CBSE_FALLBACK/GENERIC_FALLBACK far more often than
        # the live scrape itself failed. This path already degrades safely
        # on any failure, so no extra retry loop — just a more realistic
        # single-attempt bound.
        resp = model.generate_content(
            prompt, generation_config={"response_mime_type": "application/json", "temperature": 0.2},
            request_options={"timeout": 35},
        )
        chapters = json.loads(resp.text)
        if isinstance(chapters, list) and 3 <= len(chapters) <= 40 and all(isinstance(c, str) and c.strip() for c in chapters):
            return [c.strip() for c in chapters]
    except Exception:
        pass
    return None


def get_syllabus(db, board: str, class_level: str, subject: str) -> SyllabusResult:
    key = _cache_key(board, class_level, subject)
    now = time.time()

    if db is not None:
        try:
            snap = db.collection("syllabusCache").document(key).get()
            if snap.exists:
                d = snap.to_dict()
                if now - d.get("scrapedAt", 0) < SYLLABUS_CACHE_TTL_DAYS * 86400:
                    return SyllabusResult(**{**d, "board": board, "class_level": class_level, "subject": subject})
        except Exception:
            pass  # cache is best-effort; fall through to live/fallback

    pdf_url = _try_scrape(board, subject)
    chapters, dynamic, note = None, False, ""

    if pdf_url:
        raw_text = _extract_pdf_text(pdf_url)
        ai_chapters = _structure_chapters_via_ai(raw_text, board, class_level, subject) if raw_text else None
        if ai_chapters:
            chapters, dynamic = ai_chapters, True
            note = f"Extracted from the official {board} syllabus document via AI-assisted parsing."
        elif raw_text is None:
            note = "Found the official syllabus PDF but couldn't download/parse it — using the reference syllabus instead."
        else:
            note = "Found the official syllabus PDF but couldn't reliably extract a chapter list from it — using the reference syllabus instead."

    if chapters is None:
        chapters = CBSE_FALLBACK.get(class_level, {}).get(subject) if board == "CBSE" else None
        if chapters is None:
            subj_id = subject.lower().replace(" ", "_")
            chapters = GENERIC_FALLBACK.get(subj_id, [f"{subject} — core topics ({board})"])
            if not note:
                note = f"No board-wide scrapable syllabus source for {board}; using a topic-level outline." if board not in BOARD_SOURCES \
                    else f"No detailed reference syllabus curated yet for {board}/{subject}; using a topic-level outline."
        elif not note:
            note = "Live scrape found no usable chapter source for this subject — using the curated reference syllabus instead."

    result = SyllabusResult(
        board=board, class_level=class_level, subject=subject, chapters=chapters,
        source_url=pdf_url or BOARD_SOURCES.get(board), dynamic=dynamic, note=note,
    )

    if db is not None:
        try:
            db.collection("syllabusCache").document(key).set({
                "chapters": result.chapters, "source_url": result.source_url,
                "dynamic": result.dynamic, "note": result.note, "scrapedAt": now,
            })
        except Exception:
            pass

    return result
