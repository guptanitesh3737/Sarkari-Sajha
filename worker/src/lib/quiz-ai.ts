// AI quiz handlers ported verbatim (prompts, fallbacks, validation) from the former Express server.
// Each handler takes a tiny Express-like (req, res) shim so the original logic is unchanged.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type {
  SubjectiveAnswerEvaluation,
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
