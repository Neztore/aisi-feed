import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, parseDate, parsePosts } from '../src/parse.js';
import { fixture } from './helpers.js';

const BLOG_URL = 'https://www.aisi.gov.uk/blog';
const BLOG = fixture('blog.html');

test('parses every post card on the blog index, one per post', () => {
  const posts = parsePosts(BLOG, BLOG_URL);
  assert.equal(posts.length, 100); // each card links to its post twice
  assert.equal(new Set(posts.map((p) => p.url)).size, 100);

  const p = posts.find((x) => x.url.endsWith('/a-pipeline-for-transcript-analysis-using-inspect-scout'));
  assert.deepEqual({ ...p, date: p.date.toISOString() }, {
    url: 'https://www.aisi.gov.uk/blog/a-pipeline-for-transcript-analysis-using-inspect-scout',
    title: 'A pipeline for transcript analysis using Inspect Scout',
    summary: 'We outline a step-by-step pipeline for using our open-source transcript analysis tool, Inspect Scout.',
    category: 'Science of Evaluations',
    date: '2026-02-25T00:00:00.000Z',
  });

  for (const x of posts) {
    assert.match(x.url, /^https:\/\/www\.aisi\.gov\.uk\/blog\/[a-z0-9-]+$/);
    assert.ok(x.title && x.date && x.category, x.url);
  }
  assert.ok(posts.some((x) => x.category === 'Cyber & Autonomous Systems'), 'HTML entities decoded');
});

test('posts come out newest first', () => {
  const dates = parsePosts(BLOG, BLOG_URL).map((p) => p.date.getTime());
  assert.deepEqual(dates, [...dates].sort((a, b) => b - a));
});

test('tolerates missing fields and ignores non-post links', () => {
  const html = `
    <a href="/blog">All posts</a>
    <div role="listitem"><a href="/blog/one"><h3 fs-list-field="title">One</h3></a><a href="/blog/one">Read</a></div>
    <div role="listitem"><a href="/blog/two?ref=x"><h3 fs-list-field="title">Two</h3></a>
      <p fs-list-field="date">Jan 5, 2025</p><p fs-list-field="category">Engineering</p></div>
    <div role="listitem"><a href="https://example.com/blog/three"><h3 fs-list-field="title">Three</h3></a></div>
    <div role="listitem"><a href="/blog/four"><h3 fs-list-field="title"> </h3></a></div>`;
  const rows = parsePosts(html, BLOG_URL).map((p) => [p.url, p.title, p.summary, p.category, p.date?.toISOString() ?? null]);
  assert.deepEqual(rows, [
    ['https://www.aisi.gov.uk/blog/two', 'Two', '', 'Engineering', '2025-01-05T00:00:00.000Z'],
    ['https://www.aisi.gov.uk/blog/one', 'One', '', '', null],
  ]);
});

test('returns no posts for a page without cards', () => {
  assert.deepEqual(parsePosts('<html><body>maintenance</body></html>', BLOG_URL), []);
});

test('parses display dates as midnight UTC', () => {
  assert.equal(parseDate('Mar 23, 2026').toISOString(), '2026-03-23T00:00:00.000Z');
  assert.equal(parseDate(' Sep 7, 2023 ').toISOString(), '2023-09-07T00:00:00.000Z');
  for (const bad of ['Feb 31, 2026', 'Foo 1, 2026', 'March 5, 2026', '2026-03-23', '', undefined]) {
    assert.equal(parseDate(bad), null, String(bad));
  }
});

test('clean collapses whitespace and handles missing values', () => {
  assert.equal(clean('  a\n\t b  c '), 'a b c');
  assert.equal(clean(undefined), '');
});
