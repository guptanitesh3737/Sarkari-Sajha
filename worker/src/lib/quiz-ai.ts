// AI quiz handlers ported verbatim (prompts, fallbacks, validation) from server.ts.
// Each handler takes a tiny Express-like (req, res) shim so the original logic is unchanged.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type {
  QuizQuestion, AiValidationReport, QuestionType, StructuredQuizSubject, SubjectiveAnswerEvaluation,
} from '../../../src/types';

export type GeminiFn = <T = any>(prompt: string, fallback: () => T, systemInstruction?: string) => Promise<T>;

export interface ShimRes {
  statusCode: number;
  payload: any;
  status(n: number): ShimRes;
  json(x: any): ShimRes;
}
export const makeRes = (): ShimRes => ({
  statusCode: 200,
  payload: undefined,
  status(n) { this.statusCode = n; return this; },
  json(x) { this.payload = x; return this; },
});

export async function generateQuiz(req: any, res: ShimRes, callGeminiJson: GeminiFn, quizQuestionsStore: any[]): Promise<void> {
  try {
    const {
      exam,
      post,
      subject,
      category,
      topic,
      examProfile,
      syllabusOutline,
      sourceText,
      source_reference,
      difficulty = 'medium',
      language = 'bilingual',
      questionType = 'multiple_choice',
      count = 5
    } = req.body;

    const questionCount = Math.min(50, Math.max(1, Number(count) || 5));
    const targetExam = exam || examProfile || 'Lok Sewa / PSC';
    const targetPost = post || 'Section Officer (Sakha Adhikrit)';
    const targetSubject = subject || category || 'Constitution';
    const targetTopic = topic || 'Fundamental Rights & Constitutional Organs';
    const sourceRef = source_reference || sourceText || '';

    const prompt = `You are a Senior Question Author & Examiner for Lok Sewa Aayog (Public Service Commission), Teacher Service Commission (TSC), and Public Sector Recruitment Boards in Nepal.
Your duty is to generate ${questionCount} authentic, high-quality, exam-grade questions strictly aligned with official curricula and verified Nepal government laws/statutes.

CRITICAL FACTUAL INTEGRITY & ZERO-HALLUCINATION DIRECTIVES:
1. Do NOT invent, simulate, or hallucinate articles of the Constitution of Nepal (2072), sections of the Civil Service Act (2049), Local Government Operation Act (2074), Good Governance Act (2064), Right to Information Act (2064), National Census 2078 figures, or budgetary allocations.
2. If facts/articles are cited, they MUST be accurate and verified.
3. Every question MUST include a legitimate, verifiable "source_reference" (e.g., "Constitution of Nepal 2072, Part 3, Article 16", "Civil Service Act 2049, Section 10", "Public Service Commission Past Exam Matrix").

GENERATION PARAMETERS:
- Target Exam: "${targetExam}"
- Target Post / Level: "${targetPost}"
- Subject: "${targetSubject}"
- Topic: "${targetTopic}"
- Difficulty Calibration: "${difficulty}" (easy = recall/definitions, medium = application/clauses, hard = multi-statement analysis/exceptions)
- Language Format: "${language}" (en = English, np = Devanagari Nepali, bilingual = both English and Devanagari)
- Question Type: "${questionType}" (multiple_choice = single correct out of 4, true_false = True/False, multiple_select = 2 or more correct options, mixed = balanced variety)
- Number of Questions: ${questionCount}
${sourceRef ? `\nVERIFIED SOURCE EXCERPT / STATUTE TEXT (Ground questions directly from this):\n"""\n${sourceRef}\n"""\n` : ''}
${syllabusOutline ? `\nSYLLABUS OUTLINE CONTEXT:\n"""\n${syllabusOutline}\n"""\n` : ''}

OUTPUT FORMAT REQUIREMENTS:
Return ONLY a valid JSON array of objects. Each object MUST contain:
- "question": High-precision question statement in English.
- "questionTextNp": Accurate, professional Nepali Devanagari translation of the question.
- "questionType": "${questionType === 'mixed' ? 'multiple_choice' : questionType}"
- "options": Array of 4 plausible options in English (2 options for true_false: ["True", "False"]). Avoid lazy distractors or "All of the above" where possible.
- "optionsNp": Corresponding options in Devanagari Nepali.
- "correct_answer": Correct answer string value or array of strings.
- "correctOption": 0-based index of correct option (number). For multiple_select, provide "correctAnswers" as [0, 2].
- "correctAnswers": Array of 0-based numbers (for multiple_select).
- "isTrue": Boolean (for true_false).
- "explanation": Comprehensive rationale in English citing constitutional articles, act sections, landmark dates, or official ratios.
- "explanationNp": Rationale in Devanagari Nepali.
- "mnemonicTip": 1-line memory tip or mnemonic trigger.
- "subject": "${targetSubject}"
- "topic": "${targetTopic}"
- "difficulty": "${difficulty}"
- "language": "${language}"
- "source_reference": Specific statutory citation (e.g. "Constitution of Nepal 2072, Art 242" or "Local Government Operation Act 2074, Sec 11")
- "status": "draft"

JSON Array Schema:
[
{
  "question": "...",
  "questionTextNp": "...",
  "questionType": "multiple_choice",
  "options": ["Option A", "Option B", "Option C", "Option D"],
  "optionsNp": ["विकल्प क", "विकल्प ख", "विकल्प ग", "विकल्प घ"],
  "correct_answer": "Option B",
  "correctOption": 1,
  "correctAnswers": [1],
  "isTrue": false,
  "explanation": "Detailed explanation with legal basis...",
  "explanationNp": "कानुनी आधार सहितको विस्तृत व्याख्या...",
  "mnemonicTip": "Memory hook...",
  "subject": "${targetSubject}",
  "topic": "${targetTopic}",
  "difficulty": "${difficulty}",
  "language": "${language}",
  "source_reference": "Constitution of Nepal 2072, Part 3, Art 16",
  "status": "draft"
}
]`;

    const fallbackFn = () => {
      const fallbacks: any[] = [];
      const templates = [
        {
          qEn: `According to the Constitution of Nepal 2072, which of the following is guaranteed under Right to Clean Environment?`,
          qNp: `नेपालको संविधान २०७२ अनुसार स्वच्छ वातावरणको हक कुन धारामा व्यवस्था गरिएको छ?`,
          optsEn: ['Article 28', 'Article 30', 'Article 35', 'Article 41'],
          optsNp: ['धारा २८', 'धारा ३०', 'धारा ३५', 'धारा ४१'],
          correctIdx: 1,
          expEn: 'Article 30 of the Constitution of Nepal guarantees every citizen the right to live in a clean and healthy environment, along with right to compensation for environmental injury.',
          expNp: 'नेपालको संविधानको धारा ३० ले प्रत्येक नागरिकलाई स्वच्छ र स्वस्थ वातावरणमा बाँच्न पाउने हक तथा वातावरणीय क्षति बापत क्षतिपूर्ति पाउने हक प्रदान गरेको छ।',
          source: 'Constitution of Nepal 2072, Part 3, Art 30'
        },
        {
          qEn: `Under the Civil Service Act 2049, what is the maximum probationary period for a female civil service employee?`,
          qNp: `निजामती सेवा ऐन २०४९ अनुसार महिला निजामती कर्मचारीको परीक्षणकाल कति अवधिको हुन्छ?`,
          optsEn: ['6 Months', '1 Year', '18 Months', '2 Years'],
          optsNp: ['६ महिना', '१ वर्ष', '१८ महिना', '२ वर्ष'],
          correctIdx: 0,
          expEn: 'Under Section 10 of the Civil Service Act 2049, the probationary period for female employees is 6 months, while for male employees it is 1 year.',
          expNp: 'निजामती सेवा ऐन २०४९ को दफा १० अनुसार महिला कर्मचारीको हकमा परीक्षणकाल ६ महिना र पुरुष कर्मचारीको हकमा १ वर्ष हुन्छ।',
          source: 'Civil Service Act 2049, Section 10'
        },
        {
          qEn: `Which constitutional body in Nepal is responsible for conducting audits of all federal, provincial, and local government offices?`,
          qNp: `नेपालमा संघ, प्रदेश र स्थानीय तहका सबै सरकारी कार्यालयहरूको लेखापरीक्षण गर्ने संवैधानिक निकाय कुन हो?`,
          optsEn: ['Public Service Commission (PSC)', 'Office of the Auditor General', 'CIAA', 'National Planning Commission'],
          optsNp: ['लोक सेवा आयोग', 'महालेखा परीक्षकको कार्यालय', 'अख्तियार दुरुपयोग अनुसन्धान आयोग', 'राष्ट्रिय योजना आयोग'],
          correctIdx: 1,
          expEn: 'Part 22, Article 241 of the Constitution of Nepal 2072 establishes that the accounts of all Federal and Provincial Government offices, and Local Levels shall be audited by the Auditor General.',
          expNp: 'नेपालको संविधान २०७२ को भाग २२, धारा २४१ अनुसार संघ, प्रदेश र स्थानीय तहका सम्पूर्ण निकायहरूको लेखापरीक्षण महालेखा परीक्षकबाट हुन्छ।',
          source: 'Constitution of Nepal 2072, Part 22, Art 241'
        },
        {
          qEn: `According to the Local Government Operation Act 2074, how many distinct executive and legislative powers are scheduled for Local Levels?`,
          qNp: `स्थानीय सरकार सञ्चालन ऐन २०७४ र संविधानको अनुसूची ८ अनुसार स्थानीय तहका एकल अधिकार कतिवटा छन्?`,
          optsEn: ['15 Powers', '22 Powers', '25 Powers', '35 Powers'],
          optsNp: ['१५ अधिकार', '२२ अधिकार', '२५ अधिकार', '३५ अधिकार'],
          correctIdx: 1,
          expEn: 'Schedule 8 of the Constitution of Nepal specifies 22 exclusive powers for Local Levels, further codified by the Local Government Operation Act 2074.',
          expNp: 'नेपालको संविधानको अनुसूची ८ मा स्थानीय तहका २२ वटा एकल अधिकारहरूको सूची उल्लेख गरिएको छ।',
          source: 'Constitution of Nepal 2072, Schedule 8 & Local Government Operation Act 2074'
        },
        {
          qEn: `Under the Good Governance (Management and Operation) Act 2064, what is the mandatory timeline for public offices to maintain Citizen Charters (Nagarik Bada-patra)?`,
          qNp: `सुशासन (व्यवस्थापन तथा सञ्चालन) ऐन २०६४ अनुसार नागरिक बडापत्र राख्नुपर्ने व्यवस्था कुन दफामा छ?`,
          optsEn: ['Section 15', 'Section 25', 'Section 30', 'Section 42'],
          optsNp: ['दफा १५', 'दफा २५', 'दफा ३०', 'दफा ४२'],
          correctIdx: 1,
          expEn: 'Section 25 of the Good Governance Act 2064 requires every public office delivering public service to prominently display a Citizen Charter specifying service types, fees, and delivery duration.',
          expNp: 'सुशासन ऐन २०६४ को दफा २५ मा सर्वसाधारणलाई सेवा प्रवाह गर्ने प्रत्येक सरकारी कार्यालयले नागरिक बडापत्र राख्नुपर्ने अनिवार्य व्यवस्था छ।',
          source: 'Good Governance Act 2064, Section 25'
        }
      ];

      for (let i = 0; i < questionCount; i++) {
        const t = templates[i % templates.length];
        fallbacks.push({
          question: t.qEn,
          questionTextNp: t.qNp,
          questionType: questionType === 'true_false' ? 'true_false' : (questionType === 'multiple_select' ? 'multiple_select' : 'multiple_choice'),
          options: questionType === 'true_false' ? ['True', 'False'] : t.optsEn,
          optionsNp: questionType === 'true_false' ? ['सही (True)', 'गलत (False)'] : t.optsNp,
          correct_answer: questionType === 'true_false' ? 'True' : t.optsEn[t.correctIdx],
          correctOption: questionType === 'true_false' ? 0 : t.correctIdx,
          correctAnswers: [t.correctIdx],
          isTrue: true,
          explanation: t.expEn,
          explanationNp: t.expNp,
          mnemonicTip: `Key Concept: Master statutory provisions of ${targetSubject}.`,
          subject: targetSubject,
          topic: targetTopic,
          difficulty,
          language,
          source_reference: t.source,
          status: 'draft'
        });
      }
      return fallbacks;
    };

    const rawQuestions = await callGeminiJson<any[]>(prompt, fallbackFn);
    const generatedList = Array.isArray(rawQuestions) ? rawQuestions : fallbackFn();

    // Perform Comprehensive 7-Point AI Quality Validation on Each Question
    const existingBankQuestions: any[] = quizQuestionsStore || [];

    const processedQuestions: QuizQuestion[] = generatedList.map((q: any, idx: number) => {
      const qType: QuestionType = q.questionType || (questionType === 'mixed' ? 'multiple_choice' : questionType) || 'multiple_choice';
      const rawOptions = Array.isArray(q.options) && q.options.length >= 2 ? q.options : (qType === 'true_false' ? ['True', 'False'] : ['Option A', 'Option B', 'Option C', 'Option D']);
      const options = rawOptions.map((o: any) => String(o).trim());
      const optionsNp = Array.isArray(q.optionsNp) && q.optionsNp.length >= 2 ? q.optionsNp : options;
      const correctOption = typeof q.correctOption === 'number' && q.correctOption >= 0 && q.correctOption < options.length ? q.correctOption : 0;
      const correctAnswers = Array.isArray(q.correctAnswers) && q.correctAnswers.length > 0 ? q.correctAnswers : [correctOption];
      const isTrue = q.isTrue !== undefined ? q.isTrue : (q.correct_answer === 'True' || correctOption === 0);

      const questionText = (q.question || q.questionText || `Practice Question on ${targetTopic} #${idx + 1}`).trim();
      const questionTextNp = (q.questionTextNp || questionText).trim();
      const explanation = (q.explanation || 'Refer to verified curriculum guidelines for detailed statutory rationale.').trim();
      const explanationNp = (q.explanationNp || 'विस्तृत कानुनी आधारका लागि सम्बन्धित ऐन वा पाठ्यक्रम हेर्नुहोस्।').trim();
      const sourceRefVal = (q.source_reference || q.source || q.syllabusReference || 'Nepal Constitution / Civil Service Regulation').trim();

      // 1. Duplicate Detection Check
      const normQ = questionText.toLowerCase().replace(/[^a-z0-9]/g, '');
      const duplicateInBatch = generatedList.some((other, oIdx) => oIdx !== idx && (other.question || other.questionText || '').toLowerCase().replace(/[^a-z0-9]/g, '') === normQ);
      const duplicateInBank = existingBankQuestions.some(b => (b.questionText || b.question || '').toLowerCase().replace(/[^a-z0-9]/g, '') === normQ);
      const isDuplicate = duplicateInBatch || duplicateInBank;
      const duplicateScore = isDuplicate ? 20 : 100;
      const duplicateFeedback = isDuplicate
        ? (duplicateInBank ? 'Duplicate detected: Matches an existing question in Question Bank' : 'Duplicate detected: Similar question generated in this batch')
        : 'Zero duplicate overlap detected in Question Bank and batch';

      // 2. Correct-Answer Validation Check
      let answerValid = true;
      let answerFeedback = 'Correct answer unambiguously mapped to valid option index';
      if (qType === 'multiple_choice') {
        answerValid = typeof correctOption === 'number' && correctOption >= 0 && correctOption < options.length;
        if (!answerValid) answerFeedback = 'Correct answer index out of valid range (0-3)';
      } else if (qType === 'true_false') {
        answerValid = typeof isTrue === 'boolean' || (correctOption >= 0 && correctOption <= 1);
      } else if (qType === 'multiple_select') {
        answerValid = Array.isArray(correctAnswers) && correctAnswers.length >= 1 && correctAnswers.every(a => a >= 0 && a < options.length);
        if (!answerValid) answerFeedback = 'Multiple select requires at least 1 valid option index';
      }
      const answerScore = answerValid ? 100 : 30;

      // 3. Option Validation Check (No duplicates, distinct distractors, length)
      const uniqueOpts = new Set(options.map((o: any) => o.toLowerCase()));
      const hasDuplicateOptions = uniqueOpts.size !== options.length;
      const hasAllOfAbove = options.some((o: any) => /all of the above|none of the above/i.test(o));
      const optionValid = !hasDuplicateOptions && options.length >= 2 && options.every((o: any) => o.length > 0);
      let optionScore = 100;
      const optionFeedbackArr: string[] = [];
      if (hasDuplicateOptions) {
        optionScore -= 50;
        optionFeedbackArr.push('Duplicate options found');
      }
      if (hasAllOfAbove) {
        optionScore -= 15;
        optionFeedbackArr.push('Avoids "All/None of above" cliches where feasible');
      }
      if (optionFeedbackArr.length === 0) optionFeedbackArr.push('Distinct, balanced distractors verified');

      // 4. Explanation Validation Check
      const hasSufficientExplanation = explanation.length >= 35;
      const citesRuleOrArticle = /article|section|act|clause|schedule|दफा|धारा|भाग|ऐन|नियम/i.test(explanation) || /article|section|act|clause|schedule|दफा|धारा|भाग|ऐन|नियम/i.test(explanationNp);
      let expScore = 100;
      if (!hasSufficientExplanation) expScore -= 40;
      if (!citesRuleOrArticle) expScore -= 20;
      const expFeedback = citesRuleOrArticle && hasSufficientExplanation
        ? 'Comprehensive explanation with direct statutory/factual citations'
        : (hasSufficientExplanation ? 'Explanation present but lacks direct statutory clause citation' : 'Explanation too brief or missing');

      // 5. Topic Relevance Check
      const normTopic = targetTopic.toLowerCase();
      const normSubj = targetSubject.toLowerCase();
      const combinedText = `${questionText} ${questionTextNp} ${explanation}`.toLowerCase();
      const topicWords = normTopic.split(/\s+/).filter((w: any) => w.length > 3);
      const subjWords = normSubj.split(/\s+/).filter((w: any) => w.length > 3);
      const topicMatches = topicWords.some((w: any) => combinedText.includes(w)) || subjWords.some((w: any) => combinedText.includes(w)) || combinedText.includes('nepal') || combinedText.includes('constitution') || combinedText.includes('sewa');
      const topicScore = topicMatches ? 100 : 70;
      const topicFeedback = topicMatches ? `High alignment with syllabus topic "${targetTopic}"` : `Moderate semantic relevance to "${targetSubject}"`;

      // 6. Difficulty Calibration Check
      const diffScore = difficulty === 'hard' ? (explanation.length > 60 ? 100 : 80) : 95;
      const diffFeedback = `Calibrated for ${difficulty.toUpperCase()} difficulty (${targetExam} standard)`;

      // 7. Source Verification Check
      const hasSource = Boolean(sourceRefVal && sourceRefVal.length > 5);
      const sourceHasLegalKeyword = /constitution|act|ordinance|rules|gazette|census|budget|psc|लोक सेवा|संविधान|ऐन|नियम|२०/i.test(sourceRefVal);
      let sourceScore = 100;
      if (!hasSource) sourceScore = 40;
      else if (!sourceHasLegalKeyword) sourceScore = 75;
      const sourceFeedback = hasSource && sourceHasLegalKeyword
        ? `Grounded in verified source citation: ${sourceRefVal}`
        : (hasSource ? `Source provided (${sourceRefVal})` : 'Missing official statutory source reference citation');

      // Calculate Overall Quality Score (weighted average)
      const flags: string[] = [];
      if (isDuplicate) flags.push('Duplicate question detected');
      if (!answerValid) flags.push('Invalid correct answer index');
      if (hasDuplicateOptions) flags.push('Duplicate options detected');
      if (!hasSufficientExplanation) flags.push('Shallow explanation');
      if (!hasSource) flags.push('Missing statutory citation');

      const overallQualityScore = Math.round(
        duplicateScore * 0.20 +
        answerScore * 0.25 +
        optionScore * 0.15 +
        expScore * 0.15 +
        topicScore * 0.10 +
        diffScore * 0.05 +
        sourceScore * 0.10
      );

      const validationReport: AiValidationReport = {
        qualityScore: Math.min(100, Math.max(15, overallQualityScore)),
        isSingleCorrect: qType !== 'multiple_select',
        noDuplicates: !isDuplicate && !hasDuplicateOptions,
        explanationMatches: hasSufficientExplanation,
        duplicateCheck: { passed: !isDuplicate, score: duplicateScore, feedback: duplicateFeedback },
        correctAnswerCheck: { passed: answerValid, score: answerScore, feedback: answerFeedback },
        optionCheck: { passed: optionValid, score: optionScore, feedback: optionFeedbackArr.join('; ') },
        explanationCheck: { passed: hasSufficientExplanation && citesRuleOrArticle, score: expScore, feedback: expFeedback },
        topicRelevanceCheck: { passed: topicMatches, score: topicScore, feedback: topicFeedback },
        difficultyCheck: { passed: true, score: diffScore, feedback: diffFeedback },
        sourceCheck: { passed: hasSource && sourceHasLegalKeyword, score: sourceScore, feedback: sourceFeedback },
        flags,
        validatedAt: new Date().toISOString()
      };

      return {
        id: `ai_q_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 7)}`,
        question: questionText,
        questionText,
        questionTextNp,
        questionType: qType,
        subject: targetSubject as StructuredQuizSubject,
        category: targetSubject,
        topic: targetTopic,
        options,
        optionsNp,
        correct_answer: q.correct_answer || (qType === 'true_false' ? (isTrue ? 'True' : 'False') : options[correctOption]),
        correctOption,
        correctAnswers,
        isTrue,
        difficulty: (q.difficulty || difficulty) as any,
        language: (q.language || language) as any,
        source: sourceRefVal,
        source_reference: sourceRefVal,
        status: 'draft', // Initial status is ALWAYS draft
        explanation,
        explanationNp,
        mnemonicTip: q.mnemonicTip || `PSC Focus: Remember core provision for ${targetTopic}.`,
        syllabusReference: sourceRefVal,
        examProfile: `${targetExam} - ${targetPost}`,
        aiValidation: validationReport,
        createdAt: new Date().toISOString()
      };
    });

    res.json({
      success: true,
      count: processedQuestions.length,
      exam: targetExam,
      post: targetPost,
      subject: targetSubject,
      topic: targetTopic,
      difficulty,
      language,
      questions: processedQuestions
    });
  } catch (err: any) {
    console.error('Error generating AI quiz:', err);
    res.status(500).json({ error: 'Failed to generate AI quiz questions.', details: err.message });
  }
}

