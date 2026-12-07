// Prompts and deterministic fallbacks for AI routes, ported verbatim from server.ts.
import type { PdfParsedNoticeResult, QualificationLevel, Province, VacancyCategory } from '../../../src/types';
import { SAMPLE_VACANCY_DOCUMENTS } from '../../../src/data/sampleVacancyDocuments';

/* eslint-disable */
export function ingest(rawNoticeText: string) {
      const prompt = `You are an expert government vacancy notice parser for Nepal (Lok Sewa Aayog, TSC, Banks, Security).
Extract structured JSON from the following raw government notice text:

RAW NOTICE:
"""
${rawNoticeText}
"""

You MUST return a clean JSON object conforming strictly to this schema:
{
  "title": "English title of vacancy",
  "titleNp": "Nepali title in Devanagari script",
  "shortOrg": "Abbreviated organization name e.g. Lok Sewa Aayog",
  "org": "Full official organization name",
  "province": "All Nepal | Koshi | Madhesh | Bagmati | Gandaki | Lumbini | Karnali | Sudurpashchim",
  "category": "Lok Sewa (PSC) | Teacher Service (TSC) | Banking & Finance | Security Forces | Health Services | Provincial Lok Sewa | Local Level (Nagarpalika)",
  "level": "Position / Level description e.g. Officer Level 7 or Assistant Level 4",
  "posts": 10,
  "fee": 1200,
  "deadline": "YYYY-MM-DD",
  "examDate": "YYYY-MM-DD",
  "applyUrl": "Official application URL or portal link",
  "noticeNumber": "Notice code e.g. 102/081-82",
  "description": "2-3 sentence overview of the role and responsibilities",
  "qualifications": {
    "minLevel": "SEE/SLC | +2 High School | Bachelor Degree | Master Degree | MPhil/PhD",
    "fields": ["List", "of", "eligible", "fields"],
    "minAge": 18,
    "maxAge": 35
  },
  "status": "open",
  "syllabusPoints": ["Paper 1 topics", "Paper 2 topics"]
}`;

      const fallbackFn = () => {
        const text = rawNoticeText.toLowerCase();
        let cat: VacancyCategory = 'Lok Sewa (PSC)';
        if (text.includes('bank') || text.includes('राष्ट्र बैंक')) cat = 'Banking & Finance';
        else if (text.includes('शिक्षक') || text.includes('teacher')) cat = 'Teacher Service (TSC)';
        else if (text.includes('प्रहरी') || text.includes('सेना') || text.includes('police')) cat = 'Security Forces';

        let minLevel: QualificationLevel = 'Bachelor Degree';
        if (text.includes('प्लस टु') || text.includes('+2') || text.includes('high school')) minLevel = '+2 High School';
        else if (text.includes('स्नातकोत्तर') || text.includes('master')) minLevel = 'Master Degree';
        else if (text.includes('एसईई') || text.includes('slc') || text.includes('see')) minLevel = 'SEE/SLC';

        const numMatch = rawNoticeText.match(/(\d+)\s*(पद|जना|posts|seats)/i) || rawNoticeText.match(/\d+/);
        const posts = numMatch ? Math.min(500, Math.max(1, parseInt(numMatch[1] || numMatch[0]))) : 12;

        return {
          title: 'Government Vacancy Post (' + cat + ')',
          titleNp: 'सरकारी विज्ञापन तथा पदपूर्ति सुचना',
          shortOrg: 'Lok Sewa Aayog',
          org: 'Government Recruitment Board of Nepal',
          province: 'All Nepal' as Province,
          category: cat,
          level: 'Officer / Assistant Level',
          posts,
          fee: 1000,
          deadline: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
          examDate: new Date(Date.now() + 60 * 86400000).toISOString().split('T')[0],
          applyUrl: 'https://pps.psc.gov.np',
          noticeNumber: `${Math.floor(Math.random() * 200 + 100)}/081-82`,
          description: rawNoticeText.substring(0, 180) + '...',
          qualifications: {
            minLevel,
            fields: ['General Administration', 'Management', 'Science & Tech'],
            minAge: 18,
            maxAge: 35
          },
          status: 'open',
          syllabusPoints: ['General Knowledge & General Ability', 'Job Related Subjective Paper']
        };
      };

  return { prompt, fallbackFn };
}

