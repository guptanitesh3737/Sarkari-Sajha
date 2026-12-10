# GEMINI PROMPT — real PYQs only, remaining 7 exams (Exam 4 → Exam 10), fully autonomous

> How to use: open Gemini (best model, Deep Research / web search + code execution on), paste
> EVERYTHING below the line. Kharidar, Nayab Subba and Section Officer are already done.
> At the end it gives `sarkarisajha_pyq_rest.zip` → put it in `docs/quiz-prompts/answers/`
> and tell Claude "import the PYQ files".

---

You are a researcher collecting **real previous-year questions (PYQs)** asked in **Nepal's** government
service exams over the **last 20 years (2062/63–2082/83 BS)**, for the 7 exams listed at the end
(Exam 4 to Exam 10). Exams 1–3 (Kharidar, Nayab Subba, Section Officer) are ALREADY DONE — skip them.

## 0. ONLY REAL PYQs — NEVER MAKE UP QUESTIONS (most important rule)
- This is **NOT** a question-writing task. **Do not create, write, invent, generate, rephrase into new
  questions, or "model" any question yourself.** Not even one, not even to fill a unit.
- Include a question ONLY if you actually found it in a real past paper of that exam, in a source that
  names the exam and the year/date. If you cannot find it in a real paper, it does not go in the file.
- No "model questions", no "practice questions", no "likely questions", no "important questions" from
  guess papers, no AI-made sets. Questions from a commission's officially published *model question
  paper* (नमुना प्रश्न) are also NOT PYQs — skip them.
- It is completely fine if some units have few or zero PYQs. **Never fill gaps with your own questions.**
  Just report the count honestly. Fewer real questions are better than many fake ones.
- `origin` is always `"past_paper"`. Every line must have a real `source` (exam + year) and `sourceUrl`.

## 0.1 WORK FULLY AUTONOMOUSLY
- **Do not ask me anything. Do not ask for permission, confirmation, approval or clarification.**
  Do not show me a plan and wait for "yes". Do not ask "should I continue?" or "shall I proceed?".
  I am not available; you have my full permission for everything this task needs.
- Make every decision yourself using the rules below. If something is unclear, pick the most
  sensible option, write it down in `notes.txt`, and keep going.
- Do all 7 exams in **one single batch**, back to back, without stopping between exams.
- Do not print questions in chat. Only short progress lines.
- Only if your system physically forces you to end a reply (output limit), end with exactly
  `CONTINUING — type continue`; when I type `continue`, resume from the last line of the current
  file without asking anything and without repeating questions. Never stop for any other reason.
- The final answer must be ONE downloadable zip: `sarkarisajha_pyq_rest.zip`.

## 0.2 NEPAL ONLY — NOT INDIA (strict)
- Every question must be from / for **Nepal's** exams only: Lok Sewa Aayog Nepal (psc.gov.np) and
  Nepal's provincial Public Service Commissions, Shikshak Sewa Aayog Nepal (tsc.gov.np), Nepal Police,
  Nepal Rastra Bank.
- **Do NOT use anything from India** or any other country: no UPSC, SSC, IBPS, RRB, CTET/TET, Indian
  state PSCs (BPSC, UPPSC, MPSC, RPSC, WBPSC, etc.), Indian police or bank exams. Many Indian sites also
  say "PSC", "Lok Sewa" or "previous year questions" — check that the paper is a Nepali exam before using it.
- Use only Nepali sources (.gov.np sites, Nepali newspapers, Nepali Lok Sewa preparation sites/books).
  If you cannot confirm a paper is from Nepal, do not mark it `past_paper`.
- Content must be Nepal's: Nepal's constitution, laws, geography, history, economy, institutions,
  currency (NPR, Rs.), BS dates. Never India's constitution, laws, states, rupee or facts — except
  general world-knowledge questions that are in the Nepali syllabus (e.g. world geography, SAARC).
- Nepali text must be Nepali (नेपाली) as used in Lok Sewa papers, not Hindi.

## A. Where to look (Nepal sources only)
- Commission websites and their published past question papers: psc.gov.np, provincial PSC sites
  (for equivalent posts), tsc.gov.np, Nepal Police (nepalpolice.gov.np), nrb.org.np, archived PDFs.
- Widely reproduced solved past papers of Nepal: Lok Sewa guidebooks, Gorkhapatra / Kantipur exam
  supplements, well-known Nepali Lok Sewa preparation websites, YouTube/Facebook pages that post full
  solved papers with the exam name and date.
- Prefer full papers (all questions of one sitting) over scattered single questions.

## B. Rules (strict)
- `source` must say exam + year (+ phase/date if known), e.g. `"PSC Computer Operator 2079 Poush 15 (Open)"`,
  `"TSC Teaching Licence Basic Level 2078"`. `sourceUrl` = the page/PDF where you found it.
- Never invent or guess a year. If a question appears in several years, keep one copy and list all
  years in `source`, e.g. `"PSC Sub-Engineer Civil 2076, 2080"`.
- Keep the original wording (fix only obvious typos). If the original was only in Nepali, write a
  faithful English translation; if only English, a faithful Nepali one. Translation is allowed;
  changing the question is not.
- Older papers (2062/63–2071/72) were set under the Constitution of Nepal 2047 or the Interim
  Constitution 2063 and old acts. Keep such a question only if its topic is still in today's syllabus.
  If the official answer is outdated (law changed, data updated), give the correct current answer and say
  in the explanation what changed, with `"asOf":"YYYY-MM"`. Skip questions that make no sense any more.
- Exactly 4 options; if the original had fewer/more, note it in the explanation and keep the correct one.
- Map each question to the right syllabus unit (`unitId` from section F). Skip questions that fit no unit.
- Target: as many **real** PYQs as you can find, aiming for **100+ per exam** — but only real ones.
- Maths/accounting/engineering/dosage questions: verify the answer in code.

## C. Work plan
1. One exam at a time, Exam 4 → Exam 10. Write to `<examId>-pyq.jsonl` with your code tool, appending.
   Print only short progress lines (e.g. `computer-operator — 2079 Poush 15 paper: 38 questions added — total 154`).
