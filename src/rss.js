// Renders a list of posts as an RSS 2.0 document.
import { Feed } from 'feed';

const TITLE = 'AISI Blog | The AI Security Institute';
const DESCRIPTION = 'Posts from the UK AI Security Institute blog. Unofficial feed generated from the blog index.';

/**
 * @param {ReturnType<typeof import('./parse.js').parsePosts>} posts
 * @param {{blogUrl: string, updated: Date, selfUrl?: string}} options
 * @returns {string} RSS 2.0 XML
 */
export function renderFeed(posts, { blogUrl, updated, selfUrl }) {
  const feed = new Feed({
    title: TITLE,
    description: DESCRIPTION,
    id: blogUrl,
    link: blogUrl,
    language: 'en-gb',
    updated,
    generator: 'aisi-feed',
    copyright: '',
    feedLinks: selfUrl ? { rss: selfUrl } : undefined,
  });

  for (const post of posts) {
    feed.addItem({
      title: post.title,
      id: post.url,
      link: post.url,
      description: post.summary || undefined,
      date: post.date ?? undefined,
      category: post.category ? [{ name: post.category }] : undefined,
    });
  }

  return feed.rss2();
}