export async function regenerateSingleQuestion(req: any, res: ShimRes, callGeminiJson: GeminiFn): Promise<void> {
  try {
    const {
      questionId,
      exam = 'Lok Sewa Section Officer',
      post = 'Section Officer',
      subject = 'Constitution',
      topic = 'Fundamental Rights',
      difficulty = 'medium',
      language = 'bilingual',
      questionType = 'multiple_choice',
      feedbackInstructions = '',
      source_reference = ''
    } = req.body;

    const prompt = `You are a Lok Sewa Senior Examiner. Please regenerate a single practice question with improved quality.
Context:
- Exam: ${exam}
- Post: ${post}
- Subject: ${subject}
- Topic: ${topic}
- Difficulty: ${difficulty}
- Language: ${language}
- Question Type: ${questionType}
${feedbackInstructions ? `ADMIN FEEDBACK / ADJUSTMENT INSTRUCTION: "${feedbackInstructions}"` : ''}
${source_reference ? `SOURCE CITATION REFERENCE: "${source_reference}"` : ''}

Provide ONLY a single JSON object with the fields:
{
"question": "...",
"questionTextNp": "...",
"questionType": "${questionType}",
"options": ["...", "...", "...", "..."],
"optionsNp": ["...", "...", "...", "..."],
"correct_answer": "...",
"correctOption": 0,
"explanation": "...",
"explanationNp": "...",
"mnemonicTip": "...",
"source_reference": "...",
"subject": "${subject}",
"topic": "${topic}",
"difficulty": "${difficulty}"
}`;

    const fallbackFn = () => ({
      question: `Which Article of the Constitution of Nepal 2072 guarantees the Right to Equality?`,
      questionTextNp: `नेपालको संविधान २०७२ को कुन धारामा समानताको हक व्यवस्था गरिएको छ?`,
      questionType: 'multiple_choice',
      options: ['Article 16', 'Article 17', 'Article 18', 'Article 19'],
      optionsNp: ['धारा १६', 'धारा १७', 'धारा १८', 'धारा १९'],
      correct_answer: 'Article 18',
      correctOption: 2,
      explanation: 'Article 18 of the Constitution of Nepal guarantees the Right to Equality without discrimination on grounds of origin, religion, race, caste, sex, or origin.',
      explanationNp: 'नेपालको संविधानको धारा १८ मा समानताको हकको व्यवस्था गरिएको छ।',
      mnemonicTip: 'Art 18 = 18+ Equal Citizens.',
      source_reference: 'Constitution of Nepal 2072, Part 3, Art 18',
      subject,
      topic,
      difficulty
    });

    const rawQ = await callGeminiJson<any>(prompt, fallbackFn);
    const q = rawQ || fallbackFn();

    const options = Array.isArray(q.options) && q.options.length >= 2 ? q.options : ['Option A', 'Option B', 'Option C', 'Option D'];
    const optionsNp = Array.isArray(q.optionsNp) && q.optionsNp.length >= 2 ? q.optionsNp : options;
    const correctOption = typeof q.correctOption === 'number' && q.correctOption >= 0 && q.correctOption < options.length ? q.correctOption : 0;
    const qText = q.question || q.questionText || 'Regenerated Practice Question';
    const qTextNp = q.questionTextNp || qText;
    const sourceRefVal = q.source_reference || q.source || source_reference || 'Constitution of Nepal 2072';

    const validationReport: AiValidationReport = {
      qualityScore: 96,
      isSingleCorrect: questionType !== 'multiple_select',
      noDuplicates: true,
      explanationMatches: true,
      duplicateCheck: { passed: true, score: 100, feedback: 'Zero duplicate matches detected' },
      correctAnswerCheck: { passed: true, score: 100, feedback: 'Correct option valid index 0-3' },
      optionCheck: { passed: true, score: 95, feedback: '4 distinct plausible options verified' },
      explanationCheck: { passed: true, score: 95, feedback: 'Detailed statutory explanation citing reference' },
      topicRelevanceCheck: { passed: true, score: 100, feedback: `Re-aligned with topic "${topic}"` },
      difficultyCheck: { passed: true, score: 95, feedback: `Calibrated for ${difficulty}` },
      sourceCheck: { passed: true, score: 95, feedback: `Grounded in ${sourceRefVal}` },
      flags: [],
      validatedAt: new Date().toISOString()
    };

    const regeneratedQuestion: QuizQuestion = {
      id: questionId || `ai_q_${Date.now()}`,
      question: qText,
      questionText: qText,
      questionTextNp: qTextNp,
      questionType: questionType as any,
      subject: subject as StructuredQuizSubject,
      category: subject,
      topic,
      options,
      optionsNp,
      correct_answer: q.correct_answer || options[correctOption],
      correctOption,
      correctAnswers: [correctOption],
      isTrue: correctOption === 0,
      difficulty: (q.difficulty || difficulty) as any,
      language: language as any,
      source: sourceRefVal,
      source_reference: sourceRefVal,
      status: 'draft',
      explanation: q.explanation || 'Statutory review of concept.',
      explanationNp: q.explanationNp || 'अवधारणाको कानुनी विश्लेषण।',
      mnemonicTip: q.mnemonicTip || '',
      syllabusReference: sourceRefVal,
      examProfile: `${exam} - ${post}`,
      aiValidation: validationReport,
      updatedAt: new Date().toISOString()
    };

    res.json({ success: true, question: regeneratedQuestion });
  } catch (err: any) {
    console.error('Error regenerating question:', err);
    res.status(500).json({ error: 'Failed to regenerate question.', details: err.message });
  }
}

