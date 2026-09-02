// src/data/testQuestions.js
// Adaptive question bank: easy / medium / hard per subject
// Score < 50 → easy+medium, 50-74 → medium+hard, ≥75 → hard+new

export const SUBJECTS = [
  { id: 'mathematics',    label: 'Mathematics',     icon: '📐', color: '#4F6EF7', bg: '#EEF2FF', desc: 'Algebra, Geometry, Arithmetic, Statistics' },
  { id: 'science',        label: 'Science',          icon: '⚗️', color: '#16A34A', bg: '#F0FDF4', desc: 'Physics, Chemistry, Biology basics' },
  { id: 'english',        label: 'English',          icon: '📝', color: '#7C3AED', bg: '#F5F3FF', desc: 'Grammar, Comprehension, Vocabulary' },
  { id: 'social_studies', label: 'Social Studies',   icon: '🌍', color: '#F97316', bg: '#FFF7ED', desc: 'History, Geography, Civics, Economics' },
  { id: 'computer',       label: 'Computer Science', icon: '💻', color: '#0EA5E9', bg: '#F0F9FF', desc: 'Fundamentals, Logic, Basic Programming' },
]

// Each question has: id, q, options[4], answer('A'|'B'|'C'|'D'), explanation, difficulty('easy'|'medium'|'hard')
export const QUESTION_BANK = {
  mathematics: [
    // ── EASY ──
    { id: 'm_e1', q: 'What is 15% of 200?', options: ['25','30','35','40'], answer: 'B', explanation: '15/100 × 200 = 30', difficulty: 'easy' },
    { id: 'm_e2', q: 'The LCM of 4 and 6 is:', options: ['10','12','16','24'], answer: 'B', explanation: 'Multiples of 4: 4,8,12… Multiples of 6: 6,12… LCM = 12', difficulty: 'easy' },
    { id: 'm_e3', q: 'What is the square root of 144?', options: ['11','12','13','14'], answer: 'B', explanation: '12 × 12 = 144', difficulty: 'easy' },
    { id: 'm_e4', q: 'A rectangle has length 8 cm and width 5 cm. Its perimeter is:', options: ['26 cm','30 cm','40 cm','13 cm'], answer: 'B', explanation: 'Perimeter = 2(l+w) = 2(8+5) = 26 cm', difficulty: 'easy' },
    { id: 'm_e5', q: 'Simplify: 3/4 + 1/4', options: ['1/2','2/4','1','4/4'], answer: 'C', explanation: '3/4 + 1/4 = 4/4 = 1', difficulty: 'easy' },
    // ── MEDIUM ──
    { id: 'm_m1', q: 'If 3x + 7 = 22, what is x?', options: ['3','4','5','6'], answer: 'C', explanation: '3x = 15, x = 5', difficulty: 'medium' },
    { id: 'm_m2', q: 'Area of a circle with radius 7 cm (π=22/7):', options: ['144 cm²','154 cm²','164 cm²','174 cm²'], answer: 'B', explanation: 'A = πr² = (22/7)×49 = 154 cm²', difficulty: 'medium' },
    { id: 'm_m3', q: 'HCF of 36 and 48:', options: ['6','8','12','16'], answer: 'C', explanation: 'HCF(36,48) = 12', difficulty: 'medium' },
    { id: 'm_m4', q: 'A train travels 360 km in 4 hours. Speed in m/s:', options: ['20','25','30','35'], answer: 'B', explanation: '90 km/h × (1000/3600) = 25 m/s', difficulty: 'medium' },
    { id: 'm_m5', q: 'Sum of interior angles of a hexagon:', options: ['540°','620°','720°','840°'], answer: 'C', explanation: '(6-2)×180 = 720°', difficulty: 'medium' },
    { id: 'm_m6', q: 'If a:b = 3:4 and b:c = 2:3, then a:c =', options: ['1:2','2:3','3:8','1:4'], answer: 'A', explanation: 'a:b:c = 6:8:12 = 3:4:6, a:c = 3:6 = 1:2', difficulty: 'medium' },
    { id: 'm_m7', q: 'Compound interest on ₹5000 at 10% p.a. for 2 years:', options: ['₹1000','₹1025','₹1050','₹1100'], answer: 'C', explanation: 'CI = 5000(1.1²−1) = ₹1050', difficulty: 'medium' },
    // ── HARD ──
    { id: 'm_h1', q: 'If sin θ = 3/5, then cos θ =', options: ['4/5','3/4','5/4','2/5'], answer: 'A', explanation: 'cos θ = √(1−9/25) = 4/5', difficulty: 'hard' },
    { id: 'm_h2', q: 'The median of 5,9,3,7,11,6,4 is:', options: ['5','6','7','9'], answer: 'B', explanation: 'Sorted: 3,4,5,6,7,9,11 → middle = 6', difficulty: 'hard' },
    { id: 'm_h3', q: 'A cone has radius 3 cm and height 4 cm. Its slant height is:', options: ['5 cm','6 cm','7 cm','8 cm'], answer: 'A', explanation: 'l = √(r²+h²) = √(9+16) = 5 cm', difficulty: 'hard' },
    { id: 'm_h4', q: 'Find the discriminant of 2x² - 4x + 2 = 0:', options: ['0','4','8','16'], answer: 'A', explanation: 'D = b²-4ac = 16-16 = 0', difficulty: 'hard' },
    { id: 'm_h5', q: 'A sum triples in 15 years at simple interest. Rate per annum:', options: ['10%','13.3%','15%','20%'], answer: 'B', explanation: 'SI = 2P, R = (2P×100)/(P×15) = 13.3%', difficulty: 'hard' },
  ],

  science: [
    // ── EASY ──
    { id: 's_e1', q: 'Which gas is released during photosynthesis?', options: ['CO₂','Nitrogen','Oxygen','Hydrogen'], answer: 'C', explanation: 'Plants release O₂ during photosynthesis.', difficulty: 'easy' },
    { id: 's_e2', q: 'SI unit of electric current:', options: ['Volt','Watt','Ampere','Ohm'], answer: 'C', explanation: 'Ampere (A) is the SI unit of current.', difficulty: 'easy' },
    { id: 's_e3', q: 'Chemical formula of water:', options: ['H₂O₂','HO','H₂O','H₃O'], answer: 'C', explanation: 'Water = 2 hydrogen + 1 oxygen = H₂O', difficulty: 'easy' },
    { id: 's_e4', q: 'Which part of cell contains DNA?', options: ['Cytoplasm','Mitochondria','Nucleus','Ribosome'], answer: 'C', explanation: 'The nucleus contains DNA/genetic information.', difficulty: 'easy' },
    { id: 's_e5', q: 'The atomic number of Carbon is:', options: ['6','8','12','14'], answer: 'A', explanation: 'Carbon has 6 protons → atomic number 6', difficulty: 'easy' },
    // ── MEDIUM ──
    { id: 's_m1', q: 'Newton\'s second law: F =', options: ['mv','ma','m/a','v/t'], answer: 'B', explanation: 'Force = mass × acceleration', difficulty: 'medium' },
    { id: 's_m2', q: 'Speed of light in vacuum:', options: ['3×10⁶ m/s','3×10⁸ m/s','3×10¹⁰ m/s','3×10⁴ m/s'], answer: 'B', explanation: 'c ≈ 3×10⁸ m/s', difficulty: 'medium' },
    { id: 's_m3', q: 'Which organ produces insulin?', options: ['Liver','Kidney','Pancreas','Thyroid'], answer: 'C', explanation: 'The pancreas produces insulin.', difficulty: 'medium' },
    { id: 's_m4', q: 'Direct solid → gas conversion is called:', options: ['Evaporation','Condensation','Sublimation','Deposition'], answer: 'C', explanation: 'Sublimation: solid directly becomes gas.', difficulty: 'medium' },
    { id: 's_m5', q: 'Ohm\'s law: V =', options: ['I/R','IR','I²R','R/I'], answer: 'B', explanation: 'Voltage = Current × Resistance', difficulty: 'medium' },
    { id: 's_m6', q: 'The lens in a human eye is:', options: ['Concave','Convex','Plano-concave','Cylindrical'], answer: 'B', explanation: 'The eye lens is convex (converging).', difficulty: 'medium' },
    { id: 's_m7', q: 'Rusting of iron is an example of:', options: ['Physical change','Chemical change','Nuclear change','No change'], answer: 'B', explanation: 'Rusting forms Fe₂O₃ — a new substance = chemical change.', difficulty: 'medium' },
    // ── HARD ──
    { id: 's_h1', q: 'A body of mass 2 kg has KE = 16 J. Its velocity is:', options: ['2 m/s','4 m/s','8 m/s','16 m/s'], answer: 'B', explanation: 'KE = ½mv² → 16 = ½×2×v² → v = 4 m/s', difficulty: 'hard' },
    { id: 's_h2', q: 'pH of a neutral solution at 25°C:', options: ['0','7','10','14'], answer: 'B', explanation: 'Neutral solutions have pH = 7.', difficulty: 'hard' },
    { id: 's_h3', q: 'In a series circuit, total resistance = 5Ω + 3Ω. Current if V=16V:', options: ['1A','2A','3A','4A'], answer: 'B', explanation: 'R_total = 8Ω, I = V/R = 16/8 = 2A', difficulty: 'hard' },
    { id: 's_h4', q: 'Mendel\'s law of segregation deals with:', options: ['Two genes','One gene pair','Linked genes','Sex chromosomes'], answer: 'B', explanation: 'Law of segregation: alleles of one gene separate during gamete formation.', difficulty: 'hard' },
    { id: 's_h5', q: 'Power of a lens with focal length 25 cm:', options: ['+2D','−2D','+4D','+0.25D'], answer: 'C', explanation: 'P = 1/f(m) = 1/0.25 = +4 D', difficulty: 'hard' },
  ],

  english: [
    // ── EASY ──
    { id: 'e_e1', q: 'Synonym of "happy":', options: ['Sad','Joyful','Angry','Tired'], answer: 'B', explanation: 'Joyful means very happy.', difficulty: 'easy' },
    { id: 'e_e2', q: '"The dog barked loudly." The adverb is:', options: ['The','dog','barked','loudly'], answer: 'D', explanation: '"Loudly" modifies the verb "barked".', difficulty: 'easy' },
    { id: 'e_e3', q: 'Antonym of "ancient":', options: ['Old','Modern','Weak','Tall'], answer: 'B', explanation: '"Ancient" means very old; antonym is modern.', difficulty: 'easy' },
    { id: 'e_e4', q: 'Choose the correct spelling:', options: ['Beleive','Believe','Belive','Beleve'], answer: 'B', explanation: 'Correct spelling is "believe" (i before e except after c).', difficulty: 'easy' },
    { id: 'e_e5', q: '"She sings beautifully." "She" is a:', options: ['Noun','Pronoun','Verb','Adjective'], answer: 'B', explanation: '"She" is a personal pronoun replacing a female noun.', difficulty: 'easy' },
    // ── MEDIUM ──
    { id: 'e_m1', q: 'Synonym for "eloquent":', options: ['Silent','Articulate','Confused','Rude'], answer: 'B', explanation: 'Eloquent = fluent and persuasive; synonym: articulate.', difficulty: 'medium' },
    { id: 'e_m2', q: 'Passive voice of "She wrote the letter":', options: ['The letter was written by her.','The letter is written by her.','The letter has been written.','The letter were written by her.'], answer: 'A', explanation: 'Past simple passive: "was written by her"', difficulty: 'medium' },
    { id: 'e_m3', q: '"The sun smiled on us." This is:', options: ['Simile','Metaphor','Personification','Alliteration'], answer: 'C', explanation: 'Personification gives human traits to non-humans.', difficulty: 'medium' },
    { id: 'e_m4', q: 'A "bibliography" lists:', options: ['Famous people','Sources and books used','Scientific terms','Grammar rules'], answer: 'B', explanation: 'A bibliography lists all references cited in a work.', difficulty: 'medium' },
    { id: 'e_m5', q: 'Correctly punctuated sentence:', options: ["It's a lovely day, isn't it?","Its a lovely day isnt it?","It's a lovely day isnt it?","Its a lovely day, isn't it?"], answer: 'A', explanation: "It's = it is; isn't it? needs a question mark.", difficulty: 'medium' },
    { id: 'e_m6', q: '"Ambiguous" means:', options: ['Clear','Double meaning','Important','Simple'], answer: 'B', explanation: 'Ambiguous = open to more than one interpretation.', difficulty: 'medium' },
    { id: 'e_m7', q: 'A compound sentence has:', options: ['One clause','Two independent clauses','One dependent clause','No verb'], answer: 'B', explanation: 'Compound sentences join two independent clauses with a conjunction.', difficulty: 'medium' },
    // ── HARD ──
    { id: 'e_h1', q: 'Correct subjunctive: If I ___ rich, I would travel.', options: ['was','were','am','be'], answer: 'B', explanation: 'Subjunctive uses "were" for hypothetical conditions.', difficulty: 'hard' },
    { id: 'e_h2', q: 'A "paradox" is a statement that:', options: ['Is clearly false','Is always true','Seems contradictory but may be true','Has no meaning'], answer: 'C', explanation: 'A paradox appears self-contradictory but contains truth.', difficulty: 'hard' },
    { id: 'e_h3', q: 'Identify the gerund: "Swimming is my hobby."', options: ['Swimming','is','my','hobby'], answer: 'A', explanation: '"Swimming" acts as a noun (subject) here = gerund.', difficulty: 'hard' },
    { id: 'e_h4', q: '"Laconic" means:', options: ['Talkative','Using very few words','Enthusiastic','Confused'], answer: 'B', explanation: 'Laconic = brief and concise in speech.', difficulty: 'hard' },
    { id: 'e_h5', q: 'An "oxymoron" combines:', options: ['Similar ideas','Opposite ideas','Rhyming words','Repeated consonants'], answer: 'B', explanation: 'Oxymoron = combining contradictory terms, e.g. "deafening silence".', difficulty: 'hard' },
  ],

  social_studies: [
    // ── EASY ──
    { id: 'ss_e1', q: 'Capital of India:', options: ['Mumbai','Chennai','New Delhi','Kolkata'], answer: 'C', explanation: 'New Delhi is the capital of India.', difficulty: 'easy' },
    { id: 'ss_e2', q: 'The largest ocean on Earth:', options: ['Atlantic','Indian','Arctic','Pacific'], answer: 'D', explanation: 'The Pacific Ocean is the largest.', difficulty: 'easy' },
    { id: 'ss_e3', q: 'GDP stands for:', options: ['General Domestic Product','Gross Domestic Product','Global Development Plan','Gross Development Product'], answer: 'B', explanation: 'GDP = Gross Domestic Product.', difficulty: 'easy' },
    { id: 'ss_e4', q: 'The UN was founded in:', options: ['1939','1941','1945','1950'], answer: 'C', explanation: 'The United Nations was founded on 24 October 1945.', difficulty: 'easy' },
    { id: 'ss_e5', q: 'Which continent is India part of?', options: ['Africa','Europe','Asia','Australia'], answer: 'C', explanation: 'India is in South Asia.', difficulty: 'easy' },
    // ── MEDIUM ──
    { id: 'ss_m1', q: '"Sorrow of Bengal" river:', options: ['Ganga','Damodar','Brahmaputra','Mahanadi'], answer: 'B', explanation: 'Damodar was called "Sorrow of Bengal" due to floods.', difficulty: 'medium' },
    { id: 'ss_m2', q: 'Magna Carta was signed in:', options: ['1066','1215','1415','1515'], answer: 'B', explanation: 'King John signed the Magna Carta in 1215.', difficulty: 'medium' },
    { id: 'ss_m3', q: 'Article abolishing untouchability:', options: ['Art. 14','Art. 15','Art. 17','Art. 21'], answer: 'C', explanation: 'Article 17 of the Indian Constitution abolishes untouchability.', difficulty: 'medium' },
    { id: 'ss_m4', q: 'Industrial Revolution began in:', options: ['France','Germany','USA','Britain'], answer: 'D', explanation: 'The Industrial Revolution started in Britain in the late 18th century.', difficulty: 'medium' },
    { id: 'ss_m5', q: 'Panchayati Raj refers to:', options: ['Central govt','State govt','Local self-government','Judiciary'], answer: 'C', explanation: 'Panchayati Raj is India\'s rural local self-government system.', difficulty: 'medium' },
    { id: 'ss_m6', q: 'Right to Education is under:', options: ['Art. 14','Art. 19','Art. 21A','Art. 32'], answer: 'C', explanation: 'Article 21A guarantees free education to children aged 6-14.', difficulty: 'medium' },
    { id: 'ss_m7', q: 'Subsistence farming is done to:', options: ['Sell surplus','Feed the family only','Export goods','Earn profit'], answer: 'B', explanation: 'Subsistence farming produces only enough for personal consumption.', difficulty: 'medium' },
    // ── HARD ──
    { id: 'ss_h1', q: 'The Non-Cooperation Movement was launched in:', options: ['1915','1920','1930','1942'], answer: 'B', explanation: 'Gandhi launched the Non-Cooperation Movement in 1920.', difficulty: 'hard' },
    { id: 'ss_h2', q: 'Which Article provides the Right to Constitutional Remedies?', options: ['Art. 19','Art. 21','Art. 32','Art. 44'], answer: 'C', explanation: 'Article 32 — Dr. Ambedkar called it the "heart and soul" of the Constitution.', difficulty: 'hard' },
    { id: 'ss_h3', q: 'The Bretton Woods Conference established:', options: ['NATO','The UN','IMF and World Bank','WTO'], answer: 'C', explanation: 'The 1944 Bretton Woods Conference created the IMF and World Bank.', difficulty: 'hard' },
    { id: 'ss_h4', q: 'Regur soil is best suited for:', options: ['Rice','Cotton','Wheat','Jute'], answer: 'B', explanation: 'Regur (black cotton soil) retains moisture — ideal for cotton.', difficulty: 'hard' },
    { id: 'ss_h5', q: 'The concept of "Directive Principles" is borrowed from:', options: ['USA','UK','Ireland','Australia'], answer: 'C', explanation: 'Directive Principles of State Policy were borrowed from the Irish Constitution.', difficulty: 'hard' },
  ],

  computer: [
    // ── EASY ──
    { id: 'c_e1', q: 'CPU stands for:', options: ['Central Processing Unit','Computer Processing Unit','Core Processing Unit','Central Program Unit'], answer: 'A', explanation: 'CPU = Central Processing Unit.', difficulty: 'easy' },
    { id: 'c_e2', q: 'RAM stands for:', options: ['Read Access Memory','Random Access Memory','Rapid Access Memory','Read And Modify'], answer: 'B', explanation: 'RAM = Random Access Memory — volatile working memory.', difficulty: 'easy' },
    { id: 'c_e3', q: 'www stands for:', options: ['World Wide Web','Wide World Web','Web World Wide','World Web Wide'], answer: 'A', explanation: 'WWW = World Wide Web.', difficulty: 'easy' },
    { id: 'c_e4', q: 'A monitor is an ___ device:', options: ['Input','Output','Storage','Processing'], answer: 'B', explanation: 'A monitor displays information = output device.', difficulty: 'easy' },
    { id: 'c_e5', q: 'Binary equivalent of decimal 8:', options: ['1000','1010','1100','0110'], answer: 'A', explanation: '8 = 1×2³ = 1000 in binary.', difficulty: 'easy' },
    // ── MEDIUM ──
    { id: 'c_m1', q: 'Python is a:', options: ['Markup language','Programming language','Database','Operating system'], answer: 'B', explanation: 'Python is a high-level programming language.', difficulty: 'medium' },
    { id: 'c_m2', q: 'Binary of decimal 10:', options: ['1000','1010','1100','0110'], answer: 'B', explanation: '10 = 8+2 = 1010 in binary.', difficulty: 'medium' },
    { id: 'c_m3', q: 'Modem converts:', options: ['Digital to analog','Analog to digital','Both A and B','Neither'], answer: 'C', explanation: 'Modem (Modulator-Demodulator) converts both ways.', difficulty: 'medium' },
    { id: 'c_m4', q: 'A do-while loop executes:', options: ['Never','Zero or more times','At least once','Exactly once'], answer: 'C', explanation: 'do-while checks condition after the first run = at least once.', difficulty: 'medium' },
    { id: 'c_m5', q: 'Output of print(2 ** 3) in Python:', options: ['6','8','9','23'], answer: 'B', explanation: '** is power: 2³ = 8', difficulty: 'medium' },
    { id: 'c_m6', q: 'Finding and fixing code errors is called:', options: ['Compiling','Debugging','Executing','Formatting'], answer: 'B', explanation: 'Debugging = identifying and fixing bugs in code.', difficulty: 'medium' },
    { id: 'c_m7', q: 'Which is NOT a primary storage device?', options: ['RAM','ROM','Cache','Hard Disk'], answer: 'D', explanation: 'Hard Disk is secondary (permanent) storage, not primary.', difficulty: 'medium' },
    // ── HARD ──
    { id: 'c_h1', q: 'Time complexity of binary search:', options: ['O(n)','O(n²)','O(log n)','O(n log n)'], answer: 'C', explanation: 'Binary search halves the search space each step → O(log n).', difficulty: 'hard' },
    { id: 'c_h2', q: 'Output of: x=5; x+=3; print(x) in Python:', options: ['3','5','8','15'], answer: 'C', explanation: 'x += 3 means x = x+3 = 5+3 = 8', difficulty: 'hard' },
    { id: 'c_h3', q: 'Which protocol is used for secure web browsing?', options: ['HTTP','FTP','HTTPS','SMTP'], answer: 'C', explanation: 'HTTPS = HTTP + SSL/TLS encryption for security.', difficulty: 'hard' },
    { id: 'c_h4', q: 'A stack follows which principle?', options: ['FIFO','LIFO','Random','Priority'], answer: 'B', explanation: 'Stack = Last In First Out (LIFO).', difficulty: 'hard' },
    { id: 'c_h5', q: '1 Kilobyte = ? bytes:', options: ['100','512','1000','1024'], answer: 'D', explanation: '1 KB = 2¹⁰ = 1024 bytes in binary computing.', difficulty: 'hard' },
  ],
}

