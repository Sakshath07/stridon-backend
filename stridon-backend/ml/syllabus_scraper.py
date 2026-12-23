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
# CBSE/ICSE map to a LIST tried in order (first usable PDF wins) — both
# boards have moved/renamed this page before, so a stale primary URL
# degrades to the next candidate instead of straight to the curated fallback.
BOARD_SOURCES = {
    # cbseacademic.nic.in/curriculum.html moved to a dated per-session page;
    # verified live against the 2026-27 session (plain <a href=".pdf">, same
    # shape _find_pdf_link_cbse already parses). Old URL kept as a fallback.
    "CBSE": [
        "https://cbseacademic.nic.in/curriculum_2027.html",
        "https://cbseacademic.nic.in/curriculum.html",
    ],
    # cisceboard.org's publication page is plain <a href=".pdf"> (simpler
    # than cisce.org's Elementor markup below) — verified live, tried first.
    "ICSE": [
        "https://cisceboard.org/publicationdetailf3bc.html?id=92",
        "https://cisce.org/regulations-and-syllabus-icse-2027/",
    ],
    "Cambridge (IGCSE)": "https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-upper-secondary/cambridge-igcse/subjects",
}


def _primary_source_url(board: str) -> str | None:
    """First candidate URL for a board — used for display/logging only,
    never for the actual scrape attempt order (see _try_scrape)."""
    sources = BOARD_SOURCES.get(board)
    if isinstance(sources, list):
        return sources[0] if sources else None
    return sources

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
        # Science split into its 3 real component subjects — same NCERT
        # chapters as "Science" above, just regrouped by subject area (every
        # title here is copied verbatim from "Science" above, not new
        # content) so Physics/Chemistry/Biology can be taught as distinct
        # Learn-dashboard subjects instead of one combined card.
        "Physics": ["Motion", "Force and Laws of Motion", "Gravitation", "Work and Energy", "Sound"],
        "Chemistry": ["Matter in Our Surroundings", "Is Matter Around Us Pure", "Atoms and Molecules", "Structure of the Atom"],
        "Biology": ["The Fundamental Unit of Life", "Tissues", "Improvement in Food Resources"],
        # Key is "Social Science", matching backendSubject in boardSubjects.js
        # exactly (was "Social Studies" — never matched, silently falling
        # through to the generic placeholder whenever the live scrape failed).
        "Social Science": ["The French Revolution", "Socialism in Europe and the Russian Revolution",
                            "Nazism and the Rise of Hitler", "India — Size and Location", "Physical Features of India",
                            "Drainage", "Climate", "Natural Vegetation and Wildlife", "Democracy in the Contemporary World",
                            "What is Democracy? Why Democracy?", "Poverty as a Challenge", "People as Resource"],
        # Social Science's 4 real component subjects — same chapters as
        # "Social Science" above, regrouped (matches the 4 separately-coded
        # real NCERT books: jess1=History, jess2=Geography, jess3=Political
        # Science, jess4=Economics — see ml/ncert_textbook.py).
        "History": ["The French Revolution", "Socialism in Europe and the Russian Revolution", "Nazism and the Rise of Hitler"],
        "Geography": ["India — Size and Location", "Physical Features of India", "Drainage", "Climate", "Natural Vegetation and Wildlife"],
        "Political Science": ["Democracy in the Contemporary World", "What is Democracy? Why Democracy?"],
        "Economics": ["Poverty as a Challenge", "People as Resource"],
        "Computer Science": ["Basic Computer Organisation", "Introduction to the Internet and World Wide Web",
                             "Introduction to Open Source Software Concepts",
                             "Emerging Trends — Artificial Intelligence and Machine Learning",
                             "Getting Started with Python", "Sequence, Selection and Iteration",
                             "Cyber Safety"],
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
        "Physics": ["Light — Reflection and Refraction", "The Human Eye and the Colourful World", "Electricity", "Magnetic Effects of Electric Current"],
        "Chemistry": ["Chemical Reactions and Equations", "Acids, Bases and Salts", "Metals and Non-metals", "Carbon and its Compounds"],
        "Biology": ["Life Processes", "Control and Coordination", "How do Organisms Reproduce?", "Heredity and Evolution", "Our Environment"],
        "Social Science": ["The Rise of Nationalism in Europe", "Nationalism in India",
                            "The Making of a Global World", "Resources and Development", "Water Resources",
                            "Agriculture", "Minerals and Energy Resources", "Power-sharing", "Federalism",
                            "Political Parties", "Development", "Sectors of the Indian Economy"],
        "History": ["The Rise of Nationalism in Europe", "Nationalism in India", "The Making of a Global World"],
        "Geography": ["Resources and Development", "Water Resources", "Agriculture", "Minerals and Energy Resources"],
        "Political Science": ["Power-sharing", "Federalism", "Political Parties"],
        "Economics": ["Development", "Sectors of the Indian Economy"],
        "Computer Science": ["Networking Fundamentals", "Data Handling using Python — Lists",
                             "Working with Functions", "Cyber Safety",
                             "Societal Impact — Digital Footprint and Communication Etiquette"],
    },
}

