// src/data/sqlCourse.js — STRIDON Code's first full skill course: SQL,
// basic to advanced. Every exercise is validated by actually RUNNING the
// student's query against a real embedded SQLite database (via sql.js) and
// comparing the resulting rows to a reference query's rows — not pattern-
// matching their text — so a correct-but-differently-written query still
// passes, and a wrong one is genuinely caught. See lib/sqlEngine.js.
//
// Schema is shared across the whole course and re-seeded fresh for every
// exercise run, so nothing a student does (including a bad UPDATE/DELETE
// exercise) can carry over and corrupt a later question.

export const SQL_SCHEMA_SQL = `
CREATE TABLE students (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  class TEXT NOT NULL,
  subject TEXT NOT NULL,
  marks INTEGER NOT NULL
);
CREATE TABLE teachers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  subject TEXT NOT NULL
);
INSERT INTO students (id, name, class, subject, marks) VALUES
  (1, 'Aanya',  '10A', 'Mathematics', 88),
  (2, 'Rohan',  '10A', 'Mathematics', 72),
  (3, 'Priya',  '10B', 'Science',     95),
  (4, 'Kabir',  '10B', 'Science',     58),
  (5, 'Meera',  '10A', 'English',     81),
  (6, 'Farhan', '10B', 'Mathematics', 64),
  (7, 'Diya',   '10A', 'Science',     90),
  (8, 'Zoya',   '10B', 'English',     77);
INSERT INTO teachers (id, name, subject) VALUES
  (1, 'Mr. Khanna', 'Mathematics'),
  (2, 'Ms. Rao',     'Science'),
  (3, 'Mrs. Iyer',   'English');
`.trim()

export const SQL_LESSONS = [
  {
    id: 'select-basics',
    title: 'SELECT Basics',
    level: 'Beginner',
    explain: 'Every SQL query to fetch data starts with SELECT — choose which columns you want, then FROM which table. `SELECT *` means "give me every column."',
    example: { label: 'Get every student, every column', query: 'SELECT * FROM students;' },
    exercises: [
      { id: 'ex1', prompt: 'Select just the `name` and `marks` columns for every student.', reference: 'SELECT name, marks FROM students;', hint: 'SELECT name, marks FROM students;' },
      { id: 'ex2', prompt: 'Select the `name` of every teacher.', reference: 'SELECT name FROM teachers;', hint: 'SELECT name FROM teachers;' },
    ],
  },
  {
    id: 'where',
    title: 'Filtering with WHERE',
    level: 'Beginner',
    explain: 'WHERE narrows down which rows you get back, based on a condition. Use `=` for exact match, `>`/`<` for numbers, and `AND`/`OR` to combine conditions.',
    example: { label: 'Students who scored above 80', query: 'SELECT name, marks FROM students WHERE marks > 80;' },
    exercises: [
      { id: 'ex1', prompt: 'Get the name and marks of every student in class "10B".', reference: "SELECT name, marks FROM students WHERE class = '10B';", hint: "SELECT name, marks FROM students WHERE class = '10B';" },
      { id: 'ex2', prompt: 'Get every student studying "Mathematics" who scored below 70.', reference: "SELECT * FROM students WHERE subject = 'Mathematics' AND marks < 70;", hint: "SELECT * FROM students WHERE subject = 'Mathematics' AND marks < 70;" },
    ],
  },
  {
    id: 'order-limit',
    title: 'ORDER BY & LIMIT',
    level: 'Beginner',
    explain: 'ORDER BY sorts your results — add DESC for highest-first. LIMIT caps how many rows come back, handy for "top N" questions.',
    example: { label: 'Top 3 highest scorers', query: 'SELECT name, marks FROM students ORDER BY marks DESC LIMIT 3;' },
    exercises: [
      { id: 'ex1', prompt: 'Get every student\'s name and marks, sorted from lowest to highest score.', reference: 'SELECT name, marks FROM students ORDER BY marks ASC;', hint: 'SELECT name, marks FROM students ORDER BY marks ASC;' },
      { id: 'ex2', prompt: 'Get the single student with the highest marks (just 1 row).', reference: 'SELECT name, marks FROM students ORDER BY marks DESC LIMIT 1;', hint: 'SELECT name, marks FROM students ORDER BY marks DESC LIMIT 1;' },
    ],
  },
  {
    id: 'aggregates',
    title: 'Aggregates & GROUP BY',
    level: 'Intermediate',
    explain: 'COUNT, AVG, SUM, MAX, MIN summarise data. GROUP BY buckets rows first (e.g. by subject) so the aggregate is computed per-group instead of over the whole table.',
    example: { label: 'Average marks per subject', query: 'SELECT subject, AVG(marks) AS avg_marks FROM students GROUP BY subject;' },
    exercises: [
      { id: 'ex1', prompt: 'Count how many students there are in each class (columns: class, count).', reference: 'SELECT class, COUNT(*) AS count FROM students GROUP BY class;', hint: 'SELECT class, COUNT(*) AS count FROM students GROUP BY class;' },
      { id: 'ex2', prompt: 'Get the highest marks scored in each subject (columns: subject, MAX(marks)).', reference: 'SELECT subject, MAX(marks) AS marks FROM students GROUP BY subject;', hint: 'SELECT subject, MAX(marks) AS marks FROM students GROUP BY subject;' },
    ],
  },
  {
    id: 'join',
    title: 'JOINing Tables',
    level: 'Intermediate',
    explain: 'A JOIN combines rows from two tables that share a link — here, `students.subject` matches `teachers.subject`, so we can look up each student\'s teacher.',
    example: { label: "Each student with their subject's teacher", query: 'SELECT students.name, teachers.name AS teacher\nFROM students\nJOIN teachers ON students.subject = teachers.subject;' },
    exercises: [
      { id: 'ex1', prompt: 'List every student\'s name alongside their teacher\'s name, for students who scored above 75.', reference: "SELECT students.name, teachers.name AS teacher FROM students JOIN teachers ON students.subject = teachers.subject WHERE students.marks > 75;", hint: 'SELECT students.name, teachers.name AS teacher FROM students JOIN teachers ON students.subject = teachers.subject WHERE students.marks > 75;' },
    ],
  },
  {
    id: 'having-subquery',
    title: 'HAVING & Subqueries',
    level: 'Advanced',
    explain: 'HAVING filters AFTER grouping (WHERE can\'t reference aggregates). A subquery is a SELECT nested inside another query — useful for "compare to the average" style questions.',
    example: { label: 'Subjects where the average score is above 75', query: 'SELECT subject, AVG(marks) AS avg_marks\nFROM students\nGROUP BY subject\nHAVING AVG(marks) > 75;' },
    exercises: [
      { id: 'ex1', prompt: 'Get every student who scored above the overall average marks (use a subquery for the average).', reference: 'SELECT name, marks FROM students WHERE marks > (SELECT AVG(marks) FROM students);', hint: 'SELECT name, marks FROM students WHERE marks > (SELECT AVG(marks) FROM students);' },
    ],
  },
]

export const SQL_XP_PER_LESSON = 25