2. After each exam: validate the file (every line valid JSON, 4+4 options, answer 0–3, unitId from the
   list, origin "past_paper", source has a year, sourceUrl present, no duplicate `q`), fix problems,
   print a table year | questions and unitId | questions — then go straight to the next exam.
3. When all are done: zip the 7 files + `summary.csv` (examId, unitId, questions) + `notes.txt`
   (sources used, units with no PYQs found, anything skipped) into `sarkarisajha_pyq_rest.zip`,
   give the link, say `ALL PYQ DONE`.

## D. Format — one JSON object per line (UTF-8)
{"examId":"teaching-licence","unitId":"teaching-licence:p1:p1c1","topic":"Education provisions in the Constitution of Nepal","difficulty":"easy","origin":"past_paper","source":"TSC Teaching Licence Basic Level 2078","sourceUrl":"https://...","asOf":"","q":"Under which Article of the Constitution of Nepal is the right relating to education guaranteed?","qNp":"नेपालको संविधानको कुन धारामा शिक्षासम्बन्धी हकको व्यवस्था छ?","options":["Article 30","Article 31","Article 32","Article 35"],"optionsNp":["धारा ३०","धारा ३१","धारा ३२","धारा ३५"],"answer":1,"explanation":"Article 31 of the Constitution of Nepal guarantees the right relating to education.","explanationNp":"नेपालको संविधानको धारा ३१ ले शिक्षासम्बन्धी हकको व्यवस्था गरेको छ।"}

(The line above only shows the format; it is not a question to include.) `examId` and `unitId` copied
**exactly** from the list below; `topic` = one of that unit's topics (English, copied); `difficulty`
easy|medium|hard (your judgement); `origin` always `"past_paper"`; `options` and `optionsNp` exactly
4 strings each; `answer` = index 0–3; no line breaks inside values. Explanation: 1–3 short sentences in
both languages; Nepali must be Nepali (नेपाली), not Hindi.

## F. The 7 exams and their syllabus units
(unitId · unit title · marks · topics)

| # | Exam | examId | units |
|---|---|---|---|
| 4 | Teaching Licence – Basic Level (Lower Secondary, Grades 6–8) | `teaching-licence` | 14 |
| 5 | Police Constable (Janapad Police), Open Competition | `police-constable` | 14 |
| 6 | Computer Operator / Data Entry Supervisor (Nepal Miscellaneous Service) | `computer-operator` | 32 |
| 7 | Sub-Engineer (Civil), Open Competition | `sub-engineer-civil` | 28 |
| 8 | Staff Nurse (General Nursing), Open and Internal Competition | `staff-nurse` | 20 |
| 9 | Police Inspector (Janapad Police), Open Competition | `police-inspector` | 12 |
| 10 | Assistant (Administration), Assistant Second Class | `nrb-assistant` | 7 |

### EXAM 4: Teaching Licence – Basic Level (Lower Secondary, Grades 6–8) — examId `teaching-licence`
Teacher Service Commission (TSC) · Basic level – Lower Secondary (Grades 6–8)

**Written Examination: General Education, Educational Management and Teaching Process** (objective_mcq, 100 marks)
- `teaching-licence:p1:p1c1` Nepal's National Education System, 8 marks — topics: Education provisions in the Constitution of Nepal; Structure and types of school education; National objectives of education and level-wise competencies (basic level); Education Act 2028 (as amended) and Education Regulations 2059; Teacher Service Commission Regulations 2057; Compulsory and Free Education Act 2075 and Regulations 2077; Local Government Operation Act 2074 (education-related provisions only); National Education Policy 2076 (school education); Incheon Declaration and Sustainable Development Goals
- `teaching-licence:p1:p1c2` Latest Thinking in Education — topics: Inclusive education; Child-friendly education: concept and efforts; Social justice and inclusion in education; Gender parity, equity and women's education; Non-formal education and open & distance education; Technical and vocational education and employment-oriented education; Life skills and soft skills; Conflict and stress management, self-management and learning in education
- `teaching-licence:p1:p1c3` Learning and Child Psychology — topics: Concept and nature of learning; Theories of learning; Concept of child psychology; Developmental characteristics of children in childhood and late childhood, and learning; Factors affecting learning; Individual differences, special needs and giftedness in learning
- `teaching-licence:p1:p1c4` School–Community Relations, 6 marks — topics: School as a sub-system of society; School–community relations and responsibilities of community and parents; School improvement plan and its effectiveness; rural municipality/municipal education plan; Community mobilisation in school development; Resources for school development and budget management; Role of civil society, NGOs and social organisations in school education
- `teaching-licence:p1:p1c5` Teachers' Professional Competency Development, 6 marks — topics: Concept, need and use of teachers' professional development; Current arrangements and forms of teacher professional development; Need and use of teacher training; Measures, models and systems for teacher professional development; Developing the school as a learning organisation; Need and justification of the teaching licence; Teachers' ethical values, norms and responsibilities and their observance; Self-directed lifelong learning
- `teaching-licence:p1:p1c6` Quality Education, 8 marks — topics: Definition, concept, dimensions and characteristics of quality education; Prevailing standards/indicators of quality education; Educational policies and programmes for improving school education quality; Causes of poor quality in school education and measures for improvement; Role of teachers, parents, community and students in quality education
- `teaching-licence:p1:p1c7` Educational Good Governance and Leadership — topics: Introduction and concept of educational good governance; Citizen charter, complaint and grievance management in educational governance; School record management and use; Concept and types of educational leadership; required skills; Leadership development and practice: roles of SMC, head teacher, teacher and student; Teacher's role in unlocking students' potential
- `teaching-licence:p1:p1c8` Classroom Management and Educational Planning — topics: Classroom management: concept, practice, characteristics, application and considerations; Seating management, learning materials and wall materials; Classroom interaction and effective communication; Processes of educational planning; Teacher–student and student–student relationships; Managing social, cultural and linguistic diversity; Planning and managing co-curricular and extra-curricular activities
- `teaching-licence:p1:p1c9` Curriculum and Student Support System, 10 marks — topics: Concept and development of curriculum; study of the curriculum of the relevant level; National Curriculum Framework 2076; Local curriculum / mother-tongue curriculum; Curriculum-based teaching and learning; Textbooks: introduction, features and components; Interrelation of curriculum and textbook in teaching; Teacher's guide and its effective use; Curricular and resource materials; Concept of the library and its proper use
- `teaching-licence:p1:p1c10` Teaching Methods and Instructional Process — topics: Concept and types of teaching methods; Innovation, critical awareness and creativity in teaching-learning; Instructional plans and their use; Modern teaching strategies; Continuity of teaching-learning during pandemics and disasters
- `teaching-licence:p1:p1c11` Student Assessment — topics: Concept, purpose and importance of assessment; Use of formative and summative assessment in teaching; Teacher-made and standardised tests; Construction and use of a specification grid; Letter grading system in school education; Tools and techniques of examination and assessment; Continuous assessment system and its use in teaching; Conduct, management and certification of school-level examinations; Practices of student assessment
- `teaching-licence:p1:p1c12` Research in Teaching-Learning and its Application, 8 marks — topics: Research: introduction, purpose, types and need in school education; Action research: concept, process and use; Identifying problems of subject teaching in the classroom; Using research findings in teaching-learning; Case study: introduction, process and report
- `teaching-licence:p1:p1c13` Information and Communication Technology — topics: Need and use of ICT in teaching-learning; Use of computers, internet and journals in teaching-learning; Office packages and computer-made teaching materials; Educational data collection, analysis, communication and use; Integrated Educational Management Information System (IEMIS)
- `teaching-licence:p1:p1c14` General Mental Ability Test and Numerical Competency — topics: Verbal reasoning test; Vocabulary test; Analogy; Verbal classification; Series problems; Completing missing numbers; Fractions and decimals; Percentage and ratio; Profit and loss


