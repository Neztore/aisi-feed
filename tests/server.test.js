import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.js';
import { fixture, parseFeed, fakeFetch, serve, captureLogs } from './helpers.js';

const BLOG = fixture('blog.html');

test('scrape replaces the in-memory list on success', async (t) => {
  captureLogs(t);
  let html = '<div role="listitem"><a href="/blog/a"><h3 fs-list-field="title">A</h3></a></div>';
  const app = createApp({ fetch: fakeFetch(() => html) });

  await app.scrape();
  assert.deepEqual(app.state.posts.map((p) => p.title), ['A']);

  html = BLOG;
  await app.scrape();
  assert.equal(app.state.posts.length, 100);
});

test('scrape keeps the previous list and logs an error on 0 posts, HTTP errors and network errors', async (t) => {
  const logs = captureLogs(t);
  let respond = () => BLOG;
  const app = createApp({ fetch: fakeFetch(() => respond()) });
  await app.scrape();
  const { posts, updated } = app.state;
  assert.equal(posts.length, 100);

  const failures = [
    () => '<html><body>maintenance</body></html>',
    () => 500,
    () => { throw new TypeError('fetch failed'); },
  ];
  for (const failure of failures) {
    respond = failure;
    await app.scrape();
    assert.equal(app.state.posts, posts);
    assert.equal(app.state.updated, updated);
  }

  assert.deepEqual(logs.filter((l) => l.level === 'error').map((l) => l.msg), [
    'scrape found 0 posts; keeping previous list',
    'scrape failed; keeping previous list',
    'scrape failed; keeping previous list',
  ]);
});

test('serves 503 before the first scrape, then the feed; requests never fetch upstream', async (t) => {
  captureLogs(t);
  const fetch = fakeFetch(() => BLOG);
  const app = createApp({ fetch });
  const srv = await serve(app.handler);
  t.after(srv.close);

  assert.equal((await srv.request('/aisi.xml')).status, 503);
  assert.equal(fetch.calls.length, 0);

  await app.scrape();
  const res = await srv.request('/aisi.xml');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'application/rss+xml; charset=utf-8');
  const channel = parseFeed(await res.text());
  assert.equal(channel.item.length, 100);
  assert.match(channel['atom:link']['@_href'], /^http:\/\/127\.0\.0\.1:\d+\/aisi\.xml$/);

  await srv.request('/aisi.xml');
  assert.equal(fetch.calls.length, 1);
});

test('serves healthz, 404 and 405', async (t) => {
  const app = createApp({ fetch: fakeFetch(() => BLOG) });
  const srv = await serve(app.handler);
  t.after(srv.close);

  const health = await srv.request('/healthz');
  assert.equal(health.status, 200);
  assert.equal(await health.text(), 'ok\n');
  assert.equal((await srv.request('/nope')).status, 404);
  assert.equal((await srv.request('/aisi.xml', { method: 'POST' })).status, 405);
});
