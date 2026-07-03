// Sector ETF performance for the heatmap + rate sensitivity.
// GET /api/sectors → { sectors: [{ ticker, name, d1, m1, closes: [{d, c}] }], source }
// Primary: Yahoo Finance chart API (keyless). Fallback: Stooq CSV (keyless).

const TICKERS = [
  ['XLK', 'Technology'], ['XLF', 'Financials'], ['XLE', 'Energy'],
  ['XLV', 'Health Care'], ['XLY', 'Cons. Discretionary'], ['XLP', 'Staples'],
  ['XLI', 'Industrials'], ['XLU', 'Utilities'], ['XLB', 'Materials'],
  ['XLRE', 'Real Estate'], ['XLC', 'Comm. Services'], ['SPY', 'S&P 500'],
];
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; implied-macro/2.0; personal dashboard)' };

let cached = null;
const CACHE_TTL_MS = 30 * 60 * 1000;

export default async function handler(req, res) {
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    res.setHeader('x-cache', 'HIT');
    res.status(200).json(cached.data);
    return;
  }
  let sectors = [], source = 'yahoo';
  sectors = await tryAll(fetchYahoo);
  if (sectors.length < 8) { source = 'stooq'; sectors = await tryAll(fetchStooq); }

  if (sectors.length < 8) {
    res.status(502).json({ error: 'Sector data unavailable from both Yahoo and Stooq right now.' });
    return;
  }
  const data = { sectors, source };
  cached = { at: Date.now(), data };
  res.setHeader('cache-control', 's-maxage=1800, stale-while-revalidate=3600');
  res.status(200).json(data);
}

async function tryAll(fn) {
  const results = await Promise.allSettled(TICKERS.map(([t, n]) => fn(t, n)));
  return results.filter(r => r.status === 'fulfilled').map(r => r.value);
}

function summarize(ticker, name, dated) {
  if (dated.length < 23) throw new Error(`${ticker}: not enough history`);
  const c = dated.map(x => x.c);
  const last = c[c.length - 1];
  return {
    ticker, name,
    d1: (last / c[c.length - 2] - 1) * 100,
    m1: (last / c[c.length - 22] - 1) * 100,
    closes: dated.slice(-70),
  };
}

async function fetchYahoo(ticker, name) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?range=6mo&interval=1d`;
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${ticker} yahoo HTTP ${r.status}`);
  const j = await r.json();
  const res0 = j?.chart?.result?.[0];
  const ts = res0?.timestamp || [];
  const closes = res0?.indicators?.quote?.[0]?.close || [];
  const dated = ts.map((t, i) => ({ d: new Date(t * 1000).toISOString().slice(0, 10), c: closes[i] }))
    .filter(x => Number.isFinite(x.c));
  return summarize(ticker, name, dated);
}

async function fetchStooq(ticker, name) {
  const r = await fetch(`https://stooq.com/q/d/l/?s=${ticker.toLowerCase()}.us&i=d`, { headers: UA });
  if (!r.ok) throw new Error(`${ticker} stooq HTTP ${r.status}`);
  const rows = (await r.text()).trim().split('\n').slice(1);
  const dated = rows.map(l => { const p = l.split(','); return { d: p[0], c: Number(p[4]) }; })
    .filter(x => Number.isFinite(x.c));
  return summarize(ticker, name, dated);
}
