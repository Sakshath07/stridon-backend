// src/data/testQuestions.js
// Adaptive question bank: easy / medium / hard per subject
// Strictly separated question pools for Mathematics, Physics, Chemistry, Biology,
// History, Geography, Political Science, Economics, English, and Computer Science.
// Integrated with Q-learning reinforcement learning (RLContext) and anti-repeat filtering.

export const SUBJECTS = [
  { id: 'mathematics',    label: 'Mathematics',     icon: '📐', color: '#4F6EF7', bg: '#EEF2FF', desc: 'Algebra, Geometry, Arithmetic, Statistics' },
  { id: 'physics',        label: 'Physics',         icon: '⚛️', color: '#16A34A', bg: '#F0FDF4', desc: 'Forces, energy, electricity, light' },
  { id: 'chemistry',      label: 'Chemistry',       icon: '🧪', color: '#0D9488', bg: '#F0FDFA', desc: 'Elements, reactions, the periodic table' },
  { id: 'biology',        label: 'Biology',         icon: '🧬', color: '#65A30D', bg: '#F7FEE7', desc: 'Life processes, health, the human body' },
  { id: 'science',        label: 'Science',         icon: '⚗️', color: '#16A34A', bg: '#F0FDF4', desc: 'General science fundamentals' },
  { id: 'english',        label: 'English',         icon: '📝', color: '#7C3AED', bg: '#F5F3FF', desc: 'Grammar, Comprehension, Vocabulary' },
  { id: 'social_studies', label: 'Social Studies',   icon: '🌍', color: '#F97316', bg: '#FFF7ED', desc: 'History, Geography, Civics, Economics' },
  { id: 'computer',       label: 'Computer Science', icon: '💻', color: '#0EA5E9', bg: '#F0F9FF', desc: 'Fundamentals, Logic, Basic Programming' },
]

