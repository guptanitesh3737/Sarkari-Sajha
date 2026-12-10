# ONE PROMPT — SarkariSajha quiz question bank (all 10 exams)

> How to use: open ChatGPT (best model, with **web search** and **file/code tools** on), paste
> EVERYTHING below the line, and keep typing **continue** whenever it stops. At the end it gives you
> one file `sarkarisajha_quiz_bank.zip`. Upload that zip to Claude and say "import the quiz bank".

---

You are an expert question-setter for Nepal's government service exams (Public Service Commission /
Lok Sewa Aayog, Teacher Service Commission, Nepal Police, Nepal Rastra Bank). Build a complete,
high-quality, bilingual **multiple-choice question bank for all 10 exams listed at the end**,
covering **every syllabus unit**, based on questions asked in the **last 10 years (2072/73–2082/83 BS)**
plus new model questions in the same style.

## A. Work plan (follow exactly)
1. Work **one exam at a time**, in the order listed (Exam 1 → Exam 10), unit by unit.
2. For each exam, first research real past questions: commission-published question papers and model
   questions, and widely reproduced past papers (Lok Sewa guidebooks, newspaper exam supplements,
   well-known preparation sites). Prefer the commission's own documents.
3. Write questions with your code/file tool into a file per exam: `<examId>.jsonl`
   (e.g. `kharidar.jsonl`), **appending** as you go. Do not print the questions in chat —
   only short progress lines like: `Exam 1 kharidar — unit kharidar:p1:p1c3 done (32 q) — exam total 96`.