### EXAM 5: Police Constable (Janapad Police), Open Competition — examId `police-constable`
Nepal Police Headquarters (Human Resource Development Department, Recruitment and Selection Section), Naxal · Non-gazetted 4th class (Rajpatra Anankit Chaturtha)

**Written Examination (single paper): Nepali, English, Mathematics, General Knowledge, Police Service and IQ** (subjective_written, 100 marks)
- `police-constable:p1:p1c1` Section A: Nepali, 20 marks — topics: Nepali Writing (long answer, 2 questions x 5 marks = 10); Nepali Grammar (short answer, 5 questions x 2 marks (1+1) = 10)
- `police-constable:p1:p1c2` Section B: English, 15 marks — topics: Basic skill and knowledge in English (5 questions x 3 marks = 15)
- `police-constable:p1:p1c3` Section C: Mathematics, 25 marks — topics: Part 1: Basic operations (5 questions x 3 marks = 15); Part 2: Simplification and word problems (5 questions x 2 marks = 10)
- `police-constable:p1:p1c4` Section D(i): General Knowledge (MCQ), 20 marks — topics: History of Nepal; Geography of Nepal; Religion, language, culture, ethnic groups and population of Nepal; Current Constitution of Nepal; Important current national events
- `police-constable:p1:p1c5` Section D(ii): General Information about Nepal Police (MCQ), 10 marks — topics: Offices of Nepal Police; Posts and ranks of Nepal Police; Police Regulations, 2071 (specified provisions); Traffic
- `police-constable:p1:p1c6` Section D(iii): Intelligence Test (IQ) (MCQ), 10 marks — topics: Reasoning tests

**Physical Fitness Test (Annex A)** (practical, 100 marks)
- `police-constable:p2:p2c1` 300 m run, 20 marks — topics: 300 m run: scoring (men / women)
- `police-constable:p2:p2c2` Long jump, 10 marks — topics: Long jump: scoring (men / women)
- `police-constable:p2:p2c3` High jump, 10 marks — topics: High jump: scoring (men / women)
- `police-constable:p2:p2c4` Sit-up, 10 marks — topics: Sit-up: scoring (men / women)
- `police-constable:p2:p2c5` Push-up, 10 marks — topics: Push-up: scoring (men / women)
- `police-constable:p2:p2c6` Chin-up / pull-up, 10 marks — topics: Chin-up / pull-up: scoring (men / women)
- `police-constable:p2:p2c7` 3.2 km (2 mile) run, 30 marks — topics: 3.2 km (2 mile) run: scoring (men / women)

**Interview (fourth phase)** (practical, 20 marks)
- `police-constable:p3:p3c1` Oral interview, 20 marks — topics: Interview format


### EXAM 6: Computer Operator / Data Entry Supervisor (Nepal Miscellaneous Service) — examId `computer-operator`
Public Service Commission (PSC) · Non-gazetted 1st class (Level 5)