# Curated fallback — real ICSE Class 9/10 topic lists (as of recent ICSE
# academic sessions). ICSE's syllabus differs enough from NCERT/CBSE that it
# needs its own set rather than reusing CBSE_FALLBACK. Used only when the
# live scrape+AI extraction above fails for these subjects.
ICSE_FALLBACK = {
    "Class 9": {
        "Physics": ["Measurements and Experimentation", "Motion in One Dimension", "Laws of Motion",
                    "Fluids", "Heat and Energy", "Light", "Sound", "Electricity and Magnetism"],
        "Chemistry": ["The Language of Chemistry", "Chemical Changes and Reactions", "Water",
                      "Atomic Structure and Chemical Bonding", "The Periodic Table",
                      "Study of the First Element — Hydrogen", "Study of Gas Laws", "Atmospheric Pollution"],
        "Biology": ["Basic Biology — Cell and Tissues", "Flowering Plants — Morphology",
                    "Diversity of Living Organisms", "Human Anatomy and Physiology I — Digestive System",
                    "Skeletal System and Joints", "Health Organisations"],
        "History & Civics": ["The Age of Revolutions", "The Industrial Revolution",
                              "Rise of Nationalism in Europe", "Colonisation and Imperialism",
                              "The First War of Independence (1857)", "Local Self-Government — Rural",
                              "Local Self-Government — Urban"],
        "Geography": ["Location, Extent and Physical Features of India", "Drainage Systems", "Climate",
                      "Soil", "Natural Vegetation", "Agriculture", "Mineral and Power Resources",
                      "Map Work and Map Reading"],
        "Computer Applications": ["Fundamentals of Computers", "Number Systems", "Boolean Algebra Basics",
                                   "Introduction to Programming Concepts", "Getting Started with Java",
                                   "Flow of Control — Conditionals and Loops"],
        "Mathematics": ["Pure Arithmetic — Rational and Irrational Numbers", "Compound Interest",
                        "Expansions and Factorisation", "Simultaneous Linear Equations",
                        "Indices and Logarithms", "Triangles — Congruence and Inequalities",
                        "Rectilinear Figures", "Circle", "Statistics", "Mean and Median",
                        "Trigonometrical Ratios", "Coordinate Geometry"],
    },
    "Class 10": {
        "Physics": ["Force, Work, Power and Energy", "Light — Refraction Through a Lens",
                    "Sound — Reflection and Echoes", "Electricity and Magnetism", "Heat — Calorimetry",
                    "Modern Physics — Radioactivity"],
        "Chemistry": ["Periodic Properties and Variation of Properties", "Chemical Bonding",
                      "Study of Acids, Bases and Salts", "Analytical Chemistry",
                      "Mole Concept and Stoichiometry", "Electrolysis", "Metallurgy",
                      "Study of Compounds — Hydrogen Chloride, Ammonia, Nitric Acid, Sulphuric Acid",
                      "Organic Chemistry", "Practical Chemistry"],
        "Biology": ["Cell Division", "Genetics — Some Basic Fundamentals",
                    "Absorption by Roots — Transport of Water and Minerals in Plants", "Transpiration",
                    "Photosynthesis", "Chemical Coordination in Plants — Plant Hormones",
                    "Human Anatomy and Physiology II — Circulatory, Excretory, Nervous, Endocrine Systems",
                    "The Reproductive System", "Population — Growth and Impact on Environment", "Pollution"],
        "History & Civics": ["The Age of Nationalism in Europe", "Society and Economy under Colonial Rule",
                              "The First World War", "Rise of Nazism and Hitler",
                              "The League of Nations and the United Nations",
                              "The Nationalist Movement in Indo-China", "The Union Legislature — Parliament",
                              "The Union Executive — President, Prime Minister and Cabinet",
                              "The Judiciary — Supreme Court", "The Union and Its Territory"],
        "Geography": ["Location, Extent, Time and Frontiers", "Structure and Physiography",
                      "Climate — Weather and Climate Variations", "Water Resources", "Natural Vegetation",
                      "Agriculture", "Mineral and Energy Resources", "Manufacturing Industries",
                      "Waste Generation and Management", "Map Work and Practical Geography"],
        "Computer Applications": ["Review of Java Basics", "Inheritance in Java", "User-Defined Methods",
                                   "Constructors", "Library Classes — Math, String, Wrapper Classes",
                                   "Arrays — One and Two Dimensional", "Encapsulation"],
        "Mathematics": ["Goods and Services Tax (GST)", "Banking — Recurring Deposit Accounts",
                        "Shares and Dividends", "Linear Inequations", "Quadratic Equations",
                        "Ratio and Proportion", "Factorisation of Polynomials", "Matrices",
                        "Arithmetic and Geometric Progressions", "Coordinate Geometry — Reflection",
                        "Section and Mid-Point Formula", "Equation of a Line", "Similarity",
                        "Loci", "Circles", "Constructions", "Mensuration", "Trigonometric Identities",
                        "Heights and Distances", "Graphical Representation", "Measures of Central Tendency",
                        "Probability"],
    },
}

