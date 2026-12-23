// src/data/curatedSyllabus.js
// Comprehensive, board-accurate curated syllabus fallbacks for STRIDON.
// Provides instantaneous (0ms) chapter lists for Learn and Tests across
// CBSE, ICSE, State Board, Cambridge, IB, and language subjects.
// Also generates verified NCERT textbook PDF URLs for CBSE subjects.

import { getVerifiedNcertPdf } from './chapterExercises'

export const NCERT_BOOK_CODES = {
  'Class 9': {
    'Mathematics': 'iemh1',
    'Science': 'iesc1',
    'Physics': 'iesc1',
    'Chemistry': 'iesc1',
    'Biology': 'iesc1',
    'Social Science': 'iess1',
    'History': 'iess3',
    'Geography': 'iess1',
    'Political Science': 'iess4',
    'Economics': 'iess2',
  },
  'Class 10': {
    'Mathematics': 'jemh1',
    'Science': 'jesc1',
    'Physics': 'jesc1',
    'Chemistry': 'jesc1',
    'Biology': 'jesc1',
    'Social Science': 'jess1',
    'History': 'jess3',
    'Geography': 'jess1',
    'Political Science': 'jess4',
    'Economics': 'jess2',
  },
}

export function getNcertPdfUrl(classLevel, subject, chapterOrIndex) {
  if (typeof chapterOrIndex === 'string') {
    const verified = getVerifiedNcertPdf(classLevel, subject, chapterOrIndex)
    if (verified) return verified
  }
  const code = NCERT_BOOK_CODES[classLevel]?.[subject]
  if (!code) return null
  const idx = typeof chapterOrIndex === 'number' ? chapterOrIndex : 1
  const idxStr = String(idx).padStart(2, '0')
  return `https://ncert.nic.in/textbook/pdf/${code}${idxStr}.pdf`
}

