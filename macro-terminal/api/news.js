// Vercel serverless function: aggregates free macro news via RSS.
// GET /api/news  → { items: [{ source, title, link, date }] }
// No API key needed. Feeds are fetched server-side, so CORS is not an issue.

const FEEDS = [
  { source: 'Federal Reserve', channel: 'markets', url: 'https://www.federalreserve.gov/feeds/press_all.xml' },
  { source: 'BLS',             channel: 'markets', url: 'https://www.bls.gov/feed/news_release/bls_latest.rss' },
  { source: 'CNBC Economy',    channel: 'markets', url: 'https://www.cnbc.com/id/20910258/device/rss/rss.html' },
  { source: 'Congress.gov',    channel: 'policy',  url: 'https://www.congress.gov/rss/most-viewed-bills.xml' },
];

let cached = null;
const CACHE_TTL_MS = 15 * 60 * 1000;

export default async function handler(req, res) {
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    res.setHeader('x-cache', 'HIT');
    res.status(200).json(cached.data);
    return;
  }

  const results = await Promise.allSettled(
    FEEDS.map(async f => {
      const r = await fetch(f.url, { headers: { 'user-agent': 'macro-terminal/1.0 (personal dashboard)' } });
      if (!r.ok) throw new Error(`${f.source} HTTP ${r.status}`);
      return parseRss(await r.text(), f.source, f.channel);
    })
  );

  const items = results
    .filter(r => r.status === 'fulfilled')
    .flatMap(r => r.value)
    .filter(i => i.title && i.link)
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 30);

  const failed = results
    .map((r, i) => (r.status === 'rejected' ? FEEDS[i].source : null))
    .filter(Boolean);

  const data = { items, failed };
  if (items.length) cached = { at: Date.now(), data };
  res.setHeader('cache-control', 's-maxage=900, stale-while-revalidate=1800');
  res.status(200).json(data);
}

// Minimal RSS parser — no dependencies. Handles <item>, CDATA, and basic entities.
function parseRss(xml, source, channel) {
  const items = [];
  const itemBlocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  for (const block of itemBlocks.slice(0, 15)) {
    items.push({
      source,
      channel,
      title: clean(pick(block, 'title')),
      link: clean(pick(block, 'link')),
      date: clean(pick(block, 'pubDate')) || clean(pick(block, 'dc:date')),
    });
  }
  return items;
}

function pick(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
  return m ? m[1] : '';
}

function clean(s) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
}