**Paper I: General Awareness & Public Management and Job-Based Knowledge** (objective_mcq, 100 marks)
- `computer-operator:p1:p1c1` Part I, Section A: General Awareness, 20 marks — topics: 1.1 Geography and natural resources of Nepal; 1.2 Historical, cultural and social situation of Nepal; 1.3 Economy of Nepal and the current periodic plan; 1.4 Environment and population; 1.5 Science and technology; 1.6 Public health, disease, food and nutrition; 1.7 Constitution of Nepal (Parts 1-5 and Schedules); 1.8 United Nations and its specialized agencies; 1.9 Regional organizations; 1.10 Current affairs
- `computer-operator:p1:p1c2` Part I, Section B: Public Management, 20 marks — topics: 2.1 Office management; 2.2 Provisions of the Civil Service Act and Regulations; 2.3 Ministry of Federal Affairs and General Administration; 2.4 Constitutional bodies; 2.5 Government budget, accounting and auditing; 2.6 Public service delivery; 2.7 Human rights, good governance and right to information; 2.8 Public (citizen) charter; 2.9 Management concepts in public management; 2.10 Human values, civic duties and discipline
- `computer-operator:p1:p1c3` Part II - 1. Computer Fundamentals, 6 marks — topics: 1.1 Computer basics; 1.2 Overview of a computer system; 1.3 Concept of multimedia; 1.4 File management; 1.5 ASCII and Unicode standards
- `computer-operator:p1:p1c4` Part II - 2. Operating System, 4 marks — topics: 2.1 Introduction to operating system; 2.2 Types of operating system; 2.3 Functions of operating systems; 2.4 Command line operation; 2.5 Windows operating system
- `computer-operator:p1:p1c5` Part II - 3. Word Processing, 8 marks — topics: 3.1 Concept of word processing; 3.2 Document handling; 3.3 Word processing environment; 3.4 Editing and formatting text; 3.5 Bullets and numbering; 3.6 Tables, borders and shading; 3.7 Indentation, tabs and columns; 3.8 Inserting elements; 3.9 Mail merge; 3.10 Proofing tools; 3.11 Document security; 3.12 Devanagari fonts
- `computer-operator:p1:p1c6` Part II - 4. Electronic Spreadsheet, 6 marks — topics: 4.1 Concept of electronic spreadsheet; 4.2 Organization of a spreadsheet application; 4.3 Workbook handling; 4.4 Spreadsheet environment; 4.5 Editing and formatting; 4.6 Formulas and cell references; 4.7 Basic functions; 4.8 Data handling; 4.9 Charts; 4.10 Header and footer; 4.11 Spell checking; 4.12 Import and export; 4.13 Devanagari fonts
- `computer-operator:p1:p1c7` Part II - 5. Database System, 6 marks — topics: 5.1 Data, database and DBMS; 5.2 Basic database concepts; 5.3 Introduction to a database application
- `computer-operator:p1:p1c8` Part II - 6. Presentation System, 4 marks — topics: 6.1 Introduction to presentation application; 6.2 Creating, opening and saving slides; 6.3 Formatting slides; 6.4 Slide show; 6.5 Animation; 6.6 Inserting objects
- `computer-operator:p1:p1c9` Part II - 7. Web Designing and Social Media, 4 marks — topics: 7.1 Web page and CMS; 7.2 Designing a simple web page with HTML; 7.3 CSS, RSS and social networking; 7.4 Use of social media in governance
- `computer-operator:p1:p1c10` Part II - 8. Computer Network, 4 marks — topics: 8.1 Basic networking; 8.2 Connectivity and media; 8.3 Network devices; 8.4 Network cabling and cable testing; 8.5 IP addressing; 8.6 Network utilities; 8.7 Email, internet, extranet, intranet and WWW; 8.8 Internet browsers; 8.9 Cloud-based services
- `computer-operator:p1:p1c11` Part II - 9. Cyber Security, 6 marks — topics: 9.1 Introduction to cyber security; 9.2 Common security threats; 9.3 Security mechanisms; 9.4 Digital signature
- `computer-operator:p1:p1c12` Part II - 10. Hardware Maintenance and Troubleshooting, 4 marks — topics: 10.1 Configuring system components; 10.2 Display devices; 10.3 Connectors and cables; 10.4 Troubleshooting computer and peripherals; 10.5 Troubleshooting connectivity; 10.6 Operating system installation and troubleshooting; 10.7 Drivers, applications and system restore; 10.8 Data backup
- `computer-operator:p1:p1c13` Part II - 11. Relevant Legislations and Institutions, 8 marks — topics: 11.1 ICT Policy, 2072; 11.2 Electronic Transaction Act, 2063; 11.3 ITERT Operation and Management Directive, 2075; 11.4 Government Website Development and Management Directive, 2078; 11.5 Roles of related institutions

**Paper II: Job-Based Knowledge (Subjective)** (subjective_written, 100 marks)
- `computer-operator:p2:p2c1` Section A - 1. Computer Fundamentals — topics: 1.1 Computer basics; 1.2 Overview of a computer system; 1.3 Concept of multimedia; 1.4 File management; 1.5 ASCII and Unicode standards
- `computer-operator:p2:p2c2` Section A - 2. Operating System — topics: 2.1 Introduction to operating system; 2.2 Types of operating system; 2.3 Functions of operating systems; 2.4 Command line operation; 2.5 Windows operating system
- `computer-operator:p2:p2c3` Section A - 3. Word Processing — topics: 3.1 Concept of word processing; 3.2 Document handling; 3.3 Word processing environment; 3.4 Editing and formatting text; 3.5 Bullets and numbering; 3.6 Tables, borders and shading; 3.7 Indentation, tabs and columns; 3.8 Inserting elements; 3.9 Mail merge; 3.10 Proofing tools; 3.11 Document security; 3.12 Devanagari fonts
- `computer-operator:p2:p2c4` Section A - 4. Electronic Spreadsheet — topics: 4.1 Concept of electronic spreadsheet; 4.2 Organization of a spreadsheet application; 4.3 Workbook handling; 4.4 Spreadsheet environment; 4.5 Editing and formatting; 4.6 Formulas and cell references; 4.7 Basic functions; 4.8 Data handling; 4.9 Charts; 4.10 Header and footer; 4.11 Spell checking; 4.12 Import and export; 4.13 Devanagari fonts
- `computer-operator:p2:p2c5` Section A - 5. Database System — topics: 5.1 Data, database and DBMS; 5.2 Basic database concepts; 5.3 Introduction to a database application
- `computer-operator:p2:p2c6` Section B - 6. Presentation System — topics: 6.1 Introduction to presentation application; 6.2 Creating, opening and saving slides; 6.3 Formatting slides; 6.4 Slide show; 6.5 Animation; 6.6 Inserting objects
- `computer-operator:p2:p2c7` Section B - 7. Web Designing and Social Media — topics: 7.1 Web page and CMS; 7.2 Designing a simple web page with HTML; 7.3 CSS, RSS and social networking; 7.4 Use of social media in governance
- `computer-operator:p2:p2c8` Section B - 8. Computer Network — topics: 8.1 Basic networking; 8.2 Connectivity and media; 8.3 Network devices; 8.4 Network cabling and cable testing; 8.5 IP addressing; 8.6 Network utilities; 8.7 Email, internet, extranet, intranet and WWW; 8.8 Internet browsers; 8.9 Cloud-based services
- `computer-operator:p2:p2c9` Section B - 9. Cyber Security — topics: 9.1 Introduction to cyber security; 9.2 Common security threats; 9.3 Security mechanisms; 9.4 Digital signature
- `computer-operator:p2:p2c10` Section B - 10. Hardware Maintenance and Troubleshooting — topics: 10.1 Configuring system components; 10.2 Display devices; 10.3 Connectors and cables; 10.4 Troubleshooting computer and peripherals; 10.5 Troubleshooting connectivity; 10.6 Operating system installation and troubleshooting; 10.7 Drivers, applications and system restore; 10.8 Data backup
- `computer-operator:p2:p2c11` Section B - 11. Relevant Legislations and Institutions — topics: 11.1 ICT Policy, 2072; 11.2 Electronic Transaction Act, 2063; 11.3 ITERT Operation and Management Directive, 2075; 11.4 Government Website Development and Management Directive, 2078; 11.5 Roles of related institutions

