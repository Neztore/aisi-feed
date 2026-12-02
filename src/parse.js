// Parses the AISI blog index page (a Webflow site) into a list of posts.
import * as cheerio from 'cheerio';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DATE_RE = /^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/;
const POST_PATH_RE = /^\/blog\/[A-Za-z0-9][A-Za-z0-9_-]*$/;

// Card fields are marked with Finsweet list attributes, which are more stable than
// Webflow's generated class names. Each card is a Webflow CMS item (role="listitem").
const CARD = '[role="listitem"]';
const field = (name) => `[fs-list-field="${name}"]`;

/** Collapses whitespace and trims; null/undefined become ''. */
export const clean = (s) => (s ?? '').replace(/\s+/g, ' ').trim();

/** Parses a display date like "Mar 23, 2026" as midnight UTC. Returns null if invalid. */
export function parseDate(text) {
  const m = DATE_RE.exec(clean(text));
  if (!m) return null;
  const [, mon, day, year] = m;
  const month = MONTHS.indexOf(mon);
  const date = new Date(Date.UTC(Number(year), month, Number(day)));
  // Reject unknown months and impossible days such as "Feb 31".
  return month >= 0 && date.getUTCDate() === Number(day) ? date : null;
}

/**
 * Parses the blog index HTML into posts, newest first, one per post URL.
 * @returns {{url: string, title: string, summary: string, category: string, date: Date | null}[]}
 */
export function parsePosts(html, baseUrl) {
  const $ = cheerio.load(html);
  const posts = new Map();

  $(field('title')).each((order, el) => {
    const title = $(el);
    const card = title.closest(CARD).length ? title.closest(CARD) : title.parent();
    const path = postPath($, title, card);
    if (!path || posts.has(path)) return; // each card links to its post twice

    const text = (name) => clean(card.find(field(name)).first().text());
    const post = {
      url: new URL(path, baseUrl).href,
      title: clean(title.text()),
      summary: text('description'),
      category: text('category'),
      date: parseDate(text('date')),
    };
    if (post.title) posts.set(path, { post, order });
  });

  return [...posts.values()].sort(newestFirst).map(({ post }) => post);
}

// The first same-site /blog/<slug> link around or inside the card, without query/fragment.
function postPath($, title, card) {
  const hrefs = [title.closest('a').attr('href'), ...card.find('a[href]').map((_, a) => $(a).attr('href')).get()];
  return hrefs.map((h) => h?.split(/[?#]/)[0]).find((h) => h && POST_PATH_RE.test(h));
}

// Newest first; same-day posts keep page order; undated posts go last.
function newestFirst(a, b) {
  const time = ({ post }) => post.date?.getTime() ?? -Infinity;
  return time(b) - time(a) || a.order - b.order;
}
