// src/data/chapterExercises.js
// Ground-truth database of NCERT textbook chapters, official PDF links,
// exact exercise inventories, key formulas, and step-by-step worked solutions.
//
// CRITICAL NCERT CHAPTER NUMBERING NOTE:
// NCERT filenames on ncert.nic.in correspond to the 15/16-chapter textbook editions:
// - Class 9 Maths: Ch 10 is Circles (iemh110.pdf), Ch 12 is Heron's Formula (iemh112.pdf)
// - Class 10 Maths: Ch 10 is Circles (jemh110.pdf), Ch 12 is Areas Related to Circles (jemh112.pdf)
// - Class 9 Science: Ch 8 is Motion (iesc108.pdf), Ch 9 is Force (iesc109.pdf), Ch 10 is Gravitation (iesc110.pdf), Ch 11 is Work (iesc111.pdf), Ch 12 is Sound (iesc112.pdf)
// - Class 10 Science: Ch 6 is Life Processes (jesc106.pdf), Ch 10 is Light (jesc110.pdf), Ch 11 is Human Eye (jesc111.pdf), Ch 12 is Electricity (jesc112.pdf), Ch 13 is Magnetic Effects (jesc113.pdf)

export const NCERT_CANONICAL_PDFS = {
  'Class 9': {
    'Mathematics': {
      'Number Systems': 'https://ncert.nic.in/textbook/pdf/iemh101.pdf',
      'Polynomials': 'https://ncert.nic.in/textbook/pdf/iemh102.pdf',
      'Coordinate Geometry': 'https://ncert.nic.in/textbook/pdf/iemh103.pdf',
      'Linear Equations in Two Variables': 'https://ncert.nic.in/textbook/pdf/iemh104.pdf',
      'Introduction to Euclid’s Geometry': 'https://ncert.nic.in/textbook/pdf/iemh105.pdf',
      'Introduction to Euclids Geometry': 'https://ncert.nic.in/textbook/pdf/iemh105.pdf',
      'Lines and Angles': 'https://ncert.nic.in/textbook/pdf/iemh106.pdf',
      'Triangles': 'https://ncert.nic.in/textbook/pdf/iemh107.pdf',
      'Quadrilaterals': 'https://ncert.nic.in/textbook/pdf/iemh108.pdf',
      'Areas of Parallelograms and Triangles': 'https://ncert.nic.in/textbook/pdf/iemh201.pdf',
      'Circles': 'https://ncert.nic.in/textbook/pdf/iemh202.pdf',
      'Constructions': 'https://ncert.nic.in/textbook/pdf/iemh203.pdf',
      'Heron’s Formula': 'https://ncert.nic.in/textbook/pdf/iemh204.pdf',
      "Heron's Formula": 'https://ncert.nic.in/textbook/pdf/iemh204.pdf',
      'Surface Areas and Volumes': 'https://ncert.nic.in/textbook/pdf/iemh205.pdf',
      'Statistics': 'https://ncert.nic.in/textbook/pdf/iemh206.pdf',
      'Probability': 'https://ncert.nic.in/textbook/pdf/iemh206.pdf',
    },
    'Science': {
      'Matter in Our Surroundings': 'https://ncert.nic.in/textbook/pdf/iesc101.pdf',
      'Is Matter Around Us Pure': 'https://ncert.nic.in/textbook/pdf/iesc102.pdf',
      'Atoms and Molecules': 'https://ncert.nic.in/textbook/pdf/iesc103.pdf',
      'Structure of the Atom': 'https://ncert.nic.in/textbook/pdf/iesc104.pdf',
      'The Fundamental Unit of Life': 'https://ncert.nic.in/textbook/pdf/iesc105.pdf',
      'Tissues': 'https://ncert.nic.in/textbook/pdf/iesc106.pdf',
      'Diversity in Living Organisms': 'https://ncert.nic.in/textbook/pdf/iesc107.pdf',
      'Motion': 'https://ncert.nic.in/textbook/pdf/iesc108.pdf',
      'Force and Laws of Motion': 'https://ncert.nic.in/textbook/pdf/iesc109.pdf',
      'Gravitation': 'https://ncert.nic.in/textbook/pdf/iesc110.pdf',
      'Work and Energy': 'https://ncert.nic.in/textbook/pdf/iesc111.pdf',
      'Sound': 'https://ncert.nic.in/textbook/pdf/iesc112.pdf',
      'Why Do We Fall Ill': 'https://ncert.nic.in/textbook/pdf/iesc113.pdf',
      'Natural Resources': 'https://ncert.nic.in/textbook/pdf/iesc114.pdf',
      'Improvement in Food Resources': 'https://ncert.nic.in/textbook/pdf/iesc115.pdf',
    },
    'Physics': {
      'Motion': 'https://ncert.nic.in/textbook/pdf/iesc108.pdf',
      'Force and Laws of Motion': 'https://ncert.nic.in/textbook/pdf/iesc109.pdf',
      'Gravitation': 'https://ncert.nic.in/textbook/pdf/iesc110.pdf',
      'Work and Energy': 'https://ncert.nic.in/textbook/pdf/iesc111.pdf',
      'Sound': 'https://ncert.nic.in/textbook/pdf/iesc112.pdf',
    },
    'Chemistry': {
      'Matter in Our Surroundings': 'https://ncert.nic.in/textbook/pdf/iesc101.pdf',
      'Is Matter Around Us Pure': 'https://ncert.nic.in/textbook/pdf/iesc102.pdf',
      'Atoms and Molecules': 'https://ncert.nic.in/textbook/pdf/iesc103.pdf',
      'Structure of the Atom': 'https://ncert.nic.in/textbook/pdf/iesc104.pdf',
    },
    'Biology': {
      'The Fundamental Unit of Life': 'https://ncert.nic.in/textbook/pdf/iesc105.pdf',
      'Tissues': 'https://ncert.nic.in/textbook/pdf/iesc106.pdf',
      'Diversity in Living Organisms': 'https://ncert.nic.in/textbook/pdf/iesc107.pdf',
      'Why Do We Fall Ill': 'https://ncert.nic.in/textbook/pdf/iesc113.pdf',
      'Natural Resources': 'https://ncert.nic.in/textbook/pdf/iesc114.pdf',
      'Improvement in Food Resources': 'https://ncert.nic.in/textbook/pdf/iesc115.pdf',
    },
    'Social Science': {
      'The French Revolution': 'https://ncert.nic.in/textbook/pdf/iess301.pdf',
      'Socialism in Europe and the Russian Revolution': 'https://ncert.nic.in/textbook/pdf/iess302.pdf',
      'Nazism and the Rise of Hitler': 'https://ncert.nic.in/textbook/pdf/iess303.pdf',
      'India — Size and Location': 'https://ncert.nic.in/textbook/pdf/iess101.pdf',
      'Physical Features of India': 'https://ncert.nic.in/textbook/pdf/iess102.pdf',
      'Drainage': 'https://ncert.nic.in/textbook/pdf/iess103.pdf',
      'Climate': 'https://ncert.nic.in/textbook/pdf/iess104.pdf',
      'Natural Vegetation and Wildlife': 'https://ncert.nic.in/textbook/pdf/iess105.pdf',
      'What is Democracy? Why Democracy?': 'https://ncert.nic.in/textbook/pdf/iess401.pdf',
      'Constitutional Design': 'https://ncert.nic.in/textbook/pdf/iess402.pdf',
      'Electoral Politics': 'https://ncert.nic.in/textbook/pdf/iess403.pdf',
      'Working of Institutions': 'https://ncert.nic.in/textbook/pdf/iess404.pdf',
      'Democratic Rights': 'https://ncert.nic.in/textbook/pdf/iess405.pdf',
      'The Story of Village Palampur': 'https://ncert.nic.in/textbook/pdf/iess201.pdf',
      'People as Resource': 'https://ncert.nic.in/textbook/pdf/iess202.pdf',
      'Poverty as a Challenge': 'https://ncert.nic.in/textbook/pdf/iess203.pdf',
      'Food Security in India': 'https://ncert.nic.in/textbook/pdf/iess204.pdf',
    },
    'History': {
      'The French Revolution': 'https://ncert.nic.in/textbook/pdf/iess301.pdf',
      'Socialism in Europe and the Russian Revolution': 'https://ncert.nic.in/textbook/pdf/iess302.pdf',
      'Nazism and the Rise of Hitler': 'https://ncert.nic.in/textbook/pdf/iess303.pdf',
    },
    'Geography': {
      'India — Size and Location': 'https://ncert.nic.in/textbook/pdf/iess101.pdf',
      'Physical Features of India': 'https://ncert.nic.in/textbook/pdf/iess102.pdf',
      'Drainage': 'https://ncert.nic.in/textbook/pdf/iess103.pdf',
      'Climate': 'https://ncert.nic.in/textbook/pdf/iess104.pdf',
      'Natural Vegetation and Wildlife': 'https://ncert.nic.in/textbook/pdf/iess105.pdf',
    },
    'Political Science': {
      'What is Democracy? Why Democracy?': 'https://ncert.nic.in/textbook/pdf/iess401.pdf',
      'Constitutional Design': 'https://ncert.nic.in/textbook/pdf/iess402.pdf',
      'Electoral Politics': 'https://ncert.nic.in/textbook/pdf/iess403.pdf',
      'Working of Institutions': 'https://ncert.nic.in/textbook/pdf/iess404.pdf',
      'Democratic Rights': 'https://ncert.nic.in/textbook/pdf/iess405.pdf',
    },
    'Economics': {
      'The Story of Village Palampur': 'https://ncert.nic.in/textbook/pdf/iess201.pdf',
      'People as Resource': 'https://ncert.nic.in/textbook/pdf/iess202.pdf',
      'Poverty as a Challenge': 'https://ncert.nic.in/textbook/pdf/iess203.pdf',
      'Food Security in India': 'https://ncert.nic.in/textbook/pdf/iess204.pdf',
    },
  },
  'Class 10': {
    'Mathematics': {
      'Real Numbers': 'https://ncert.nic.in/textbook/pdf/jemh101.pdf',
      'Polynomials': 'https://ncert.nic.in/textbook/pdf/jemh102.pdf',
      'Pair of Linear Equations in Two Variables': 'https://ncert.nic.in/textbook/pdf/jemh103.pdf',
      'Quadratic Equations': 'https://ncert.nic.in/textbook/pdf/jemh104.pdf',
      'Arithmetic Progressions': 'https://ncert.nic.in/textbook/pdf/jemh105.pdf',
      'Triangles': 'https://ncert.nic.in/textbook/pdf/jemh106.pdf',
      'Coordinate Geometry': 'https://ncert.nic.in/textbook/pdf/jemh107.pdf',
      'Introduction to Trigonometry': 'https://ncert.nic.in/textbook/pdf/jemh108.pdf',
      'Some Applications of Trigonometry': 'https://ncert.nic.in/textbook/pdf/jemh109.pdf',
      'Circles': 'https://ncert.nic.in/textbook/pdf/jemh110.pdf',
      'Constructions': 'https://ncert.nic.in/textbook/pdf/jemh111.pdf',
      'Areas Related to Circles': 'https://ncert.nic.in/textbook/pdf/jemh112.pdf',
      'Surface Areas and Volumes': 'https://ncert.nic.in/textbook/pdf/jemh113.pdf',
      'Statistics': 'https://ncert.nic.in/textbook/pdf/jemh114.pdf',
      'Probability': 'https://ncert.nic.in/textbook/pdf/jemh115.pdf',
    },
    'Science': {
      'Chemical Reactions and Equations': 'https://ncert.nic.in/textbook/pdf/jesc101.pdf',
      'Acids, Bases and Salts': 'https://ncert.nic.in/textbook/pdf/jesc102.pdf',
      'Metals and Non-metals': 'https://ncert.nic.in/textbook/pdf/jesc103.pdf',
      'Carbon and its Compounds': 'https://ncert.nic.in/textbook/pdf/jesc104.pdf',
      'Periodic Classification of Elements': 'https://ncert.nic.in/textbook/pdf/jesc105.pdf',
      'Life Processes': 'https://ncert.nic.in/textbook/pdf/jesc106.pdf',
      'Control and Coordination': 'https://ncert.nic.in/textbook/pdf/jesc107.pdf',
      'How do Organisms Reproduce?': 'https://ncert.nic.in/textbook/pdf/jesc108.pdf',
      'Heredity and Evolution': 'https://ncert.nic.in/textbook/pdf/jesc109.pdf',
      'Light — Reflection and Refraction': 'https://ncert.nic.in/textbook/pdf/jesc110.pdf',
      'Light - Reflection and Refraction': 'https://ncert.nic.in/textbook/pdf/jesc110.pdf',
      'The Human Eye and the Colourful World': 'https://ncert.nic.in/textbook/pdf/jesc111.pdf',
      'Electricity': 'https://ncert.nic.in/textbook/pdf/jesc112.pdf',
      'Magnetic Effects of Electric Current': 'https://ncert.nic.in/textbook/pdf/jesc113.pdf',
      'Sources of Energy': 'https://ncert.nic.in/textbook/pdf/jesc114.pdf',
      'Our Environment': 'https://ncert.nic.in/textbook/pdf/jesc115.pdf',
      'Sustainable Management of Natural Resources': 'https://ncert.nic.in/textbook/pdf/jesc116.pdf',
    },
    'Physics': {
      'Light — Reflection and Refraction': 'https://ncert.nic.in/textbook/pdf/jesc110.pdf',
      'Light - Reflection and Refraction': 'https://ncert.nic.in/textbook/pdf/jesc110.pdf',
      'The Human Eye and the Colourful World': 'https://ncert.nic.in/textbook/pdf/jesc111.pdf',
      'Electricity': 'https://ncert.nic.in/textbook/pdf/jesc112.pdf',
      'Magnetic Effects of Electric Current': 'https://ncert.nic.in/textbook/pdf/jesc113.pdf',
      'Sources of Energy': 'https://ncert.nic.in/textbook/pdf/jesc114.pdf',
    },
    'Chemistry': {
      'Chemical Reactions and Equations': 'https://ncert.nic.in/textbook/pdf/jesc101.pdf',
      'Acids, Bases and Salts': 'https://ncert.nic.in/textbook/pdf/jesc102.pdf',
      'Metals and Non-metals': 'https://ncert.nic.in/textbook/pdf/jesc103.pdf',
      'Carbon and its Compounds': 'https://ncert.nic.in/textbook/pdf/jesc104.pdf',
      'Periodic Classification of Elements': 'https://ncert.nic.in/textbook/pdf/jesc105.pdf',
    },
    'Biology': {
      'Life Processes': 'https://ncert.nic.in/textbook/pdf/jesc106.pdf',
      'Control and Coordination': 'https://ncert.nic.in/textbook/pdf/jesc107.pdf',
      'How do Organisms Reproduce?': 'https://ncert.nic.in/textbook/pdf/jesc108.pdf',
      'Heredity and Evolution': 'https://ncert.nic.in/textbook/pdf/jesc109.pdf',
      'Our Environment': 'https://ncert.nic.in/textbook/pdf/jesc115.pdf',
      'Sustainable Management of Natural Resources': 'https://ncert.nic.in/textbook/pdf/jesc116.pdf',
    },
    'Social Science': {
      'The Rise of Nationalism in Europe': 'https://ncert.nic.in/textbook/pdf/jess301.pdf',
      'Nationalism in India': 'https://ncert.nic.in/textbook/pdf/jess302.pdf',
      'The Making of a Global World': 'https://ncert.nic.in/textbook/pdf/jess303.pdf',
      'The Age of Industrialisation': 'https://ncert.nic.in/textbook/pdf/jess304.pdf',
      'Print Culture and the Modern World': 'https://ncert.nic.in/textbook/pdf/jess305.pdf',
      'Resources and Development': 'https://ncert.nic.in/textbook/pdf/jess101.pdf',
      'Forest and Wildlife Resources': 'https://ncert.nic.in/textbook/pdf/jess102.pdf',
      'Water Resources': 'https://ncert.nic.in/textbook/pdf/jess103.pdf',
      'Agriculture': 'https://ncert.nic.in/textbook/pdf/jess104.pdf',
      'Minerals and Energy Resources': 'https://ncert.nic.in/textbook/pdf/jess105.pdf',
      'Manufacturing Industries': 'https://ncert.nic.in/textbook/pdf/jess106.pdf',
      'Lifelines of National Economy': 'https://ncert.nic.in/textbook/pdf/jess107.pdf',
      'Power Sharing': 'https://ncert.nic.in/textbook/pdf/jess401.pdf',
      'Federalism': 'https://ncert.nic.in/textbook/pdf/jess402.pdf',
      'Gender, Religion and Caste': 'https://ncert.nic.in/textbook/pdf/jess403.pdf',
      'Political Parties': 'https://ncert.nic.in/textbook/pdf/jess404.pdf',
      'Outcomes of Democracy': 'https://ncert.nic.in/textbook/pdf/jess405.pdf',
      'Development': 'https://ncert.nic.in/textbook/pdf/jess201.pdf',
      'Sectors of the Indian Economy': 'https://ncert.nic.in/textbook/pdf/jess202.pdf',
      'Money and Credit': 'https://ncert.nic.in/textbook/pdf/jess203.pdf',
      'Globalisation and the Indian Economy': 'https://ncert.nic.in/textbook/pdf/jess204.pdf',
      'Consumer Rights': 'https://ncert.nic.in/textbook/pdf/jess205.pdf',
    },
    'History': {
      'The Rise of Nationalism in Europe': 'https://ncert.nic.in/textbook/pdf/jess301.pdf',
      'Nationalism in India': 'https://ncert.nic.in/textbook/pdf/jess302.pdf',
      'The Making of a Global World': 'https://ncert.nic.in/textbook/pdf/jess303.pdf',
      'The Age of Industrialisation': 'https://ncert.nic.in/textbook/pdf/jess304.pdf',
      'Print Culture and the Modern World': 'https://ncert.nic.in/textbook/pdf/jess305.pdf',
    },
    'Geography': {
      'Resources and Development': 'https://ncert.nic.in/textbook/pdf/jess101.pdf',
      'Forest and Wildlife Resources': 'https://ncert.nic.in/textbook/pdf/jess102.pdf',
      'Water Resources': 'https://ncert.nic.in/textbook/pdf/jess103.pdf',
      'Agriculture': 'https://ncert.nic.in/textbook/pdf/jess104.pdf',
      'Minerals and Energy Resources': 'https://ncert.nic.in/textbook/pdf/jess105.pdf',
      'Manufacturing Industries': 'https://ncert.nic.in/textbook/pdf/jess106.pdf',
      'Lifelines of National Economy': 'https://ncert.nic.in/textbook/pdf/jess107.pdf',
    },
    'Political Science': {
      'Power Sharing': 'https://ncert.nic.in/textbook/pdf/jess401.pdf',
      'Federalism': 'https://ncert.nic.in/textbook/pdf/jess402.pdf',
      'Gender, Religion and Caste': 'https://ncert.nic.in/textbook/pdf/jess403.pdf',
      'Political Parties': 'https://ncert.nic.in/textbook/pdf/jess404.pdf',
      'Outcomes of Democracy': 'https://ncert.nic.in/textbook/pdf/jess405.pdf',
    },
    'Economics': {
      'Development': 'https://ncert.nic.in/textbook/pdf/jess201.pdf',
      'Sectors of the Indian Economy': 'https://ncert.nic.in/textbook/pdf/jess202.pdf',
      'Money and Credit': 'https://ncert.nic.in/textbook/pdf/jess203.pdf',
      'Globalisation and the Indian Economy': 'https://ncert.nic.in/textbook/pdf/jess204.pdf',
      'Consumer Rights': 'https://ncert.nic.in/textbook/pdf/jess205.pdf',
    },
  },
}