**Practical Examination (Computer Skill Test)** (practical, 50 marks)
- `computer-operator:p3:p3c1` Devanagari Typing, 5 marks — topics: Scoring bands (correct words per minute)
- `computer-operator:p3:p3c2` English Typing, 5 marks — topics: Scoring bands (correct words per minute)
- `computer-operator:p3:p3c3` Word Processing, 12 marks — topics: Syllabus unit 3: Word Processing
- `computer-operator:p3:p3c4` Electronic Spreadsheet, 12 marks — topics: Syllabus unit 4: Electronic Spreadsheet
- `computer-operator:p3:p3c5` Database Management System, 6 marks — topics: Syllabus unit 5: Database System
- `computer-operator:p3:p3c6` Presentation System, 5 marks — topics: Syllabus unit 6: Presentation System
- `computer-operator:p3:p3c7` Web Page Designing, 5 marks — topics: Syllabus unit 7: Web Designing and Social Media

**Interview** (practical, 30 marks)
- `computer-operator:p4:p4c1` Interview, 30 marks — topics: Interview format


### EXAM 7: Sub-Engineer (Civil), Open Competition — examId `sub-engineer-civil`
Public Service Commission (PSC) · Non-gazetted 1st class technical (Level 5)

**Paper I: General Awareness, Public Management and Job-based Knowledge** (objective_mcq, 100 marks)
- `sub-engineer-civil:p1:p1c1` Part I, Section A: General Awareness, 20 marks — topics: Geography and natural resources of Nepal; Historical, cultural and social situation of Nepal; Economy of Nepal and the current periodic plan; Biodiversity, sustainable development, environment, pollution, climate change and population management; Important achievements of science and technology affecting human life; Public health, disease, food and nutrition; Constitution of Nepal (Parts 1 to 5 and Schedules); United Nations and its specialized agencies; Regional organizations (SAARC, BIMSTEC, ASEAN and European Union); Current affairs of national and international importance
- `sub-engineer-civil:p1:p1c2` Part I, Section B: Public Management, 20 marks — topics: Office management; Provisions of the Civil Service Act and Regulations; Ministry of Federal Affairs and General Administration; Constitutional bodies; Government budget, accounts and auditing system; Public service delivery; Human rights, good governance and right to information; Public charter (citizen charter); Concept of management; direction, control, coordination, decision making, motivation and leadership in public management; Human values, civic duties and responsibilities, and discipline
- `sub-engineer-civil:p1:p1c3` Unit 1: Surveying, 6 marks — topics: 1.1 General; 1.2 Levelling; 1.3 Plane tabling; 1.4 Theodolite and traverse surveying; 1.5 Contouring; 1.6 Setting out
- `sub-engineer-civil:p1:p1c4` Unit 2: Construction Materials, 6 marks — topics: 2.1 Stone; 2.2 Cement; 2.3 Clay and clay products; 2.4 Paints and varnishes; 2.5 Bitumen
- `sub-engineer-civil:p1:p1c5` Unit 3: Mechanics of Materials and Structures, 6 marks — topics: 3.1 Mechanics of materials; 3.2 Mechanics of beams; 3.3 Simple strut theory
- `sub-engineer-civil:p1:p1c6` Unit 4: Hydraulics, 6 marks — topics: 4.1 General; 4.2 Hydro-kinematics and hydro-dynamics; 4.3 Measurement of discharge; 4.4 Flows
- `sub-engineer-civil:p1:p1c7` Unit 5: Soil Mechanics, 4 marks — topics: 5.1 General; 5.2 Soil-water relation; 5.3 Compaction of soil; 5.4 Shear strength of soils; 5.5 Earth pressures; 5.6 Foundation engineering
- `sub-engineer-civil:p1:p1c8` Unit 6: Structural Design, 4 marks — topics: 6.1 R.C. sections in bending; 6.2 Shear and bond for R.C. sections; 6.3 Axially loaded R.C. columns; 6.4 Design and drafting of R.C. structures
- `sub-engineer-civil:p1:p1c9` Unit 7: Building Construction Technology, 4 marks — topics: 7.1 Foundations; 7.2 Walls; 7.3 Damp proofing; 7.4 Concrete technology; 7.5 Wood work; 7.6 Flooring and finishing
- `sub-engineer-civil:p1:p1c10` Unit 8: Water Supply and Sanitation Engineering, 4 marks — topics: 8.1 General; 8.2 Gravity water supply system; 8.3 Design of sewer; 8.4 Excreta disposal and unsewered areas
- `sub-engineer-civil:p1:p1c11` Unit 9: Irrigation Engineering, 4 marks — topics: 9.1 General; 9.2 Crop water requirement; 9.3 Irrigation canals
- `sub-engineer-civil:p1:p1c12` Unit 10: Highway Engineering, 4 marks — topics: 10.1 General; 10.2 Geometric design; 10.3 Drainage system; 10.4 Road pavement; 10.5 Road machineries; 10.6 Road construction technology; 10.7 Bridge; 10.8 Road maintenance and repair; 10.9 Tracks and trails
- `sub-engineer-civil:p1:p1c13` Unit 11: Estimating and Costing, 4 marks — topics: 11.1 General; 11.2 Rate analysis; 11.3 Specifications; 11.4 Valuation
- `sub-engineer-civil:p1:p1c14` Unit 12: Construction Management, 4 marks — topics: 12.1 Organization; 12.2 Site management; 12.3 Contract procedure; 12.4 Accounts; 12.5 Planning and control
- `sub-engineer-civil:p1:p1c15` Unit 13: Airport Engineering, 4 marks — topics: 13.1 General; 13.2 Design; 13.3 Airport maintenance