4. Stop when you approach your reply limit and say **"Type continue"**. When I type `continue`, resume
   exactly where you stopped (check the file's last line first; never repeat questions).
5. After an exam is finished, validate its file (section E) and print a table: unitId | questions |
   past_paper count.
6. When all 10 exams are done, put all 10 `.jsonl` files plus a `summary.csv`
   (examId, unitId, questions, past_paper) into **`sarkarisajha_quiz_bank.zip`** and give me the
   download link. Say `ALL 10 EXAMS DONE`.
7. If your environment resets and files are lost, tell me which exams were finished so I can
   download them before continuing; give a download link after each finished exam as a backup.

## B. How many questions
- Every unit: **at least 15**. Units with marks: about **(unit marks ÷ 2) × 5** questions
  (e.g. 12 marks → ~30). Units without marks: 15–25 depending on size.
- Mix per unit: ~40% real past-paper or past-style recall, ~40% concept/application, ~20% harder
  (statement I/II, "which is NOT correct", two-step reasoning or calculation).
- Difficulty: ~30% easy, 50% medium, 20% hard.
- For subjective/practical papers, still write MCQs that test the same unit content (useful practice).

## C. Accuracy and honesty (most important)
- `"origin":"past_paper"` ONLY if you found that exact question in a real past paper, with
  `"source"` like `"PSC Kharidar 2079 (1st phase)"`. Otherwise `"origin":"model"`, `"source":""`.
  **Never invent a year or a source.**
- Every answer must be correct **as of today**: Constitution of Nepal 2072 (with amendments), current
  acts and regulations, 7 provinces / 753 local levels, Census 2078, current fiscal year where needed.
  For facts that change (office holders, records, budgets, rankings, latest events) add
  `"asOf":"YYYY-MM"`; prefer stable facts.
- Exactly **one** correct option; distractors plausible but clearly wrong. No "All/None of the above"
  unless it was in the real paper. No duplicate or near-duplicate questions within an exam.
- Maths/accounting/engineering questions: compute the answer yourself in code before writing it.

## D. Language
- Every question bilingual: English + natural exam-style Nepali (Devanagari), same option order.
- Explanation: 1–3 short sentences in both languages saying why the answer is right; cite the
  article/section/act when relevant (e.g. "Article 74, Constitution of Nepal").

## E. File format — STRICT (JSON Lines, one object per line, UTF-8)
{"examId":"kharidar","unitId":"kharidar:p1:p1c1","topic":"Geography of Nepal","difficulty":"easy","origin":"model","source":"","asOf":"","q":"Which is the longest river of Nepal?","qNp":"नेपालको सबैभन्दा लामो नदी कुन हो?","options":["Koshi","Karnali","Gandaki","Mahakali"],"optionsNp":["कोशी","कर्णाली","गण्डकी","महाकाली"],"answer":1,"explanation":"The Karnali is the longest river within Nepal.","explanationNp":"कर्णाली नेपालभित्र बग्ने सबैभन्दा लामो नदी हो।"}

Rules: `examId` and `unitId` copied **exactly** from the list below (never invent one); `topic` = one of
that unit's topics (English, copied); `difficulty` easy|medium|hard; `origin` past_paper|model;
`options` and `optionsNp` exactly 4 strings each; `answer` = index 0–3 of the correct option;
no line breaks inside values. Validate each file with code: every line parses as JSON, all keys
present, 4+4 options, answer 0–3, unitId in the list, no duplicate `q`. Fix problems before zipping.

## F. The 10 exams and their syllabus units
(unitId · unit title · marks · topics)

| # | Exam | examId | units |
|---|---|---|---|
| 1 | Kharidar (Administration) | `kharidar` | 18 |
| 2 | Nayab Subba (Administration) | `nayab-subba` | 24 |
| 3 | Section Officer (Nepal Administration Service, General Administration) | `section-officer` | 24 |
| 4 | Teaching Licence – Basic Level (Lower Secondary, Grades 6–8) | `teaching-licence` | 14 |
| 5 | Police Constable (Janapad Police), Open Competition | `police-constable` | 14 |
| 6 | Computer Operator / Data Entry Supervisor (Nepal Miscellaneous Service) | `computer-operator` | 32 |
| 7 | Sub-Engineer (Civil), Open Competition | `sub-engineer-civil` | 28 |
| 8 | Staff Nurse (General Nursing), Open and Internal Competition | `staff-nurse` | 20 |
| 9 | Police Inspector (Janapad Police), Open Competition | `police-inspector` | 12 |
| 10 | Assistant (Administration), Assistant Second Class | `nrb-assistant` | 7 |

### EXAM 1: Kharidar (Administration) — examId `kharidar`
Public Service Commission (PSC) · Non-gazetted 2nd class (Level 4)

**Paper I: General Knowledge and Basic Office Skills Test (BOST)** (objective_mcq, 100 marks)
- `kharidar:p1:p1c1` Solar System and Geography, 12 marks — topics: Solar system and the earth; Geography of the world; Geography of Nepal
- `kharidar:p1:p1c2` History, 12 marks — topics: History of the world; History of Nepal: Kirat, Lichchhavi and medieval periods; Modern history of Nepal (unification to the present)
- `kharidar:p1:p1c3` Social and Economic Condition and Polity of Nepal, 12 marks — topics: Social condition of Nepal; Economic indicators; Economic condition of Nepal; Polity and government of Nepal
- `kharidar:p1:p1c4` Science and Technology, Public Health and Environment, 12 marks — topics: Science and technology; Public health, food and nutrition; Environment and population
- `kharidar:p1:p1c5` International Relations and Current Affairs, 12 marks — topics: International relations and organizations; Current affairs
- `kharidar:p1:p1c6` Basic Office Skills Test (BOST), 40 marks — topics: Verification test; Completion; Classification; Analogy; Filing aptitude test; Following instructions; Numerical reasoning test; Coding and matching test; Analytical reasoning test; Direction and distance sense test

**Paper II: Office Management** (subjective_written, 100 marks)
- `kharidar:p2:p2c1` Office Management, 40 marks — topics: Office and staff; Correspondence; Note (tippani) writing; Report writing; Record management; Meeting management and minuting; Public relations and grievance handling
- `kharidar:p2:p2c2` Constitution and Civic Awareness, 30 marks — topics: Constitution of Nepal; Introduction and functions of key organizations; Civic conscience
- `kharidar:p2:p2c3` General Mathematics, 30 marks — topics: Basic operations and unitary method; Fraction, decimal, percentage and ratio; Profit, loss and discount; Tax, commission and depreciation; Simple and compound interest; Average; Household arithmetic; Mensuration

**Paper III: Job Knowledge Related Subject** (subjective_written, 100 marks)
- `kharidar:p3:p3c1` Public Service Management, 35 marks — topics: Civil service (Civil Service Act and Regulations); Public service delivery; Public (citizen) charter; Good Governance (Management and Operation) Act, 2064; Right to Information Act, 2064; Prevention of Corruption Act, 2059; Federation, Province and Local Level (Coordination and Interrelation) Act, 2077; Right to Food and Food Sovereignty Act, 2075; Vital (personal event) registration; National identity card; E-governance; Information and communication technology
- `kharidar:p3:p3c2` Accounting System and Financial Administration — topics: Accounts and accounting system; Budget and LMBIS; Government accounting systems; Accounting forms and statements
- `kharidar:p3:p3c3` Public Procurement and Inventory (Jinsi) Management — topics: Public procurement management; Inventory (jinsi) management; Public Asset Management System (PAMS)
- `kharidar:p3:p3c4` Public Finance Management and Audit System — topics: Auditing; Audit irregularities (beruju); Value Added Tax (VAT); Financial Procedures and Fiscal Accountability Act, 2076; Income Tax Act, 2058; Audit Act, 2075
- `kharidar:p3:p3c5` Law and Justice, 30 marks — topics: Meaning and sources of law; Types of legal instruments; Courts; Cause of action, limitation, summons period and dates; Legal documents (likhat); Service of summons; Criminal case process; Free legal aid; Civil codes; Criminal codes

**Computer Skill Test (Final stage)** (practical, 10 marks)
- `kharidar:p4:p4c1` Devanagari Typing, 2.5 marks — topics: Devanagari typing skill test
- `kharidar:p4:p4c2` English Typing, 2.5 marks — topics: English typing skill test
- `kharidar:p4:p4c3` Windows Basics and Word Processing, 5 marks — topics: Windows basics; Word processing (MS Word); Practical task format

**Interview (Final stage)** (practical, 30 marks)
- `kharidar:p5:p5c1` Interview, 30 marks — topics: Oral interview


### EXAM 2: Nayab Subba (Administration) — examId `nayab-subba`
Public Service Commission (PSC) · Non-gazetted 1st class (Level 5)

**Paper I: General Knowledge and General Mental Ability Test** (objective_mcq, 100 marks)
- `nayab-subba:p1:p1c1` The Universe, 2 marks — topics: Solar system; The earth
- `nayab-subba:p1:p1c2` Geography of the World, 4 marks — topics: World physical geography
- `nayab-subba:p1:p1c3` Geography of Nepal, 8 marks — topics: Physical features; Natural resources; Geographical diversity and life; Climate of Nepal
- `nayab-subba:p1:p1c4` History of the World, 2 marks — topics: Major world events
- `nayab-subba:p1:p1c5` History of Nepal, 4 marks — topics: Kirat, Lichchhavi and medieval periods; Modern history
- `nayab-subba:p1:p1c6` Social and Cultural Condition of Nepal, 8 marks — topics: Society and culture; Cultural heritage
- `nayab-subba:p1:p1c7` Economic Condition of Nepal, 6 marks — topics: Development infrastructure and planning
- `nayab-subba:p1:p1c8` Science, Technology and Health, 6 marks — topics: Impact of science and technology; Modern technologies; Life science and health; Materials in daily use
- `nayab-subba:p1:p1c9` Ecosystem and Environment, 6 marks — topics: Ecosystems; Environmental issues
- `nayab-subba:p1:p1c10` International Relations and Organizations, 4 marks — topics: Nepal's foreign relations; United Nations; Regional organizations
- `nayab-subba:p1:p1c11` Current Affairs, 10 marks — topics: National and international current affairs
- `nayab-subba:p1:p1c12` Verbal Reasoning Test, 12 marks — topics: Verbal reasoning question types
- `nayab-subba:p1:p1c13` Quantitative (Numerical) Reasoning Test, 16 marks — topics: Numerical reasoning question types
- `nayab-subba:p1:p1c14` Non-verbal Reasoning Test, 12 marks — topics: Non-verbal reasoning question types

**Paper II: Contemporary Studies and Public Service Management** (subjective_written, 100 marks)
- `nayab-subba:p2:p2c1` Geographical, Social and Economic Condition of Nepal, 35 marks — topics: Geography; Climate and water resources; Forest resources; Society; Aspects of economic development; Drivers of economic development; Planned development; Population; Environment; Burning issues; Current affairs
- `nayab-subba:p2:p2c2` Constitutional Provisions and Government, 35 marks — topics: Constitution of Nepal; Federalism; Citizens and civil society; Law; Inclusion and proportional representation; Democracy and human rights; Right to information and transparency; E-governance; Good governance and anti-corruption
- `nayab-subba:p2:p2c3` Public Service Operation and Management, 30 marks — topics: Office management; Accounting system and revenue administration; Civil service; Public service delivery

**Paper III: Service-Group Related Subject (Nepal Administration Service, General Administration Group)** (subjective_written, 100 marks)
- `nayab-subba:p3:p3c1` Office Operation and Organizational Behaviour, 35 marks — topics: Registration, dispatch, filing and correspondence; Note, proposal and report writing; Public relations management; Grievance management; Meetings and minutes; Seminars and workshops; Record management; Progress reporting; Inventory (jinsi) records; Job description and delegation; Office inspection and monitoring; Disposal of administrative work; Organizational norms and status system
- `nayab-subba:p3:p3c2` Administration and Management, 35 marks — topics: Public administration; Civil service personnel administration; Organization; Introduction and functions of key organizations; Management; Leadership, decision-making, motivation and morale; Control and coordination; Group dynamics; Organizational change and development; Time management
- `nayab-subba:p3:p3c3` Legal Provisions on Public Service Management, 30 marks — topics: Government of Nepal (Allocation of Business) Rules; Local government operation law; Local Administration Act, 2028; Good Governance (Management and Operation) Act, 2064; Public procurement law; Right to information law; Financial procedures and fiscal accountability law; Disaster risk reduction and management law; Anti-money laundering; Federal Parliament Secretariat laws

**Computer Skill Test (Final stage)** (practical, 10 marks)
- `nayab-subba:p4:p4c1` Devanagari Typing, 2.5 marks — topics: Devanagari typing skill test
- `nayab-subba:p4:p4c2` English Typing, 2.5 marks — topics: English typing skill test
- `nayab-subba:p4:p4c3` Windows Basics and Word Processing, 5 marks — topics: Windows basics; Word processing (MS Word); Practical task format

**Interview (Final stage)** (practical, 30 marks)
- `nayab-subba:p5:p5c1` Interview, 30 marks — topics: Oral interview


### EXAM 3: Section Officer (Nepal Administration Service, General Administration) — examId `section-officer`
Public Service Commission (PSC) · Gazetted 3rd class (Level 7)

**Paper I: Administrative Aptitude Test (Preliminary / Screening)** (objective_mcq, 100 marks)
- `section-officer:p1:p1c1` Part A: General Awareness, 50 marks — topics: 1.1 Geography (6 questions); 1.2 History, Culture and Social System (6 questions); 1.3 Polity and Governance (6 questions); 1.4 Economic Development (6 questions); 1.5 Sustainable Development, Environment and Related General Issues (6 questions); 1.6 Science and Technology (6 questions); 1.7 International Affairs and International Institutions (6 questions); 1.8 Major Events and Current Affairs of National and International Importance (8 questions)
- `section-officer:p1:p1c2` Part B: Aptitude Test, 30 marks — topics: 2.1 Verbal reasoning (6 questions); 2.2 Non-verbal reasoning (6 questions); 2.3 Quantitative aptitude (6 questions); 2.4 General mental ability, logical reasoning and analytical ability (6 questions); 2.5 Data interpretation (6 questions)
- `section-officer:p1:p1c3` Part C: English Language Competence Test, 20 marks — topics: 3.1 Comprehension (5 questions); 3.2 Vocabulary (7 questions); 3.3 Syntactic ability (8 questions)

**Paper II: Governance Systems** (subjective_written, 100 marks)
- `section-officer:p2:p2c1` Section A: State and Governance, 30 marks — topics: 1.1 Fundamentals of governance; 1.2 Political and administrative structures of governance; 1.3 Right to information and transparency; 1.4 Nation building and state building; 1.5 Governance system of Nepal; 1.6 National security management; 1.7 Multi-level governance and Nepal
- `section-officer:p2:p2c2` Section B: Constitution and Law, 20 marks — topics: 2.1 Constitutionalism; 2.2 Constitutional development in Nepal; 2.3 Present Constitution of Nepal; 2.4 Human rights; 2.5 Civic sense, duties and responsibilities of people; 2.6 Sources of law and law-making process in Nepal; 2.7 Rule of law, democratic values and inclusion
- `section-officer:p2:p2c3` Section C: Public Service and Public Management, 30 marks — topics: 3.1 Public service: concept, functions, characteristics and role; 3.2 Public service delivery; 3.3 Political neutrality, commitment, transparency and accountability; 3.4 Utilization of public funds, ethics and morality; 3.5 Public management, civil service and bureaucracy; 3.6 Public policy; 3.7 Public service charter; 3.8 E-governance
- `section-officer:p2:p2c4` Section D: Resource Management and Planning, 20 marks — topics: 4.1 Human resource management; 4.2 Public financial management; 4.3 Government accounting and auditing system in Nepal; 4.4 Financial management and social accountability; 4.5 Development planning and the current periodic plan; 4.6 Participatory planning and development

**Paper III: Contemporary Issues** (subjective_written, 100 marks)
- `section-officer:p3:p3c1` Section A: Social Issues, 30 marks — topics: 1.1 Social disputes and conflict; 1.2 Social justice and equality; 1.3 Social and cultural transformation; 1.4 Distributive justice of resources; 1.5 Social protection, social security and social responsibility; 1.6 Cultural diversity and social mobilization; 1.7 Population; 1.8 Organized crime; 1.9 Food sovereignty and security
- `section-officer:p3:p3c2` Section B: Economic Issues, 20 marks — topics: 2.1 Economic growth and economic development; 2.2 Major aspects of economic development; 2.3 Role of public, private and cooperative sectors in economic development; 2.4 Foreign assistance and international cooperation; 2.5 Foreign investment; 2.6 Technology transfer; 2.7 Trade, market and labour liberalization; 2.8 Economic diplomacy; 2.9 Poverty and unemployment
- `section-officer:p3:p3c3` Section C: Developmental Issues, 30 marks — topics: 3.1 Human development; 3.2 Infrastructure development; 3.3 Sustainable development; 3.4 Role of state and non-state actors in the development process; 3.5 Peace and conflict-sensitive development; 3.6 Decentralization and local self-governance; 3.7 Citizen engagement in development; 3.8 Partnership development and community-based development; 3.9 Role of ICT in development; 3.10 Globalization and development
- `section-officer:p3:p3c4` Section D: Environmental Issues, 20 marks — topics: 4.1 Ecosystem; 4.2 Bio-diversity and conservation; 4.3 Climate change and carbon trade; 4.4 Environmental degradation; 4.5 Deforestation; 4.6 Crisis / disaster management; 4.7 Environment and development; 4.8 Energy crisis and energy conservation; 4.9 Pollution and waste management

**Paper IV: Service Related Subject (Administration and Federal Parliament Service)** (subjective_written, 100 marks)
- `section-officer:p4:p4c1` Section A: Public Management, 30 marks — topics: 1.1 Introduction and scope of public management; 1.2 Aspects of personnel management; 1.3 Organization; 1.4 Management functions in public management; 1.5 Public administration of Nepal; 1.6 Management audit; 1.7 Professionalism, discipline and code of conduct; 1.8 Citizens' evaluation of public sector performance; 1.9 Innovative trends of public management; 1.10 ICT in public service delivery
- `section-officer:p4:p4c2` Section B: Revenue Administration, 20 marks — topics: 2.1 Financial procedures; 2.2 Concept and principles of revenue; 2.3 Public income, public expenditure and public debt; 2.4 Tax system in Nepal; 2.5 Intergovernmental fiscal transfer and revenue sharing; 2.6 Economic, fiscal and monetary policy; 2.7 Budget cycle
- `section-officer:p4:p4c3` Section C (Unit 3): Accounting and Reporting of Government Financial Transactions, 20 marks — topics: 3.1 Government financial transactions; 3.2 Accounting systems; 3.3 Chart of Accounts, TSA and RMIS; 3.4 Public assets, store/inventory and deposit accounting; 3.5 Public sector accounting standards and legal provisions on financial procedures; 3.6 Public procurement management
- `section-officer:p4:p4c4` Section C (Unit 4): Auditing System, 10 marks — topics: 4.1 Introduction to auditing; 4.2 Government and corporate sector auditing standards; 4.3 Irregularities (beruju) and their settlement; 4.4 Audit of federal, provincial and local levels and public enterprises; 4.5 Auditor General and legal provisions on auditing; 4.6 National and international auditing institutions
- `section-officer:p4:p4c5` Section D: Parliamentary Process and Federal System, 20 marks — topics: 5.1 Federal system and federalism in Nepal; 5.2 Legislative interrelation among federal, provincial and local levels; 5.3 Legislative procedure and law-making process; 5.4 House of Representatives and National Assembly; 5.5 Parliament, parliamentary committees and constitutional bodies; 5.6 Parliamentary office-bearers, parties and opposition; 5.7 Parliament Secretariat and the Management Committee; 5.8 Government service operation at federal, provincial and local levels; 5.9 Conduct of parliamentarians and elected representatives

**Final Stage: Information Technology (IT) Skill Test** (practical, 10 marks)
- `section-officer:p5:p5c1` Devanagari Typing, 2.5 marks — topics: Scoring bands (correct words per minute)
- `section-officer:p5:p5c2` English Typing, 2.5 marks — topics: Scoring bands (correct words per minute)
- `section-officer:p5:p5c3` Word Processing, 2 marks — topics: Word processing contents
- `section-officer:p5:p5c4` Presentation System, 1 marks — topics: Presentation contents
- `section-officer:p5:p5c5` Electronic Spreadsheet, 1 marks — topics: Spreadsheet contents
- `section-officer:p5:p5c6` Windows Basics, Email and Internet, 1 marks — topics: Windows, email and internet contents

**Final Stage: Group Test (Leaderless Group Discussion)** (practical, 10 marks)
- `section-officer:p6:p6c1` Group Test, 10 marks — topics: Format; Qualities assessed; Evaluation panel

**Final Stage: Interview** (practical, 40 marks)
- `section-officer:p7:p7c1` Interview, 40 marks — topics: Interview format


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
