// Shared between the browser and the Worker. Only project public facts, never spread a document.
type Notice = Record<string, any>;
export const site = 'https://sarkari-sajha.com';
export const homeTitle = 'Nepal Government Jobs & Lok Sewa Vacancies – SarkariSajha';
export const homeDescription = 'Find Nepal government vacancies by province, qualification and deadline. Explore Lok Sewa, teaching and banking notices, exam syllabuses and quizzes.';
export function vacancyMeta(v: Notice) {
  const title = String(v.title || v.position);
  const agency = v.shortOrg || v.organization || v.org;
  const deadline = v.application_deadline || v.deadline;
  const description = [v.title, v.organization || v.org, v.province,
    v.number_of_posts ? v.number_of_posts + (Number(v.number_of_posts) === 1 ? ' seat' : ' seats') : '',
    v.qualification, deadline ? 'Application deadline ' + deadline : ''].filter(Boolean).join(' · ');
  return { title: [title + ' Vacancy', agency, 'SarkariSajha'].filter(Boolean).join(' – '), description };
}
export function syllabusMeta(p: Notice) {
  const name = p.shortName || p.name;
  return {
    title: name + ' Syllabus' + (p.shortNameNp ? ' (' + p.shortNameNp + ')' : '') + ' – SarkariSajha',
    description: 'Review the ' + name + ' exam structure, papers, marks and duration. Sign in for the full syllabus and practice questions.',
  };
}
export function jobPosting(v: Notice, now = Date.now()) {
  const datePosted = v.published_at || v.createdAt;
  const deadline = v.application_deadline || v.deadline;
  const validThrough = deadline + 'T23:59:59+05:45';
  const name = v.organization || v.org;
  const location = v.province === 'All Nepal' ? undefined : v.province;
  const district = /not specified|exam cent(?:re|er)/i.test(v.district || '') ? undefined : v.district;
  // Parenthetical disciplines can qualify one job. Exclude notices listing multiple roles.
  const role = String(v.title || '').replace(/\([^)]*\)/g, '').trim();
  if (!['published','closing_soon'].includes(v.status) || v.isDemo || !name || !v.title ||
      !Number.isFinite(Date.parse(datePosted)) || Date.parse(datePosted) > now ||
      !(Date.parse(validThrough) >= now) || (!location && !district) ||
      /\b(?:various|multiple) (?:posts|positions)|\d+ contract posts|\s\/\s|,|\bdoctors\b/i.test(role)) return null;
  return {
    '@context': 'https://schema.org', '@type': 'JobPosting',
    title: v.title, description: vacancyMeta(v).description, datePosted, validThrough,
    hiringOrganization: { '@type': 'Organization', name },
    jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress',
      addressCountry: 'NP', addressRegion: location, addressLocality: district || undefined } },
    totalJobOpenings: Number(v.number_of_posts) > 0 ? Number(v.number_of_posts) : undefined,
    url: site + '/vacancies/' + encodeURIComponent(v.slug || v.id),
  };
}