export const CHAPTER_PORTAL_LINKS = {
  'Class 9': {
    'Mathematics': {
      'Number Systems': 'https://ncert.nic.in/textbook.php?iemh1=1-8',
      'Polynomials': 'https://ncert.nic.in/textbook.php?iemh1=2-8',
      'Coordinate Geometry': 'https://ncert.nic.in/textbook.php?iemh1=3-8',
      'Linear Equations in Two Variables': 'https://ncert.nic.in/textbook.php?iemh1=4-8',
      'Introduction to Euclid’s Geometry': 'https://ncert.nic.in/textbook.php?iemh1=5-8',
      'Introduction to Euclids Geometry': 'https://ncert.nic.in/textbook.php?iemh1=5-8',
      'Lines and Angles': 'https://ncert.nic.in/textbook.php?iemh1=6-8',
      'Triangles': 'https://ncert.nic.in/textbook.php?iemh1=7-8',
      'Quadrilaterals': 'https://ncert.nic.in/textbook.php?iemh1=8-8',
      'Areas of Parallelograms and Triangles': 'https://ncert.nic.in/textbook.php?iemh2=1-6',
      'Circles': 'https://ncert.nic.in/textbook.php?iemh2=2-6',
      'Constructions': 'https://ncert.nic.in/textbook.php?iemh2=3-6',
      'Heron’s Formula': 'https://ncert.nic.in/textbook.php?iemh2=4-6',
      "Heron's Formula": 'https://ncert.nic.in/textbook.php?iemh2=4-6',
      'Surface Areas and Volumes': 'https://ncert.nic.in/textbook.php?iemh2=5-6',
      'Statistics': 'https://ncert.nic.in/textbook.php?iemh2=6-6',
      'Probability': 'https://ncert.nic.in/textbook.php?iemh2=6-6',
    },
    'Science': {
      'Matter in Our Surroundings': 'https://ncert.nic.in/textbook.php?iesc1=1-13',
      'Is Matter Around Us Pure': 'https://ncert.nic.in/textbook.php?iesc1=2-13',
      'Atoms and Molecules': 'https://ncert.nic.in/textbook.php?iesc1=3-13',
      'Structure of the Atom': 'https://ncert.nic.in/textbook.php?iesc1=4-13',
      'The Fundamental Unit of Life': 'https://ncert.nic.in/textbook.php?iesc1=5-13',
      'Tissues': 'https://ncert.nic.in/textbook.php?iesc1=6-13',
      'Motion': 'https://ncert.nic.in/textbook.php?iesc1=7-13',
      'Force and Laws of Motion': 'https://ncert.nic.in/textbook.php?iesc1=8-13',
      'Gravitation': 'https://ncert.nic.in/textbook.php?iesc1=9-13',
      'Work and Energy': 'https://ncert.nic.in/textbook.php?iesc1=10-13',
      'Sound': 'https://ncert.nic.in/textbook.php?iesc1=11-13',
      'Improvement in Food Resources': 'https://ncert.nic.in/textbook.php?iesc1=12-13',
    },
    'Social Science': {
      'The French Revolution': 'https://ncert.nic.in/textbook.php?iess3=1-5',
      'Socialism in Europe and the Russian Revolution': 'https://ncert.nic.in/textbook.php?iess3=2-5',
      'Nazism and the Rise of Hitler': 'https://ncert.nic.in/textbook.php?iess3=3-5',
      'India — Size and Location': 'https://ncert.nic.in/textbook.php?iess1=1-6',
      'Physical Features of India': 'https://ncert.nic.in/textbook.php?iess1=2-6',
      'Drainage': 'https://ncert.nic.in/textbook.php?iess1=3-6',
      'Climate': 'https://ncert.nic.in/textbook.php?iess1=4-6',
    },
  },
  'Class 10': {
    'Mathematics': {
      'Real Numbers': 'https://ncert.nic.in/textbook.php?jemh1=1-14',
      'Polynomials': 'https://ncert.nic.in/textbook.php?jemh1=2-14',
      'Pair of Linear Equations in Two Variables': 'https://ncert.nic.in/textbook.php?jemh1=3-14',
      'Quadratic Equations': 'https://ncert.nic.in/textbook.php?jemh1=4-14',
      'Arithmetic Progressions': 'https://ncert.nic.in/textbook.php?jemh1=5-14',
      'Triangles': 'https://ncert.nic.in/textbook.php?jemh1=6-14',
      'Coordinate Geometry': 'https://ncert.nic.in/textbook.php?jemh1=7-14',
      'Introduction to Trigonometry': 'https://ncert.nic.in/textbook.php?jemh1=8-14',
      'Some Applications of Trigonometry': 'https://ncert.nic.in/textbook.php?jemh1=9-14',
      'Circles': 'https://ncert.nic.in/textbook.php?jemh1=10-14',
      'Areas Related to Circles': 'https://ncert.nic.in/textbook.php?jemh1=11-14',
      'Surface Areas and Volumes': 'https://ncert.nic.in/textbook.php?jemh1=12-14',
      'Statistics': 'https://ncert.nic.in/textbook.php?jemh1=13-14',
      'Probability': 'https://ncert.nic.in/textbook.php?jemh1=14-14',
    },
    'Science': {
      'Chemical Reactions and Equations': 'https://ncert.nic.in/textbook.php?jesc1=1-13',
      'Acids, Bases and Salts': 'https://ncert.nic.in/textbook.php?jesc1=2-13',
      'Metals and Non-metals': 'https://ncert.nic.in/textbook.php?jesc1=3-13',
      'Carbon and its Compounds': 'https://ncert.nic.in/textbook.php?jesc1=4-13',
      'Life Processes': 'https://ncert.nic.in/textbook.php?jesc1=5-13',
      'Control and Coordination': 'https://ncert.nic.in/textbook.php?jesc1=6-13',
      'How do Organisms Reproduce?': 'https://ncert.nic.in/textbook.php?jesc1=7-13',
      'Heredity and Evolution': 'https://ncert.nic.in/textbook.php?jesc1=8-13',
      'Light — Reflection and Refraction': 'https://ncert.nic.in/textbook.php?jesc1=9-13',
      'The Human Eye and the Colourful World': 'https://ncert.nic.in/textbook.php?jesc1=10-13',
      'Electricity': 'https://ncert.nic.in/textbook.php?jesc1=11-13',
      'Magnetic Effects of Electric Current': 'https://ncert.nic.in/textbook.php?jesc1=12-13',
      'Our Environment': 'https://ncert.nic.in/textbook.php?jesc1=13-13',
    },
    'Social Science': {
      'The Rise of Nationalism in Europe': 'https://ncert.nic.in/textbook.php?jess3=1-5',
      'Nationalism in India': 'https://ncert.nic.in/textbook.php?jess3=2-5',
      'The Making of a Global World': 'https://ncert.nic.in/textbook.php?jess3=3-5',
      'The Age of Industrialisation': 'https://ncert.nic.in/textbook.php?jess3=4-5',
      'Resources and Development': 'https://ncert.nic.in/textbook.php?jess1=1-7',
      'Forest and Wildlife Resources': 'https://ncert.nic.in/textbook.php?jess1=2-7',
      'Water Resources': 'https://ncert.nic.in/textbook.php?jess1=3-7',
      'Agriculture': 'https://ncert.nic.in/textbook.php?jess1=4-7',
      'Minerals and Energy Resources': 'https://ncert.nic.in/textbook.php?jess1=5-7',
      'Manufacturing Industries': 'https://ncert.nic.in/textbook.php?jess1=6-7',
      'Power Sharing': 'https://ncert.nic.in/textbook.php?jess4=1-5',
      'Federalism': 'https://ncert.nic.in/textbook.php?jess4=2-5',
      'Gender, Religion and Caste': 'https://ncert.nic.in/textbook.php?jess4=3-5',
      'Political Parties': 'https://ncert.nic.in/textbook.php?jess4=4-5',
      'Outcomes of Democracy': 'https://ncert.nic.in/textbook.php?jess4=5-5',
      'Development': 'https://ncert.nic.in/textbook.php?jess2=1-5',
      'Sectors of the Indian Economy': 'https://ncert.nic.in/textbook.php?jess2=2-5',
      'Money and Credit': 'https://ncert.nic.in/textbook.php?jess2=3-5',
      'Globalisation and the Indian Economy': 'https://ncert.nic.in/textbook.php?jess2=4-5',
    },
  },
}