export function resume(resumeText: string) {
      const prompt = `Analyze the following user resume/bio text for Lok Sewa / Government Job matching in Nepal:

RESUME TEXT:
"""
${resumeText}
"""

Extract structured JSON matching these fields:
{
  "qualificationLevel": "SEE/SLC | +2 High School | Bachelor Degree | Master Degree | MPhil/PhD",
  "fieldOfStudy": "Primary stream e.g. Computer Science & Engineering, Management, Science, Humanities, Law",
  "province": "All Nepal | Koshi | Madhesh | Bagmati | Gandaki | Lumbini | Karnali | Sudurpashchim",
  "age": 25,
  "preferredCategories": ["Lok Sewa (PSC)", "Banking & Finance"],
  "summary": "Brief 2-sentence summary of candidate qualifications for government posts"
}`;

      const fallbackFn = () => {
        const text = resumeText.toLowerCase();
        let qualificationLevel: QualificationLevel = 'Bachelor Degree';
        if (text.includes('master') || text.includes('mphil') || text.includes('phd') || text.includes('m.a') || text.includes('m.sc') || text.includes('m.com')) {
          qualificationLevel = 'Master Degree';
        } else if (text.includes('+2') || text.includes('high school') || text.includes('10+2') || text.includes('intermediate')) {
          qualificationLevel = '+2 High School';
        } else if (text.includes('slc') || text.includes('see') || text.includes('secondary')) {
          qualificationLevel = 'SEE/SLC';
        }

        let fieldOfStudy = 'General Administration & Humanities';
        if (text.includes('computer') || text.includes('it') || text.includes('software') || text.includes('engineering') || text.includes('tech')) {
          fieldOfStudy = 'Computer Science & Engineering';
        } else if (text.includes('management') || text.includes('business') || text.includes('account') || text.includes('finance') || text.includes('bbs') || text.includes('bba')) {
          fieldOfStudy = 'Management & Business Studies';
        } else if (text.includes('law') || text.includes('legal') || text.includes('llb')) {
          fieldOfStudy = 'Law & Judicial';
        } else if (text.includes('science') || text.includes('bsc') || text.includes('msc')) {
          fieldOfStudy = 'Science & Technology';
        }

        let province: Province = 'Bagmati';
        if (text.includes('koshi')) province = 'Koshi';
        else if (text.includes('madhesh')) province = 'Madhesh';
        else if (text.includes('gandaki')) province = 'Gandaki';
        else if (text.includes('lumbini')) province = 'Lumbini';
        else if (text.includes('karnali')) province = 'Karnali';
        else if (text.includes('sudurpashchim')) province = 'Sudurpashchim';

        const ageMatch = text.match(/age\s*:?\s*(\d+)/i) || text.match(/(\d+)\s*years?\s*old/i) || text.match(/\b(1[89]|[23]\d|40)\b/);
        const age = ageMatch ? parseInt(ageMatch[1] || ageMatch[0]) : 25;

        return {
          qualificationLevel,
          fieldOfStudy,
          province,
          age,
          preferredCategories: ['Lok Sewa (PSC)' as VacancyCategory, 'Banking & Finance' as VacancyCategory],
          summary: `Candidate holds a ${qualificationLevel} in ${fieldOfStudy} from ${province} Province.`
        };
      };

  return { prompt, fallbackFn };
}

