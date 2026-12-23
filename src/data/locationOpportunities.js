// src/data/locationOpportunities.js — Location-Aware Career Information
//
// The stream/career recommendation itself is never based on location — only
// this supplementary layer is. Coverage is intentionally limited to states
// with well-established, stable public exam/institute names rather than
// guessing at scheme names that change yearly; everything here is framed as
// a starting point to verify on the relevant official portal, not as final
// or exhaustive — the same honesty standard already used for salary ranges
// elsewhere in the app (see careerData.js's disclaimer).

export const STATE_INFO = {
  'Karnataka': {
    stateExam: 'KCET (Karnataka Common Entrance Test)',
    govtColleges: ['RV College of Engineering', 'BMS College of Engineering', 'UVCE Bangalore', 'Bangalore Medical College', 'National Law School of India University (NLSIU)'],
    scholarships: ['Karnataka Post-Matric Scholarship (SC/ST/OBC)', 'National Scholarship Portal (scholarships.gov.in)'],
  },
  'Maharashtra': {
    stateExam: 'MHT-CET (Maharashtra Common Entrance Test)',
    govtColleges: ['COEP Technological University, Pune', 'VJTI Mumbai', 'ICT Mumbai', 'Grant Government Medical College, Mumbai', 'Government Law College, Mumbai'],
    scholarships: ['Maharashtra Post-Matric Scholarship (EBC/SC/ST)', 'National Scholarship Portal (scholarships.gov.in)'],
  },
  'Tamil Nadu': {
    stateExam: 'TNEA counselling (12th-marks based, no separate state engineering entrance)',
    govtColleges: ['College of Engineering, Guindy (Anna University)', 'PSG College of Technology', 'Madras Medical College', 'Government Law College, Chennai'],
    scholarships: ['Tamil Nadu Chief Minister\'s Scholarship', 'National Scholarship Portal (scholarships.gov.in)'],
  },
  'Delhi': {
    stateExam: 'CUET (Common University Entrance Test) for Delhi University and most central universities',
    govtColleges: ['Delhi University colleges (SRCC, Hindu, St. Stephen\'s, Hansraj)', 'Maulana Azad Medical College', 'National Law University, Delhi', 'IIT Delhi (JEE)'],
    scholarships: ['Delhi Government Merit Scholarship', 'National Scholarship Portal (scholarships.gov.in)'],
  },
  'Uttar Pradesh': {
    stateExam: 'UPCET (for state-affiliated professional colleges; JEE/NEET for central institutes)',
    govtColleges: ['IIT BHU (Varanasi)', 'HBTU Kanpur', 'King George\'s Medical University (Lucknow)', 'Aligarh Muslim University'],
    scholarships: ['UP Post-Matric Scholarship', 'National Scholarship Portal (scholarships.gov.in)'],
  },
  'West Bengal': {
    stateExam: 'WBJEE (West Bengal Joint Entrance Examination)',
    govtColleges: ['Jadavpur University', 'IIEST Shibpur', 'Calcutta Medical College', 'Presidency University'],
    scholarships: ['West Bengal Student Credit Card / scholarship schemes', 'National Scholarship Portal (scholarships.gov.in)'],
  },
  'Telangana': {
    stateExam: 'TG EAPCET (Telangana Engineering, Agriculture & Medical Common Entrance Test)',
    govtColleges: ['Osmania University College of Engineering', 'JNTU Hyderabad', 'Gandhi Medical College', 'NALSAR University of Law'],
    scholarships: ['Telangana Post-Matric Scholarship', 'National Scholarship Portal (scholarships.gov.in)'],
  },
  'Andhra Pradesh': {
    stateExam: 'AP EAPCET (Andhra Pradesh Engineering, Agriculture & Medical Common Entrance Test)',
    govtColleges: ['JNTU Kakinada/Anantapur', 'Andhra Medical College', 'Sri Venkateswara University'],
    scholarships: ['AP Jagananna Vidya Deevena', 'National Scholarship Portal (scholarships.gov.in)'],
  },
  'Kerala': {
    stateExam: 'KEAM (Kerala Engineering Architecture Medical)',
    govtColleges: ['College of Engineering Trivandrum (CET)', 'Government Medical College, Thiruvananthapuram', 'NIT Calicut (JEE)'],
    scholarships: ['Kerala Post-Matric Scholarship', 'National Scholarship Portal (scholarships.gov.in)'],
  },
  'Rajasthan': {
    stateExam: 'JEE Main / NEET (most professional admissions); REAP for some state colleges',
    govtColleges: ['MNIT Jaipur', 'SMS Medical College, Jaipur', 'University of Rajasthan'],
    scholarships: ['Rajasthan Mukhyamantri Uchch Shiksha Scholarship', 'National Scholarship Portal (scholarships.gov.in)'],
  },
  'Gujarat': {
    stateExam: 'GUJCET (Gujarat Common Entrance Test)',
    govtColleges: ['L.D. College of Engineering', 'B.J. Medical College, Ahmedabad', 'Gujarat University'],
    scholarships: ['Gujarat Post-Matric Scholarship', 'National Scholarship Portal (scholarships.gov.in)'],
  },
  'Punjab': {
    stateExam: 'JEE Main / NEET (most professional admissions in Punjab)',
    govtColleges: ['Punjab Engineering College (PEC), Chandigarh', 'Government Medical College, Patiala', 'Panjab University'],
    scholarships: ['Punjab Post-Matric Scholarship', 'National Scholarship Portal (scholarships.gov.in)'],
  },
  'Bihar': {
    stateExam: 'BCECE (Bihar Combined Entrance Competitive Examination)',
    govtColleges: ['NIT Patna', 'Patna Medical College', 'IIT Patna (JEE)'],
    scholarships: ['Bihar Student Credit Card Scheme', 'National Scholarship Portal (scholarships.gov.in)'],
  },
  'Madhya Pradesh': {
    stateExam: 'JEE Main / NEET (MP PET was merged into these in recent years — verify current status)',
    govtColleges: ['MANIT Bhopal', 'Gandhi Medical College, Bhopal', 'IIT Indore (JEE)'],
    scholarships: ['MP Vidyarthi Protsahan Yojana', 'National Scholarship Portal (scholarships.gov.in)'],
  },
}

const DEFAULT_INFO = {
  stateExam: 'Most Indian states route professional admissions through JEE Main (engineering) and NEET (medical), plus state-specific counselling for state-quota seats.',
  govtColleges: ['Check your state\'s Directorate of Technical/Medical Education website for the current list of government colleges.'],
  scholarships: ['National Scholarship Portal (scholarships.gov.in) — covers most central and many state scholarship schemes in one place.'],
}

export function getLocationInfo(state) {
  return STATE_INFO[state] || DEFAULT_INFO
}

export const COVERED_STATES = Object.keys(STATE_INFO)