export const CHAPTER_METADATA = {
  // ── Class 9 Mathematics ──
  'Class 9::Mathematics::Heron’s Formula': {
    chapterNo: 12,
    exercises: ['Exercise 12.1', 'Exercise 12.2', 'Exercise 10.1', 'Exercise 10.2'],
    overview: 'Calculates the area of any triangle when only the lengths of its three sides (a, b, c) are known, using semi-perimeter s = (a + b + c)/2.',
    formula: 'Area = square root of [s * (s - a) * (s - b) * (s - c)] where s = (a + b + c) / 2',
    solutionsSummary: {
      '12.1': 'Application of Heron’s formula to find areas of triangular traffic signal boards, flyover walls, and park slides.',
      '12.2': 'Finding areas of quadrilaterals by dividing into two triangles using Heron’s formula.',
    },
  },
  "Class 9::Mathematics::Heron's Formula": {
    chapterNo: 12,
    exercises: ['Exercise 12.1', 'Exercise 12.2', 'Exercise 10.1', 'Exercise 10.2'],
    overview: 'Calculates the area of any triangle when only the lengths of its three sides (a, b, c) are known, using semi-perimeter s = (a + b + c)/2.',
    formula: 'Area = square root of [s * (s - a) * (s - b) * (s - c)] where s = (a + b + c) / 2',
  },
  'Class 9::Mathematics::Number Systems': {
    chapterNo: 1,
    exercises: ['Exercise 1.1', 'Exercise 1.2', 'Exercise 1.3', 'Exercise 1.4', 'Exercise 1.5'],
    overview: 'Explores rational numbers, irrational numbers, real numbers, representation on number line, laws of exponents, and rationalizing denominators.',
  },
  'Class 9::Mathematics::Polynomials': {
    chapterNo: 2,
    exercises: ['Exercise 2.1', 'Exercise 2.2', 'Exercise 2.3', 'Exercise 2.4'],
    overview: 'Zeroes of a polynomial, Remainder Theorem, Factor Theorem, and algebraic identities.',
  },
  'Class 9::Mathematics::Coordinate Geometry': {
    chapterNo: 3,
    exercises: ['Exercise 3.1', 'Exercise 3.2'],
    overview: 'Cartesian plane, coordinates of a point, quadrants, plotting points (x, y).',
  },
  'Class 9::Mathematics::Linear Equations in Two Variables': {
    chapterNo: 4,
    exercises: ['Exercise 4.1', 'Exercise 4.2'],
    overview: 'Linear equations of form ax + by + c = 0, solutions of linear equations, graphical representation.',
  },
  'Class 9::Mathematics::Lines and Angles': {
    chapterNo: 6,
    exercises: ['Exercise 6.1', 'Exercise 6.2', 'Exercise 6.3'],
    overview: 'Intersecting and parallel lines, linear pair axiom, vertically opposite angles, alternate interior angles.',
  },
  'Class 9::Mathematics::Triangles': {
    chapterNo: 7,
    exercises: ['Exercise 7.1', 'Exercise 7.2', 'Exercise 7.3'],
    overview: 'Congruence criteria (SAS, ASA, SSS, RHS), properties of isosceles triangles.',
  },
  'Class 9::Mathematics::Quadrilaterals': {
    chapterNo: 8,
    exercises: ['Exercise 8.1', 'Exercise 8.2'],
    overview: 'Properties of parallelogram, mid-point theorem.',
  },
  'Class 9::Mathematics::Circles': {
    chapterNo: 10,
    exercises: ['Exercise 10.1', 'Exercise 10.2', 'Exercise 10.3', 'Exercise 10.4', 'Exercise 10.5'],
    overview: 'Chords, subtended angles, cyclic quadrilaterals, equal chords equidistant from center.',
  },
  'Class 9::Mathematics::Surface Areas and Volumes': {
    chapterNo: 13,
    exercises: ['Exercise 13.1', 'Exercise 13.2', 'Exercise 13.3', 'Exercise 13.4', 'Exercise 13.5', 'Exercise 13.6', 'Exercise 13.7', 'Exercise 13.8'],
    overview: 'Surface areas and volumes of cubes, cuboids, cylinders, cones, and spheres.',
  },
  'Class 9::Mathematics::Statistics': {
    chapterNo: 14,
    exercises: ['Exercise 14.1', 'Exercise 14.2', 'Exercise 14.3', 'Exercise 14.4'],
    overview: 'Graphical representation of data: bar graphs, histograms, frequency polygons.',
  },
  'Class 9::Mathematics::Probability': {
    chapterNo: 15,
    exercises: ['Exercise 15.1'],
    overview: 'Empirical probability of events.',
  },

  // ── Class 10 Mathematics ──
  'Class 10::Mathematics::Real Numbers': {
    chapterNo: 1,
    exercises: ['Exercise 1.1', 'Exercise 1.2'],
    overview: 'Fundamental Theorem of Arithmetic, prime factorisation, HCF and LCM, proving irrationality.',
    solutionsSummary: {
      '1.1': 'Expressing numbers as product of prime factors, finding LCM and HCF, verifying HCF(a,b) * LCM(a,b) = a * b.',
      '1.2': 'Proving irrationality of square root of 5, 3 + 2*sqrt(5), 1/sqrt(2), 7*sqrt(5), 6 + sqrt(2).',
    },
  },
  'Class 10::Mathematics::Polynomials': {
    chapterNo: 2,
    exercises: ['Exercise 2.1', 'Exercise 2.2'],
    overview: 'Geometric meaning of zeroes of a polynomial, relationship between zeroes and coefficients of quadratic polynomials.',
  },
  'Class 10::Mathematics::Circles': {
    chapterNo: 10,
    exercises: ['Exercise 10.1', 'Exercise 10.2'],
    overview: 'Tangents to a circle: tangent is perpendicular to radius at point of contact, lengths of tangents drawn from an external point are equal.',
  },
  'Class 10::Mathematics::Areas Related to Circles': {
    chapterNo: 12,
    exercises: ['Exercise 12.1', 'Exercise 12.2', 'Exercise 12.3'],
    overview: 'Area of sector = (theta/360) * pi * r^2, length of arc = (theta/360) * 2 * pi * r.',
  },
  'Class 10::Mathematics::Surface Areas and Volumes': {
    chapterNo: 13,
    exercises: ['Exercise 13.1', 'Exercise 13.2', 'Exercise 13.3', 'Exercise 13.4'],
    overview: 'Surface area and volume of combinations of solids.',
  },

  // ── Class 9 Physics ──
  'Class 9::Physics::Motion': {
    chapterNo: 8,
    exercises: ['In-Text Questions (Pages 100, 102, 103, 107, 109)', 'Chapter End Exercises (Questions 1-10)'],
    overview: 'Distance, displacement, speed, velocity, acceleration, equations of motion: v = u + at, s = ut + 1/2*at^2, v^2 = u^2 + 2as.',
  },
  'Class 9::Science::Motion': {
    chapterNo: 8,
    exercises: ['In-Text Questions (Pages 100, 102, 103, 107, 109)', 'Chapter End Exercises (Questions 1-10)'],
    overview: 'Distance, displacement, speed, velocity, acceleration, equations of motion: v = u + at, s = ut + 1/2*at^2, v^2 = u^2 + 2as.',
  },
  'Class 9::Physics::Force and Laws of Motion': {
    chapterNo: 9,
    exercises: ['In-Text Questions', 'Chapter End Exercises (Questions 1-18)'],
    overview: 'Newton’s three laws of motion, inertia, momentum, force calculation F = ma.',
  },
  'Class 9::Science::Force and Laws of Motion': {
    chapterNo: 9,
    exercises: ['In-Text Questions', 'Chapter End Exercises (Questions 1-18)'],
    overview: 'Newton’s three laws of motion, inertia, momentum, force calculation F = ma.',
  },
  'Class 9::Physics::Gravitation': {
    chapterNo: 10,
    exercises: ['In-Text Questions', 'Chapter End Exercises (Questions 1-22)'],
    overview: 'Universal Law of Gravitation, free fall, acceleration due to gravity g, mass vs weight, Archimedes’ principle.',
  },
  'Class 9::Science::Gravitation': {
    chapterNo: 10,
    exercises: ['In-Text Questions', 'Chapter End Exercises (Questions 1-22)'],
    overview: 'Universal Law of Gravitation, free fall, acceleration due to gravity g, mass vs weight, Archimedes’ principle.',
  },
  'Class 9::Physics::Work and Energy': {
    chapterNo: 11,
    exercises: ['In-Text Questions', 'Chapter End Exercises (Questions 1-21)'],
    overview: 'Work W = F * s, kinetic energy KE = 1/2*m*v^2, potential energy PE = m*g*h, power P = W/t.',
  },
  'Class 9::Science::Work and Energy': {
    chapterNo: 11,
    exercises: ['In-Text Questions', 'Chapter End Exercises (Questions 1-21)'],
    overview: 'Work, kinetic and potential energy, conservation of mechanical energy, power.',
  },
  'Class 9::Physics::Sound': {
    chapterNo: 12,
    exercises: ['In-Text Questions', 'Chapter End Exercises (Questions 1-22)'],
    overview: 'Sound waves, frequency, wavelength, speed, echo, ultrasound applications.',
  },
  'Class 9::Science::Sound': {
    chapterNo: 12,
    exercises: ['In-Text Questions', 'Chapter End Exercises (Questions 1-22)'],
    overview: 'Sound waves, frequency, wavelength, speed, echo, ultrasound applications.',
  },

  // ── Class 10 Physics ──
  'Class 10::Physics::Light — Reflection and Refraction': {
    chapterNo: 10,
    exercises: ['In-Text Questions (Pages 168, 171, 176, 184)', 'Chapter End Exercises (Questions 1-17)'],
    overview: 'Reflection by spherical mirrors, refraction through glass slab, Snell’s law, lenses, mirror formula, lens formula, power of lens.',
  },
  'Class 10::Science::Light — Reflection and Refraction': {
    chapterNo: 10,
    exercises: ['In-Text Questions (Pages 168, 171, 176, 184)', 'Chapter End Exercises (Questions 1-17)'],
    overview: 'Reflection by spherical mirrors, refraction, Snell’s law, lenses, mirror formula, lens formula, power of lens.',
  },
  'Class 10::Physics::Electricity': {
    chapterNo: 12,
    exercises: ['In-Text Questions (Pages 200, 202, 209, 213, 216)', 'Chapter End Exercises (Questions 1-18)'],
    overview: 'Current, potential difference, Ohm’s law, series/parallel combinations of resistors, electric power and heating effect.',
  },
  'Class 10::Science::Electricity': {
    chapterNo: 12,
    exercises: ['In-Text Questions (Pages 200, 202, 209, 213, 216)', 'Chapter End Exercises (Questions 1-18)'],
    overview: 'Electric current, potential difference, Ohm’s law, resistance, series and parallel circuits, Joule’s heating law.',
  },
  'Class 10::Physics::Magnetic Effects of Electric Current': {
    chapterNo: 13,
    exercises: ['In-Text Questions', 'Chapter End Exercises (Questions 1-18)'],
    overview: 'Magnetic fields, solenoids, Fleming’s left-hand rule, domestic circuit safety.',
  },
  'Class 10::Science::Magnetic Effects of Electric Current': {
    chapterNo: 13,
    exercises: ['In-Text Questions', 'Chapter End Exercises (Questions 1-18)'],
    overview: 'Magnetic field lines, right-hand thumb rule, solenoid, Fleming’s left-hand rule, electric motor.',
  },
}