export function match(p: any, targetVacancy: any, score: number, qualificationMatch: boolean, provinceMatch: boolean, ageMatch: boolean) {
      const prompt = `You are an AI career advisor for Lok Sewa & Government Vacancies in Nepal.
Evaluate this candidate's fit for the given vacancy:

CANDIDATE PROFILE:
- Name: ${p.name}
- Qualification: ${p.qualificationLevel} in ${p.fieldOfStudy}
- Province: ${p.province}
- Age: ${p.age}
- Preferred Sectors: ${p.preferredCategories.join(', ')}
- Resume Bio: ${p.resumeText || 'None'}

VACANCY DETAILS:
- Title: ${targetVacancy.title} (${targetVacancy.titleNp})
- Organization: ${targetVacancy.org}
- Level: ${targetVacancy.level}
- Required Qualification: ${targetVacancy.qualifications.minLevel} (Fields: ${targetVacancy.qualifications.fields.join(', ')})
- Age Limits: ${targetVacancy.qualifications.minAge} to ${targetVacancy.qualifications.maxAge}
- Province: ${targetVacancy.province}

Return a JSON object:
{
  "matchScore": ${score},
  "aiRecommendationRationale": "Clear 2-3 sentence personalized recommendation explaining why this candidate should or should not apply.",
  "strengths": ["Key advantage 1", "Key advantage 2"],
  "missingCriteria": ["Any missing requirement or gap if applicable"]
}`;

      const fallbackFn = () => {
        const strList: string[] = [];
        const missingList: string[] = [];

        if (qualificationMatch) {
          strList.push(`Degree level (${p.qualificationLevel}) satisfies minimum requirement (${targetVacancy.qualifications.minLevel})`);
        } else {
          missingList.push(`Required qualification (${targetVacancy.qualifications.minLevel}) is above candidate degree (${p.qualificationLevel})`);
        }

        if (provinceMatch) {
          strList.push(`Province residence (${p.province}) is eligible for ${targetVacancy.province} posting`);
        } else {
          missingList.push(`Candidate resides in ${p.province}, but vacancy is restricted to ${targetVacancy.province}`);
        }

        if (ageMatch) {
          strList.push(`Candidate age (${p.age}) is within eligible range (${targetVacancy.qualifications.minAge}-${targetVacancy.qualifications.maxAge} years)`);
        } else {
          missingList.push(`Candidate age (${p.age}) falls outside required range (${targetVacancy.qualifications.minAge}-${targetVacancy.qualifications.maxAge})`);
        }

        const rationale = qualificationMatch && provinceMatch && ageMatch
          ? `Candidate ${p.name} fully satisfies the educational level (${targetVacancy.qualifications.minLevel}), age bracket, and geographical criteria for ${targetVacancy.title} at ${targetVacancy.org}. Highly recommended to submit application before deadline.`
          : `Candidate ${p.name} partially meets criteria for ${targetVacancy.title}. Key constraint to note: ${missingList.join('; ')}.`;

        return {
          matchScore: score,
          aiRecommendationRationale: rationale,
          strengths: strList,
          missingCriteria: missingList
        };
      };

  return { prompt, fallbackFn };
}