# Curated fallback — Cambridge IGCSE topic lists (mirrors the well-known
# structure of Cambridge's own published syllabuses — 0625 Physics, 0620
# Chemistry, 0610 Biology, 0580 Mathematics, 0500 First Language English,
# 0478 Computer Science). Cambridge doesn't split content by "Class 9" vs
# "Class 10" the way Indian boards do, so one list per subject is used
# regardless of class_level, matching how the rest of the app already
# treats this board.
CAMBRIDGE_FALLBACK = {
    "Physics": ["Motion, Forces and Energy", "Thermal Physics", "Waves", "Electricity and Magnetism",
                "Nuclear Physics", "Space Physics"],
    "Chemistry": ["States of Matter", "Atoms, Elements and Compounds", "Stoichiometry", "Electrochemistry",
                  "Chemical Energetics", "Rates of Reaction and Reversible Reactions", "Acids, Bases and Salts",
                  "The Periodic Table", "Metals", "Chemistry of the Environment", "Organic Chemistry",
                  "Experimental Techniques and Chemical Analysis"],
    "Biology": ["Characteristics and Classification of Living Organisms", "Cell Structure and Organisation",
                "Movement In and Out of Cells", "Biological Molecules", "Enzymes", "Plant Nutrition",
                "Human Nutrition", "Transport in Plants", "Transport in Animals", "Diseases and Immunity",
                "Gas Exchange in Humans", "Respiration", "Coordination and Response", "Reproduction",
                "Inheritance", "Variation and Selection", "Organisms and Their Environment",
                "Human Influences on Ecosystems"],
    "Mathematics": ["Number", "Algebra and Graphs", "Coordinate Geometry", "Geometry", "Mensuration",
                    "Trigonometry", "Vectors and Transformations", "Probability", "Statistics"],
    "English": ["Reading — Fiction and Non-Fiction Comprehension", "Directed Writing", "Summary Writing",
                "Descriptive and Narrative Composition", "Language Analysis — Tone, Style and Structure"],
    "Computer Science": ["Data Representation", "Communication and Internet Technologies",
                          "Hardware and Software", "Security", "Ethics and Environmental Impact of Technology",
                          "Algorithm Design and Problem Solving", "Programming", "Databases", "Boolean Logic"],
}

