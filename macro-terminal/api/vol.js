// Volatility complex for the Hedging Pressure gauge.
// GET /api/vol → { vix9d, vix, vix3m, vix6m, vvix, skew, hist: {vix:[{d,c}], vvix:[{d,c}]} }
// Source: Yahoo Finance chart API (keyless).

const SYMBOLS = { vix9d: '^VIX9D', vix: '^VIX', vix3m: '^VIX3M', vix6m: '^VIX6M', vvix: '^VVIX', skew: '^SKEW' };
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; implied-macro/2.0; personal dashboard)' };

let cached = null;
const CACHE_TTL_MS = 20 * 60 * 1000;

export default async function handler(req, res) {
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    res.setHeader('x-cache', 'HIT');
    res.status(200).json(cached.data);
    return;
  }
  const out = { hist: {} };
  const results = await Promise.allSettled(Object.entries(SYMBOLS).map(async ([key, sym]) => {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=6mo&interval=1d`;
    const r = await fetch(url, { headers: UA });
    if (!r.ok) throw new Error(`${sym} HTTP ${r.status}`);
    const j = await r.json();
    const res0 = j?.chart?.result?.[0];
    const ts = res0?.timestamp || [];
    const closes = res0?.indicators?.quote?.[0]?.close || [];
    const dated = ts.map((t, i) => ({ d: new Date(t * 1000).toISOString().slice(0, 10), c: closes[i] }))
      .filter(x => Number.isFinite(x.c));
    if (!dated.length) throw new Error(`${sym}: empty`);
    return [key, dated];
  }));
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    const [key, dated] = r.value;
    out[key] = dated[dated.length - 1].c;
    if (['vix','vvix','vix9d','vix3m','vix6m'].includes(key)) out.hist[key] = dated.slice(-66);
  }
  // Need at least VIX and one term point to be useful
  if (out.vix === undefined || (out.vix3m === undefined && out.vix9d === undefined)) {
    res.status(502).json({ error: 'Volatility data unavailable from Yahoo right now.' });
    return;
  }
  cached = { at: Date.now(), data: out };
  res.setHeader('cache-control', 's-maxage=1200, stale-while-revalidate=2400');
  res.status(200).json(out);
}