export const CBSE_SYLLABUS = {
  'Class 9': {
    'Mathematics': [
      'Number Systems', 'Polynomials', 'Coordinate Geometry',
      'Linear Equations in Two Variables', 'Introduction to Euclid’s Geometry',
      'Lines and Angles', 'Triangles', 'Quadrilaterals', 'Circles',
      'Heron’s Formula', 'Surface Areas and Volumes', 'Statistics', 'Probability'
    ],
    'Science': [
      'Matter in Our Surroundings', 'Is Matter Around Us Pure',
      'Atoms and Molecules', 'Structure of the Atom', 'The Fundamental Unit of Life',
      'Tissues', 'Motion', 'Force and Laws of Motion', 'Gravitation',
      'Work and Energy', 'Sound', 'Improvement in Food Resources'
    ],
    'Physics': [
      'Motion', 'Force and Laws of Motion', 'Gravitation', 'Work and Energy', 'Sound'
    ],
    'Chemistry': [
      'Matter in Our Surroundings', 'Is Matter Around Us Pure', 'Atoms and Molecules', 'Structure of the Atom'
    ],
    'Biology': [
      'The Fundamental Unit of Life', 'Tissues', 'Improvement in Food Resources'
    ],
    'Social Science': [
      'The French Revolution', 'Socialism in Europe and the Russian Revolution',
      'Nazism and the Rise of Hitler', 'India — Size and Location',
      'Physical Features of India', 'Drainage', 'Climate',
      'Natural Vegetation and Wildlife', 'What is Democracy? Why Democracy?',
      'Constitutional Design', 'Electoral Politics', 'Poverty as a Challenge',
      'Food Security in India', 'People as Resource'
    ],
    'History': [
      'The French Revolution', 'Socialism in Europe and the Russian Revolution', 'Nazism and the Rise of Hitler'
    ],
    'Geography': [
      'India — Size and Location', 'Physical Features of India', 'Drainage', 'Climate', 'Natural Vegetation and Wildlife'
    ],
    'Political Science': [
      'What is Democracy? Why Democracy?', 'Constitutional Design', 'Electoral Politics', 'Democratic Rights'
    ],
    'Economics': [
      'The Story of Village Palampur', 'People as Resource', 'Poverty as a Challenge', 'Food Security in India'
    ],
    'English': [
      'Reading Comprehension & Prose Analysis', 'The Fun They Had & Sound of Music',
      'Wind & Rain on the Roof (Poetry)', 'The Little Girl & A Truly Beautiful Mind',
      'My Childhood & Reach for the Top', 'Moments: Supplementary Reader Stories',
      'Grammar: Tenses, Modals & Determiners', 'Writing: Descriptive Paragraph & Diary Entry'
    ],
    'Computer Science': [
      'Basic Computer Organisation', 'Introduction to Operating Systems',
      'Office Automation Tools & Word Processing', 'Spreadsheet Fundamentals',
      'Introduction to Python Programming', 'Algorithms & Flowcharts',
      'Cyber Safety & Digital Citizenship'
    ],
  },
  'Class 10': {
    'Mathematics': [
      'Real Numbers', 'Polynomials', 'Pair of Linear Equations in Two Variables',
      'Quadratic Equations', 'Arithmetic Progressions', 'Triangles',
      'Coordinate Geometry', 'Introduction to Trigonometry',
      'Some Applications of Trigonometry', 'Circles', 'Areas Related to Circles',
      'Surface Areas and Volumes', 'Statistics', 'Probability'
    ],
    'Science': [
      'Chemical Reactions and Equations', 'Acids, Bases and Salts',
      'Metals and Non-metals', 'Carbon and its Compounds', 'Life Processes',
      'Control and Coordination', 'How do Organisms Reproduce?',
      'Heredity and Evolution', 'Light — Reflection and Refraction',
      'The Human Eye and the Colourful World', 'Electricity',
      'Magnetic Effects of Electric Current', 'Our Environment'
    ],
    'Physics': [
      'Light — Reflection and Refraction', 'The Human Eye and the Colourful World',
      'Electricity', 'Magnetic Effects of Electric Current'
    ],
    'Chemistry': [
      'Chemical Reactions and Equations', 'Acids, Bases and Salts',
      'Metals and Non-metals', 'Carbon and its Compounds'
    ],
    'Biology': [
      'Life Processes', 'Control and Coordination', 'How do Organisms Reproduce?',
      'Heredity and Evolution', 'Our Environment'
    ],
    'Social Science': [
      'The Rise of Nationalism in Europe', 'Nationalism in India',
      'The Making of a Global World', 'The Age of Industrialisation',
      'Resources and Development', 'Forest and Wildlife Resources',
      'Water Resources', 'Agriculture', 'Minerals and Energy Resources',
      'Manufacturing Industries', 'Power Sharing', 'Federalism',
      'Gender, Religion and Caste', 'Political Parties', 'Outcomes of Democracy',
      'Development', 'Sectors of the Indian Economy', 'Money and Credit',
      'Globalisation and the Indian Economy'
    ],
    'History': [
      'The Rise of Nationalism in Europe', 'Nationalism in India',
      'The Making of a Global World', 'The Age of Industrialisation'
    ],
    'Geography': [
      'Resources and Development', 'Forest and Wildlife Resources', 'Water Resources',
      'Agriculture', 'Minerals and Energy Resources', 'Manufacturing Industries'
    ],
    'Political Science': [
      'Power Sharing', 'Federalism', 'Gender, Religion and Caste',
      'Political Parties', 'Outcomes of Democracy'
    ],
    'Economics': [
      'Development', 'Sectors of the Indian Economy', 'Money and Credit',
      'Globalisation and the Indian Economy', 'Consumer Rights'
    ],
    'English': [
      'A Letter to God & Nelson Mandela', 'Stories About Flying & From the Diary of Anne Frank',
      'Dust of Snow & Fire and Ice (Poetry)', 'A Tiger in the Zoo & The Ball Poem',
      'Footprints without Feet (Supplementary)', 'Grammar: Reported Speech, Tenses & Subject-Verb Concord',
      'Formal Letter Writing & Analytical Paragraph'
    ],
    'Computer Science': [
      'Networking Fundamentals & Internet Protocols', 'HTML & Web Page Designing',
      'Cyber Ethics & Open Source Concepts', 'Data Handling using Python',
      'Conditional & Loop Constructs in Python', 'Societal Impacts of Technology'
    ],
  },
}