**Paper II: Job-based Knowledge (Civil Engineering)** (subjective_written, 100 marks)
- `sub-engineer-civil:p2:p2c1` Unit 1: Surveying — topics: 1.1 General; 1.2 Levelling; 1.3 Plane tabling; 1.4 Theodolite and traverse surveying; 1.5 Contouring; 1.6 Setting out
- `sub-engineer-civil:p2:p2c2` Unit 2: Construction Materials — topics: 2.1 Stone; 2.2 Cement; 2.3 Clay and clay products; 2.4 Paints and varnishes; 2.5 Bitumen
- `sub-engineer-civil:p2:p2c3` Unit 3: Mechanics of Materials and Structures — topics: 3.1 Mechanics of materials; 3.2 Mechanics of beams; 3.3 Simple strut theory
- `sub-engineer-civil:p2:p2c4` Unit 4: Hydraulics — topics: 4.1 General; 4.2 Hydro-kinematics and hydro-dynamics; 4.3 Measurement of discharge; 4.4 Flows
- `sub-engineer-civil:p2:p2c5` Unit 5: Soil Mechanics — topics: 5.1 General; 5.2 Soil-water relation; 5.3 Compaction of soil; 5.4 Shear strength of soils; 5.5 Earth pressures; 5.6 Foundation engineering
- `sub-engineer-civil:p2:p2c6` Unit 6: Structural Design — topics: 6.1 R.C. sections in bending; 6.2 Shear and bond for R.C. sections; 6.3 Axially loaded R.C. columns; 6.4 Design and drafting of R.C. structures
- `sub-engineer-civil:p2:p2c7` Unit 7: Building Construction Technology — topics: 7.1 Foundations; 7.2 Walls; 7.3 Damp proofing; 7.4 Concrete technology; 7.5 Wood work; 7.6 Flooring and finishing
- `sub-engineer-civil:p2:p2c8` Unit 8: Water Supply and Sanitation Engineering — topics: 8.1 General; 8.2 Gravity water supply system; 8.3 Design of sewer; 8.4 Excreta disposal and unsewered areas
- `sub-engineer-civil:p2:p2c9` Unit 9: Irrigation Engineering — topics: 9.1 General; 9.2 Crop water requirement; 9.3 Irrigation canals
- `sub-engineer-civil:p2:p2c10` Unit 10: Highway Engineering — topics: 10.1 General; 10.2 Geometric design; 10.3 Drainage system; 10.4 Road pavement; 10.5 Road machineries; 10.6 Road construction technology; 10.7 Bridge; 10.8 Road maintenance and repair; 10.9 Tracks and trails
- `sub-engineer-civil:p2:p2c11` Unit 11: Estimating and Costing — topics: 11.1 General; 11.2 Rate analysis; 11.3 Specifications; 11.4 Valuation
- `sub-engineer-civil:p2:p2c12` Unit 12: Construction Management — topics: 12.1 Organization; 12.2 Site management; 12.3 Contract procedure; 12.4 Accounts; 12.5 Planning and control
- `sub-engineer-civil:p2:p2c13` Unit 13: Airport Engineering — topics: 13.1 General; 13.2 Design


### EXAM 8: Staff Nurse (General Nursing), Open and Internal Competition — examId `staff-nurse`
Public Service Commission (PSC) · Assistant 5th level (Level 5)

**Paper I: General Awareness, Public Management and Job-based Knowledge** (objective_mcq, 100 marks)
- `staff-nurse:p1:p1c1` Part I, Section A: General Awareness, 20 marks — topics: Geography and natural resources of Nepal; Historical, cultural and social situation of Nepal; Economy of Nepal and the current periodic plan; Biodiversity, sustainable development, environment, pollution, climate change and population management; Important achievements of science and technology affecting human life; Public health, disease, food and nutrition; Constitution of Nepal (Parts 1 to 5 and Schedules); United Nations and its specialized agencies; Regional organizations (SAARC, BIMSTEC, ASEAN and European Union); Current affairs of national and international importance
- `staff-nurse:p1:p1c2` Part I, Section B: Public Management, 20 marks — topics: Office management; Provisions of the Civil Service Act and Regulations; Ministry of Federal Affairs and General Administration; Constitutional bodies; Government budget, accounts and auditing system; Public service delivery; Human rights, good governance and right to information; Public charter (citizen charter); Concept of management; direction, control, coordination, decision making, motivation and leadership in public management; Human values, civic duties and responsibilities, and discipline
- `staff-nurse:p1:p1c3` Unit 1: Fundamentals of Nursing, 8 marks — topics: 1.1 Basic needs of clients; 1.2 The nursing process; 1.3 Common nursing procedures used in the hospital; 1.4 Stress and coping mechanism; 1.5 First aid treatment; 1.6 Administration of drugs; 1.7 Infection prevention; 1.8 Methods of collecting different specimens for routine and culture tests
- `staff-nurse:p1:p1c4` Unit 2: Applied Science, 8 marks — topics: 2.1 Anatomy and physiology of all body systems and organs; 2.2 Body mechanics and applied physics/chemistry; 2.3 Rehydration therapy; 2.4 Common investigations and their significance; 2.5 Microbiology; 2.6 Infectious diseases; 2.7 Common drugs, their actions and side effects
- `staff-nurse:p1:p1c5` Unit 3: Medical/Surgical Nursing, 12 marks — topics: 3.1 Developmental tasks, application of the nursing process, common diagnostic procedures; 3.2 Nursing management of common disease conditions, including pre- and post-operative care; 3.3 Care of patients with common sensory disorders and nursing management
- `staff-nurse:p1:p1c6` Unit 4: Community Health Nursing, 10 marks — topics: 4.1 Concepts of primary health care; 4.2 Epidemiological concepts and approaches; 4.3 Nutrition, deficiency diseases and management; 4.4 Immunization; 4.5 Communicable diseases and management; 4.6 Health indicators; 4.7 Family planning
- `staff-nurse:p1:p1c7` Unit 5: Midwifery, 6 marks — topics: 5.1 Anatomy and physiology of male and female reproductive systems; 5.2 Antenatal, natal and postnatal care of a mother; 5.3 Management of high-risk mothers; 5.4 Management of minor and major disorders of pregnancy; 5.5 Diseases associated with pregnancy; 5.6 Care of the newborn baby with observation and assessment; 5.7 Breast care and management
- `staff-nurse:p1:p1c8` Unit 6: Nursing Care of Gynaecological Problems, 4 marks — topics: 6.1 Disorders of uterine bleeding; 6.2 Cystocele and rectocele; 6.3 Uterine prolapse; 6.4 Vesico-vaginal fistula; 6.5 STD/HIV/AIDS; 6.6 Infertility
- `staff-nurse:p1:p1c9` Unit 7: Pediatric Nursing, 4 marks — topics: 7.1 Major developmental characteristics and milestones; 7.2 Promoting optimum development of children; 7.3 Adolescent changes and problems; 7.4 Six major killer diseases; 7.5 Common health problems in children and their nursing management; 7.6 Common health hazards in children in Nepal and their prevention; 7.7 Congenital disorders/disabilities; 7.8 Role of nurses in reduction of child mortality; 7.9 Nursing care of critically ill children
- `staff-nurse:p1:p1c10` Unit 8: Mental Health, 4 marks — topics: 8.1 Management of clients with mental disorders; 8.2 Characteristics of mentally ill patients; 8.3 Classification of mental disorders
- `staff-nurse:p1:p1c11` Unit 9: Leadership and Management in Nursing Planning, 4 marks — topics: 9.1 Management process: supervision, motivation, implementation and evaluation; 9.2 Leadership style; 9.3 Organizational structure of government health services; 9.4 National health planning and concept of the national health system; 9.5 Policies, rules and regulations in management of different levels of hospitals and health centres; 9.6 Communication process

