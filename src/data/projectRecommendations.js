// src/data/projectRecommendations.js — Personalized Project Recommendations
// Keyed by the same career names as data/careerData.js's CAREERS object, so
// any screen that already resolves a career name (CareerOrientationModal,
// StreamExplanation's careers tab, the Career Twin) can look projects up
// directly with no extra mapping step. Fully local/no-API, matching the
// project's existing "no external API for explanations" philosophy.
//
// Each project has a `difficulty` tier and a `skills` list so a student can
// see not just "build a chatbot" but exactly what that would demand of them
// and whether it's a realistic next step or a stretch goal.

export const PROJECT_RECOMMENDATIONS = {
  'Engineering': [
    { name: 'Arduino-based home automation system', difficulty: 'Beginner', skills: ['Basic electronics', 'C/C++'], description: 'Control lights/fans via sensors and a microcontroller — the classic first hands-on build.' },
    { name: 'CAD model + 3D-printed mechanical part', difficulty: 'Intermediate', skills: ['CAD (Fusion 360/SolidWorks)', 'Spatial reasoning'], description: 'Design and fabricate a functional part (a bracket, gear, or enclosure) end to end.' },
    { name: 'Line-following or obstacle-avoiding robot', difficulty: 'Intermediate', skills: ['Sensors', 'Basic programming', 'Circuit design'], description: 'A self-contained robotics build that touches hardware, control logic, and debugging.' },
    { name: 'Structural load simulation in a free FEA tool', difficulty: 'Advanced', skills: ['Physics', 'Simulation software', 'Math'], description: 'Model stress/strain on a simple structure — a taste of real mechanical/civil engineering work.' },
  ],
  'Medicine': [
    { name: 'First-aid & health awareness campaign', difficulty: 'Beginner', skills: ['Communication', 'Basic health knowledge'], description: 'Run a school/community session on first aid or a common health issue — builds bedside communication early.' },
    { name: 'Health symptom tracker (spreadsheet or simple app)', difficulty: 'Intermediate', skills: ['Data organisation', 'Basic biology'], description: 'Build a structured log for tracking symptoms/vitals — practice the pattern-recognition doctors use daily.' },
    { name: 'Volunteer shadowing + case-study journal', difficulty: 'Intermediate', skills: ['Observation', 'Written reflection'], description: 'Shadow at a clinic (where permitted) and keep a structured journal connecting cases to what you\'re learning.' },
    { name: 'Public health data mini-analysis (e.g. WHO/NFHS open data)', difficulty: 'Advanced', skills: ['Statistics', 'Spreadsheet/Python basics'], description: 'Analyse a public health dataset to find a real trend — an early bridge into epidemiology/public health.' },
  ],
  'Data Science': [
    { name: 'Student performance predictor', difficulty: 'Beginner', skills: ['Python', 'Pandas', 'Basic ML'], description: 'Predict exam scores from study habits using a small dataset — the canonical first ML project.' },
    { name: 'Movie/book recommendation system', difficulty: 'Intermediate', skills: ['Python', 'Collaborative filtering', 'Pandas'], description: 'Build a "users who liked X also liked Y" engine — the core idea behind Netflix/Spotify recommendations.' },
    { name: 'Sentiment analysis on tweets/reviews', difficulty: 'Intermediate', skills: ['Python', 'NLP basics', 'scikit-learn'], description: 'Classify text as positive/negative — a compact, resume-ready NLP project.' },
    { name: 'Face-recognition attendance system', difficulty: 'Advanced', skills: ['Python', 'OpenCV', 'Computer vision'], description: 'Detect and recognise faces from a webcam to mark attendance — combines CV with a real practical use case.' },
    { name: 'Kaggle competition submission', difficulty: 'Advanced', skills: ['Python', 'Feature engineering', 'Model tuning'], description: 'Enter a beginner-friendly Kaggle competition end-to-end and submit a scored solution.' },
  ],
  'Research': [
    { name: 'Literature review on a topic you\'re curious about', difficulty: 'Beginner', skills: ['Reading comprehension', 'Note-taking'], description: 'Summarise 5–10 papers/articles on one question — the first real research skill: knowing what\'s already known.' },
    { name: 'Simple controlled experiment (school science fair style)', difficulty: 'Intermediate', skills: ['Experimental design', 'Data recording'], description: 'Form a hypothesis, run a controlled test, and record results properly — the scientific method in miniature.' },
    { name: 'Replicate a published result on a small scale', difficulty: 'Advanced', skills: ['Domain knowledge', 'Rigor', 'Patience'], description: 'Take a well-known simple study/experiment and try to reproduce its finding yourself.' },
  ],
  'Architecture': [
    { name: 'Floor plan redesign of your own home', difficulty: 'Beginner', skills: ['Sketching', 'Spatial thinking'], description: 'Redraw and improve your home\'s layout by hand or in a free tool — start thinking in plans, not just pictures.' },
    { name: 'Scale model of a small structure', difficulty: 'Intermediate', skills: ['Model-making', 'Measurement', 'Materials'], description: 'Build a physical scale model (cardboard/balsa) of a house or pavilion design.' },
    { name: 'SketchUp/Revit 3D building model', difficulty: 'Advanced', skills: ['CAD software', 'Design principles'], description: 'Design a small building digitally with real dimensions, materials, and basic structural sense.' },
  ],
  'Design': [
    { name: 'Rebrand a local shop or club (logo + palette)', difficulty: 'Beginner', skills: ['Visual design basics', 'Color theory'], description: 'Design a logo, color palette, and simple style guide for a real (small) client — instant portfolio piece.' },
    { name: 'App or website UI mockup (Figma)', difficulty: 'Intermediate', skills: ['Figma/Canva', 'UI principles'], description: 'Design a working mockup for an app idea — screens, flows, and a consistent visual system.' },
    { name: 'Full UX case study on an app you use daily', difficulty: 'Advanced', skills: ['User research', 'Wireframing', 'Prototyping'], description: 'Identify a real UX flaw in an app you use, redesign the flow, and document the reasoning like a professional case study.' },
  ],
  'Journalism': [
    { name: 'School/community newsletter or blog', difficulty: 'Beginner', skills: ['Writing', 'Basic editing'], description: 'Start and consistently publish a small newsletter — builds a writing habit and a real audience.' },
    { name: 'Investigative piece on a local issue', difficulty: 'Intermediate', skills: ['Interviewing', 'Fact-checking', 'Writing'], description: 'Research and interview 2–3 people on a real local issue, then write it up properly sourced.' },
    { name: 'Short-form video/podcast series', difficulty: 'Advanced', skills: ['Scripting', 'Editing', 'Public speaking'], description: 'Produce a multi-episode series on a beat you care about — journalism increasingly lives across formats.' },
  ],
  'Psychology': [
    { name: 'Mood/habit tracking self-study', difficulty: 'Beginner', skills: ['Observation', 'Data logging'], description: 'Track your own mood/sleep/habits for a month and look for patterns — an intro to behavioural data.' },
    { name: 'Informal survey on a behavioural question', difficulty: 'Intermediate', skills: ['Survey design', 'Basic statistics'], description: 'Design and run a short survey (e.g. on stress or screen time) among peers, then summarise the findings.' },
    { name: 'Case-study analysis of a documented psychological phenomenon', difficulty: 'Advanced', skills: ['Research reading', 'Critical analysis'], description: 'Pick a well-known study (e.g. on memory or bias) and write an analysis of its method and implications.' },
  ],
  'Fine Arts': [
    { name: 'Themed personal portfolio series (5–10 pieces)', difficulty: 'Beginner', skills: ['Your chosen medium', 'Consistency'], description: 'Create a small cohesive body of work around one theme — the foundation of every art portfolio.' },
    { name: 'Public/community mural or installation', difficulty: 'Intermediate', skills: ['Planning', 'Collaboration', 'Execution at scale'], description: 'Propose and execute a piece for a real public space (school wall, community centre).' },
    { name: 'Small solo or group exhibition', difficulty: 'Advanced', skills: ['Curation', 'Presentation', 'Self-promotion'], description: 'Organise an actual showing of your work — the professional-world skill of finishing and presenting.' },
  ],
  'Media': [
    { name: 'Short film or vertical video series', difficulty: 'Beginner', skills: ['Storyboarding', 'Basic editing'], description: 'Write, shoot, and edit a 2–3 minute short — the fastest way to learn the whole production pipeline.' },
    { name: 'Interview-based mini documentary', difficulty: 'Intermediate', skills: ['Interviewing', 'Editing', 'Storytelling'], description: 'Profile a person or local issue through 3–4 interviews cut into a short piece.' },
    { name: 'Social media content strategy for a real cause/club', difficulty: 'Advanced', skills: ['Content planning', 'Analytics', 'Design'], description: 'Run a real account for a month with a content calendar and measure what actually worked.' },
  ],
  'Finance': [
    { name: 'Paper-trading portfolio with a monthly journal', difficulty: 'Beginner', skills: ['Basic finance', 'Discipline'], description: 'Track a simulated ₹1L portfolio for a semester and journal every decision and its outcome.' },
    { name: 'Personal/family budget model in Excel/Sheets', difficulty: 'Intermediate', skills: ['Spreadsheets', 'Budgeting logic'], description: 'Build a real, working budget tracker with categories, trends, and projections.' },
    { name: 'Company valuation mini-project', difficulty: 'Advanced', skills: ['Financial statements', 'Ratio analysis'], description: 'Pick a public company and estimate its rough valuation using its published annual report.' },
  ],
  'CA': [
    { name: 'Track and categorise a small business\'s expenses', difficulty: 'Beginner', skills: ['Basic accounting', 'Organisation'], description: 'Help a family business or club organise its expense records into simple categorised books.' },
    { name: 'Mock ledger + trial balance exercise', difficulty: 'Intermediate', skills: ['Double-entry bookkeeping'], description: 'Build a full mock set of books for a fictional small business, ledger through to trial balance.' },
    { name: 'GST/tax basics case study', difficulty: 'Advanced', skills: ['Tax fundamentals', 'Attention to detail'], description: 'Work through how GST would apply to a small business\'s real transactions, start to finish.' },
  ],
  'MBA': [
    { name: 'Business plan for an idea you actually have', difficulty: 'Beginner', skills: ['Structured thinking', 'Basic market sense'], description: 'Write a one-page business plan: problem, customer, revenue model, competition.' },
    { name: 'Competitor/market analysis of a real product category', difficulty: 'Intermediate', skills: ['Research', 'Frameworks (SWOT/Porter\'s)'], description: 'Pick a category (e.g. ride-hailing) and produce a structured comparison of the players.' },
    { name: 'Case competition submission', difficulty: 'Advanced', skills: ['Analysis', 'Presentation', 'Teamwork'], description: 'Enter a school/national-level case competition — the closest thing to real consulting work at this stage.' },
  ],
  'Banking': [
    { name: 'Compare 5 bank savings/loan products', difficulty: 'Beginner', skills: ['Research', 'Basic finance'], description: 'Build a comparison table of interest rates, fees, and terms across real banks.' },
    { name: 'Simple loan/EMI calculator', difficulty: 'Intermediate', skills: ['Spreadsheets', 'Compound interest math'], description: 'Build a working calculator that computes EMI schedules for different loan terms.' },
    { name: 'Mock credit-risk assessment', difficulty: 'Advanced', skills: ['Financial analysis', 'Judgment'], description: 'Given a fictional applicant\'s financials, write up a structured lend/don\'t-lend recommendation.' },
  ],
  'Entrepreneurship': [
    { name: 'Sell something small, end to end', difficulty: 'Beginner', skills: ['Sales', 'Basic operations'], description: 'Actually sell a real product/service (even something tiny) — nothing teaches business like a real transaction.' },
    { name: 'Landing page + waitlist for an idea', difficulty: 'Intermediate', skills: ['No-code tools', 'Basic marketing'], description: 'Validate demand for a business idea with a simple landing page before building anything.' },
    { name: 'Run a 4-week micro-business experiment', difficulty: 'Advanced', skills: ['Execution', 'Iteration', 'Resilience'], description: 'Launch, run, and shut down (or scale) a tiny real venture, then write up what you learned.' },
  ],
  'Civil Services': [
    { name: 'Current affairs digest (weekly)', difficulty: 'Beginner', skills: ['Reading discipline', 'Summarising'], description: 'Maintain a weekly one-page summary of major national/international events — the UPSC habit that compounds.' },
    { name: 'Policy analysis of a real government scheme', difficulty: 'Intermediate', skills: ['Research', 'Structured writing'], description: 'Pick one scheme (e.g. a welfare programme) and write up its goals, implementation, and gaps.' },
    { name: 'Mock answer-writing practice (UPSC Mains style)', difficulty: 'Advanced', skills: ['Structured writing', 'Time management'], description: 'Practice timed, structured answers on GS topics — the actual exam skill, started early.' },
  ],
  'Law': [
    { name: 'Debate club participation on real legal/ethical issues', difficulty: 'Beginner', skills: ['Argumentation', 'Public speaking'], description: 'Regularly argue both sides of real issues — builds the core advocacy skill early.' },
    { name: 'Case brief of a landmark judgment', difficulty: 'Intermediate', skills: ['Legal reading', 'Summarising'], description: 'Read and summarise a real landmark case: facts, arguments, and ruling, in your own words.' },
    { name: 'Moot court participation', difficulty: 'Advanced', skills: ['Legal research', 'Oral advocacy'], description: 'Take part in (or organise) a school moot court on a simulated legal problem.' },
  ],
  'Teaching': [
    { name: 'Peer-tutor a junior in your strongest subject', difficulty: 'Beginner', skills: ['Explaining clearly', 'Patience'], description: 'Regularly teach a younger student — the fastest way to test if teaching is genuinely for you.' },
    { name: 'Build a mini lesson plan + worksheet', difficulty: 'Intermediate', skills: ['Curriculum thinking', 'Content design'], description: 'Design a real 30-minute lesson with objectives, explanation, and practice questions.' },
    { name: 'Run a free short course/workshop for peers', difficulty: 'Advanced', skills: ['Public speaking', 'Content design', 'Classroom management'], description: 'Teach a multi-session mini-course on something you know well.' },
  ],
  'Diplomacy': [
    { name: 'Model UN (MUN) participation', difficulty: 'Beginner', skills: ['Public speaking', 'Negotiation'], description: 'Represent a country on a real global issue in a MUN conference — the standard entry point.' },
    { name: 'Comparative country-policy brief', difficulty: 'Intermediate', skills: ['Research', 'Structured writing'], description: 'Compare how two countries approach the same issue (e.g. climate policy) and write a brief.' },
    { name: 'Simulated bilateral negotiation exercise', difficulty: 'Advanced', skills: ['Negotiation', 'International affairs knowledge'], description: 'Run or join a simulated negotiation between two "countries" over a real-world-style dispute.' },
  ],
}

