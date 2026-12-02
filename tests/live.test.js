// Opt-in: `npm run test:live` (LIVE=1) scrapes the real https://www.aisi.gov.uk/blog.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.js';
import { parseFeed, serve } from './helpers.js';

test('live site produces a valid feed', { skip: process.env.LIVE !== '1' && 'set LIVE=1 to run' }, async () => {
  const app = createApp();
  await app.scrape();
  const srv = await serve(app.handler);
  try {
    const res = await srv.request('/aisi.xml');
    assert.equal(res.status, 200);
    const items = parseFeed(await res.text()).item;
    assert.ok(items.length >= 10, `only ${items.length} items`);
    for (const it of items) {
      assert.ok(it.title, 'title');
      assert.match(it.link, /^https:\/\/www\.aisi\.gov\.uk\/blog\//);
      assert.ok(!Number.isNaN(Date.parse(it.pubDate)), `pubDate for ${it.link}`);
    }
  } finally { await srv.close(); }
});
