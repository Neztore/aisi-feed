import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePosts } from '../src/parse.js';
import { renderFeed } from '../src/rss.js';
import { fixture, parseFeed } from './helpers.js';

const BLOG_URL = 'https://www.aisi.gov.uk/blog';
const post = (fields) => ({ url: `${BLOG_URL}/x`, title: 'X', summary: '', category: '', date: null, ...fields });

test('renders valid RSS 2.0 with the expected channel and items', () => {
  const posts = parsePosts(fixture('blog.html'), BLOG_URL);
  const xml = renderFeed(posts, { blogUrl: BLOG_URL, updated: new Date('2026-12-02T12:00:00Z'), selfUrl: 'http://localhost:8081/aisi.xml' });
  const channel = parseFeed(xml);

  assert.equal(channel.title, 'AISI Blog | The AI Security Institute');
  assert.equal(channel.link, BLOG_URL);
  assert.equal(channel.language, 'en-gb');
  assert.equal(channel.lastBuildDate, 'Wed, 02 Dec 2026 12:00:00 GMT');
  assert.equal(channel['atom:link']['@_href'], 'http://localhost:8081/aisi.xml');
  assert.equal(channel.item.length, 100);

  const [first] = channel.item;
  assert.equal(first.title, posts[0].title);
  assert.equal(first.link, posts[0].url);
  assert.equal(first.guid['#text'], posts[0].url);
  assert.equal(first.pubDate, posts[0].date.toUTCString());
  assert.equal(first.description, posts[0].summary);
  assert.equal(first.category, posts[0].category);
});

test('omits pubDate, description, category and self link when unknown', () => {
  const channel = parseFeed(renderFeed([post()], { blogUrl: BLOG_URL, updated: new Date() }));
  assert.deepEqual(Object.keys(channel.item[0]).sort(), ['guid', 'link', 'title']);
  assert.equal(channel['atom:link'], undefined);
});

test('escapes special characters', () => {
  const xml = renderFeed(
    [post({ title: 'Tom & Jerry <b>"quoted"</b>', summary: 'a < b && c > d', category: 'R&D' })],
    { blogUrl: BLOG_URL, updated: new Date(), selfUrl: 'http://h/aisi.xml?a=1&b=2' },
  );
  const [item] = parseFeed(xml).item;
  assert.equal(item.title, 'Tom & Jerry <b>"quoted"</b>');
  assert.equal(item.description, 'a < b && c > d');
  assert.equal(item.category, 'R&D');
  assert.ok(xml.includes('href="http://h/aisi.xml?a=1&amp;b=2"'));
});