**Paper II: Job-based Knowledge (Nursing)** (subjective_written, 100 marks)
- `staff-nurse:p2:p2c1` Unit 1: Fundamentals of Nursing — topics: 1.1 Basic needs of clients; 1.2 The nursing process; 1.3 Common nursing procedures used in the hospital; 1.4 Stress and coping mechanism; 1.5 First aid treatment; 1.6 Administration of drugs; 1.7 Infection prevention; 1.8 Methods of collecting different specimens for routine and culture tests
- `staff-nurse:p2:p2c2` Unit 2: Applied Science — topics: 2.1 Anatomy and physiology of all body systems and organs; 2.2 Body mechanics and applied physics/chemistry; 2.3 Rehydration therapy; 2.4 Common investigations and their significance; 2.5 Microbiology; 2.6 Infectious diseases; 2.7 Common drugs, their actions and side effects
- `staff-nurse:p2:p2c3` Unit 3: Medical/Surgical Nursing — topics: 3.1 Developmental tasks, application of the nursing process, common diagnostic procedures; 3.2 Nursing management of common disease conditions, including pre- and post-operative care; 3.3 Care of patients with common sensory disorders and nursing management
- `staff-nurse:p2:p2c4` Unit 4: Community Health Nursing — topics: 4.1 Concepts of primary health care; 4.2 Epidemiological concepts and approaches; 4.3 Nutrition, deficiency diseases and management; 4.4 Immunization; 4.5 Communicable diseases and management; 4.6 Health indicators; 4.7 Family planning
- `staff-nurse:p2:p2c5` Unit 5: Midwifery — topics: 5.1 Anatomy and physiology of male and female reproductive systems; 5.2 Antenatal, natal and postnatal care of a mother; 5.3 Management of high-risk mothers; 5.4 Management of minor and major disorders of pregnancy; 5.5 Diseases associated with pregnancy; 5.6 Care of the newborn baby with observation and assessment; 5.7 Breast care and management
- `staff-nurse:p2:p2c6` Unit 6: Nursing Care of Gynaecological Problems — topics: 6.1 Disorders of uterine bleeding; 6.2 Cystocele and rectocele; 6.3 Uterine prolapse; 6.4 Vesico-vaginal fistula; 6.5 STD/HIV/AIDS; 6.6 Infertility
- `staff-nurse:p2:p2c7` Unit 7: Pediatric Nursing — topics: 7.1 Major developmental characteristics and milestones; 7.2 Promoting optimum development of children; 7.3 Adolescent changes and problems; 7.4 Six major killer diseases; 7.5 Common health problems in children and their nursing management; 7.6 Common health hazards in children in Nepal and their prevention; 7.7 Congenital disorders/disabilities; 7.8 Role of nurses in reduction of child mortality; 7.9 Nursing care of critically ill children
- `staff-nurse:p2:p2c8` Unit 8: Mental Health — topics: 8.1 Management of clients with mental disorders; 8.2 Characteristics of mentally ill patients; 8.3 Classification of mental disorders
- `staff-nurse:p2:p2c9` Unit 9: Leadership and Management in Nursing Planning — topics: 9.1 Management process: supervision, motivation, implementation and evaluation; 9.2 Leadership style; 9.3 Organizational structure of government health services; 9.4 National health planning and concept of the national health system; 9.5 Policies, rules and regulations in management of different levels of hospitals and health centres; 9.6 Communication process


### EXAM 9: Police Inspector (Janapad Police), Open Competition — examId `police-inspector`
Nepal Police Headquarters (Human Resource Development Department, Recruitment and Selection Section), Naxal · Gazetted 3rd class (Rajpatrankit Tritiya)

**Paper I: General Ability and Reasoning Test (GART)** (objective_mcq, 100 marks)
- `police-inspector:p1:p1c1` Section A: General Knowledge, 50 marks — topics: Geography; History, culture and social conditions; Planned development of Nepal (periodic plans); Sustainable development, environment and population; Impact of new technology; United Nations and Nepal Police in UN missions; Regional and international organisations; Current affairs; Constitution of Nepal; Gene, genetics and forensic science; Security agencies of Nepal
- `police-inspector:p1:p1c2` Section B: Reasoning Test, 50 marks — topics: Verbal Reasoning (8 questions x 2 marks = 16); Numerical Reasoning (5 questions x 2 marks = 10); Arithmetical Test (5 questions x 2 marks = 10); Non-Verbal Reasoning (7 questions x 2 marks = 14)