export const ICSE_SYLLABUS = {
  'Class 9': {
    'Physics': [
      'Measurements and Experimentation', 'Motion in One Dimension', 'Laws of Motion',
      'Fluids and Pressure', 'Heat and Energy', 'Light — Reflection of Light',
      'Sound', 'Electricity and Magnetism'
    ],
    'Chemistry': [
      'The Language of Chemistry', 'Chemical Changes and Reactions', 'Water',
      'Atomic Structure and Chemical Bonding', 'The Periodic Table',
      'Study of the First Element — Hydrogen', 'Study of Gas Laws', 'Atmospheric Pollution'
    ],
    'Biology': [
      'Basic Biology — Cell and Tissues', 'Flowering Plants — Morphology',
      'Diversity of Living Organisms', 'Human Anatomy and Physiology — Digestive System',
      'Skeletal System and Joints', 'Skin & Excretory System', 'Health Organisations'
    ],
    'Mathematics': [
      'Pure Arithmetic — Rational and Irrational Numbers', 'Compound Interest',
      'Expansions and Factorisation', 'Simultaneous Linear Equations',
      'Indices and Logarithms', 'Triangles — Congruence and Inequalities',
      'Rectilinear Figures & Polygons', 'Circles & Theorems', 'Statistics: Mean and Median',
      'Trigonometrical Ratios', 'Coordinate Geometry'
    ],
    'History & Civics': [
      'The Harappan Civilisation & Vedic Period', 'Jainism and Buddhism',
      'The Mauryan Empire & The Sangam Age', 'The Medieval Age & Mughal Empire',
      'Our Constitution & Preamble', 'Salient Features of the Constitution',
      'Elections and the Election Commission', 'Local Self-Government — Rural & Urban'
    ],
    'Geography': [
      'Earth as a Planet & Latitudes and Longitudes', 'Rotation and Revolution of the Earth',
      'Structure of the Earth & Landforms', 'Rocks and Weathering',
      'Atmosphere — Composition and Structure', 'Insolation & Atmospheric Pressure and Winds',
      'Humidity and Precipitation', 'Pollution and Types of Pollution', 'Natural Regions of the World'
    ],
    'English': [
      'Shakespeare: The Merchant of Venice (Selected Acts)', 'A Collection of Poems & Short Stories',
      'Reading Comprehension & Functional Grammar', 'Composition & Descriptive Writing',
      'Letter Writing (Formal and Informal)', 'Notice & Email Drafting'
    ],
    'Computer Applications': [
      'Fundamentals of Computers & Object-Oriented Concepts', 'Introduction to Java & BlueJ',
      'Elementary Concept of Objects and Classes', 'Values and Data Types in Java',
      'Operators and Expressions in Java', 'Methods / Functions in Java',
      'Conditional Constructs in Java (if, if-else, switch)', 'Iterative Constructs in Java (for, while, do-while)'
    ],
  },
  'Class 10': {
    'Physics': [
      'Force, Work, Power and Energy', 'Light — Refraction Through a Lens',
      'Spectrum and Colour', 'Sound — Reflection of Sound and Echoes',
      'Electricity and Magnetism', 'Electric Power and Household Circuits',
      'Heat — Calorimetry & Latent Heat', 'Modern Physics — Radioactivity'
    ],
    'Chemistry': [
      'Periodic Properties and Variation of Properties', 'Chemical Bonding',
      'Study of Acids, Bases and Salts', 'Analytical Chemistry — Action of Ammonium Hydroxide & NaOH',
      'Mole Concept and Stoichiometry', 'Electrolysis', 'Metallurgy',
      'Study of Compounds — Hydrogen Chloride, Ammonia, Nitric Acid, Sulphuric Acid',
      'Organic Chemistry — Hydrocarbons, Alcohols & Carboxylic Acids'
    ],
    'Biology': [
      'Cell Division — Mitosis and Meiosis', 'Genetics — Some Basic Fundamentals',
      'Absorption by Roots — Osmosis and Root Pressure', 'Transpiration',
      'Photosynthesis — Light and Dark Reactions', 'Chemical Coordination in Plants — Hormones',
      'Circulatory System', 'Excretory System', 'Nervous System and Sense Organs',
      'Endocrine System', 'Reproductive System', 'Population & Pollution'
    ],
    'Mathematics': [
      'Goods and Services Tax (GST)', 'Banking — Recurring Deposit Accounts',
      'Shares and Dividends', 'Linear Inequations', 'Quadratic Equations in One Variable',
      'Ratio and Proportion', 'Factorisation of Polynomials (Remainder & Factor Theorems)',
      'Matrices', 'Arithmetic and Geometric Progressions', 'Reflection in Coordinate Geometry',
      'Section and Mid-Point Formula', 'Equation of a Line', 'Similarity of Triangles',
      'Loci', 'Circles — Chords and Tangents', 'Constructions', 'Mensuration — Cylinder, Cone, Sphere',
      'Trigonometric Identities & Heights and Distances', 'Statistics — Graphical & Measures of Central Tendency',
      'Probability'
    ],
    'History & Civics': [
      'The First War of Independence (1857)', 'Growth of Nationalism & Early Nationalists',
      'The Assertive Nationalists & Partition of Bengal', 'Muslim League & Lucknow Pact',
      'National Movement during First World War & Mahatma Gandhi',
      'Quit India Movement & Forward Bloc', 'Independence and Partition of India',
      'First World War & Rise of Dictatorships', 'Second World War & United Nations',
      'The Union Legislature — Lok Sabha and Rajya Sabha', 'The Union Executive — President and Prime Minister',
      'The Supreme Court and High Courts'
    ],
    'Geography': [
      'Interpretation of Topographical Maps', 'Map of India Work',
      'Location, Extent and Physical Features of India', 'Climate of India',
      'Soils in India', 'Natural Vegetation of India', 'Water Resources',
      'Mineral and Energy Resources', 'Agriculture in India',
      'Manufacturing Industries — Agro and Mineral Based', 'Transport Systems in India',
      'Waste Management'
    ],
    'English': [
      'The Merchant of Venice (Drama Study)', 'Treasure Trove: Selected Short Stories & Poems',
      'Unseen Comprehension & Summary Writing', 'Argumentative & Narrative Essay Writing',
      'Formal Letter, Notice Writing and Email Drafting'
    ],
    'Computer Applications': [
      'Review of Class 9 Java Concepts', 'Class as the Basis of all Computation',
      'User-Defined Methods', 'Constructors', 'Library Classes and Wrapper Classes',
      'Encapsulation', 'Arrays — Single Dimensional and Double Dimensional Arrays',
      'String Handling in Java'
    ],
  },
}