export function pdfNotice(noticeText: string) {
    const fallbackParsed = (): PdfParsedNoticeResult => {
      return {
        title: 'Section Officer (Gazetted Class III - General Administration & Foreign Service)',
        titleNp: 'शाखा अधिकृत (रा.प.तृतीय श्रेणी - प्रशासन तथा परराष्ट्र सेवा)',
        org: 'Public Service Commission (Lok Sewa Aayog)',
        shortOrg: 'PSC Nepal',
        noticeNumber: 'वि.नं. १७२०१-१७२०७/०८१-८२',
        category: 'Lok Sewa (PSC)',
        level: 'Gazetted Class III (Officer Level 7)',
        totalPosts: 48,
        quotaBreakdown: {
          open: 26,
          female: 7,
          janajati: 6,
          madhesi: 5,
          dalit: 2,
          apanga: 1,
          pichhadiye: 1
        },
        singleFeeDeadline: '2026-09-15',
        doubleFeeDeadline: '2026-09-22',
        examDate: '2026-10-10',
        fee: 1200,
        minQualification: 'Bachelor Degree',
        eligibleFields: ['Public Administration', 'Law', 'Political Science', 'Economics', 'Management', 'Any Recognized Bachelor Degree'],
        ageLimits: { min: 21, maxMale: 35, maxFemale: 40 },
        syllabusSummary: ['Paper 1: GK & GMAT (100 Marks)', 'Paper 2: Governance & Public Policy (100 Marks)', 'Paper 3: Contemporary Issues (100 Marks)', 'Paper 4: Service Specific (100 Marks)'],
        applyUrl: 'https://psconline.psc.gov.np'
      };
    };

    const parsePrompt = `You are a Government Recruitment Notice Parser specializing in official Nepal Lok Sewa Aayog (PSC), Provincial PSC, and Banking PDF gazette advertisements.
Extract all structured vacancy parameters from the provided notice text with high precision:

NOTICE TEXT:
"""
${noticeText}
"""

Extract and return structured JSON matching:
- title (English) & titleNp (Nepali)
- org & shortOrg
- noticeNumber (e.g. वि.नं. 17201/081-82)
- category: One of ['Lok Sewa (PSC)', 'Teacher Service (TSC)', 'Banking & Finance', 'Security Forces', 'Health Services', 'Provincial Lok Sewa', 'Local Level (Nagarpalika)']
- level
- totalPosts (integer)
- quotaBreakdown (open, female, janajati, madhesi, dalit, apanga, pichhadiye counts)
- singleFeeDeadline & doubleFeeDeadline (YYYY-MM-DD format)
- examDate (if mentioned)
- fee (in NPR integer)
- minQualification (One of: 'SEE/SLC', '+2 High School', 'Bachelor Degree', 'Master Degree')
- eligibleFields (array of eligible academic degrees)
- ageLimits (min, maxMale, maxFemale)
- syllabusSummary (array of key exam papers/chapters)
- applyUrl`;

  return { parsePrompt, fallbackParsed };
}

