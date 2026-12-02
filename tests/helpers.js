import fs from 'node:fs';
import http from 'node:http';
import { XMLParser, XMLValidator } from 'fast-xml-parser';

export const fixture = (name) => fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

// Parse RSS like a feed reader would: must be well-formed XML with rss/channel.
export function parseFeed(xml) {
  const valid = XMLValidator.validate(xml);
  if (valid !== true) throw new Error(`invalid XML: ${JSON.stringify(valid.err)}`);
  const doc = new XMLParser({ ignoreAttributes: false, isArray: (n) => n === 'item' }).parse(xml);
  if (doc.rss?.['@_version'] !== '2.0' || !doc.rss.channel) throw new Error('not an RSS 2.0 document');
  return doc.rss.channel;
}

// Fake fetch: `respond()` returns a body string, a status number, or throws. Records calls.
export function fakeFetch(respond) {
  const fn = async (url) => {
    fn.calls.push(url);
    const r = respond(url);
    return typeof r === 'number' ? new Response('', { status: r }) : new Response(r, { status: 200 });
  };
  fn.calls = [];
  return fn;
}

// Start a handler on an ephemeral port.
export async function serve(handler) {
  const server = http.createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    request: (path, init) => fetch(base + path, init),
    close: () => new Promise((r) => server.close(r)),
  };
}

// Silence the app's console logging during a test, capturing it instead.
export function captureLogs(t) {
  const lines = [];
  t.mock.method(console, 'log', (l) => lines.push(JSON.parse(l)));
  t.mock.method(console, 'error', (l) => lines.push(JSON.parse(l)));
  return lines;
}