# Curated fallback — IB MYP subjects, deliberately framed as "unit strands"
# rather than fabricated sequential chapters: MYP is genuinely organised
# around key concepts and inquiry statements, not a fixed chapter sequence
# the way NCERT/ICSE/Cambridge are — see get_syllabus()'s note for this board.
IB_FALLBACK = {
    "Sciences": ["Biology — Cells and Life Processes", "Biology — Human Body Systems",
                 "Biology — Genetics and Evolution", "Biology — Ecology and Ecosystems",
                 "Chemistry — Atomic Structure and the Periodic Table", "Chemistry — Bonding and Reactions",
                 "Chemistry — Acids, Bases and Stoichiometry", "Physics — Forces and Motion",
                 "Physics — Energy and Work", "Physics — Waves and Electromagnetism",
                 "Physics — Electricity and Circuits", "Scientific Inquiry — Investigation and Data Analysis"],
    "Individuals and Societies": ["History — Causes and Effects of Change", "Geography — Global Interactions",
                                   "Geography — Human-Environment Systems", "Economics — Systems and Choices",
                                   "Economics — Global Trade and Development",
                                   "Civics — Governance, Rights and Responsibilities"],
    "Language & Literature": ["Analysing Prose, Poetry and Drama", "Genre and Context Studies",
                               "Creative Writing", "Analytical and Argumentative Writing",
                               "Oral Communication and Presentation Skills", "Comparative Literature Study"],
    "Language Acquisition": ["Listening and Speaking Fundamentals", "Reading Comprehension",
                              "Grammar and Vocabulary Building", "Written Expression",
                              "Intercultural Understanding"],
}

# Curated fallback — a student's chosen second/third language (see
# ProfileSetup.jsx's LANGUAGES picker). Language-subject structure isn't
# board-specific the way core subjects are, so this is checked regardless of
# board. Hindi and Sanskrit get real, class-level-keyed topic areas (the
# well-known NCERT anthology names — Kshitij/Kritika, Shemushi — rather than
# a precise chapter-by-chapter list I can't be fully certain of, same
# honesty principle as IB's "unit strands" below). Every other language a
# student can pick (Kannada, Tamil, Telugu, Malayalam, Marathi, Gujarati,
# Bengali, Punjabi, Urdu, Odia, Assamese, French, German) is taught from
# genuinely different state/board-specific textbooks I have no reliable
# source for — GENERIC_LANGUAGE_FALLBACK below gives them real, useful
# skill-area topics instead of fabricating chapter titles I can't verify.
LANGUAGE_FALLBACK = {
    "Hindi": {
        "Class 9": ["Kshitij Bhag 1 — Prose Chapters", "Kshitij Bhag 1 — Poetry",
                    "Kritika Bhag 1 — Supplementary Reader", "Grammar — Parts of Speech (Shabd Bhed)",
                    "Grammar — Alankar and Muhavare (Figures of Speech & Idioms)",
                    "Unseen Passage Comprehension (Apathit Gadyansh)", "Letter Writing and Paragraph Writing"],
        "Class 10": ["Kshitij Bhag 2 — Prose Chapters", "Kshitij Bhag 2 — Poetry",
                     "Kritika Bhag 2 — Supplementary Reader", "Grammar — Sentence Formation (Vakya Rachna)",
                     "Grammar — Samas and Sandhi", "Unseen Passage Comprehension (Apathit Gadyansh)",
                     "Formal Letter and Notice Writing"],
    },
    "Sanskrit": {
        "Class 9": ["Shemushi — Prose and Verse Lessons", "Grammar — Shabd Roop (Noun Declensions)",
                    "Grammar — Dhatu Roop (Verb Conjugations)", "Sandhi and Samas",
                    "Translation — Sanskrit to Hindi/English and Back", "Unseen Passage Comprehension"],
        "Class 10": ["Shemushi — Prose and Verse Lessons", "Grammar — Karak and Vibhakti (Cases)",
                     "Grammar — Tenses and Verb Forms", "Sandhi and Samas", "Translation and Composition",
                     "Unseen Passage Comprehension"],
    },
}

