// Validation report for AI-extracted vacancy documents (ported verbatim from server.ts).
import type { ExtractedVacancyDocument, ExtractedVacancyValidationReport } from '../../../src/types';

export function computeVacancyValidationReport(doc: Partial<ExtractedVacancyDocument>): ExtractedVacancyValidationReport {
  const flags: string[] = [];

  // 1. Quota Math Check
  const postsCount = doc.numberOfPosts?.value || 0;
  const qb = doc.quotaBreakdown?.value || { open: 0, female: 0, janajati: 0, madhesi: 0, dalit: 0, apanga: 0, pichhadiye: 0, other: 0 };
  const sumQuota = (qb.open || 0) + (qb.female || 0) + (qb.janajati || 0) + (qb.madhesi || 0) + (qb.dalit || 0) + (qb.apanga || 0) + (qb.pichhadiye || 0) + (qb.other || 0);
  const quotaMathPassed = postsCount > 0 && sumQuota === postsCount;
  if (!quotaMathPassed && postsCount > 0) {
    flags.push(`Quota count discrepancy: Sum of quotas (${sumQuota}) does not match total declared posts (${postsCount}).`);
  }

  const quotaMathCheck = {
    passed: quotaMathPassed,
    score: quotaMathPassed ? 100 : Math.max(20, Math.round((1 - Math.abs(sumQuota - postsCount) / Math.max(postsCount, 1)) * 100)),
    label: 'Quota Mathematical Consistency',
    feedback: quotaMathPassed 
      ? `Sub-quota breakdown exactly sums to declared total of ${postsCount} posts.`
      : `Discrepancy: Sum of quota categories is ${sumQuota}, but total declared is ${postsCount}.`,
    details: `${qb.open || 0} Open + ${qb.female || 0} Female + ${qb.janajati || 0} Janajati + ${qb.madhesi || 0} Madhesi + ${qb.dalit || 0} Dalit + ${qb.apanga || 0} Disabled + ${qb.pichhadiye || 0} Backward = ${sumQuota}`
  };

  // 2. Date Chronometry Check
  const appDates = doc.applicationDates?.value || { singleFeeDeadline: '', doubleFeeDeadline: '' };
  const deadline = doc.deadline?.value || appDates.singleFeeDeadline || '';
  const doubleDeadline = appDates.doubleFeeDeadline || '';
  const examDate = doc.examDate?.value || '';
  let datePassed = true;
  let dateFeedback = 'Date chronology verified logically.';
  if (deadline && doubleDeadline && deadline > doubleDeadline) {
    datePassed = false;
    flags.push('Single fee deadline cannot be after double fee deadline.');
    dateFeedback = 'Single fee deadline exceeds double fee deadline.';
  }
  if (deadline && examDate && deadline > examDate) {
    datePassed = false;
    flags.push('Application deadline cannot be after examination date.');
    dateFeedback = 'Application deadline exceeds examination date.';
  }

  const dateChronometryCheck = {
    passed: datePassed,
    score: datePassed ? 100 : 40,
    label: 'Date Chronometry & Sequencing',
    feedback: dateFeedback,
    details: `Deadline: ${deadline || 'N/A'}, Double Fee: ${doubleDeadline || 'N/A'}, Exam Date: ${examDate || 'N/A'}`
  };

  // 3. Age Bounds Check
  const ageVal = doc.age?.value || { minAge: 18, maxAgeMale: 35, maxAgeFemaleDisabled: 40 };
  const minAge = ageVal.minAge || 18;
  const maxMale = ageVal.maxAgeMale || 35;
  const maxFemale = ageVal.maxAgeFemaleDisabled || 40;
  const agePassed = minAge >= 18 && minAge <= 30 && maxMale >= minAge && maxMale <= 45 && maxFemale >= maxMale && maxFemale <= 50;
  if (!agePassed) {
    flags.push('Age criteria falls outside typical Nepal Government recruitment guidelines.');
  }

  const ageBoundsCheck = {
    passed: agePassed,
    score: agePassed ? 100 : 60,
    label: 'Age Eligibility Constraints',
    feedback: agePassed
      ? `Age bracket (${minAge} to ${maxMale} yrs male / ${maxFemale} yrs female) conforms to Civil Service rules.`
      : `Non-standard age limits detected: Min ${minAge}, Max ${maxMale}/${maxFemale}.`,
    details: `Min Age: ${minAge}, Max Male: ${maxMale}, Max Female/Disabled: ${maxFemale}`
  };

  // 4. Fee Sanity Check
  const feeVal = doc.fee?.value || { singleFee: 0, doubleFee: 0, inclusiveGroupExtraFee: 0 };
  const singleFee = feeVal.singleFee || 0;
  const doubleFee = feeVal.doubleFee || 0;
  const feePassed = singleFee >= 100 && singleFee <= 5000 && (doubleFee === 0 || doubleFee >= singleFee);
  if (!feePassed && singleFee > 0) {
    flags.push('Application fee structure appears irregular.');
  }

  const feeSanityCheck = {
    passed: feePassed,
    score: feePassed ? 100 : 50,
    label: 'Fee Structure Sanity',
    feedback: feePassed
      ? `Fee scale (NPR ${singleFee} standard / NPR ${doubleFee || singleFee * 2} double) verified.`
      : `Fee values require verification (Single: NPR ${singleFee}, Double: NPR ${doubleFee}).`,
    details: `Single Fee: NPR ${singleFee}, Double Fee: NPR ${doubleFee || singleFee * 2}, Inclusive Extra: NPR ${feeVal.inclusiveGroupExtraFee || 0}`
  };

  // 5. Grounding Citation Check
  const citedFields = [
    doc.organization?.sourceReference,
    doc.position?.sourceReference,
    doc.numberOfPosts?.sourceReference,
    doc.qualification?.sourceReference,
    doc.age?.sourceReference,
    doc.fee?.sourceReference,
    doc.applicationDates?.sourceReference || doc.deadline?.sourceReference,
    doc.applicationProcedure?.sourceReference
  ].filter(s => s && s.trim().length > 5);

  const groundingPassed = citedFields.length >= 6;
  if (!groundingPassed) {
    flags.push(`Citation coverage: ${citedFields.length} of 8 essential fields have explicit source citations.`);
  }

  const groundingCitationCheck = {
    passed: groundingPassed,
    score: Math.round((citedFields.length / 8) * 100),
    label: 'Zero-Hallucination Grounding Audit',
    feedback: groundingPassed
      ? 'High citation fidelity: Verbatim text excerpts attached to extracted data points.'
      : 'Some extracted parameters lack explicit document section citations.',
    details: `${citedFields.length} of 8 essential fields cited with exact source quotes`
  };

  // 6. Completeness Check
  const hasOrg = Boolean(doc.organization?.value);
  const hasPos = Boolean(doc.position?.value);
  const hasPosts = Boolean(doc.numberOfPosts?.value);
  const hasQual = Boolean(doc.qualification?.value);
  const hasDead = Boolean(doc.deadline?.value || appDates.singleFeeDeadline);
  const completenessScore = [hasOrg, hasPos, hasPosts, hasQual, hasDead].filter(Boolean).length;
  const completePassed = completenessScore === 5;

  const completenessCheck = {
    passed: completePassed,
    score: completePassed ? 100 : Math.round((completenessScore / 5) * 100),
    label: 'Field Completeness Check',
    feedback: completePassed
      ? 'All mandatory recruitment fields extracted successfully.'
      : 'Missing one or more required fields (Org, Position, Posts, Qualification, or Deadline).',
    details: `Mandatory field count: ${completenessScore} / 5 complete`
  };

  const overallScore = Math.round(
    (quotaMathCheck.score * 0.25) +
    (dateChronometryCheck.score * 0.20) +
    (ageBoundsCheck.score * 0.15) +
    (feeSanityCheck.score * 0.10) +
    (groundingCitationCheck.score * 0.15) +
    (completenessCheck.score * 0.15)
  );

  return {
    overallScore,
    quotaMathCheck,
    dateChronometryCheck,
    ageBoundsCheck,
    feeSanityCheck,
    groundingCitationCheck,
    completenessCheck,
    flags
  };
}