/** Default fallback projects when a career has no curated list yet. */
export const GENERIC_PROJECTS_BY_STREAM = {
  stem: [
    { name: 'Small automation script for a daily task', difficulty: 'Beginner', skills: ['Basic programming'], description: 'Automate something repetitive in your own life — a genuinely useful first build.' },
    { name: 'Data visualisation of a topic you care about', difficulty: 'Intermediate', skills: ['Spreadsheets/Python', 'Charting'], description: 'Turn a public dataset into a clear, well-labelled set of charts.' },
  ],
  commerce: [
    { name: 'Personal expense tracker + monthly review', difficulty: 'Beginner', skills: ['Spreadsheets', 'Budgeting'], description: 'Track your own spending for two months and summarise the patterns.' },
    { name: 'Mini market-research survey', difficulty: 'Intermediate', skills: ['Survey design', 'Basic analysis'], description: 'Survey peers on a buying decision and summarise what actually drives it.' },
  ],
  arts: [
    { name: 'Themed creative portfolio (5 pieces)', difficulty: 'Beginner', skills: ['Your chosen medium'], description: 'Build a small, cohesive body of creative work around one idea.' },
    { name: 'Short written or visual series on a topic you care about', difficulty: 'Intermediate', skills: ['Storytelling', 'Consistency'], description: 'Publish a multi-part series (blog, comic, video) and see it through to completion.' },
  ],
  humanities: [
    { name: 'Community issue write-up + interviews', difficulty: 'Beginner', skills: ['Interviewing', 'Writing'], description: 'Research a real local issue by talking to 2–3 people affected by it.' },
    { name: 'Comparative essay on a social/historical question', difficulty: 'Intermediate', skills: ['Research', 'Structured argument'], description: 'Write a well-sourced essay comparing two perspectives on a real question.' },
  ],
}

/** Look up projects for a career name, falling back to stream-generic ones. */
export function getProjectsForCareer(careerName, streamKey = 'stem') {
  return PROJECT_RECOMMENDATIONS[careerName] || GENERIC_PROJECTS_BY_STREAM[streamKey] || GENERIC_PROJECTS_BY_STREAM.stem
}