export const CAMBRIDGE_SYLLABUS = {
  'Mathematics': [
    'Number & Calculations', 'Algebra and Graphs', 'Coordinate Geometry',
    'Geometry — Shapes and Constructions', 'Mensuration — Perimeter, Area and Volume',
    'Trigonometry — Sine, Cosine and Tangent', 'Vectors and Transformations',
    'Probability and Chance', 'Statistics — Data Collection and Analysis'
  ],
  'Physics': [
    'Motion, Forces and Energy', 'Thermal Physics — States and Heat Transfer',
    'Wave Properties, Light and Sound', 'Electricity and Magnetism',
    'Nuclear Physics — Radioactivity', 'Space Physics — Earth and the Solar System'
  ],
  'Chemistry': [
    'States of Matter & Kinetic Theory', 'Atoms, Elements and Compounds',
    'Stoichiometry & Chemical Formulae', 'Electrochemistry',
    'Chemical Energetics & Enthalpy Changes', 'Rates of Reaction & Equilibrium',
    'Acids, Bases and Salts', 'The Periodic Table & Group Trends',
    'Metals and Extraction of Metals', 'Chemistry of the Environment',
    'Organic Chemistry — Fuels and Polymers', 'Experimental Techniques'
  ],
  'Biology': [
    'Characteristics and Classification of Living Organisms', 'Cell Structure and Organisation',
    'Movement in and out of Cells', 'Biological Molecules & Food Tests',
    'Enzymes & Biological Catalysts', 'Plant Nutrition & Photosynthesis',
    'Human Nutrition & Digestion', 'Transport in Plants & Animals',
    'Diseases and Immunity', 'Gas Exchange in Humans & Respiration',
    'Coordination and Response', 'Reproduction in Plants and Animals',
    'Inheritance, Variation and Selection', 'Organisms and their Environment'
  ],
  'English': [
    'Reading — Comprehension and Textual Analysis', 'Directed Writing & Speech Drafting',
    'Summary Writing from Multiple Texts', 'Descriptive Composition',
    'Narrative Story Writing', 'Language Analysis — Tone, Style and Rhetoric'
  ],
  'Computer Science': [
    'Data Representation — Binary, Hexadecimal and Data Storage',
    'Communication and Internet Technologies', 'Hardware and Software Components',
    'Security, Privacy and Data Integrity', 'Automated and Emerging Technologies',
    'Algorithm Design and Problem-Solving', 'Programming Concepts and Pseudocode',
    'Databases and SQL Basics', 'Boolean Logic and Logic Gates'
  ],
}