export function extractDoc(documentText: string, refinementInstruction?: string) {
      const prompt = `You are a certified, authoritative Government Document Extractor specializing in official Nepal Gazette (राजपत्र), Public Service Commission (Lok Sewa Aayog), Teachers Service Commission (TSC), Banking, Security Forces, and Provincial Government recruitment announcements.

CRITICAL DIRECTIVES:
1. STRICT ZERO-HALLUCINATION: Extract ONLY facts that are explicitly written in the provided document text. If any piece of information (such as salary, exam date, or experience) is NOT mentioned in the document, set "isMissingInDoc": true and leave the value as null, empty string, or 0. DO NOT GUESS OR INVENT DATA.
2. SOURCE REFERENCES: For EVERY extracted field, provide the exact verbatim phrase or section title from the document in the "sourceReference" property (e.g. "Section 2: 'कुल माग पद सङ्ख्या: ४८'", "Heading 'दरखास्त दिने अन्तिम मिति'").
3. ACCURATE NUMBERS: Extract exact quota breakdown numbers for open, female, janajati, madhesi, dalit, apanga (disabled), pichhadiye (backward region), and total posts.
4. PARSE NEPALI DATES: Convert Bikram Sambat (BS) or Gregorian (AD) dates into clean YYYY-MM-DD format (or note both).
${refinementInstruction ? `\nADMIN REFINEMENT INSTRUCTION: ${refinementInstruction}\n` : ''}

RAW VACANCY DOCUMENT TEXT:
"""
${documentText}
"""

You MUST respond strictly with a valid JSON object matching this schema:
{
  "organization": { "value": "Official English name", "sourceReference": "citation...", "confidenceScore": 98 },
  "shortOrg": { "value": "Abbreviated name", "sourceReference": "citation...", "confidenceScore": 95 },
  "organizationNp": { "value": "आधिकारिक नेपाली नाम", "sourceReference": "citation...", "confidenceScore": 99 },
  "position": { "value": "Position title in English", "sourceReference": "citation...", "confidenceScore": 98 },
  "positionNp": { "value": "पदको नाम नेपालीमा", "sourceReference": "citation...", "confidenceScore": 98 },
  "serviceGroup": { "value": "Service / Cadre / Group", "sourceReference": "citation...", "confidenceScore": 95 },
  "level": { "value": "e.g. Gazetted Class III (Officer Level 7) or Level 5", "sourceReference": "citation...", "confidenceScore": 97 },
  "category": { "value": "Lok Sewa (PSC)", "sourceReference": "citation...", "confidenceScore": 98 },
  "province": { "value": "All Nepal", "sourceReference": "citation...", "confidenceScore": 95 },
  "numberOfPosts": { "value": 48, "sourceReference": "citation...", "confidenceScore": 99 },
  "quotaBreakdown": {
    "value": {
      "open": 26,
      "female": 7,
      "janajati": 6,
      "madhesi": 5,
      "dalit": 2,
      "apanga": 1,
      "pichhadiye": 1,
      "other": 0
    },
    "sourceReference": "citation...",
    "confidenceScore": 98
  },
  "qualification": { "value": "Academic qualification requirement description", "sourceReference": "citation...", "confidenceScore": 98 },
  "qualificationLevel": { "value": "Bachelor Degree", "sourceReference": "citation...", "confidenceScore": 99 },
  "requiredField": { "value": ["Discipline 1", "Discipline 2"], "sourceReference": "citation...", "confidenceScore": 95 },
  "experience": { "value": "Experience requirement or state 'No prior experience required'", "sourceReference": "citation...", "confidenceScore": 96, "isMissingInDoc": false },
  "minimumExperienceYears": { "value": 0, "sourceReference": "citation...", "confidenceScore": 95 },
  "age": {
    "value": {
      "minAge": 21,
      "maxAgeMale": 35,
      "maxAgeFemaleDisabled": 40
    },
    "sourceReference": "citation...",
    "confidenceScore": 98
  },
  "fee": {
    "value": {
      "singleFee": 1200,
      "doubleFee": 2400,
      "inclusiveGroupExtraFee": 400
    },
    "sourceReference": "citation...",
    "confidenceScore": 97
  },
  "applicationDates": {
    "value": {
      "startDate": "YYYY-MM-DD",
      "singleFeeDeadline": "YYYY-MM-DD",
      "doubleFeeDeadline": "YYYY-MM-DD"
    },
    "sourceReference": "citation...",
    "confidenceScore": 98
  },
  "deadline": { "value": "YYYY-MM-DD", "sourceReference": "citation...", "confidenceScore": 99 },
  "examDate": { "value": "YYYY-MM-DD", "sourceReference": "citation...", "confidenceScore": 96 },
  "examCenter": { "value": "Exam locations mentioned", "sourceReference": "citation...", "confidenceScore": 95 },
  "salary": { "value": "Salary and benefits description", "sourceReference": "citation...", "confidenceScore": 95 },
  "payScaleGrade": { "value": "Pay scale tier", "sourceReference": "citation...", "confidenceScore": 95 },
  "requiredDocuments": {
    "value": ["Citizenship certificate", "Transcripts", "Inclusive quota certificate", "Passport photos"],
    "sourceReference": "citation...",
    "confidenceScore": 98
  },
  "applicationProcedure": { "value": "Step-by-step online/offline submission guidelines", "sourceReference": "citation...", "confidenceScore": 97 },
  "applyUrl": { "value": "https://...", "sourceReference": "citation...", "confidenceScore": 99 },
  "noticeNumber": { "value": "Official notice or ad code", "sourceReference": "citation...", "confidenceScore": 99 },
  "description": { "value": "Summary of vacancy notice", "sourceReference": "citation...", "confidenceScore": 96 }
}`;

      const fallbackFn = () => {
        // Find if matches any of sample docs
        const matchedSample = SAMPLE_VACANCY_DOCUMENTS.find(s => documentText.includes(s.fileName) || documentText.includes(s.titleNp.substring(0, 15))) || SAMPLE_VACANCY_DOCUMENTS[0];
        
        return {
          organization: { value: matchedSample.organization, sourceReference: 'Header: ' + matchedSample.title, confidenceScore: 95 },
          shortOrg: { value: matchedSample.organization.split('(')[0].trim(), sourceReference: 'Header', confidenceScore: 92 },
          organizationNp: { value: matchedSample.titleNp.split(':')[0], sourceReference: 'Header Nepali', confidenceScore: 95 },
          position: { value: 'Government Officer / Technical Assistant', sourceReference: 'Section 1: पद विवरण', confidenceScore: 94 },
          positionNp: { value: 'अधिकृत / सहायक पद', sourceReference: 'दफा १', confidenceScore: 94 },
          serviceGroup: { value: 'Administration & Technical Service', sourceReference: 'दफा १', confidenceScore: 90 },
          level: { value: 'Officer Level / Class III', sourceReference: 'दफा १', confidenceScore: 90 },
          category: { value: (matchedSample.category as VacancyCategory) || 'Lok Sewa (PSC)', sourceReference: 'Advertisement Notice', confidenceScore: 95 },
          province: { value: 'All Nepal' as Province, sourceReference: 'Official Gazette', confidenceScore: 90 },
          numberOfPosts: { value: 35, sourceReference: 'Section 2: कुल पद सङ्ख्या', confidenceScore: 95 },
          quotaBreakdown: {
            value: { open: 20, female: 5, janajati: 4, madhesi: 3, dalit: 2, apanga: 1, pichhadiye: 0, other: 0 },
            sourceReference: 'Section 2: खुला तथा समावेशी पद सङ्ख्या',
            confidenceScore: 92
          },
          qualification: { value: 'Recognized academic degree in relevant discipline', sourceReference: 'Section 3: शैक्षिक योग्यता', confidenceScore: 95 },
          qualificationLevel: { value: 'Bachelor Degree' as QualificationLevel, sourceReference: 'दफा ३', confidenceScore: 95 },
          requiredField: { value: ['Relevant Stream', 'General Administration'], sourceReference: 'दफा ३', confidenceScore: 90 },
          experience: { value: 'No prior government experience required for open entry', sourceReference: 'Section 4: अनुभव', confidenceScore: 92 },
          minimumExperienceYears: { value: 0, sourceReference: 'दफा ४', confidenceScore: 92 },
          age: {
            value: { minAge: 21, maxAgeMale: 35, maxAgeFemaleDisabled: 40 },
            sourceReference: 'Section 5: उमेरको हद',
            confidenceScore: 95
          },
          fee: {
            value: { singleFee: 1000, doubleFee: 2000, inclusiveGroupExtraFee: 300 },
            sourceReference: 'Section 6: परीक्षा दस्तुर',
            confidenceScore: 94
          },
          applicationDates: {
            value: { startDate: '2026-08-15', singleFeeDeadline: '2026-09-15', doubleFeeDeadline: '2026-09-22' },
            sourceReference: 'Section 7: दरखास्त म्याद',
            confidenceScore: 95
          },
          deadline: { value: '2026-09-15', sourceReference: 'Section 7: अन्तिम मिति', confidenceScore: 95 },
          examDate: { value: '2026-10-20', sourceReference: 'Section 8: परीक्षा मिति', confidenceScore: 90 },
          examCenter: { value: 'Kathmandu and designated provincial centers', sourceReference: 'दफा ८', confidenceScore: 90 },
          salary: { value: 'As per prevailing Nepal government civil service scale', sourceReference: 'Section 9: तलब तथा सुविधा', confidenceScore: 90 },
          payScaleGrade: { value: 'Standard Civil Service Scale', sourceReference: 'दफा ९', confidenceScore: 90 },
          requiredDocuments: {
            value: ['Nepali Citizenship', 'Academic Transcripts', 'Character Certificate', 'Inclusive Group Certification', 'Passport Photos'],
            sourceReference: 'Section 10: आवश्यक कागजातहरू',
            confidenceScore: 95
          },
          applicationProcedure: {
            value: 'Apply online via the official recruitment web portal and pay fees through ConnectIPS or bank voucher.',
            sourceReference: 'Section 11: दरखास्त विधि',
            confidenceScore: 95
          },
          applyUrl: { value: 'https://psconline.psc.gov.np', sourceReference: 'Section 11: Portal URL', confidenceScore: 98 },
          noticeNumber: { value: 'Notice 542/081-82', sourceReference: 'Header: सूचना नं.', confidenceScore: 98 },
          description: { value: 'Official recruitment notice published in the Government Gazette for open competition.', sourceReference: 'Introductory text', confidenceScore: 92 }
        };
      };

  return { prompt, fallbackFn };
}

