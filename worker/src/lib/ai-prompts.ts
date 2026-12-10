// Prompts and deterministic fallbacks for AI routes, ported verbatim from the former Express server.
import type { PdfParsedNoticeResult, QualificationLevel, Province, VacancyCategory } from '../../../src/types';

/* eslint-disable */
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
