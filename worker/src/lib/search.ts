import { homeTitle, homeDescription, site, vacancyMeta, syllabusMeta, jobPosting } from '../../../src/utils/searchMeta';
import { isVacancyPubliclyVisible } from '../../../src/utils/vacancyUtils';
import { OFFICIAL_SYLLABI } from '../data/syllabus';
import type { Vac } from './public-vacancies';

const pages: Record<string, [string, string]> = {
  '/': [homeTitle, homeDescription],
  '/quiz': ['Lok Sewa Mock Tests & Practice Questions – SarkariSajha', 'Practice timed Nepal public service exams with past questions, negative marking and answer explanations.'],
  '/syllabus': ['Lok Sewa & Nepal Exam Syllabuses – SarkariSajha', 'Compare exam papers, marks and duration for Lok Sewa, teaching, Nepal Police and Nepal Rastra Bank exams.'],
  '/about': ['About SarkariSajha', 'Learn about this independent Nepal government jobs and exam preparation platform.'],
  '/contact': ['Contact SarkariSajha', 'Contact the editorial team for support, questions and vacancy corrections.'],
  '/disclaimer': ['Disclaimer – SarkariSajha', 'SarkariSajha is independent. Verify each vacancy with the issuing authority before applying.'],
  '/privacy': ['Privacy policy – SarkariSajha', 'How SarkariSajha handles personal information and account data.'],
  '/terms': ['Terms of service – SarkariSajha', 'Terms for using vacancy notices, exam resources and account services.'],
};
const escape = (s: unknown) => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const link = (path: string, label: string) => '<li><a href="' + escape(path) + '">' + escape(label) + '</a></li>';
const visible = (v: Vac) => isVacancyPubliclyVisible(v as any);
export function robots(all: Vac[]) {
  const paths = ['/api/vacancies?flat=true', '/api/announcements', '/api/quizzes', '/api/syllabus',
    '/api/vacancies?deadline=active&sortBy=deadline_soonest&page=1&limit=12',
    ...all.filter(visible).map(v => '/api/vacancies/' + encodeURIComponent(v.slug || v.id))];
  return ['User-agent: *', 'Allow: /', 'Disallow: /api/', ...paths.map(p => 'Allow: ' + p + '$'),
    '', 'Sitemap: ' + site + '/sitemap.xml', ''].join('\n');
}

// Non-JS fallback is identical for every user agent. React owns the existing UI.
export function publicHead(path: string, all: Vac[]) {
  const jobs = all.filter(visible);
  const exam = OFFICIAL_SYLLABI.find(p => path === '/syllabus/' + p.slug || path === '/syllabus/' + p.id);
  const job = jobs.find(v => [v.slug, v.id].some(s => s && path === '/vacancies/' + encodeURIComponent(s)));
  if (job) path = '/vacancies/' + encodeURIComponent(job.slug || job.id);
  if (exam) path = '/syllabus/' + exam.slug;
  const meta = job ? vacancyMeta(job) : exam ? syllabusMeta(exam) : Object.hasOwn(pages,path)
    ? { title: pages[path][0], description: pages[path][1] } : null;
  if (!meta) return null;
  const items = path === '/' ? jobs.map(v => link('/vacancies/' + encodeURIComponent(v.slug || v.id), v.title))
    : path === '/syllabus' ? OFFICIAL_SYLLABI.map(p => link('/syllabus/' + p.slug, p.shortName)) : [];
  const fallback = '<noscript><main><h1>' + escape(job?.title || meta.title) + '</h1><p>' +
    escape(meta.description) + '</p>' + (items.length ? '<ul>' + items.join('') + '</ul>' : '') +
    '<a href="/">Vacancies</a> · <a href="/syllabus">Syllabus</a> · <a href="/quiz">Quiz</a></main></noscript>';
  return { ...meta, canonical: site + path, fallback, schema: job && jobPosting(job) };
}

export async function searchHTML(res: Response, pathname: string, load: () => Promise<{ all: Vac[] }>) {
  let path = pathname.replace(/\/+$/, '') || '/';
  if (['/home','/vacancies','/jobs','/vacancy'].includes(path)) path = '/';
  path = path.replace(/^\/(vacancy|jobs)\//, '/vacancies/');
  if (path === '/privacy-policy') path = '/privacy';
  if (path === '/terms-of-service') path = '/terms';
  const detail = path.startsWith('/vacancies/');
  let all: Vac[] = [];
  try {
    if (path === '/' || detail) all = (await load()).all;
  } catch {
    // Leave the SPA usable if storage is temporarily unavailable.
    if (detail) return res;
  }
  const meta = publicHead(path, all);
  const out = new Response(res.body, res);
  out.headers.delete('ETag');
  out.headers.delete('Last-Modified');
  out.headers.set('Cache-Control', 'private, no-cache');
  if (!meta) {
    if (!path.startsWith('/syllabus/')) out.headers.set('X-Robots-Tag', 'noindex');
    return out;
  }
  const attr = (name: string, value: string) => ({ element(el: Element) { el.setAttribute(name, value); } });
  return new HTMLRewriter()
    .on('title', { element(el) { el.setInnerContent(meta.title); } })
    .on('link[rel="canonical"]', attr('href', meta.canonical))
    .on('meta[property="og:url"]', attr('content', meta.canonical))
    .on('meta[property="og:title"]', attr('content', meta.title))
    .on('meta[name="twitter:title"]', attr('content', meta.title))
    .on('meta[name="description"]', attr('content', meta.description))
    .on('meta[property="og:description"]', attr('content', meta.description))
    .on('meta[name="twitter:description"]', attr('content', meta.description))
    .on('head', { element(el) {
      if (meta.schema) el.append('<script type="application/ld+json" id="job-posting-schema">' +
        JSON.stringify(meta.schema).replace(/</g, '\\u003c') + '</script>', { html:true });
    } })
    .on('body', { element(el) { el.prepend(meta.fallback, { html:true }); } })
    .transform(out);
}