export function regenPrompt(rawDocumentText: string, refinementInstruction?: string) {
      const prompt = `You are a certified Government Document Extractor specializing in official Nepal Gazette (राजपत्र), Public Service Commission (Lok Sewa Aayog), Teachers Service Commission (TSC), Banking, and Security Forces recruitment notices.

RE-EXTRACTION WITH REFINEMENT:
Admin Refinement Note: ${refinementInstruction || 'Please re-verify all field citations and quota calculations with extra scrutiny.'}

CRITICAL DIRECTIVES:
1. STRICT ZERO-HALLUCINATION: Extract ONLY facts that are explicitly written in the provided document text. If any piece of information is NOT mentioned, set "isMissingInDoc": true. DO NOT GUESS OR INVENT DATA.
2. SOURCE REFERENCES: For EVERY extracted field, provide the exact verbatim phrase or section title from the document in the "sourceReference" property.
3. ACCURATE NUMBERS: Extract exact quota breakdown numbers for open, female, janajati, madhesi, dalit, apanga, pichhadiye, and total posts.

RAW VACANCY DOCUMENT TEXT:
"""
${rawDocumentText}
"""

Return structured JSON conforming to the complete 14-field extraction schema.`;

  return prompt;
}

    export const SUGGESTED_PROMPTS = [
      {
        id: 'p1',
        title: 'Qualification Match',
        titleNp: 'योग्यता मिलान',
        prompt: 'What jobs are available for BSc Statistics?',
        promptNp: 'BSc Statistics अध्ययन गरेकाका लागि कुन कुन सरकारी जागिर उपलब्ध छन्?',
        category: 'jobs'
      },
      {
        id: 'p2',
        title: 'Closing This Week',
        titleNp: 'यस हप्ता म्याद सकिने',
        prompt: 'Which vacancies close this week?',
        promptNp: 'यस हप्ता आवेदन म्याद सकिने सरकारी विज्ञापन कुन कुन हुन्?',
        category: 'deadlines'
      },
      {
        id: 'p3',
        title: 'Lok Sewa Syllabus',
        titleNp: 'लोक सेवा पाठ्यक्रम',
        prompt: 'What should I study for Lok Sewa Section Officer exam?',
        promptNp: 'शाखा अधिकृत (Section Officer) को लागि के के अध्ययन गर्नुपर्छ?',
        category: 'syllabus'
      },
      {
        id: 'p4',
        title: '30-Day Study Plan',
        titleNp: '३० दिने तयारी तालिका',
        prompt: 'Give me a 30-day preparation plan for Lok Sewa General Knowledge & Governance.',
        promptNp: 'सामान्य ज्ञान र शासन प्रणालीको लागि ३० दिने प्रभावकारी तयारी तालिका बनाइदिनुहोस्।',
        category: 'planning'
      },
      {
        id: 'p5',
        title: 'Weak Topic Diagnosis',
        titleNp: 'कमजोर विषय पहिचान',
        prompt: 'Which subjects are my weakest based on my quiz practice?',
        promptNp: 'मेरो नमुना परीक्षा अभ्यास अनुसार कुन कुन विषय कमजोर छन् र सुधार कसरी गर्ने?',
        category: 'diagnostics'
      },
      {
        id: 'p6',
        title: '+2 Level Opportunities',
        titleNp: '+२ उत्तीर्णका अवसरहरू',
        prompt: 'What government jobs can I apply for with a +2 (Higher Secondary) qualification?',
        promptNp: '+२ पास गरेका उम्मेदवारहरूले कुन कुन पदमा दरखास्त दिन पाउँछन्?',
        category: 'jobs'
      }
    ];