export const QUESTION_BANK = {
  // ════════════════════════════════════════════════════════════════════════════
  // MATHEMATICS
  // ════════════════════════════════════════════════════════════════════════════
  mathematics: [
    // Easy
    { id: 'm_e1', q: 'What is 15% of 200?', options: ['25','30','35','40'], answer: 'B', explanation: '15/100 × 200 = 30', difficulty: 'easy', chapter: 'Number Systems' },
    { id: 'm_e2', q: 'The LCM of 4 and 6 is:', options: ['10','12','16','24'], answer: 'B', explanation: 'Multiples of 4: 4,8,12… Multiples of 6: 6,12… LCM = 12', difficulty: 'easy', chapter: 'Real Numbers' },
    { id: 'm_e3', q: 'What is the square root of 144?', options: ['11','12','13','14'], answer: 'B', explanation: '12 × 12 = 144', difficulty: 'easy', chapter: 'Real Numbers' },
    { id: 'm_e4', q: 'A rectangle has length 8 cm and width 5 cm. Its perimeter is:', options: ['26 cm','30 cm','40 cm','13 cm'], answer: 'A', explanation: 'Perimeter = 2(l+w) = 2(8+5) = 26 cm', difficulty: 'easy', chapter: 'Quadrilaterals' },
    { id: 'm_e5', q: 'Simplify: 3/4 + 1/4', options: ['1/2','2/4','1','4/4'], answer: 'C', explanation: '3/4 + 1/4 = 4/4 = 1', difficulty: 'easy', chapter: 'Number Systems' },
    { id: 'm_e6', q: 'The value of (2^0 + 3^0) is equal to:', options: ['0','1','2','5'], answer: 'C', explanation: 'Any non-zero number to power 0 is 1. So 1 + 1 = 2.', difficulty: 'easy', chapter: 'Number Systems' },
    { id: 'm_e7', q: 'The area of a triangle with base 10 cm and height 6 cm is:', options: ['60 cm²','30 cm²','15 cm²','45 cm²'], answer: 'B', explanation: 'Area = 1/2 × base × height = 1/2 × 10 × 6 = 30 cm²', difficulty: 'easy', chapter: 'Heron’s Formula' },
    // Medium
    { id: 'm_m1', q: 'If 3x + 7 = 22, what is x?', options: ['3','4','5','6'], answer: 'C', explanation: '3x = 15, x = 5', difficulty: 'medium', chapter: 'Linear Equations in Two Variables' },
    { id: 'm_m2', q: 'Area of a circle with radius 7 cm (π=22/7):', options: ['144 cm²','154 cm²','164 cm²','174 cm²'], answer: 'B', explanation: 'A = πr² = (22/7)×49 = 154 cm²', difficulty: 'medium', chapter: 'Areas Related to Circles' },
    { id: 'm_m3', q: 'HCF of 36 and 48:', options: ['6','8','12','16'], answer: 'C', explanation: 'HCF(36,48) = 12', difficulty: 'medium', chapter: 'Real Numbers' },
    { id: 'm_m4', q: 'A train travels 360 km in 4 hours. Speed in m/s:', options: ['20','25','30','35'], answer: 'B', explanation: '90 km/h × (1000/3600) = 25 m/s', difficulty: 'medium', chapter: 'Linear Equations in Two Variables' },
    { id: 'm_m5', q: 'Sum of interior angles of a hexagon:', options: ['540°','620°','720°','840°'], answer: 'C', explanation: '(6-2)×180 = 720°', difficulty: 'medium', chapter: 'Quadrilaterals' },
    { id: 'm_m6', q: 'If a triangle has sides 6 cm, 8 cm, and 10 cm, its semi-perimeter s is:', options: ['12 cm','24 cm','14 cm','16 cm'], answer: 'A', explanation: 's = (6 + 8 + 10)/2 = 24/2 = 12 cm', difficulty: 'medium', chapter: 'Heron’s Formula' },
    { id: 'm_m7', q: 'The zeroes of the quadratic polynomial x² - 5x + 6 are:', options: ['2 and 3','-2 and -3','1 and 6','-1 and -6'], answer: 'A', explanation: 'x² - 5x + 6 = (x - 2)(x - 3) = 0 → x = 2, 3', difficulty: 'medium', chapter: 'Polynomials' },
    // Hard
    { id: 'm_h1', q: 'If sin θ = 3/5, then cos θ =', options: ['4/5','3/4','5/4','2/5'], answer: 'A', explanation: 'cos θ = √(1−9/25) = 4/5', difficulty: 'hard', chapter: 'Introduction to Trigonometry' },
    { id: 'm_h2', q: 'The median of 5,9,3,7,11,6,4 is:', options: ['5','6','7','9'], answer: 'B', explanation: 'Sorted: 3,4,5,6,7,9,11 → middle = 6', difficulty: 'hard', chapter: 'Statistics' },
    { id: 'm_h3', q: 'Find the area of a triangle with sides 13 cm, 14 cm, and 15 cm using Heron’s formula:', options: ['84 cm²','96 cm²','78 cm²','90 cm²'], answer: 'A', explanation: 's = 21 cm. Area = √[21(21-13)(21-14)(21-15)] = √[21 × 8 × 7 × 6] = √7056 = 84 cm²', difficulty: 'hard', chapter: 'Heron’s Formula' },
    { id: 'm_h4', q: 'Find the discriminant of 2x² - 4x + 2 = 0:', options: ['0','4','8','16'], answer: 'A', explanation: 'D = b²-4ac = 16 - 16 = 0 (two equal real roots)', difficulty: 'hard', chapter: 'Quadratic Equations' },
    { id: 'm_h5', q: 'The 10th term of the AP 2, 7, 12, ... is:', options: ['47','52','42','37'], answer: 'A', explanation: 'a = 2, d = 5. a10 = a + 9d = 2 + 45 = 47', difficulty: 'hard', chapter: 'Arithmetic Progressions' },
  ],

  // ════════════════════════════════════════════════════════════════════════════
  // PHYSICS (Strictly isolated: mechanics, forces, optics, electricity, energy)
  // ════════════════════════════════════════════════════════════════════════════
  physics: [
    // Easy
    { id: 'p_e1', q: 'SI unit of electric current:', options: ['Volt','Watt','Ampere','Ohm'], answer: 'C', explanation: 'Ampere (A) is the SI unit of current.', difficulty: 'easy', chapter: 'Electricity' },
    { id: 'p_e2', q: 'Speed of light in vacuum is approximately:', options: ['3×10⁶ m/s','3×10⁸ m/s','3×10¹⁰ m/s','3×10⁴ m/s'], answer: 'B', explanation: 'Speed of light c ≈ 3 × 10⁸ m/s.', difficulty: 'easy', chapter: 'Light — Reflection and Refraction' },
    { id: 'p_e3', q: 'Newton’s First Law of Motion is also termed the law of:', options: ['Conservation','Inertia','Action-reaction','Momentum'], answer: 'B', explanation: 'An object resists changes in its state of motion due to inertia.', difficulty: 'easy', chapter: 'Force and Laws of Motion' },
    { id: 'p_e4', q: 'The rate of change of displacement with time is called:', options: ['Speed','Velocity','Acceleration','Momentum'], answer: 'B', explanation: 'Velocity is displacement per unit time in a given direction.', difficulty: 'easy', chapter: 'Motion' },
    { id: 'p_e5', q: 'SI unit of Force is:', options: ['Joule','Pascal','Newton','Watt'], answer: 'C', explanation: 'Force is measured in Newtons (N = kg·m/s²).', difficulty: 'easy', chapter: 'Force and Laws of Motion' },
    { id: 'p_e6', q: 'The lens in the normal human eye is:', options: ['Concave','Convex','Plano-concave','Cylindrical'], answer: 'B', explanation: 'The human eye lens is a converging convex lens.', difficulty: 'easy', chapter: 'The Human Eye and the Colourful World' },
    { id: 'p_e7', q: 'Work done is zero when the displacement is:', options: ['In direction of force','Opposite to force','Perpendicular to force','At 45° to force'], answer: 'C', explanation: 'W = F·s·cos(90°) = 0 when angle is 90°.', difficulty: 'easy', chapter: 'Work and Energy' },
    // Medium
    { id: 'p_m1', q: 'Newton’s second law states that Force F is equal to:', options: ['mv','ma','m/a','v/t'], answer: 'B', explanation: 'Force = mass × acceleration (F = ma).', difficulty: 'medium', chapter: 'Force and Laws of Motion' },
    { id: 'p_m2', q: 'Ohm’s law states the relationship:', options: ['V = I/R','V = IR','V = I²R','V = R/I'], answer: 'B', explanation: 'Potential difference V is directly proportional to current I: V = IR.', difficulty: 'medium', chapter: 'Electricity' },
    { id: 'p_m3', q: 'Acceleration due to gravity "g" on Earth’s surface is approximately:', options: ['8.9 m/s²','9.8 m/s²','10.8 m/s²','98 m/s²'], answer: 'B', explanation: 'g = G·M/R² ≈ 9.8 m/s² on Earth’s surface.', difficulty: 'medium', chapter: 'Gravitation' },
    { id: 'p_m4', q: 'Focal length of a spherical mirror with radius of curvature 30 cm is:', options: ['60 cm','15 cm','30 cm','7.5 cm'], answer: 'B', explanation: 'f = R/2 = 30/2 = 15 cm.', difficulty: 'medium', chapter: 'Light — Reflection and Refraction' },
    { id: 'p_m5', q: 'In an electric motor, the split rings function as a:', options: ['Armature','Commutator','Carbon brush','Galvanometer'], answer: 'B', explanation: 'A commutator reverses the direction of current flow every half rotation.', difficulty: 'medium', chapter: 'Magnetic Effects of Electric Current' },
    { id: 'p_m6', q: 'A 100 W bulb operates for 10 hours. Electrical energy consumed is:', options: ['1 kWh','10 kWh','0.1 kWh','100 kWh'], answer: 'A', explanation: 'Energy = Power × Time = (100 W / 1000) × 10 h = 1 kWh.', difficulty: 'medium', chapter: 'Electricity' },
    { id: 'p_m7', q: 'The distance between two consecutive compressions in a sound wave is:', options: ['Amplitude','Frequency','Wavelength','Time period'], answer: 'C', explanation: 'Wavelength (λ) is the spatial period of a periodic wave.', difficulty: 'medium', chapter: 'Sound' },
    // Hard
    { id: 'p_h1', q: 'A body of mass 2 kg has Kinetic Energy = 16 J. Its velocity is:', options: ['2 m/s','4 m/s','8 m/s','16 m/s'], answer: 'B', explanation: 'KE = 1/2 m v² → 16 = 1/2(2)v² → v² = 16 → v = 4 m/s.', difficulty: 'hard', chapter: 'Work and Energy' },
    { id: 'p_h2', q: 'Two resistors of 6 Ω each are connected in parallel. Their equivalent resistance is:', options: ['12 Ω','3 Ω','1.5 Ω','36 Ω'], answer: 'B', explanation: '1/R = 1/6 + 1/6 = 2/6 = 1/3 → R = 3 Ω.', difficulty: 'hard', chapter: 'Electricity' },
    { id: 'p_h3', q: 'The power of a convex lens having focal length 25 cm is:', options: ['+2 D','-2 D','+4 D','+0.25 D'], answer: 'C', explanation: 'P = 1/f(in meters) = 1/0.25 m = +4 Dioptres.', difficulty: 'hard', chapter: 'Light — Reflection and Refraction' },
    { id: 'p_h4', q: 'The magnetic field inside a long straight current-carrying solenoid is:', options: ['Zero','Decreases toward ends','Uniform at all points','Increases toward ends'], answer: 'C', explanation: 'Inside a solenoid, field lines are parallel and straight = uniform field.', difficulty: 'hard', chapter: 'Magnetic Effects of Electric Current' },
    { id: 'p_h5', q: 'An object starts from rest and moves with acceleration 2 m/s². Distance in 5 s:', options: ['10 m','20 m','25 m','50 m'], answer: 'C', explanation: 's = ut + 1/2 a t² = 0 + 1/2(2)(25) = 25 m.', difficulty: 'hard', chapter: 'Motion' },
  ],

  // ════════════════════════════════════════════════════════════════════════════
  // CHEMISTRY (Strictly isolated: matter, reactions, acids, periodic table)
  // ════════════════════════════════════════════════════════════════════════════
  chemistry: [
    // Easy
    { id: 'c_e1', q: 'Chemical formula of water:', options: ['H₂O₂','HO','H₂O','H₃O'], answer: 'C', explanation: 'Water consists of 2 hydrogen atoms and 1 oxygen atom: H₂O.', difficulty: 'easy', chapter: 'Matter in Our Surroundings' },
    { id: 'c_e2', q: 'The atomic number of Carbon is:', options: ['6','8','12','14'], answer: 'A', explanation: 'Carbon contains 6 protons in its nucleus → atomic number 6.', difficulty: 'easy', chapter: 'Structure of the Atom' },
    { id: 'c_e3', q: 'pH of pure neutral water at 25°C is:', options: ['0','5','7','14'], answer: 'C', explanation: 'A neutral solution at 25°C has pH = 7.', difficulty: 'easy', chapter: 'Acids, Bases and Salts' },
    { id: 'c_e4', q: 'Direct transition from solid to gas without melting is:', options: ['Evaporation','Condensation','Sublimation','Deposition'], answer: 'C', explanation: 'Sublimation is the direct change from solid to gas (e.g. camphor, dry ice).', difficulty: 'easy', chapter: 'Matter in Our Surroundings' },
    { id: 'c_e5', q: 'Common salt chemical formula:', options: ['Na₂CO₃','NaCl','NaHCO₃','NaOH'], answer: 'B', explanation: 'Sodium chloride is NaCl.', difficulty: 'easy', chapter: 'Acids, Bases and Salts' },
    // Medium
    { id: 'c_m1', q: 'Rusting of iron is an example of which reaction?', options: ['Decomposition','Displacement','Oxidation/Redox','Precipitation only'], answer: 'C', explanation: 'Iron reacts with atmospheric oxygen and moisture to form hydrated Fe₂O₃.', difficulty: 'medium', chapter: 'Chemical Reactions and Equations' },
    { id: 'c_m2', q: 'The acid present in vinegar is:', options: ['Formic acid','Citric acid','Acetic (Ethanoic) acid','Tartaric acid'], answer: 'C', explanation: 'Vinegar is 5-8% solution of acetic acid (CH₃COOH) in water.', difficulty: 'medium', chapter: 'Carbon and its Compounds' },
    { id: 'c_m3', q: 'Chemical formula of baking soda is:', options: ['Na₂CO₃·10H₂O','NaHCO₃','Ca(OH)₂','CaOCl₂'], answer: 'B', explanation: 'Sodium hydrogen carbonate (NaHCO₃) is baking soda.', difficulty: 'medium', chapter: 'Acids, Bases and Salts' },
    { id: 'c_m4', q: 'Which metal is liquid at room temperature?', options: ['Sodium','Mercury','Bromine','Magnesium'], answer: 'B', explanation: 'Mercury (Hg) is the only liquid metal at standard room temperature.', difficulty: 'medium', chapter: 'Metals and Non-metals' },
    { id: 'c_m5', q: 'Number of single covalent bonds in a methane (CH₄) molecule:', options: ['2','3','4','5'], answer: 'C', explanation: 'Carbon shares 4 electrons with 4 hydrogen atoms, forming 4 single bonds.', difficulty: 'medium', chapter: 'Carbon and its Compounds' },
    // Hard
    { id: 'c_h1', q: 'In CuO + H₂ → Cu + H₂O, which substance is oxidised?', options: ['CuO','H₂','Cu','H₂O'], answer: 'B', explanation: 'H₂ gains oxygen to become H₂O, so H₂ is oxidised.', difficulty: 'hard', chapter: 'Chemical Reactions and Equations' },
    { id: 'c_h2', q: 'Valency of Magnesium (atomic number 12):', options: ['1','2','3','4'], answer: 'B', explanation: 'Electronic configuration is 2, 8, 2. It loses 2 valence electrons → valency 2.', difficulty: 'hard', chapter: 'Structure of the Atom' },
    { id: 'c_h3', q: 'Gas evolved when Zinc reacts with dilute Sulphuric acid:', options: ['Oxygen','Hydrogen','Sulphur dioxide','Carbon dioxide'], answer: 'B', explanation: 'Zn + H₂SO₄ → ZnSO₄ + H₂↑ (Hydrogen gas burns with a pop sound).', difficulty: 'hard', chapter: 'Acids, Bases and Salts' },
    { id: 'c_h4', q: 'Cinnabar is an important ore of which metal?', options: ['Iron','Copper','Mercury','Aluminium'], answer: 'C', explanation: 'Cinnabar (HgS) is the principal ore of mercury.', difficulty: 'hard', chapter: 'Metals and Non-metals' },
  ],

  // ════════════════════════════════════════════════════════════════════════════
  // BIOLOGY (Strictly isolated: cells, genetics, organs, physiology, ecology)
  // ════════════════════════════════════════════════════════════════════════════
  biology: [
    // Easy
    { id: 'b_e1', q: 'Which gas is released by green plants during photosynthesis?', options: ['Carbon dioxide','Nitrogen','Oxygen','Hydrogen'], answer: 'C', explanation: 'Plants use CO₂ and release O₂ as a byproduct of photolysis of water.', difficulty: 'easy', chapter: 'Life Processes' },
    { id: 'b_e2', q: 'Which cellular organelle is known as the powerhouse of the cell?', options: ['Ribosome','Golgi apparatus','Mitochondria','Endoplasmic reticulum'], answer: 'C', explanation: 'Mitochondria generate energy in the form of ATP.', difficulty: 'easy', chapter: 'The Fundamental Unit of Life' },
    { id: 'b_e3', q: 'Which part of the eukaryotic cell contains genetic material (DNA)?', options: ['Cytoplasm','Mitochondria','Nucleus','Ribosome'], answer: 'C', explanation: 'The nucleus contains chromosomes composed of DNA and proteins.', difficulty: 'easy', chapter: 'The Fundamental Unit of Life' },
    { id: 'b_e4', q: 'The green pigment in plant chloroplasts that traps solar energy is:', options: ['Carotene','Chlorophyll','Anthocyanin','Xanthophyll'], answer: 'B', explanation: 'Chlorophyll absorbs sunlight to drive photosynthesis.', difficulty: 'easy', chapter: 'Life Processes' },
    { id: 'b_e5', q: 'Structural and functional unit of all living organisms is the:', options: ['Tissue','Cell','Organ','Neuron'], answer: 'B', explanation: 'The cell is the basic structural and functional unit of life.', difficulty: 'easy', chapter: 'The Fundamental Unit of Life' },
    // Medium
    { id: 'b_m1', q: 'Which human organ secretes the hormone insulin?', options: ['Liver','Kidney','Pancreas','Thyroid'], answer: 'C', explanation: 'The islets of Langerhans in the pancreas secrete insulin to regulate blood glucose.', difficulty: 'medium', chapter: 'Control and Coordination' },
    { id: 'b_m2', q: 'Plant vascular tissue responsible for transporting water and minerals is:', options: ['Xylem','Phloem','Collenchyma','Parenchyma'], answer: 'A', explanation: 'Xylem conducts water unidirectionally from roots to aerial parts.', difficulty: 'medium', chapter: 'Tissues' },
    { id: 'b_m3', q: 'Vascular tissue responsible for translocation of synthesized food in plants is:', options: ['Xylem','Phloem','Sclerenchyma','Cambium'], answer: 'B', explanation: 'Phloem transports sucrose and amino acids bidirectionally.', difficulty: 'medium', chapter: 'Tissues' },
    { id: 'b_m4', q: 'The basic filtration unit of the human kidney is the:', options: ['Neuron','Nephron','Alveolus','Villus'], answer: 'B', explanation: 'Each kidney contains millions of coiled filtering units called nephrons.', difficulty: 'medium', chapter: 'Life Processes' },
    { id: 'b_m5', q: 'Complete digestion of carbohydrates, proteins, and fats occurs in the:', options: ['Stomach','Liver','Small intestine','Large intestine'], answer: 'C', explanation: 'Intestinal juice and pancreatic enzymes finalize digestion in the small intestine.', difficulty: 'medium', chapter: 'Life Processes' },
    // Hard
    { id: 'b_h1', q: 'Mendel’s Law of Segregation states that:', options: ['Two genes always blend','Alleles separate during gamete formation','Dominant traits always destroy recessive','Linked genes never separate'], answer: 'B', explanation: 'Allele pairs separate during meiosis so each gamete carries only one allele.', difficulty: 'hard', chapter: 'Heredity and Evolution' },
    { id: 'b_h2', q: 'Anaerobic breakdown of glucose into ethanol and CO₂ in yeast occurs in the:', options: ['Mitochondria','Cytoplasm','Nucleus','Chloroplast'], answer: 'B', explanation: 'Fermentation takes place entirely in the cytoplasm of yeast cells.', difficulty: 'hard', chapter: 'Life Processes' },
    { id: 'b_h3', q: 'Part of the human brain responsible for posture, balance, and motor coordination:', options: ['Cerebrum','Cerebellum','Medulla','Hypothalamus'], answer: 'B', explanation: 'The cerebellum coordinates voluntary muscular activity and maintains balance.', difficulty: 'hard', chapter: 'Control and Coordination' },
    { id: 'b_h4', q: 'In ecological food chains, the 10% law of energy transfer was given by:', options: ['Charles Darwin','Raymond Lindeman','Gregor Mendel','Robert Hooke'], answer: 'B', explanation: 'Lindeman stated only about 10% of energy is transferred to the next trophic level.', difficulty: 'hard', chapter: 'Our Environment' },
  ],

  // ════════════════════════════════════════════════════════════════════════════
  // GENERAL SCIENCE (Combined fallback)
  // ════════════════════════════════════════════════════════════════════════════
  science: [
    { id: 's_e1', q: 'SI unit of electric current:', options: ['Volt','Watt','Ampere','Ohm'], answer: 'C', explanation: 'Ampere (A) is the SI unit of current.', difficulty: 'easy', chapter: 'Electricity' },
    { id: 's_e2', q: 'Chemical formula of water:', options: ['H₂O₂','HO','H₂O','H₃O'], answer: 'C', explanation: 'Water = H₂O.', difficulty: 'easy', chapter: 'Matter in Our Surroundings' },
    { id: 's_e3', q: 'Speed of light in vacuum:', options: ['3×10⁶ m/s','3×10⁸ m/s','3×10¹⁰ m/s','3×10⁴ m/s'], answer: 'B', explanation: 'c ≈ 3×10⁸ m/s.', difficulty: 'easy', chapter: 'Light — Reflection and Refraction' },
    { id: 's_m1', q: 'Newton\'s second law formula:', options: ['mv','ma','m/a','v/t'], answer: 'B', explanation: 'F = ma.', difficulty: 'medium', chapter: 'Force and Laws of Motion' },
    { id: 's_m2', q: 'Ohm\'s law formula:', options: ['I/R','IR','I²R','R/I'], answer: 'B', explanation: 'V = IR.', difficulty: 'medium', chapter: 'Electricity' },
    { id: 's_h1', q: 'A body of mass 2 kg has KE = 16 J. Its velocity is:', options: ['2 m/s','4 m/s','8 m/s','16 m/s'], answer: 'B', explanation: 'KE = 1/2 mv² → v = 4 m/s.', difficulty: 'hard', chapter: 'Work and Energy' },
  ],

  // ════════════════════════════════════════════════════════════════════════════
  // ENGLISH
  // ════════════════════════════════════════════════════════════════════════════
  english: [
    { id: 'e_e1', q: 'Synonym of "happy":', options: ['Sad','Joyful','Angry','Tired'], answer: 'B', explanation: 'Joyful means very happy.', difficulty: 'easy' },
    { id: 'e_e2', q: '"The dog barked loudly." The adverb is:', options: ['The','dog','barked','loudly'], answer: 'D', explanation: '"Loudly" modifies the verb "barked".', difficulty: 'easy' },
    { id: 'e_e3', q: 'Antonym of "ancient":', options: ['Old','Modern','Weak','Tall'], answer: 'B', explanation: 'Antonym of ancient is modern.', difficulty: 'easy' },
    { id: 'e_m1', q: 'Synonym for "eloquent":', options: ['Silent','Articulate','Confused','Rude'], answer: 'B', explanation: 'Eloquent = fluent and persuasive; synonym: articulate.', difficulty: 'medium' },
    { id: 'e_m2', q: 'Passive voice of "She wrote the letter":', options: ['The letter was written by her.','The letter is written by her.','The letter has been written.','The letter were written by her.'], answer: 'A', explanation: 'Past simple passive: "was written by her".', difficulty: 'medium' },
    { id: 'e_h1', q: 'Correct subjunctive: If I ___ rich, I would travel.', options: ['was','were','am','be'], answer: 'B', explanation: 'Subjunctive uses "were" for hypothetical statements.', difficulty: 'hard' },
  ],

  // ════════════════════════════════════════════════════════════════════════════
  // SOCIAL STUDIES & SUB-SUBJECTS
  // ════════════════════════════════════════════════════════════════════════════
  social_studies: [
    { id: 'ss_e1', q: 'Capital of India:', options: ['Mumbai','Chennai','New Delhi','Kolkata'], answer: 'C', explanation: 'New Delhi is the national capital of India.', difficulty: 'easy' },
    { id: 'ss_e2', q: 'The largest ocean on Earth:', options: ['Atlantic','Indian','Arctic','Pacific'], answer: 'D', explanation: 'The Pacific Ocean is the largest ocean.', difficulty: 'easy' },
    { id: 'ss_m1', q: 'Panchayati Raj refers to:', options: ['Central govt','State govt','Local self-government','Judiciary'], answer: 'C', explanation: 'Panchayati Raj is rural local self-governance.', difficulty: 'medium' },
    { id: 'ss_h1', q: 'The Non-Cooperation Movement was launched in:', options: ['1915','1920','1930','1942'], answer: 'B', explanation: 'Mahatma Gandhi launched it in 1920.', difficulty: 'hard' },
  ],

  history: [
    { id: 'h_e1', q: 'The storming of the Bastille took place on:', options: ['14 July 1789','15 August 1789','26 January 1790','4 July 1776'], answer: 'A', explanation: 'The Bastille was stormed on 14 July 1789, marking the French Revolution.', difficulty: 'easy', chapter: 'The French Revolution' },
    { id: 'h_m1', q: 'The slogan "Liberty, Equality, Fraternity" originated during:', options: ['Russian Revolution','French Revolution','American Revolution','Industrial Revolution'], answer: 'B', explanation: 'Originated in the French Revolution.', difficulty: 'medium', chapter: 'The French Revolution' },
    { id: 'h_h1', q: 'The Non-Cooperation Movement was launched in India in:', options: ['1915','1920','1930','1942'], answer: 'B', explanation: 'Gandhi launched the Non-Cooperation movement in 1920.', difficulty: 'hard', chapter: 'Nationalism in India' },
  ],

  geography: [
    { id: 'g_e1', q: 'The highest peak in India is:', options: ['Mount Everest','Kanchenjunga','Nanda Devi','K2'], answer: 'B', explanation: 'Kanchenjunga is the highest peak in Indian territory.', difficulty: 'easy', chapter: 'Physical Features of India' },
    { id: 'g_m1', q: 'Black soil is also popularly known as:', options: ['Bangar','Khadar','Regur soil','Laterite soil'], answer: 'C', explanation: 'Regur or black cotton soil is ideal for cotton cultivation.', difficulty: 'medium', chapter: 'Resources and Development' },
    { id: 'g_h1', q: 'The longitudinal valleys lying between lesser Himalaya and the Shiwaliks are known as:', options: ['Passes','Duns','Gorges','Doabs'], answer: 'B', explanation: 'Valleys like Dehra Dun, Kotli Dun, and Patli Dun are known as Duns.', difficulty: 'hard', chapter: 'Physical Features of India' },
  ],

  political_science: [
    { id: 'ps_e1', q: 'The Constitution of India came into effect on:', options: ['15 August 1947','26 November 1949','26 January 1950','2 October 1950'], answer: 'C', explanation: 'India became a Republic on 26 January 1950.', difficulty: 'easy', chapter: 'Constitutional Design' },
    { id: 'ps_m1', q: 'Power sharing is the very spirit of:', options: ['Dictatorship','Democracy','Monarchy','Anarchy'], answer: 'B', explanation: 'A democratic rule involves sharing power with those affected by its exercise.', difficulty: 'medium', chapter: 'Power Sharing' },
    { id: 'ps_h1', q: 'Which Article of the Indian Constitution is termed the "Heart and Soul" by Dr. Ambedkar?', options: ['Article 14','Article 19','Article 21','Article 32'], answer: 'D', explanation: 'Article 32 guarantees the Right to Constitutional Remedies.', difficulty: 'hard', chapter: 'Democratic Rights' },
  ],

  economics: [
    { id: 'ec_e1', q: 'The primary sector of the economy includes:', options: ['Manufacturing','Agriculture and forestry','Banking and finance','Transport'], answer: 'B', explanation: 'Primary sector involves natural resources exploitation such as farming.', difficulty: 'easy', chapter: 'Sectors of the Indian Economy' },
    { id: 'ec_m1', q: 'Human capital refers to:', options: ['Physical buildings','Knowledge, skills and health of workers','Currency in banks','Imported machines'], answer: 'B', explanation: 'Human capital is the stock of competence and knowledge embodied in people.', difficulty: 'medium', chapter: 'People as Resource' },
    { id: 'ec_h1', q: 'Disguised unemployment is mostly found in:', options: ['IT sector','Rural agriculture','Urban manufacturing','Banking sector'], answer: 'B', explanation: 'In rural farming, more people work on land than needed.', difficulty: 'hard', chapter: 'Sectors of the Indian Economy' },
  ],

  // ════════════════════════════════════════════════════════════════════════════
  // COMPUTER SCIENCE
  // ════════════════════════════════════════════════════════════════════════════
  computer: [
    { id: 'comp_e1', q: 'CPU stands for:', options: ['Central Processing Unit','Computer Processing Unit','Core Processing Unit','Central Program Unit'], answer: 'A', explanation: 'CPU = Central Processing Unit.', difficulty: 'easy', chapter: 'Basic Computer Organisation' },
    { id: 'comp_e2', q: 'RAM is what type of memory?', options: ['Volatile','Non-volatile','Secondary','Optical'], answer: 'A', explanation: 'RAM is temporary volatile storage.', difficulty: 'easy', chapter: 'Basic Computer Organisation' },
    { id: 'comp_m1', q: 'Binary equivalent of decimal 10 is:', options: ['1000','1010','1100','0110'], answer: 'B', explanation: '8 + 2 = 1010 in binary.', difficulty: 'medium', chapter: 'Basic Computer Organisation' },
    { id: 'comp_m2', q: 'Output of print(2 ** 3) in Python:', options: ['6','8','9','23'], answer: 'B', explanation: '** is exponentiation: 2³ = 8.', difficulty: 'medium', chapter: 'Getting Started with Python' },
    { id: 'comp_h1', q: 'Time complexity of binary search on a sorted array:', options: ['O(n)','O(n²)','O(log n)','O(1)'], answer: 'C', explanation: 'Halves search space each step → O(log n).', difficulty: 'hard', chapter: 'Getting Started with Python' },
  ],
}