export const IB_SYLLABUS = {
  'Sciences': [
    'Scientific Inquiry & Experimental Design', 'Biology — Cell Theory and Organisation',
    'Biology — Human Body Systems and Homeostasis', 'Biology — Genetics and Inheritance',
    'Biology — Ecology and Ecosystem Dynamics', 'Chemistry — Atomic Models and Periodic Trends',
    'Chemistry — Chemical Bonding and Molecular Geometry', 'Chemistry — Chemical Reactions and Energetics',
    'Chemistry — Acids, Bases and Environmental Chemistry', 'Physics — Forces, Vectors and Kinematics',
    'Physics — Energy Transfers and Power', 'Physics — Wave Phenomena and Optics',
    'Physics — Electricity, Magnetism and Modern Physics'
  ],
  'Individuals and Societies': [
    'History — Revolutions and Causes of Change', 'History — Global Conflicts and Treaties',
    'Geography — Physical Landscapes and Hazards', 'Geography — Urbanisation and Population Dynamics',
    'Economics — Resource Allocation and Market Systems', 'Economics — Sustainable Growth and Globalization',
    'Civics & Global Politics — Human Rights and International Organisations'
  ],
  'Language & Literature': [
    'Critical Analysis of Prose Fiction', 'Poetic Forms and Stylistic Devices',
    'Non-Fiction and Media Literacy', 'Creative and Expressive Writing',
    'Argumentative and Persuasive Writing', 'Comparative Textual Study and Presentation'
  ],
  'Language Acquisition': [
    'Listening and Oral Communication', 'Reading Comprehension of Authentic Texts',
    'Vocabulary Building and Idiomatic Expressions', 'Grammar in Context',
    'Written Composition — Letters, Emails and Articles', 'Cultural Competency and Context'
  ],
  'Mathematics': [
    'Numerical Reasoning and Standard Form', 'Algebraic Manipulations and Equations',
    'Functions and Graph Transformations', 'Geometry — Spatial Sense and Trigonometry',
    'Statistics — Descriptive Statistics and Outliers', 'Probability — Compound Events and Modeling'
  ],
}