KNOWN_LANGUAGES = {
    "Hindi", "Sanskrit", "Kannada", "Tamil", "Telugu", "Malayalam", "Marathi",
    "Gujarati", "Bengali", "Punjabi", "Urdu", "Odia", "Assamese", "French", "German",
}

GENERIC_LANGUAGE_FALLBACK = [
    "Grammar — Parts of Speech and Sentence Structure", "Reading Comprehension — Prose",
    "Reading Comprehension — Poetry", "Vocabulary Building", "Composition and Essay Writing",
    "Letter and Application Writing", "Oral and Listening Skills",
]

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

# Per-state honesty notes for "State Board" — what was actually checked for
# each of these 5 states (live, by hand) and why none is live-scraped yet.
# Each state's *exam board* (KSEAB, TN's DGE, Telangana's BSE, AP's BSE)
# only publishes exam logistics (hall tickets, results, RTI) — actual
# curriculum lives with a separate SCERT body, and none of those SCERT sites
# held up under real scraping (session/JS-dependent pages, no clean
# chapter-list page, or — Andhra Pradesh — no SCERT site locatable at all).
# `state` here is the exact value ProfileSetup.jsx's academic.state saves
# (from data/indiaDistricts.js's STATES list) — any other/unset state falls
# through to the generic note in get_syllabus() below.
STATE_BOARD_NOTES = {
    "Karnataka": ("Checked karnataka.gov.in's KSEAB (exams only) and DSERT (Karnataka's curriculum body) — "
                  "no live-scrapable Class 9/10 chapter list found on either. Showing NCERT-aligned reference "
                  "content, which Karnataka's SSLC syllabus for these core subjects broadly follows."),
    "Tamil Nadu": ("Checked tn.gov.in's DGE (exams only) and SCERT Tamil Nadu — the SCERT site didn't return "
                   "scrapable content (likely a JS-rendered page). Showing NCERT-aligned reference content, "
                   "which Tamil Nadu's syllabus for these core subjects broadly follows."),
    "Telangana": ("Checked bse.telangana.gov.in (exams only) and SCERT Telangana, which does link a real "
                  "Syllabus/eTextBooks section — but it's session/postback-dependent and doesn't return real "
                  "content to a direct request. Showing NCERT-aligned reference content, which Telangana's "
                  "syllabus for these core subjects broadly follows."),
    "Kerala": ("Checked keralaboard.net (exams) and Kerala's SCERT, which has a real Textbook Archives portal "
               "not yet confirmed publicly accessible. Showing NCERT-aligned reference content, which Kerala's "
               "syllabus for these core subjects broadly follows."),
    "Andhra Pradesh": ("Checked bse.ap.gov.in (exams only) — Andhra Pradesh's SCERT/curriculum body couldn't be "
                       "located. Showing NCERT-aligned reference content, which Andhra Pradesh's syllabus for "
                       "these core subjects broadly follows."),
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


def _cache_key(board, class_level, subject, state=None):
    # `state` folded into the key only for State Board — otherwise two
    # different states' cached notes/content could bleed into each other
    # under the same (board, class, subject) key. Other boards are
    # unaffected (state is always None for them).
    base = f"{board}__{class_level}__{subject}"
    if board == "State Board" and state:
        base += f"__{state}"
    return base.replace(" ", "_")


def _absolute(url, base):
    if url.startswith("http"):
        return url
    m = re.match(r"https?://[^/]+", base)
    root = m.group(0) if m else ""
    return root + ("/" + url.lstrip("/"))


# Overseas-centre syllabus variants that sit on the same index pages as the
# main India syllabus and can share a subject keyword in their filename
# (e.g. ICSE's "7.-History-Civics-Thailand.pdf" alongside the real
# "ICSE-History-Civics.pdf") — excluded so a future page-ordering change
# can't silently pick the wrong regional variant.
_OVERSEAS_VARIANT_MARKERS = ("thailand", "singapore", "uae", "overseas")


def _is_overseas_variant(url: str) -> bool:
    low = url.lower()
    return any(marker in low for marker in _OVERSEAS_VARIANT_MARKERS)


def _class_roman(class_level: str) -> str | None:
    """'Class 9' -> 'IX', 'Class 10' -> 'X'. The 2026-27 curriculum page
    lists both classes' PDFs on one page for shared (Part 1) subjects, so
    without this a "Class 10" request could silently get back the Class 9
    PDF (whichever the subject-keyword match happens to hit first) —
    confirmed live: Maths_SecP1IX_2026-27.pdf (Class 9) sits right next to
    Maths_SecP1X_2026-27.pdf (Class 10)."""
    low = class_level.lower()
    if "9" in low:
        return "IX"
    if "10" in low:
        return "X"
    return None


def _find_pdf_link_cbse(html: str, base_url: str, class_level: str, subject: str) -> str | None:
    soup = BeautifulSoup(html, "html.parser")
    subject_key = subject.lower().split()[0]
    subject_full = subject.lower()
    marker = _class_roman(class_level)
    # "X" (Class 10) is a substring of "IX" (Class 9) — "X_" would match
    # inside "...SecP1IX_..." too, so Class 10's pattern excludes an "I"
    # immediately before the "X" via negative lookbehind. Class 9's "IX_" is
    # already unambiguous on its own.
    if marker == "X":
        marker_re = re.compile(r"(?<!I)X_")
    elif marker:
        marker_re = re.compile(rf"{re.escape(marker)}_")
    else:
        marker_re = None

    # (url, exact_text_match, class_matched) — exact_text_match ranked above
    # class_matched, since it's what actually fixes the "Science" vs "Social
    # Science" collision (both contain the word "science", so first-word-only
    # keyword matching alone can't tell them apart — confirmed live: a plain
    # "Science" request was silently returning SocialScience_...pdf).
    scored = []
    for a in soup.find_all("a", href=True):
        text = a.get_text(strip=True).lower()
        href = a["href"]
        if ".pdf" not in href.lower():
            continue
        exact_text_match = text == subject_full
        keyword_match = subject_key in text.replace("_", " ") or subject_key in href.lower()
        if not (exact_text_match or keyword_match):
            continue
        url = _absolute(href, base_url)
        class_matched = bool(marker_re and marker_re.search(href))
        scored.append((url, exact_text_match, class_matched))

    if not scored:
        return None
    # Best tier available wins outright — e.g. if any exact-text match
    # exists, only exact-text matches are considered at all (even over a
    # class-matched-but-wrong-subject candidate); same logic then applies
    # class-matching within whichever tier is in play.
    if any(s[1] for s in scored):
        scored = [s for s in scored if s[1]]
    if any(s[2] for s in scored):
        scored = [s for s in scored if s[2]]
    candidates = [s[0] for s in scored]
    # Prefer whichever candidate has the latest dated variant (e.g.
    # "Mathematics_Sec_2019-20.pdf") if more than one is ever listed —
    # mirrors _find_pdf_link_cambridge's same tie-breaking below. Today CBSE
    # only lists one dated variant per Class 9/10 subject, so this is
    # forward-looking rather than fixing a current failure.
    def year_key(url):
        m = re.search(r"(20\d\d)-(\d\d)", url)
        return int(m.group(1)) if m else 0
    candidates.sort(key=year_key, reverse=True)
    return candidates[0]


def _find_pdf_link_icse(html: str, base_url: str, subject: str) -> str | None:
    subject_key = subject.lower().split()[0]
    # Plain <a href="...pdf"> first, in case the site's markup changes back.
    soup = BeautifulSoup(html, "html.parser")
    for a in soup.find_all("a", href=True):
        href = a["href"]
        if ".pdf" in href.lower() and subject_key in href.lower() and not _is_overseas_variant(href):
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
            if subject_key in url.lower() and not _is_overseas_variant(url):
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


def _try_scrape(board: str, class_level: str, subject: str) -> str | None:
    """Best-effort live find of the official syllabus PDF URL for this board/subject.
    CBSE/ICSE try each candidate index page in order, returning the first
    one that actually yields a usable PDF link."""
    if board == "Cambridge (IGCSE)":
        return _find_pdf_link_cambridge(subject)

    sources = BOARD_SOURCES.get(board)
    if not sources:
        return None
    urls = sources if isinstance(sources, list) else [sources]

    for url in urls:
        try:
            resp = requests.get(url, headers=REQUEST_HEADERS, timeout=12)
            resp.raise_for_status()
        except requests.RequestException:
            continue
        if board == "CBSE":
            found = _find_pdf_link_cbse(resp.text, url, class_level, subject)
        elif board == "ICSE":
            found = _find_pdf_link_icse(resp.text, url, subject)
        else:
            found = None
        if found:
            return found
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
        from ml.gemini_client import call_gemini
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
        text = call_gemini(
            prompt,
            generation_config={"responseMimeType": "application/json", "temperature": 0.2},
            timeout=35,
            api_key=GEMINI_API_KEY,
            model=GEMINI_MODEL,
        )
        chapters = json.loads(text)
        if isinstance(chapters, list) and 3 <= len(chapters) <= 40 and all(isinstance(c, str) and c.strip() for c in chapters):
            return [c.strip() for c in chapters]
    except Exception:
        pass
    return None


def _curated_fallback(board: str, class_level: str, subject: str) -> list | None:
    """
    Board-specific curated chapter lists, checked before the generic
    catch-all. CBSE and State Board share CBSE's real NCERT chapter list —
    State Board isn't one board (28+ different state boards), but most
    commonly align close to NCERT for these core subjects, so it's a far
    better reference than a single generic line. ICSE is class-level-keyed
    like CBSE; Cambridge and IB aren't split by class level (see their
    dicts' own comments above for why).
    """
    if board in ("CBSE", "State Board"):
        chapters = CBSE_FALLBACK.get(class_level, {}).get(subject)
        if chapters:
            return chapters
    if board == "ICSE":
        chapters = ICSE_FALLBACK.get(class_level, {}).get(subject)
        if chapters:
            return chapters
    if board == "Cambridge (IGCSE)":
        chapters = CAMBRIDGE_FALLBACK.get(subject)
        if chapters:
            return chapters
    if board == "IB":
        chapters = IB_FALLBACK.get(subject)
        if chapters:
            return chapters
    # Language subjects aren't board-specific in structure — checked last,
    # regardless of board, so e.g. a CBSE student's "Hindi" or any board's
    # "Kannada" still gets real content instead of the single placeholder.
    if subject in LANGUAGE_FALLBACK:
        chapters = LANGUAGE_FALLBACK[subject].get(class_level)
        if chapters:
            return chapters
    if subject in KNOWN_LANGUAGES:
        return GENERIC_LANGUAGE_FALLBACK
    return None


# These 7 subjects are STRIDON's own split of CBSE/State Board's combined
# "Science" and "Social Science" into their real component subjects (see
# CBSE_FALLBACK above) — they are NOT separate CBSE-examined subjects at
# Class 9/10 (CBSE only starts examining Physics/Chemistry/Biology/
# Economics/Political Science as standalone subjects from Class 11). A live
# scrape for e.g. "Physics" against the CBSE curriculum index therefore
# doesn't fail cleanly — it finds a REAL document, just the Class 11 one
# (confirmed live: returned "Units and Measurements" etc., genuine Class 11
# NCERT Physics, for a Class 9 request). So live scraping is skipped
# entirely for these at CBSE/State Board; the curated fallback (correctly
# grade-level-scoped, hand-split from the real Class 9/10 Science/Social
# Science chapters) is used unconditionally instead.
_SPLIT_SUBJECTS_NO_LIVE_SCRAPE = {"Physics", "Chemistry", "Biology", "History", "Geography", "Political Science", "Economics"}


def get_syllabus(db, board: str, class_level: str, subject: str, state: str | None = None) -> SyllabusResult:
    """
    `state` is the student's actual state (ProfileSetup.jsx's academic.state)
    — only meaningful when board == "State Board", where it decides which
    honest per-state note (STATE_BOARD_NOTES) explains why the reference
    syllabus is used. It does NOT change the returned chapters today (no
    state's own syllabus proved live-scrapable — see STATE_BOARD_NOTES for
    exactly what was checked per state); it's threaded through end-to-end
    now specifically so a real per-state source, once found, is a one-line
    addition here rather than a new API surface.
    """
    key = _cache_key(board, class_level, subject, state)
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

    skip_live = board in ("CBSE", "State Board") and subject in _SPLIT_SUBJECTS_NO_LIVE_SCRAPE
    pdf_url = None if skip_live else _try_scrape(board, class_level, subject)
    chapters, dynamic, note = None, False, ""
    if skip_live:
        note = (f"{subject} is taught as part of the combined Science/Social Science syllabus at "
                f"{class_level}, not as its own board document — using the reference syllabus, split "
                "out from the real Class 9/10 chapters.")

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
        chapters = _curated_fallback(board, class_level, subject)
        if chapters is None:
            subj_id = subject.lower().replace(" ", "_")
            chapters = GENERIC_FALLBACK.get(subj_id, [f"{subject} — core topics ({board})"])
            if not note:
                note = f"No board-wide scrapable syllabus source for {board}; using a topic-level outline." if board not in BOARD_SOURCES \
                    else f"No detailed reference syllabus curated yet for {board}/{subject}; using a topic-level outline."
        elif not note:
            if board == "State Board":
                note = STATE_BOARD_NOTES.get(state) or (
                    "No single scrapable source exists across India's 28+ individual State Boards — using "
                    "NCERT/CBSE-aligned chapters as the closest available reference, since most state "
                    "boards commonly follow similar content for these core subjects.")
            elif board == "IB":
                note = ("IB's detailed MYP curriculum guides sit behind a school-login programme resource centre, "
                        "not a public site — using representative unit strands instead of a fixed chapter list, "
                        "since MYP is organised around key concepts and inquiry rather than sequential chapters.")
            else:
                note = "Live scrape found no usable chapter source for this subject — using the curated reference syllabus instead."

    result = SyllabusResult(
        board=board, class_level=class_level, subject=subject, chapters=chapters,
        source_url=pdf_url or _primary_source_url(board), dynamic=dynamic, note=note,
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
