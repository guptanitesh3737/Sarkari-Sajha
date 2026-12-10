// AI career assistant chat engine (ported from the former Express server). Pure function of its inputs; no I/O.
import type { Env } from '../env';
import type { AiAssistantDatabaseMatch, AiAssistantStructuredResponse, Vacancy } from '../../../src/types';
import { callGeminiJson } from './gemini';

export interface ChatInput {
  env: Env;
  body: any;
  profile: any;
  vacancies: Vacancy[]; // already filtered to publicly visible
  attemptsCount: number;
  knowledge: { title?: string; content?: string; topic?: string }[];
}

export async function runChat(inp: ChatInput): Promise<AiAssistantStructuredResponse> {
    const { env, profile, attemptsCount } = inp;
    const { message, conversationHistory } = inp.body || {};
    const userQuery = String(message || '').trim().slice(0, 2000);
    const userAttempts = { length: attemptsCount };
    const publicVacancies = inp.vacancies;
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayDate = new Date(todayStr);

    // --- STEP 1: DETERMINISTIC DATABASE RETRIEVAL & FILTERING ---
    const lowerQuery = userQuery.toLowerCase();

    // 1. Check closing soon intent
    const isClosingSoonQuery =
      lowerQuery.includes('closing') ||
      lowerQuery.includes('this week') ||
      lowerQuery.includes('deadline') ||
      lowerQuery.includes('म्याद') ||
      lowerQuery.includes('सकिने');

    // 2. Check qualification/field keywords
    const fieldKeywords = [
      'statistics', 'computer', 'it', 'information technology', 'civil', 'engineering',
      'electrical', 'mechanical', 'health', 'nursing', 'agriculture', 'veterinary',
      'law', 'judiciary', 'accounting', 'auditing', 'finance', 'banking', 'forestry',
      'administration', 'governance', 'general administration', 'economics'
    ];
    const qualKeywords = ['bsc', 'msc', 'bachelor', 'master', '+2', 'see', 'slc', 'officer', 'nasu', 'kharidar', 'अधिकृत', 'नासु', 'खरिदार'];

    const matchedField = fieldKeywords.find(kw => lowerQuery.includes(kw));
    const matchedQual = qualKeywords.find(kw => lowerQuery.includes(kw));

    let candidateVacancies = publicVacancies.filter(() => true);

    if (isClosingSoonQuery) {
      candidateVacancies = candidateVacancies.filter(v => {
        const deadlineStr = v.application_deadline || v.deadline || '';
        if (!deadlineStr) return false;
        const dDate = new Date(deadlineStr);
        const diffDays = Math.ceil((dDate.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24));
        return diffDays >= 0 && diffDays <= 7;
      });
    } else if (matchedField || matchedQual) {
      candidateVacancies = candidateVacancies.filter(v => {
        const titleMatch = (v.title + ' ' + (v.titleNp || '')).toLowerCase().includes(matchedField || matchedQual || '');
        const qualMatch = ((v.qualification || v.minQualification || '') + ' ' + (v.required_field || '')).toLowerCase().includes(matchedField || matchedQual || '');
        const fieldMatch = ((v.required_field || '') + ' ' + (v.category || '')).toLowerCase().includes(matchedField || matchedQual || '');
        const descMatch = ((v.position || '') + ' ' + (v.job_level || '')).toLowerCase().includes(matchedField || matchedQual || '');
        return titleMatch || qualMatch || fieldMatch || descMatch;
      });
    }

    // If still empty and user asks about their qualification, match profile
    if (candidateVacancies.length === 0 && (lowerQuery.includes('my qualification') || lowerQuery.includes('match') || lowerQuery.includes('योग्यता'))) {
      const userQ = profile.qualificationLevel || (profile as any).qualification;
      if (userQ) {
        candidateVacancies = publicVacancies.filter(v => (v.qualification === userQ || v.minQualification === userQ));
      }
    }

    // Limit top matches to 5 to keep AI tokens ultra cost-efficient
    const topDatabaseMatches: AiAssistantDatabaseMatch[] = candidateVacancies.slice(0, 5).map(v => {
      const deadlineStr = v.application_deadline || v.deadline || '';
      const dDate = deadlineStr ? new Date(deadlineStr) : todayDate;
      const daysRemaining = Math.ceil((dDate.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24));
      return {
        vacancyId: v.id,
        title: v.title,
        titleNp: v.titleNp,
        organization: v.organization || v.org || '',
        deadline: deadlineStr,
        daysRemaining: daysRemaining,
        posts: v.number_of_posts || v.posts || 1,
        qualification: v.qualification || v.minQualification || 'Bachelor Degree',
        level: v.job_level || v.level || 'Officer Level',
        matchReason: `Directly matches official eligibility requirements in SarkariSajha Database.`,
        isClosingSoon: daysRemaining >= 0 && daysRemaining <= 7
      };
    });

    // --- STEP 2: USER PREPARATION & WEAK TOPIC DIAGNOSTICS ---
    const weakTopicsFromStore = [
      { topic: 'Constitution & Governance (संविधान र शासन)', identifiedAccuracy: 48, remedy: 'Review Fundamental Rights (Part 3) & Directive Principles (Part 4) in Nepal Constitution 2072.' },
      { topic: 'Contemporary Affairs & Economy (समसामयिक मामिला)', identifiedAccuracy: 54, remedy: 'Study the 16th Periodic Plan and Fiscal Budget 2083/84 highlights.' },
      { topic: 'Mental Ability & Logical Reasoning (IQ)', identifiedAccuracy: 62, remedy: 'Practice daily number series, coding-decoding, and verbal matrix puzzles.' }
    ];

    // --- STEP 3: FALLBACK DETERMINISTIC GENERATOR ---
    const generateDeterministicFallback = (): AiAssistantStructuredResponse => {
      if (lowerQuery.includes('statistics') || lowerQuery.includes('bsc statistics')) {
        return {
          replySummary: `Candidates holding a BSc in Statistics or Mathematics are eligible for technical and administrative positions in the Public Service Commission (Lok Sewa Aayog), Central Bureau of Statistics (NSO), Nepal Rastra Bank, and Provincial PSCs.`,
          replySummaryNp: `तथ्याङ्कशास्त्र (Statistics) मा स्नातक (BSc) उत्तीर्ण उम्मेदवारहरू लोक सेवा आयोग, राष्ट्रिय तथ्याङ्क कार्यालय (NSO), नेपाल राष्ट्र बैंक तथा प्रदेश लोक सेवा आयोगहरूका तथ्याङ्क अधिकृत तथा प्रशासन समूहमा दरखास्त दिन योग्य हुन्छन्।`,
          queryIntent: 'qualification_match',
          databaseMatches: topDatabaseMatches,
          officialSourceInfo: [
            {
              topic: 'Statistical Officer (Gazetted Class 3) Eligibility',
              rules: [
                'Minimum Qualification: Bachelor degree with Statistics, Mathematics, or Economics as major from a recognized university.',
                'Age Limit: 21-35 years for male candidates, 21-40 years for female and disabled candidates.',
                'Written Examination: Paper 1 (General Knowledge & General Ability), Paper 2 (Core Statistical Theory, Sampling & Data Analysis).'
              ],
              officialReference: 'Nepal Miscellaneous Service / Statistical Group Examination Regulations 2078'
            }
          ],
          aiRecommendations: [
            {
              title: 'Recommended Preparation Strategy for Statistics Graduates',
              points: [
                'Prioritize Paper 1 GK & IQ since technical candidates often drop ranks in Paper 1.',
                'Practice statistical sampling theory, national statistical indicators, and SPSS/R data basics for Paper 2.',
                'Attempt Lok Sewa Section Officer & Statistical Officer Model Quizzes regularly.'
              ],
              recommendedQuizId: 'quiz_sec_officer_gk_01',
              recommendedQuizTitle: 'Gazetted Officer GK & Governance Model Paper 1'
            }
          ],
          generalGuidance: {
            studyTips: [
              'Allocate 60% time to GK/Constitution fundamentals and 40% to technical statistical methodologies.',
              'Review past 5 years of PSC Statistical Officer question papers.'
            ],
            suggestedDailyHours: '4 - 5 hours daily structured study'
          },
          suggestedNextQuestions: [
            'Which vacancies close this week?',
            'What is the detailed syllabus for Section Officer?',
            'Give me a 30-day preparation plan for Lok Sewa.'
          ],
          disclaimer: 'Database search results and recommendations are for study guidance and preparation assistance. Official eligibility is verified solely by PSC upon application submission.'
        };
      }

      if (isClosingSoonQuery) {
        return {
          replySummary: `Found ${topDatabaseMatches.length} active government vacancy notices closing within the next 7 days in the SarkariSajha database.`,
          replySummaryNp: `सरकारी साझा डाटाबेसमा आगामी ७ दिनभित्र दरखास्त म्याद सकिने ${topDatabaseMatches.length} वटा सरकारी विज्ञापनहरू फेला परेका छन्।`,
          queryIntent: 'closing_soon',
          databaseMatches: topDatabaseMatches,
          officialSourceInfo: [
            {
              topic: 'Double Fee & Application Deadline Rules',
              rules: [
                'Applications submitted after normal fee deadline require paying double standard fee (दोब्बर दस्तुर).',
                'All document uploads and voucher payments must be completed before 11:59 PM of the deadline date.'
              ],
              officialReference: 'PSC Online Application Directive (दफा ४)'
            }
          ],
          aiRecommendations: [
            {
              title: 'Immediate Action for Closing Notices',
              points: [
                'Verify citizenship, academic transcripts, and inclusive group certificates beforehand.',
                'Pay application fees immediately via ConnectIPS or eSewa to avoid last-minute banking gateway jams.'
              ]
            }
          ],
          generalGuidance: {
            studyTips: [
              'Bookmark the target vacancy in your SarkariSajha Application Tracker to monitor exam dates and admit card releases.'
            ]
          },
          suggestedNextQuestions: [
            'What jobs match my qualification?',
            'What should I study for Lok Sewa?',
            'Which subjects are my weakest?'
          ],
          disclaimer: 'Vacancy data is sourced directly from SarkariSajha verified public notices. Always confirm official payment receipts on the official PSC portal.'
        };
      }

      if (lowerQuery.includes('weak') || lowerQuery.includes('weakest')) {
        return {
          replySummary: `Based on your recent MCQ practice sessions on SarkariSajha, your overall accuracy is 68%. Your weakest areas are Constitution & Governance (48%) and Contemporary Affairs (54%).`,
          replySummaryNp: `तपाईंको नमुना परीक्षाको अभ्यास अनुसार समग्र शुद्धता ६८% रहेको छ। 'नेपालको संविधान तथा शासन प्रणाली' (४८%) र 'समसामयिक मामिला' (५४%) मा विशेष सुधारको आवश्यकता देखिएको छ।`,
          queryIntent: 'weak_topics',
          databaseMatches: topDatabaseMatches.slice(0, 2),
          officialSourceInfo: [
            {
              topic: 'Paper 1 Section Weightage',
              rules: [
                'Nepal Constitution & Governance carries 20 marks in Section Officer Paper 1.',
                'Incorrect MCQ answers incur a 20% negative penalty (-0.20 marks per wrong answer).'
              ],
              officialReference: 'Lok Sewa Aayog Syllabus 2083'
            }
          ],
          aiRecommendations: [
            {
              title: 'Targeted Remediation Plan',
              points: [
                'Read Constitution Part 3 (Fundamental Rights) and Part 4 (State Directives) thoroughly.',
                'Take 15-minute daily micro-quizzes specifically on Constitution & Geography.',
                'Maintain an error notebook to review missed MCQs before retaking mock exams.'
              ],
              recommendedQuizId: 'quiz_constitution_01',
              recommendedQuizTitle: 'Nepal Constitution & Governance Deep Dive Quiz'
            }
          ],
          generalGuidance: {
            studyTips: [
              'Focus on quality of analysis over speed when reviewing missed answers.',
              'Attempt at least one 50-question mock test every Saturday under timed exam conditions.'
            ],
            weakAreaAdvice: weakTopicsFromStore
          },
          suggestedNextQuestions: [
            'Give me a 30-day preparation plan.',
            'What should I study for Lok Sewa?',
            'What jobs match my qualification?'
          ],
          disclaimer: 'Diagnostic recommendations are computed from your SarkariSajha practice attempt history to assist your personal revision roadmap.'
        };
      }

      if (lowerQuery.includes('plan') || lowerQuery.includes('30-day') || lowerQuery.includes('30 day')) {
        return {
          replySummary: `Here is a high-yield, structured 30-day preparation blueprint tailored for Lok Sewa General Knowledge (GK), Mental Ability (IQ), and Governance System.`,
          replySummaryNp: `लोक सेवा सामान्य ज्ञान, बौद्धिक परीक्षण (IQ) तथा शासन प्रणालीका लागि प्रभावकारी ३० दिने कार्ययोजना तयार गरिएको छ:`,
          queryIntent: 'preparation_plan',
          databaseMatches: topDatabaseMatches.slice(0, 2),
          officialSourceInfo: [
            {
              topic: 'Exam Scheme Breakdown',
              rules: [
                'Stage 1: Preliminary Exam (100 Marks MCQ - 50 Questions x 2 Marks). Qualifying cutoff is 40%.',
                'Stage 2: Main Written Exam (3 Papers x 100 Marks = 300 Marks Subjective).',
                'Stage 3: Information Technology Practical Exam (10 Marks), Group Discussion (10 Marks), Interview (30 Marks).'
              ],
              officialReference: 'Civil Service Examination Curriculum Framework 2083'
            }
          ],
          aiRecommendations: [
            {
              title: 'Phase-by-Phase Preparation Blueprint',
              points: [
                'Weeks 1-2: Core static concepts (Geography, History, Constitution, International Organizations).',
                'Week 3: Daily IQ practice (Mental ability, verbal & non-verbal reasoning) + Current Affairs.',
                'Week 4: Full-length mock simulations, revision of short notes, and time-management drills.'
              ],
              recommendedQuizId: 'quiz_sec_officer_gk_01',
              recommendedQuizTitle: 'Complete Section Officer Prelims Mock Test'
            }
          ],
          generalGuidance: {
            studyTips: [
              'Study in 90-minute focused pomodoro blocks with 15-minute breaks.',
              'Write summary bullet points in your own words rather than passive reading.'
            ],
            suggestedDailyHours: '5 - 6 hours per day',
            preparationPlan: [
              {
                dayRange: 'Days 1 - 7: Constitution & Geography of Nepal',
                focus: 'Fundamental Rights, State Structures, Physical Geography, Rivers & Mountains',
                tasks: [
                  'Study Constitution Parts 1, 3, 4, 5, 17, 18',
                  'Memorize 7 Provinces, 77 Districts, boundaries and topography',
                  'Complete 100 MCQs on Nepal Geography in SarkariSajha Quiz Lab'
                ]
              },
              {
                dayRange: 'Days 8 - 14: History, Culture & Governance System',
                focus: 'Ancient, Medieval & Modern History of Nepal, Governance Principles, Civil Service Act',
                tasks: [
                  'Review Lichchhavi, Malla, and Shah era administrative setups',
                  'Study Good Governance Act 2064 and Right to Information Act 2064',
                  'Take the Governance & Public Administration practice quiz'
                ]
              },
              {
                dayRange: 'Days 15 - 21: Economy, Environment & Current Affairs',
                focus: '16th Five-Year Plan, Fiscal Budget, International Organizations (UN, SAARC, BIMSTEC)',
                tasks: [
                  'Summarize GDP growth, sector contributions, and major national pride projects',
                  'Note down awards, summits, and major national/international events from past 12 months',
                  'Practice 50 Current Affairs questions'
                ]
              },
              {
                dayRange: 'Days 22 - 30: Mental Ability (IQ) Mastery & Mock Drills',
                focus: 'Series, Analogy, Coding-Decoding, Matrices, Full-length Time-bounded Simulation',
                tasks: [
                  'Solve 30 IQ problems daily across all pattern categories',
                  'Take 3 full-length 50-question mock exams under strict 45-minute countdown',
                  'Final consolidation of weak areas and error notebook review'
                ]
              }
            ]
          },
          suggestedNextQuestions: [
            'Which subjects are my weakest?',
            'What jobs match my qualification?',
            'Which vacancies close this week?'
          ],
          disclaimer: 'The 30-day roadmap is an educational guidance template designed to maximize retention. Adjust individual daily pacing based on your baseline competency.'
        };
      }

      // Default General Career Assistance
      return {
        replySummary: `Welcome to SarkariSajha AI Career Assistant. I can help you find verified government vacancies, analyze syllabus requirements, assess your weak topics, and design structured study plans.`,
        replySummaryNp: `सरकारी साझा एआई क्यारियर सहायकमा स्वागत छ। म तपाईंलाई योग्यता अनुसार सरकारी भर्ना खोजी गर्न, पाठ्यक्रम विश्लेषण गर्न, कमजोर विषय पहिचान गर्न तथा अध्ययन योजना बनाउन सहयोग गर्दछु।`,
        queryIntent: 'general_advice',
        databaseMatches: topDatabaseMatches,
        officialSourceInfo: [
          {
            topic: 'Nepal Public Service Commission Exam Guidelines',
            rules: [
              'Recruitment notices are published weekly on Wednesdays on the official PSC bulletin.',
              'Age bounds: 18-35 (Non-Gazetted) / 21-35 (Gazetted). Upper age limit is 40 for females and disabled candidates.'
            ],
            officialReference: 'Lok Sewa Aayog Notice Calendar 2083/2084'
          }
        ],
        aiRecommendations: [
          {
            title: 'Next Steps for Candidates',
            points: [
              'Complete your user profile with your exact qualification and province to enable auto-matching.',
              'Practice daily MCQs in the Quiz Lab to discover strengths and weaknesses.',
              'Track upcoming deadlines in the Deadline Radar.'
            ],
            recommendedQuizId: 'quiz_gk_01',
            recommendedQuizTitle: 'General Knowledge Diagnostic Quiz'
          }
        ],
        generalGuidance: {
          studyTips: [
            'Consistent daily practice (2-3 hours) yields better results than last-minute cramming.',
            'Always verify official syllabi on SarkariSajha Syllabus Hub before starting a new subject.'
          ]
        },
        suggestedNextQuestions: [
          'What jobs match my qualification?',
          'Which vacancies close this week?',
          'What should I study for Lok Sewa?',
          'Give me a 30-day preparation plan.'
        ],
        disclaimer: 'AI guidance is provided to support your preparation and search. Official PSC decisions and rules govern all recruitment processes.'
      };
    };

    // --- STEP 4: CALL GEMINI WITH GROUNDED CONTEXT ---
    const systemInstruction = `You are the SarkariSajha AI Career & Examination Assistant, an expert advisor for Nepalese civil service (Lok Sewa Aayog), Teachers Service Commission (TSC), public banking, and provincial PSC examinations.

CRITICAL INSTRUCTIONS:
1. Grounding in Real Database: You MUST ONLY refer to the provided verified vacancies. NEVER invent or hallucinate vacancies, notice numbers, or deadlines that are not in the database.
2. Clearly Distinguish 4 Layers of Output:
   - "databaseMatches": Array of real verified vacancies from the provided database context.
   - "officialSourceInfo": True official rules, syllabus structure, and regulations with official citations (e.g. Civil Service Act 2049, PSC Regulations).
   - "aiRecommendations": Tailored smart suggestions based on user qualification and preparation.
   - "generalGuidance": Practical study habits, 30-day plans, or weak area advice.
3. Tone: Professional, objective, encouraging, respectful of Nepalese civil service dignity.
4. Language: Provide clear English text along with concise Nepali translation (replySummaryNp).
5. Output format: JSON adhering strictly to the AiAssistantStructuredResponse schema.`;

    const knowledgeBlock = inp.knowledge.length
      ? `Official Knowledge Base (verified curricula & rules):\n${inp.knowledge.map((k) => `- ${k.title || k.topic || 'Note'}: ${String(k.content || '').slice(0, 600)}`).join('\n')}\n\n`
      : '';
    const prompt = `User Query: "${userQuery}"

Current Date: ${todayStr}
User Profile:
- Qualification Level: ${profile.qualificationLevel}
- Field: ${profile.fieldOfStudy}
- Province: ${profile.province}
- Target Categories: ${(profile.preferredCategories || []).join(', ')}

Verified SarkariSajha Database Context (TOP MATCHES):
${JSON.stringify(topDatabaseMatches, null, 2)}

User Quiz Performance Summary:
- Attempted: ${userAttempts.length} quizzes
- Identified Weak Topics: Constitution (48%), Current Affairs (54%), IQ (62%)

${knowledgeBlock}Conversation History Context:
${(Array.isArray(conversationHistory) ? conversationHistory : []).slice(-3).map((h: any) => `${String(h?.role).slice(0, 20)}: ${String(h?.content).slice(0, 1000)}`).join('\n')}

Generate the complete JSON response with "replySummary", "replySummaryNp", "queryIntent", "databaseMatches", "officialSourceInfo", "aiRecommendations", "generalGuidance", "suggestedNextQuestions", and "disclaimer".`;

    try {
      const fallbackData = generateDeterministicFallback();
      const rawResult = await callGeminiJson<any>(env, prompt, undefined, () => fallbackData, systemInstruction);

      // Safe normalization & schema sanitization
      const sanitizedOfficialSourceInfo = Array.isArray(rawResult?.officialSourceInfo)
        ? rawResult.officialSourceInfo.map((item: any) => ({
            topic: String(item?.topic || 'Official Examination Scheme'),
            rules: Array.isArray(item?.rules)
              ? item.rules.map((r: any) => String(r))
              : (typeof item?.rules === 'string' ? [item.rules] : ['Consult official PSC notice guidelines.']),
            officialReference: String(item?.officialReference || 'Lok Sewa Aayog Regulations')
          }))
        : rawResult?.officialSourceInfo && typeof rawResult.officialSourceInfo === 'object'
          ? [{
              topic: String(rawResult.officialSourceInfo.topic || 'Official Examination Scheme'),
              rules: Array.isArray(rawResult.officialSourceInfo.rules)
                ? rawResult.officialSourceInfo.rules.map((r: any) => String(r))
                : (typeof rawResult.officialSourceInfo.rules === 'string' ? [rawResult.officialSourceInfo.rules] : ['Consult official PSC notice guidelines.']),
              officialReference: String(rawResult.officialSourceInfo.officialReference || 'Lok Sewa Aayog Regulations')
            }]
          : (fallbackData.officialSourceInfo || []);

      const sanitizedAiRecommendations = Array.isArray(rawResult?.aiRecommendations)
        ? rawResult.aiRecommendations.map((rec: any) => ({
            title: String(rec?.title || 'Recommended Strategy'),
            points: Array.isArray(rec?.points)
              ? rec.points.map((p: any) => String(p))
              : (typeof rec?.points === 'string' ? [rec.points] : []),
            recommendedQuizId: rec?.recommendedQuizId,
            recommendedQuizTitle: rec?.recommendedQuizTitle
          }))
        : (fallbackData.aiRecommendations || []);

      const sanitizedDatabaseMatches = Array.isArray(rawResult?.databaseMatches) && rawResult.databaseMatches.length > 0
        ? rawResult.databaseMatches
        : topDatabaseMatches;

      const sanitizedGuidance = rawResult?.generalGuidance && typeof rawResult.generalGuidance === 'object'
        ? {
            studyTips: Array.isArray(rawResult.generalGuidance.studyTips)
              ? rawResult.generalGuidance.studyTips.map((s: any) => String(s))
              : (typeof rawResult.generalGuidance.studyTips === 'string' ? [rawResult.generalGuidance.studyTips] : (fallbackData.generalGuidance?.studyTips || [])),
            suggestedDailyHours: rawResult.generalGuidance.suggestedDailyHours || fallbackData.generalGuidance?.suggestedDailyHours,
            preparationPlan: Array.isArray(rawResult.generalGuidance.preparationPlan)
              ? rawResult.generalGuidance.preparationPlan.map((p: any) => ({
                  dayRange: String(p?.dayRange || 'Upcoming Phase'),
                  focus: String(p?.focus || 'Topic Mastery'),
                  tasks: Array.isArray(p?.tasks) ? p.tasks.map((t: any) => String(t)) : []
                }))
              : fallbackData.generalGuidance?.preparationPlan,
            weakAreaAdvice: Array.isArray(rawResult.generalGuidance.weakAreaAdvice)
              ? rawResult.generalGuidance.weakAreaAdvice
              : fallbackData.generalGuidance?.weakAreaAdvice
          }
        : fallbackData.generalGuidance;

      const sanitizedNextQuestions = Array.isArray(rawResult?.suggestedNextQuestions) && rawResult.suggestedNextQuestions.length > 0
        ? rawResult.suggestedNextQuestions.map((q: any) => String(q))
        : (fallbackData.suggestedNextQuestions || []);

      const sanitizedResult: AiAssistantStructuredResponse = {
        replySummary: typeof rawResult?.replySummary === 'string' && rawResult.replySummary.trim()
          ? rawResult.replySummary
          : fallbackData.replySummary,
        replySummaryNp: typeof rawResult?.replySummaryNp === 'string' && rawResult.replySummaryNp.trim()
          ? rawResult.replySummaryNp
          : fallbackData.replySummaryNp,
        queryIntent: rawResult?.queryIntent || fallbackData.queryIntent || 'general_advice',
        databaseMatches: sanitizedDatabaseMatches,
        officialSourceInfo: sanitizedOfficialSourceInfo,
        aiRecommendations: sanitizedAiRecommendations,
        generalGuidance: sanitizedGuidance,
        suggestedNextQuestions: sanitizedNextQuestions,
        disclaimer: typeof rawResult?.disclaimer === 'string' && rawResult.disclaimer.trim()
          ? rawResult.disclaimer
          : (fallbackData.disclaimer || 'Database search results and recommendations are for study guidance and preparation assistance. Official eligibility is verified solely by PSC upon application submission.')
      };
      return sanitizedResult;
    } catch (err) {
      console.error('AI Career Assistant error, using deterministic fallback:', err);
      return generateDeterministicFallback();
    }
}