export const LANGUAGE_SYLLABUS = {
  'Hindi': {
    'Class 9': [
      'Kshitij: Do Bailon ki Katha & Lhasa ki Aur', 'Kshitij: Upbhoktavad ki Sanskriti & Sawle Sapno ki Yaad',
      'Kshitij (Kavya): Sakhiyan & Sabad (Kabir)', 'Kshitij (Kavya): Vaakh & Raskhan ke Savaiye',
      'Kritika: Is Jal Pralay Mein & Mere Sang ki Auratein',
      'Vyakaran: Upsarg, Pratyay & Samas', 'Vyakaran: Vakya Bhed (Arth ki Drishti se) & Alankar',
      'Apathit Gadyansh & Kavyansh Comprehension', 'Patra Lekhan, Nibandh & Samvad Lekhan'
    ],
    'Class 10': [
      'Kshitij: Netaji ka Chashma & Balgobin Bhagat', 'Kshitij: Lakhnavi Andaz & Ek Kahani Yeh Bhi',
      'Kshitij (Kavya): Pad (Surdas) & Ram-Lakshman-Parshuram Samvad', 'Kshitij (Kavya): Utsah, Atmakathya & Yah Danturit Muskan',
      'Kritika: Mata ka Aanchal & Sana-Sana Hath Jodi',
      'Vyakaran: Pad Parichay & Rachna ke Aadhar par Vakya', 'Vyakaran: Vachya & Ras Siddhaant',
      'Apathit Gadyansh & Kavyansh', 'Anuched Lekhan, Vigyapan & Sandesh Lekhan'
    ],
  },
  'Sanskrit': {
    'Class 9': [
      'Shemushi: BharatiVasantGeetih & SwarnaKakaha', 'Shemushi: Somaprabham & Kalpataruh',
      'Vyakaran: Sandhi (Swar Sandhi)', 'Vyakaran: Shabd Roop (Balak, Lata, Phalam)',
      'Vyakaran: Dhatu Roop (Lat, Lrit, Lang Lakar)', 'Pratyay: Ktva, Lyap, Tumun',
      'Apathit Bodhanam & Sanskrit Translation'
    ],
    'Class 10': [
      'Shemushi: ShuchiParyavaranam & BuddhirBalavati Sada', 'Shemushi: JananiTulyavatsala & Subhashitani',
      'Vyakaran: Vyanjan & Visarga Sandhi', 'Vyakaran: Samas (Tatpurush, Karmadharaya, Dvigu)',
      'Vyakaran: Pratyay (Matup, Tva, Tal, Shanach)', 'Avyaya Padas & Samay Lekhanam',
      'Apathit Gadyansh & Chitradharit Varnanam'
    ],
  },
}

const GENERIC_LANGUAGE = [
  'Grammar: Parts of Speech & Sentence Structures',
  'Reading Comprehension: Prose & Story Passages',
  'Poetry Analysis & Appreciation',
  'Vocabulary Building, Synonyms & Antonyms',
  'Creative Writing: Essay & Paragraph Composition',
  'Formal and Informal Letter Writing',
  'Conversation & Dialogue Construction'
]

const GENERIC_FALLBACK = {
  'mathematics': ['Number Systems & Algebra', 'Geometry & Triangles', 'Trigonometry Fundamentals', 'Mensuration & Volumes', 'Statistics & Probability', 'Coordinate Geometry'],
  'science': ['Matter & Atomic Structure', 'Forces, Work & Motion', 'Life Processes & Cells', 'Chemical Reactions & Acids', 'Electricity & Magnetism', 'Natural Environment'],
  'english': ['Reading Comprehension & Analysis', 'Grammar: Tenses, Modals & Voice', 'Vocabulary & Literary Devices', 'Essay & Composition Writing', 'Formal Letters & Communication'],
  'social_studies': ['World History & Freedom Movements', 'Physical & Human Geography', 'Democratic Institutions & Governance', 'Economic Development & Markets'],
  'computer': ['Computer Systems & Architecture', 'Data Representation & Logic Gates', 'Programming Fundamentals & Logic', 'Networks, Internet & Web Basics', 'Cyber Safety & Ethics'],
}

/**
 * Returns instant curated syllabus data for any board, class, and subject.
 * Always synchronous, never throws, never empty.
 */
