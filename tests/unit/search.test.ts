import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publicHead, robots } from '../../worker/src/lib/search';
import { jobPosting } from '../../src/utils/searchMeta';

const job = { id:'a', slug:'engineer', title:'Engineer <civil>', status:'published',
  organization:'Province PSC', province:'Gandaki', description:'MEMBER ONLY',
  application_deadline:'2031-02-01', published_at:'2020-01-02' };
const jobs = [job, {...job, slug:'hidden', title:'Draft', status:'draft'}];

test('crawl rules target guest data only and follow current public slugs', () => {
  const rules = robots(jobs);
  assert.ok(rules.includes('Allow: /api/vacancies?flat=true$'));
  assert.ok(rules.includes('Allow: /api/vacancies/engineer$'));
  assert.ok(rules.includes('Disallow: /api/'));
  assert.doesNotMatch(rules,/hidden|includeUnpublished|admin|user\/|Allow: \/api\/vacancies\/\*/);
});
test('job and syllabus responses keep locked fields out and escape fallback links', () => {
  const home = publicHead('/',jobs)!;
  assert.match(home.fallback,/href="\/vacancies\/engineer"/);
  assert.doesNotMatch(home.fallback,/Draft|<civil>/);
  assert.equal(publicHead('/vacancies/hidden',jobs),null);
  const meta = publicHead('/vacancies/engineer',jobs)!;
  assert.equal(meta.canonical,'https://sarkari-sajha.com/vacancies/engineer');
  assert.doesNotMatch(JSON.stringify(meta),/MEMBER ONLY/);
  assert.match(publicHead('/syllabus/kharidar',[])!.title,/Kharidar/);
  assert.equal(publicHead('/dashboard',jobs),null);
});
test('Nepal deadline and status control job eligibility without invented facts', () => {
  const end = Date.parse('2031-02-01T18:14:59Z');
  assert.ok(jobPosting(job,end));
  assert.equal(jobPosting(job,end+1),null);
  for(const extra of [{status:'expired'},{status:'draft'},{province:null},{published_at:''},{title:'Doctor, Nurse, Engineer'}])
    assert.equal(jobPosting({...job,...extra},end),null);
});

test('titles distinguish services and exam centres are not job locations', () => {
  const v = { ...job, title:'Engineer (Civil, Sanitary / Local Civil)', position:'Engineer', district:'Exam centre: Hetauda' };
  const meta = publicHead('/vacancies/engineer',[v])!;
  assert.match(meta.title,/Civil, Sanitary/);
  assert.equal(meta.schema?.jobLocation.address.addressLocality,undefined);
  assert.equal(meta.schema?.jobLocation.address.addressRegion,'Gandaki');
});