// ── Adaptive question selection ──────────────────────────────────────────────
// Picks 10 questions based on last score and previously seen question IDs
// Difficulty tiers, keyed the same way whether they come from RLContext's
// per-subject Q-learning recommendation (see difficultyBias below — mirrors
// stridon-backend/ml/question_generator.py's DIFFICULTY_TIERS exactly, so a
// student sees the same difficulty philosophy on the local bank as they
// would from the backend) or from the plain lastScore fallback used when
// there's no RL signal yet (e.g. a first-ever attempt).
const RL_TIERS = {
  increase_difficulty: [1, 3, 6],
  decrease_difficulty: [5, 4, 1],
  maintain_difficulty: [3, 4, 3],
}

export function selectAdaptiveQuestions(subjectId, lastScore = null, seenIds = [], difficultyBias = null) {
  const all = QUESTION_BANK[subjectId] || []
  if (all.length === 0) return []

  const easy   = all.filter(q => q.difficulty === 'easy')
  const medium = all.filter(q => q.difficulty === 'medium')
  const hard   = all.filter(q => q.difficulty === 'hard')

  // Prefer unseen questions; if all seen, reset
  const unseen = (arr) => arr.filter(q => !seenIds.includes(q.id))
  const prefer = (arr) => unseen(arr).length >= 2 ? unseen(arr) : arr

  let pool = []

  if (RL_TIERS[difficultyBias]) {
    // RLContext has an actual recommendation for this subject — let it
    // drive the mix instead of the plain score-threshold fallback below.
    const [e, m, h] = RL_TIERS[difficultyBias]
    pool = [...prefer(easy).slice(0, e), ...prefer(medium).slice(0, m), ...prefer(hard).slice(0, h)]
  } else if (lastScore === null) {
    // First attempt, no RL signal yet: 3 easy + 4 medium + 3 hard
    pool = [...prefer(easy).slice(0, 3), ...prefer(medium).slice(0, 4), ...prefer(hard).slice(0, 3)]
  } else if (lastScore < 50) {
    // Struggling: 5 easy + 4 medium + 1 hard
    pool = [...prefer(easy).slice(0, 5), ...prefer(medium).slice(0, 4), ...prefer(hard).slice(0, 1)]
  } else if (lastScore < 75) {
    // Progressing: 2 easy + 5 medium + 3 hard
    pool = [...prefer(easy).slice(0, 2), ...prefer(medium).slice(0, 5), ...prefer(hard).slice(0, 3)]
  } else {
    // Mastering: 1 easy + 3 medium + 6 hard
    pool = [...prefer(easy).slice(0, 1), ...prefer(medium).slice(0, 3), ...prefer(hard).slice(0, 6)]
  }

  // Shuffle pool
  return pool.sort(() => Math.random() - 0.5).slice(0, 10)
}

export function computeScore(subjectId, answers, questions) {
  let correct = 0
  questions.forEach(q => { if (answers[q.id] === q.answer) correct++ })
  const pct = Math.round((correct / questions.length) * 100)
  return {
    correct, total: questions.length, percentage: pct,
    grade: pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 60 ? 'B' : pct >= 50 ? 'C' : 'D',
  }
}