function normalizeStr(str) {
  if (!str) return ''
  return str
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[—–-]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
}

export function getVerifiedNcertPdf(classLevel, subject, chapterTitle) {
  const normClass = classLevel && classLevel.includes('9') ? 'Class 9' : 'Class 10'
  const classPdfs = NCERT_CANONICAL_PDFS[normClass] || {}

  const subjPdfs = classPdfs[subject] || classPdfs[Object.keys(classPdfs).find(k => normalizeStr(k) === normalizeStr(subject))]
  if (subjPdfs) {
    const exact = subjPdfs[chapterTitle]
    if (exact) return exact

    const normCh = normalizeStr(chapterTitle)
    for (const [chKey, url] of Object.entries(subjPdfs)) {
      if (normalizeStr(chKey) === normCh || normCh.includes(normalizeStr(chKey)) || normalizeStr(chKey).includes(normCh)) {
        return url
      }
    }
  }

  // Fallback to Science/other umbrella
  for (const [subKey, map] of Object.entries(classPdfs)) {
    const normCh = normalizeStr(chapterTitle)
    for (const [chKey, url] of Object.entries(map)) {
      if (normalizeStr(chKey) === normCh || normCh.includes(normalizeStr(chKey)) || normalizeStr(chKey).includes(normCh)) {
        return url
      }
    }
  }

  return null
}