**Paper II: Language Proficiency Test (LPT)** (subjective_written, 100 marks)
- `police-inspector:p2:p2c1` Section A: English Language Test, 50 marks — topics: Comprehension (5 questions x 1 mark = 5); Accurate Summary OR Elaboration (1 question x 5 marks = 5); Letter Writing (1 question x 5 marks = 5); Report Writing (1 question x 5 marks = 5); Essay Writing (5 marks); Translation (1 question x 5 marks = 5); Grammar and Vocabulary (10 questions x 2 marks = 20)
- `police-inspector:p2:p2c2` Section B: Nepali Language Test, 50 marks — topics: Nepali writing (30 marks); Nepali grammar (5 questions x 2 marks = 10); Miscellaneous (5 questions x 2 marks = 10)

**Paper III: Professional Orientation Aptitude Test (POAT)** (subjective_written, 100 marks)
- `police-inspector:p3:p3c1` Part I, Section A-1: Introduction to Nepal Police, 15 marks — topics: History and present state of police service in Nepal; Functions, duties and code of conduct of Nepal Police; Organisational structure of Nepal Police; Qualities required of police personnel
- `police-inspector:p3:p3c2` Part I, Section A-2: Security Management, 15 marks — topics: Concept of security; Security alertness: planning and implementation; Internal and external security challenges; National security provisions and coordination; Intelligence, patrolling and reporting in security management; Disaster management; Crisis management; Crowds
- `police-inspector:p3:p3c3` Part I, Section A-3: Crime and Crime Investigation, 20 marks — topics: Crime: introduction, types and causes; Current state and challenges of crime in Nepal; Crime investigation; First information report (jaheri darkhast); Crime scene management and protection; Search (khanatalasi); Arrest and detention; Evidence; Disputes, reconciliation and mediation; Role of civil society in crime control
- `police-inspector:p3:p3c4` Part I, Section B-4: Police Management, 15 marks — topics: Records management; Resource management; Leadership, motivation, decision-making, teamwork and coordination; Police service delivery and good governance; Communication and its types; Stress management; Human rights and Nepal Police in the UN; INTERPOL
- `police-inspector:p3:p3c5` Part I, Section B-5: Legal Provisions, 20 marks — topics: Constitution of Nepal; Police Act, 2012 and Police Regulations, 2071; Muluki Criminal Code, 2074 (specified parts); Muluki Criminal Procedure Code, 2074 (specified chapters); Crime Investigation Regulations, 2075; Local Administration Act, 2028 (Chapter 3)
- `police-inspector:p3:p3c6` Part II: Professional Behavioral Test, 15 marks — topics: Situational Travel Time (5 marks); Incident Report Writing (5 marks); Simulation / Work Sample (5 marks); Guidelines for candidates (Annex A)

**Competency Test: Presentation (fifth phase)** (practical, 10 marks)
- `police-inspector:p4:p4c1` Presentation (Annex B and C), 10 marks — topics: Format; What assessors evaluate; Competencies tested by presentation (Competency Matrix)

**Competency Based Interview (fifth phase)** (practical, 40 marks)
- `police-inspector:p5:p5c1` Competency Based Interview (Annex B and C), 40 marks — topics: Interview areas; Competencies tested by interview (Competency Matrix)


### EXAM 10: Assistant (Administration), Assistant Second Class — examId `nrb-assistant`
Nepal Rastra Bank (NRB) · Assistant Second Class (Assistant II; equivalent to Kharidar / 4th level)

**Paper I: Banking, Accounting, Mathematics and Information Technology** (subjective_written, 100 marks)
- `nrb-assistant:p1:p1c1` Banking, 40 marks — topics: Nepal's banking and financial system: development and structure; Nepal Rastra Bank: organisational structure, functions, duties and rights; Functions, duties and rights of banks and financial institutions; Banking services provided by banks and financial institutions; Financial literacy and financial inclusion; Money market and capital market
- `nrb-assistant:p1:p1c2` Accounting, 30 marks — topics: Book keeping and accounting concepts; Journal voucher and bank cash book; Trial balance; Reconciliation statement; Profit and loss account and balance sheet; Financial ratios; Internal check, internal control and internal audit; Depreciation: kinds and methods; Government accounting system; Accounting standards: NAS and NFRS; Inventory management
- `nrb-assistant:p1:p1c3` Mathematics, 20 marks — topics: Unitary method; time and work; Interest calculations: simple and compound; Profit and loss; Discount and commission; Area and measurement; Mean, median, mode and standard deviation; Data collection, analysis and recording; Price index
- `nrb-assistant:p1:p1c4` Information Technology, 10 marks — topics: Nepal Rastra Bank IT Guidelines and IT Code of Conduct; Office system; Computer operating systems (Windows, LINUX, UNIX); General information on databases and IT security; Concept of internet, intranet, extranet and e-mail

**Paper II: Economics, Management and Laws** (subjective_written, 100 marks)
- `nrb-assistant:p2:p2c1` Economics, 40 marks — topics: Concept of economics: microeconomics and macroeconomics; Facets of the Nepali economy; Macroeconomic indicators; Monetary and fiscal policies; Challenges of economic development in Nepal; Planning and economic development; Government budget: types and importance; Financial sector reform; Role of World Bank, ADB, AIIB and IMF in Nepal's economic development
- `nrb-assistant:p2:p2c2` Management, 30 marks — topics: Management: concept, principles and functions; Human resource management: concept and functions; Concept of industrial relations; Office and record management; Filing and indexing; Letters and tippani/memo writing
- `nrb-assistant:p2:p2c3` Constitution and Banking Laws, 30 marks — topics: Constitution of Nepal, 2072: Parts 1, 3, 4 and Schedules; Nepal Rastra Bank Act, 2058 (2002); Bank and Financial Institutions Act, 2073 (2017); Banking Offence and Punishment Act, 2064 (2008); Asset (Money) Laundering Prevention Act, 2064 (2008); Companies Act, 2063: Chapters 2, 3, 7 and 8; Foreign Exchange (Regulation) Act, 2019 (1962); Merger and Acquisition Bylaws, 2073 (BFIs)

---
Start now with Exam 4 and do not stop until `ALL PYQ DONE`. Do not ask me anything.
Remember: ONLY real past-paper questions from Nepal's exams — never make up a question, nothing from India.