export function getCuratedSyllabus(board = 'CBSE', classLevel = 'Class 10', subjectName = 'Mathematics', state = null) {
  const normSubject = subjectName || 'Mathematics'
  const normClass = (classLevel && (classLevel.includes('9') ? 'Class 9' : 'Class 10')) || 'Class 10'
  const normBoard = board || 'CBSE'

  let chapters = null
  let note = ''

  // 1. Language check
  if (LANGUAGE_SYLLABUS[normSubject]) {
    chapters = LANGUAGE_SYLLABUS[normSubject][normClass] || LANGUAGE_SYLLABUS[normSubject]['Class 10']
    note = `Curated syllabus for ${normSubject} (${normClass})`
  } else if (normSubject.toLowerCase().includes('hindi')) {
    chapters = LANGUAGE_SYLLABUS['Hindi'][normClass]
    note = `Curated Hindi syllabus for ${normClass}`
  } else if (normSubject.toLowerCase().includes('sanskrit')) {
    chapters = LANGUAGE_SYLLABUS['Sanskrit'][normClass]
    note = `Curated Sanskrit syllabus for ${normClass}`
  } else if (['kannada', 'tamil', 'telugu', 'malayalam', 'marathi', 'gujarati', 'bengali', 'punjabi', 'urdu', 'odia', 'assamese', 'french', 'german', 'second language', 'third language'].some(l => normSubject.toLowerCase().includes(l))) {
    chapters = GENERIC_LANGUAGE
    note = `Core language curriculum outline for ${normSubject}`
  }

  // 2. Board-specific checks
  if (!chapters) {
    if (normBoard === 'CBSE' || normBoard === 'State Board') {
      const boardDict = CBSE_SYLLABUS[normClass] || CBSE_SYLLABUS['Class 10']
      chapters = boardDict[normSubject] || boardDict[Object.keys(boardDict).find(k => k.toLowerCase() === normSubject.toLowerCase())]
      if (normBoard === 'State Board') {
        note = `State Board reference syllabus (${state ? state + ' aligned' : 'NCERT/State curriculum aligned'})`
      } else {
        note = `Official CBSE prescribed syllabus (${normClass})`
      }
    } else if (normBoard === 'ICSE') {
      const boardDict = ICSE_SYLLABUS[normClass] || ICSE_SYLLABUS['Class 10']
      chapters = boardDict[normSubject] || boardDict[Object.keys(boardDict).find(k => k.toLowerCase() === normSubject.toLowerCase())]
      note = `Official CISCE / ICSE prescribed syllabus (${normClass})`
    } else if (normBoard === 'Cambridge (IGCSE)') {
      chapters = CAMBRIDGE_SYLLABUS[normSubject] || CAMBRIDGE_SYLLABUS[Object.keys(CAMBRIDGE_SYLLABUS).find(k => k.toLowerCase() === normSubject.toLowerCase())]
      note = `Cambridge IGCSE curriculum outline`
    } else if (normBoard === 'IB') {
      chapters = IB_SYLLABUS[normSubject] || IB_SYLLABUS[Object.keys(IB_SYLLABUS).find(k => k.toLowerCase() === normSubject.toLowerCase())]
      note = `IB Middle Years Programme (MYP) inquiry units`
    }
  }

  // 3. Fallback to generic if still unmatched
  if (!chapters || chapters.length === 0) {
    const sKey = normSubject.toLowerCase().replace(/[^a-z]/g, '_')
    for (const [key, list] of Object.entries(GENERIC_FALLBACK)) {
      if (sKey.includes(key) || key.includes(sKey)) {
        chapters = list
        break
      }
    }
    if (!chapters) {
      chapters = [
        `${normSubject}: Core Concepts & Fundamentals`,
        `${normSubject}: Advanced Topics & Applications`,
        `${normSubject}: Problem Solving & Practice`,
        `${normSubject}: Case Studies & Analysis`,
        `${normSubject}: Comprehensive Review & Exam Preparation`
      ]
    }
    note = `Curated subject topics for ${normBoard} (${normClass})`
  }

  // Build NCERT chapter resources map if applicable
  const chapterResources = {}
  if (normBoard === 'CBSE' || normBoard === 'State Board') {
    chapters.forEach((ch, idx) => {
      const url = getVerifiedNcertPdf(normClass, normSubject, ch) || getNcertPdfUrl(normClass, normSubject, idx + 1)
      if (url) chapterResources[ch] = url
    })
  }

  return {
    board: normBoard,
    classLevel: normClass,
    subject: normSubject,
    chapters: [...chapters],
    dynamic: false,
    note,
    chapterResources,
  }
}