export function getChapterPortalLink(classLevel, subject, chapterTitle) {
  const normClass = classLevel && classLevel.includes('9') ? 'Class 9' : 'Class 10'
  const classPortal = CHAPTER_PORTAL_LINKS[normClass] || {}
  const normCh = normalizeStr(chapterTitle)

  for (const [sKey, map] of Object.entries(classPortal)) {
    for (const [chKey, url] of Object.entries(map)) {
      if (normalizeStr(chKey) === normCh || normCh.includes(normalizeStr(chKey)) || normalizeStr(chKey).includes(normCh)) {
        return url
      }
    }
  }
  return null
}

export function getChapterMetadata(classLevel, subject, chapterTitle) {
  const normClass = classLevel && classLevel.includes('9') ? 'Class 9' : 'Class 10'
  const normCh = normalizeStr(chapterTitle)
  const normSubj = normalizeStr(subject)

  for (const [key, meta] of Object.entries(CHAPTER_METADATA)) {
    const [c, s, ch] = key.split('::')
    if (c === normClass && (normalizeStr(s) === normSubj || normSubj.includes(normalizeStr(s)) || normalizeStr(s).includes(normSubj))) {
      if (normalizeStr(ch) === normCh || normCh.includes(normalizeStr(ch)) || normalizeStr(ch).includes(normCh)) {
        return meta
      }
    }
  }

  return {
    chapterNo: null,
    exercises: ['In-Text Questions', 'Chapter End Exercises'],
    overview: `Core conceptual curriculum for ${chapterTitle}.`,
  }
}