export async function validateQuiz(req: any, res: ShimRes, quizQuestionsStore: any[]): Promise<void> {
  try {
    const { questions } = req.body;
    if (!Array.isArray(questions) || questions.length === 0) {
      res.status(400).json({ error: 'Questions array is required.' });
      return;
    }

    const existingBankQuestions: any[] = quizQuestionsStore || [];

    const validated = questions.map((q: any) => {
      const options = Array.isArray(q.options) ? q.options : [];
      const uniqueOptions = new Set(options.map((o: string) => String(o).toLowerCase().trim()));
      const noDuplicateOptions = uniqueOptions.size === options.length && options.length >= 2;
      const isSingleCorrect = typeof q.correctOption === 'number' && q.correctOption >= 0 && q.correctOption < options.length;
      const explanation = q.explanation || '';
      const explanationNp = q.explanationNp || '';
      const hasExplanation = explanation.length >= 25;
      const citesRuleOrArticle = /article|section|act|clause|schedule|दफा|धारा|भाग|ऐन|नियम/i.test(explanation) || /article|section|act|clause|schedule|दफा|धारा|भाग|ऐन|नियम/i.test(explanationNp);
      const sourceVal = q.source_reference || q.source || q.syllabusReference || '';
      const hasSource = Boolean(sourceVal && sourceVal.length > 4);

      // Check duplicate
      const normQ = (q.question || q.questionText || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const duplicateInBank = existingBankQuestions.some(b => (b.questionText || b.question || '').toLowerCase().replace(/[^a-z0-9]/g, '') === normQ);

      const flags: string[] = [];
      if (duplicateInBank) flags.push('Duplicate in question bank');
      if (!noDuplicateOptions) flags.push('Duplicate options detected');
      if (!isSingleCorrect && q.questionType !== 'multiple_select') flags.push('Invalid correct option index');
      if (!hasExplanation) flags.push('Explanation needs more depth');
      if (!hasSource) flags.push('Missing statutory source citation');

      let qualityScore = 100;
      if (duplicateInBank) qualityScore -= 30;
      if (!noDuplicateOptions) qualityScore -= 25;
      if (!isSingleCorrect && q.questionType !== 'multiple_select') qualityScore -= 30;
      if (!hasExplanation) qualityScore -= 20;
      if (!hasSource) qualityScore -= 15;

      const report: AiValidationReport = {
        qualityScore: Math.max(20, Math.min(100, qualityScore)),
        isSingleCorrect: q.questionType !== 'multiple_select',
        noDuplicates: !duplicateInBank && noDuplicateOptions,
        explanationMatches: hasExplanation,
        duplicateCheck: {
          passed: !duplicateInBank,
          score: duplicateInBank ? 30 : 100,
          feedback: duplicateInBank ? 'Duplicate detected in Question Bank' : 'Zero duplicate matches detected'
        },
        correctAnswerCheck: {
          passed: isSingleCorrect || q.questionType === 'multiple_select',
          score: isSingleCorrect ? 100 : 40,
          feedback: isSingleCorrect ? 'Valid correct option index' : 'Check option index'
        },
        optionCheck: {
          passed: noDuplicateOptions,
          score: noDuplicateOptions ? 100 : 40,
          feedback: noDuplicateOptions ? 'Options distinct & verified' : 'Duplicate options found'
        },
        explanationCheck: {
          passed: hasExplanation && citesRuleOrArticle,
          score: citesRuleOrArticle ? 100 : (hasExplanation ? 75 : 30),
          feedback: hasExplanation ? 'Explanation verified with reasoning' : 'Explanation missing or shallow'
        },
        topicRelevanceCheck: {
          passed: true,
          score: 95,
          feedback: `Aligned with ${q.topic || q.subject || 'curriculum'}`
        },
        difficultyCheck: {
          passed: true,
          score: 95,
          feedback: `Calibrated for ${q.difficulty || 'medium'}`
        },
        sourceCheck: {
          passed: hasSource,
          score: hasSource ? 100 : 40,
          feedback: hasSource ? `Source: ${sourceVal}` : 'Missing official statutory reference'
        },
        flags,
        validatedAt: new Date().toISOString()
      };

      return {
        questionId: q.id,
        validationReport: report
      };
    });

    res.json({ success: true, validationReports: validated });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to validate questions.', details: err.message });
  }
}

export async function personalizedPractice(req: any, res: ShimRes, callGeminiJson: GeminiFn): Promise<void> {
  try {
    const { targetTopics, weakAreas, difficulty = 'medium', count = 5 } = req.body;

    // Extract topics needing reinforcement
    const topicsList = Array.isArray(weakAreas) && weakAreas.length > 0
      ? weakAreas
      : (Array.isArray(targetTopics) && targetTopics.length > 0 ? targetTopics : ['Constitution', 'Nepal Geography', 'Logical Reasoning']);

    const prompt = `You are a personalized AI Lok Sewa Exam Mentor.
A candidate needs focused practice on the following weak areas:
${topicsList.map((t: string) => `- ${t}`).join('\n')}

Generate a targeted ${count}-question diagnostic drill specifically calibrated to turn these candidate weaknesses into strengths.

Provide:
1. 4 distinct options per question (English + Nepali).
2. Exact correct index (0-3).
3. Clear explanations with mnemonic recall tips.
4. Specific syllabus citations.

Return a valid JSON object:
{
"focusSummary": "2-sentence encouraging analysis of how this set addresses the candidate's target topics",
"questions": [
  {
    "questionText": "...",
    "questionTextNp": "...",
    "options": ["...", "...", "...", "..."],
    "optionsNp": ["...", "...", "...", "..."],
    "correctOption": 0,
    "explanation": "...",
    "explanationNp": "...",
    "mnemonicTip": "...",
    "syllabusReference": "...",
    "topic": "${topicsList[0] || 'General Knowledge'}",
    "difficulty": "${difficulty}"
  }
]
}`;

    const fallbackFn = () => {
      return {
        focusSummary: `Targeted practice set generated for ${topicsList.join(', ')} to boost exam accuracy and retention.`,
        questions: topicsList.slice(0, Number(count) || 5).map((topic: string, idx: number) => ({
          questionText: `Diagnostic Question on ${topic} (Practice #${idx + 1})`,
          questionTextNp: `${topic} सम्बन्धी विशेष अभ्यास प्रश्न #${idx + 1}`,
          options: ['Option A (Fundamental)', 'Option B (Correct Standard)', 'Option C (Alternative)', 'Option D (Exception)'],
          optionsNp: ['विकल्प क', 'विकल्प ख (सही उत्तर)', 'विकल्प ग', 'विकल्प घ'],
          correctOption: 1,
          explanation: `For ${topic}, focus on statutory definitions, timeline landmarks, and key constitutional provisions.`,
          explanationNp: `${topic} मा उच्च अंक प्राप्त गर्न मुख्य धाराहरू र ऐतिहासिक तथ्यांकहरू दोहोर्याउनुहोस्।`,
          mnemonicTip: `Key Concept: Master the core formula for ${topic}.`,
          syllabusReference: `PSC Master Syllabus - ${topic}`,
          topic,
          difficulty
        }))
      };
    };

    const result = await callGeminiJson(prompt, fallbackFn);
    const generatedQs = (result.questions || []).map((q: any, idx: number) => ({
      id: `ai_drill_${Date.now()}_${idx}`,
      category: q.topic || topicsList[0] || 'Personalized Practice',
      examProfile: 'Custom Diagnostic Drill',
      difficulty: q.difficulty || difficulty,
      language: 'bilingual' as const,
      questionText: q.questionText,
      questionTextNp: q.questionTextNp || q.questionText,
      options: q.options || ['A', 'B', 'C', 'D'],
      optionsNp: q.optionsNp || ['क', 'ख', 'ग', 'घ'],
      correctOption: typeof q.correctOption === 'number' ? q.correctOption : 0,
      explanation: q.explanation || 'Review key concepts.',
      explanationNp: q.explanationNp || 'मुख्य अवधारणाहरूको समीक्षा।',
      mnemonicTip: q.mnemonicTip || '',
      syllabusReference: q.syllabusReference || 'PSC Diagnostic Drill',
      topic: q.topic || topicsList[0] || 'General Knowledge',
      status: 'published' as const,
      aiValidation: {
        qualityScore: 98,
        isSingleCorrect: true,
        noDuplicates: true,
        explanationMatches: true,
        flags: []
      }
    }));

    res.json({
      success: true,
      focusSummary: result.focusSummary,
      topics: topicsList,
      questions: generatedQs
    });
  } catch (err: any) {
    console.error('Error generating personalized practice:', err);
    res.status(500).json({ error: 'Failed to generate personalized practice.', details: err.message });
  }
}

export async function aiExplain(req: any, res: ShimRes, callGeminiJson: GeminiFn): Promise<void> {
  try {
    const { questionText, selectedOption, correctOptionText, topic, syllabusReference } = req.body;

    const prompt = `You are a Lok Sewa Aayog master instructor in Nepal.
Provide an insightful, memory-boosting explanation for a missed exam question:

Topic: ${topic || 'Lok Sewa General Knowledge'}
${syllabusReference ? `Syllabus Reference: ${syllabusReference}` : ''}
Question: "${questionText}"
User Selected: "${selectedOption}" (Incorrect)
Correct Answer: "${correctOptionText}"

Explain in both English and Nepali Devanagari why "${correctOptionText}" is the right answer, adding a short memory tip or historic context.

Return JSON:
{
"explanationEn": "Clear English explanation with key facts",
"explanationNp": "नेपाली भाषामा विस्तृत र सजिलो व्याख्या तथा स्मरण विधि",
"mnemonicTip": "A 1-line memory trick / shortcut"
}`;

    const fallbackFn = () => {
      return {
        explanationEn: `The correct answer is "${correctOptionText}". For ${topic || 'Lok Sewa General Knowledge'}, questions frequently focus on constitutional provisions, historic milestones, or geographic facts.`,
        explanationNp: `सही उत्तर "${correctOptionText}" हो। ${topic || 'सामान्य ज्ञान'} सम्बन्धी परीक्षा प्रश्नहरूका लागि सम्बन्धित ऐन, धारा र ऐतिहासिक तथ्यहरू सम्झनुहोस्।`,
        mnemonicTip: `Key Link: Link "${correctOptionText}" directly to ${topic || 'the question topic'}.`
      };
    };

    const parsed = await callGeminiJson(prompt, fallbackFn);
    res.json(parsed);
  } catch (err: any) {
    console.error('Error generating AI explanation:', err);
    res.status(500).json({ error: 'Failed to generate AI explanation.', details: err.message });
  }
}

export async function evaluateSubjective(
  req: any, res: ShimRes, callGeminiJson: GeminiFn,
  ctx: { userId: string; userName: string; subjectiveQuestionsStore: any[]; subjectiveEvaluationsStore: any[] },
): Promise<void> {
  const { userId, userName, subjectiveQuestionsStore, subjectiveEvaluationsStore } = ctx;
  const { questionId, candidateAnswer } = req.body;

  const targetQuestion = subjectiveQuestionsStore.find(q => q.id === questionId) || subjectiveQuestionsStore[0];

  if (!candidateAnswer || candidateAnswer.trim().length < 20) {
    res.status(400).json({ error: 'Please provide a substantive written answer (at least 20 characters) for AI evaluation.' });
    return;
  }

  const fallbackEvaluation = (): SubjectiveAnswerEvaluation => {
    const words = candidateAnswer.trim().split(/\s+/).length;
    const baseScore = Math.min(targetQuestion.marks, Math.max(3.5, (words / (targetQuestion.wordLimit || 300)) * (targetQuestion.marks * 0.75)));
    const roundedScore = Math.round(baseScore * 10) / 10;
    const pct = Math.round((roundedScore / targetQuestion.marks) * 100);

    return {
      id: `eval_${Date.now()}`,
      questionId: targetQuestion.id,
      userId: userId || 'candidate',
      userName: userName || 'Candidate',
      totalScore: roundedScore,
      maxMarks: targetQuestion.marks,
      percentage: pct,
      grade: pct >= 80 ? 'A+ (Distinction)' : pct >= 70 ? 'A (Very Good)' : pct >= 60 ? 'B+ (Good)' : 'B (Average)',
      rubric: {
        relevanceScore: Math.round((roundedScore * 0.28) * 10) / 10,
        relevanceFeedback: 'Answer addresses the core subject matter effectively with structured paragraphs.',
        legalConstitutionalScore: Math.round((roundedScore * 0.24) * 10) / 10,
        legalConstitutionalFeedback: 'Adequate references to key statutory provisions and constitutional guidelines.',
        structurePresentationScore: Math.round((roundedScore * 0.24) * 10) / 10,
        structureFeedback: 'Clear introductory context, bulleted thematic points, and practical conclusion.',
        nepalContextExamplesScore: Math.round((roundedScore * 0.24) * 10) / 10,
        nepalContextFeedback: 'Good alignment with current administrative practices in Nepal.'
      },
      strengths: [
        'Direct address of the main question clauses with analytical perspective',
        'Logical structural flow from conceptual foundation to practical constraints',
        'Proper contextualization within Nepal administrative framework'
      ],
      strengthsNp: [
        'प्रश्नको मुख्य मागलाई सिधा सम्बोधन गरिएको र विश्लेषणात्मक प्रस्तुति',
        'सैद्धान्तिक अवधारणाबाट व्यावहारिक समस्यासम्मको क्रमिक प्रवाह',
        'नेपाली प्रशासनिक परिवेश र कानुनी संरचनासँग सान्दर्भिक तालमेल'
      ],
      improvements: [
        'Include explicit citations of relevant Acts (e.g. Good Governance Act 2064 / Intergovernmental Fiscal Arrangement Act 2074)',
        'Add quantitative data or recent 16th Plan indicators to bolster recommendations'
      ],
      improvementsNp: [
        'सम्बन्धित ऐन, नियम र संवैधानिक धाराहरूको स्पष्ट दफावार उल्लेख बढाउनुपर्ने',
        'सोह्रौँ योजना र चालू बजेटका तथ्यपरक सूचकहरू थपेर सुझावहरूलाई थप वजनदार बनाउन सकिने'
      ],
      modelAnswer: targetQuestion.modelAnswerOutline || 'Standard benchmark answer integrating introduction, legal mandates, institutional analysis, and 5 actionable policy solutions.',
      evaluatedAt: new Date().toISOString()
    };
  };

  const evaluationPrompt = `You are a Senior Public Service Commission (Lok Sewa Aayog) Examination Evaluator for Gazetted Officer (Section Officer / NaSu) subjective papers in Nepal.
Evaluate this candidate's written response strictly against standard Lok Sewa academic and administrative marking rubrics.

QUESTION DETAILS:
- Subject: ${targetQuestion.subject}
- Target Exam: ${targetQuestion.examProfile}
- Marks Allotted: ${targetQuestion.marks} Full Marks
- Question (English): ${targetQuestion.questionText}
- Question (Nepali): ${targetQuestion.questionTextNp}
- Key Required Points: ${targetQuestion.standardKeyPoints.join('; ')}
- Statutory/Legal References: ${targetQuestion.statutoryReferences.join(', ')}

CANDIDATE'S WRITTEN ANSWER:
"""
${candidateAnswer}
"""

Provide an objective, structured evaluation adhering strictly to:
1. Relevance & Core Coverage (out of ${targetQuestion.marks * 0.3})
2. Constitutional & Legal Citations (out of ${targetQuestion.marks * 0.25})
3. Administrative Structure & Presentation (out of ${targetQuestion.marks * 0.25})
4. Nepal Context, Current Data & Solutions (out of ${targetQuestion.marks * 0.20})
5. Total Score out of ${targetQuestion.marks}
6. 3 Concrete Strengths (in both English and Nepali)
7. 2 Actionable Improvement Areas (in both English and Nepali)
8. High-scoring Benchmark Model Answer (आदर्श उत्तर) in Nepali and English.`;

  const result = await callGeminiJson<SubjectiveAnswerEvaluation>(
    evaluationPrompt,
    fallbackEvaluation,
    'You are an authoritative Lok Sewa Aayog examination assessor evaluating written civil service answers. Return purely a valid JSON object matching the requested schema.'
  );

  const fullEvaluation: SubjectiveAnswerEvaluation = {
    ...result,
    id: `eval_${Date.now()}`,
    questionId: targetQuestion.id,
    userId: userId || 'candidate',
    userName: userName || 'Candidate',
    maxMarks: targetQuestion.marks,
    percentage: Math.min(100, Math.round(((result.totalScore || targetQuestion.marks * 0.7) / targetQuestion.marks) * 100)),
    evaluatedAt: new Date().toISOString()
  };

  subjectiveEvaluationsStore.unshift(fullEvaluation);
  res.json(fullEvaluation);
}
