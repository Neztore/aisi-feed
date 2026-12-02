#!/usr/bin/env node
// Scrapes the AISI blog index on a timer and serves the posts as RSS.
import http from 'node:http';
import { parsePosts } from './parse.js';
import { renderFeed } from './rss.js';

const DEFAULT_BLOG_URL = 'https://www.aisi.gov.uk/blog';
const USER_AGENT = 'aisi-feed (RSS feed generator)';
const FETCH_TIMEOUT_MS = 30_000;

const log = {
  info: (msg, extra) => console.log(JSON.stringify({ ts: new Date().toISOString(), level: 'info', msg, ...extra })),
  error: (msg, extra) => console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'error', msg, ...extra })),
};

export function createApp({ blogUrl = DEFAULT_BLOG_URL, fetch = globalThis.fetch } = {}) {
  const state = { posts: [], updated: null };

  /** Fetches the index and replaces the in-memory posts. Keeps the old list on any failure. */
  async function scrape() {
    try {
      const res = await fetch(blogUrl, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const posts = parsePosts(await res.text(), blogUrl);
      if (posts.length === 0) {
        log.error('scrape found 0 posts; keeping previous list', { url: blogUrl, kept: state.posts.length });
        return;
      }
      state.posts = posts;
      state.updated = new Date();
      log.info('scrape ok', { posts: posts.length });
    } catch (err) {
      log.error('scrape failed; keeping previous list', { url: blogUrl, error: String(err.message ?? err), kept: state.posts.length });
    }
  }

  function handler(req, res) {
    const path = (req.url ?? '/').split('?')[0];
    const reply = (status, type, body, headers = {}) => {
      res.writeHead(status, { 'Content-Type': type, ...headers });
      res.end(req.method === 'HEAD' ? undefined : body);
    };

    if (path !== '/aisi.xml' && path !== '/healthz') return reply(404, 'text/plain', 'not found\n');
    if (req.method !== 'GET' && req.method !== 'HEAD') return reply(405, 'text/plain', 'method not allowed\n', { Allow: 'GET, HEAD' });
    if (path === '/healthz') return reply(200, 'text/plain', 'ok\n');
    if (!state.updated) return reply(503, 'text/plain', 'no posts scraped yet\n', { 'Retry-After': '60' });

    const selfUrl = req.headers.host ? `http://${req.headers.host}/aisi.xml` : undefined;
    const xml = renderFeed(state.posts, { blogUrl, updated: state.updated, selfUrl });
    reply(200, 'application/rss+xml; charset=utf-8', xml);
  }

  return { state, scrape, handler };
}

function main() {
  const port = Number(process.env.PORT || 8081);
  const bind = process.env.BIND || '0.0.0.0';
  const intervalSeconds = Number(process.env.SCRAPE_INTERVAL_SECONDS || 3 * 60 * 60);
  const app = createApp({ blogUrl: process.env.BLOG_URL || DEFAULT_BLOG_URL });

  app.scrape();
  setInterval(app.scrape, intervalSeconds * 1000);

  const server = http.createServer(app.handler);
  server.listen(port, bind, () => log.info('listening', { bind, port, intervalSeconds }));
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close(() => process.exit(0)));
}

if (import.meta.main) main();
