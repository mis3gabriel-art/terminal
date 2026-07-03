// Vercel serverless function: proxies FRED so the API key never reaches the browser.
// GET /api/fred?series=WALCL&start=2023-01-01

const ALLOWED_SERIES = new Set([
  'DFF',        // Effective Federal Funds Rate (daily)
  'DGS2',       // 2-Year Treasury yield
  'DGS10',      // 10-Year Treasury yield
  'T10Y2Y',     // 10Y minus 2Y spread
  'WALCL',      // Fed balance sheet total assets (H.4.1, weekly)
  'RRPONTSYD',  // Overnight Reverse Repo
  'CPIAUCSL',   // CPI (all items, monthly)
  'UNRATE',     // Unemployment rate
  'T10YIE',     // 10-Year breakeven inflation
  'VIXCLS',     // VIX
  'NFCI',       // Chicago Fed National Financial Conditions Index
  'SOFR',       // Secured Overnight Financing Rate
  'IORB',       // Interest on Reserve Balances
  'DFEDTARU',   // Fed target range, upper
  'DFEDTARL',   // Fed target range, lower
  'BAMLH0A0HYM2', // ICE BofA High-Yield OAS
  'DFII10',     // 10-Year TIPS real yield
  'ICSA',       // Initial jobless claims
  'DCOILWTICO', // WTI crude oil spot
  'DGS3MO',     // 3-Month Treasury
  'DGS1',       // 1-Year Treasury
  'DGS5',       // 5-Year Treasury
  'DGS30',      // 30-Year Treasury
  'PCEPILFE',   // Core PCE price index (Fed's target measure)
  'WTREGEN',    // Treasury General Account
  'GDPNOW',     // Atlanta Fed GDPNow estimate
  'SAHMREALTIME', // Sahm rule recession indicator
  'PAYEMS',     // Nonfarm payrolls (level, thousands)
  'JTSJOL',     // JOLTS job openings (thousands)
]);

// In-memory cache (persists while the serverless instance is warm)
const cache = new Map();
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes — macro data moves slowly

export default async function handler(req, res) {
  const { series, start } = req.query;

  if (!series || !ALLOWED_SERIES.has(series)) {
    res.status(400).json({ error: 'Unknown or missing series id.' });
    return;
  }

  const apiKey = process.env.FRED_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: 'FRED_API_KEY is not set on the server. Add it in your Vercel project settings under Environment Variables.' });
    return;
  }

  const startDate = /^\d{4}-\d{2}-\d{2}$/.test(start || '') ? start : defaultStart();
  const cacheKey = `${series}:${startDate}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    res.setHeader('x-cache', 'HIT');
    res.status(200).json(hit.data);
    return;
  }

  const url = new URL('https://api.stlouisfed.org/fred/series/observations');
  url.searchParams.set('series_id', series);
  url.searchParams.set('api_key', apiKey);
  url.searchParams.set('file_type', 'json');
  url.searchParams.set('observation_start', startDate);

  try {
    const upstream = await fetch(url);
    if (!upstream.ok) {
      const text = await upstream.text();
      res.status(upstream.status).json({ error: `FRED responded ${upstream.status}`, detail: text.slice(0, 300) });
      return;
    }
    const json = await upstream.json();
    // Trim payload: only what the frontend needs
    const observations = (json.observations || [])
      .filter(o => o.value !== '.')
      .map(o => ({ date: o.date, value: Number(o.value) }));
    const data = { series, observations };
    cache.set(cacheKey, { at: Date.now(), data });
    res.setHeader('cache-control', 's-maxage=1800, stale-while-revalidate=3600');
    res.status(200).json(data);
  } catch (err) {
    res.status(502).json({ error: 'Failed to reach FRED.', detail: String(err).slice(0, 200) });
  }
}

function defaultStart() {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 3);
  return d.toISOString().slice(0, 10);
}