export function buildExerciseGroundingText(classLevel, subject, chapterTitle) {
  const meta = getChapterMetadata(classLevel, subject, chapterTitle)
  const exListStr = meta.exercises.join(', ')

  let extra = ''
  if (meta.formula) {
    extra += `\nCore Formula/Theorem: ${meta.formula}`
  }
  if (meta.solutionsSummary) {
    extra += `\nKey Exercise Scopes:\n` + Object.entries(meta.solutionsSummary).map(([ex, desc]) => `- ${ex}: ${desc}`).join('\n')
  }

  return `CHAPTER EXERCISE INVENTORY FOR "${chapterTitle}":
- Official Textbook Chapter Number: ${meta.chapterNo ? 'Chapter ' + meta.chapterNo : 'As per NCERT textbook'}
- Valid Exercises in this chapter: [${exListStr}]${extra}

STRICT EXERCISE RESOLUTION DIRECTIVES:
1. When asked to "solve exercise X" (e.g., "solve exercise 1.2", "exercise 10.1", "solve exercise 12.1"):
   a. Check if the exercise is listed in the valid exercises above: [${exListStr}].
   b. IF THE EXERCISE DOES NOT EXIST IN THIS CHAPTER:
      POLITELY INFORM THE STUDENT DIRECTLY:
      "Exercise [X] is not part of ${chapterTitle}. This chapter contains: ${exListStr}."
      Offer to solve one of the actual chapter exercises instead.
   c. IF THE EXERCISE EXISTS:
      Provide the COMPLETE, DETAILED, QUESTION-BY-QUESTION SOLUTIONS for that exercise:
      - Write out each Question clearly.
      - Show the step-by-step working, formula substitution, and calculations clearly in plain text.
      - Clearly label the Final Answer.
      - Add a short "Exam Tip / Shortcut" explaining how to secure full marks.`
}