// ── Adaptive question selection with RL bias & strict anti-repeat ─────────────
const RL_TIERS = {
  increase_difficulty: [1, 3, 6],
  decrease_difficulty: [5, 4, 1],
  maintain_difficulty: [3, 4, 3],
  suggest_review:      [5, 4, 1],
  suggest_break:       [3, 4, 3],
}

export function selectAdaptiveQuestions(subjectId, lastScore = null, seenIds = [], difficultyBias = null, chapter = null) {
  const normSubj = (subjectId || '').toLowerCase().trim()
  let all = QUESTION_BANK[normSubj]
  if (!all || all.length === 0) {
    if (normSubj.includes('physic')) all = QUESTION_BANK.physics
    else if (normSubj.includes('chem')) all = QUESTION_BANK.chemistry
    else if (normSubj.includes('bio')) all = QUESTION_BANK.biology
    else if (normSubj.includes('math')) all = QUESTION_BANK.mathematics
    else if (normSubj.includes('hist')) all = QUESTION_BANK.history
    else if (normSubj.includes('geog')) all = QUESTION_BANK.geography
    else if (normSubj.includes('polit') || normSubj.includes('civic')) all = QUESTION_BANK.political_science
    else if (normSubj.includes('econ')) all = QUESTION_BANK.economics
    else if (normSubj.includes('comp')) all = QUESTION_BANK.computer
    else if (normSubj.includes('scien')) all = QUESTION_BANK.physics // strict safe default for physics if science split
    else all = QUESTION_BANK.physics || []
  }

  // 1. Chapter filtering (if chapter is specified)
  let candidatePool = all
  if (chapter) {
    const normCh = chapter.toLowerCase().trim()
    const matching = all.filter(q => {
      const qCh = (q.chapter || '').toLowerCase()
      return qCh.includes(normCh) || normCh.includes(qCh)
    })
    // If enough matching chapter questions, focus exclusively on them
    if (matching.length >= 3) {
      candidatePool = matching
    }
  }

  const easy   = candidatePool.filter(q => q.difficulty === 'easy')
  const medium = candidatePool.filter(q => q.difficulty === 'medium')
  const hard   = candidatePool.filter(q => q.difficulty === 'hard')

  // Helper to pick unseen questions first, with no duplicate across tests
  const pickFromTier = (arr, count) => {
    const unattempted = arr.filter(q => !seenIds.includes(q.id))
    const shuffled = [...unattempted].sort(() => Math.random() - 0.5)

    if (shuffled.length >= count) {
      return shuffled.slice(0, count)
    }

    const picked = [...shuffled]
    const needed = count - picked.length

    // If tier doesn't have enough unattempted, pull other unattempted from this same subject pool
    const otherUnattempted = candidatePool.filter(q => !seenIds.includes(q.id) && !picked.some(p => p.id === q.id))
    picked.push(...otherUnattempted.slice(0, needed))

    // Only if all unattempted questions in the subject are exhausted, reuse least-recently seen
    if (picked.length < count) {
      const stillNeeded = count - picked.length
      const recycled = arr.filter(q => !picked.some(p => p.id === q.id)).sort(() => Math.random() - 0.5)
      picked.push(...recycled.slice(0, stillNeeded))
    }
    return picked
  }

  // Determine difficulty distribution via RL policy or previous score
  let tiers = [3, 4, 3]
  if (RL_TIERS[difficultyBias]) {
    tiers = RL_TIERS[difficultyBias]
  } else if (lastScore !== null) {
    if (lastScore < 50) tiers = [5, 4, 1]
    else if (lastScore < 75) tiers = [2, 5, 3]
    else tiers = [1, 3, 6]
  }

  const [e, m, h] = tiers
  const selected = [
    ...pickFromTier(easy, e),
    ...pickFromTier(medium, m),
    ...pickFromTier(hard, h),
  ]

  // If pool was small and we still need to reach 10, fill from subject candidatePool
  if (selected.length < 10) {
    const selectedIds = new Set(selected.map(q => q.id))
    const leftovers = candidatePool.filter(q => !selectedIds.has(q.id))
    selected.push(...leftovers.slice(0, 10 - selected.length))
  }

  return selected.sort(() => Math.random() - 0.5).slice(0, 10)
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
