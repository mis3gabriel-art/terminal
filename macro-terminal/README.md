# IMPLIED MACRO

A free Bloomberg-style macro terminal: a widget board that pulls Federal Reserve and market data (Fed Funds, Treasury yields, the H.4.1 balance sheet, reverse repo, CPI, unemployment, breakevens, VIX, financial conditions) and translates it into three plain-language sentiment gauges: **Policy stance**, **Liquidity**, and **Risk appetite**.

Your friends just visit a URL — the FRED API key stays hidden on the server.

## 1. Get a free FRED API key (2 minutes)

1. Go to https://fred.stlouisfed.org/docs/api/api_key.html
2. Create a free account and request a key. It's issued instantly.

## 2. Run it locally

**Windows, the easy way:** double-click `start-terminal.bat`. It starts the server and opens your browser. Done. (Your FRED key is stored inside that file — edit it in Notepad if you ever change keys.)

**Manual way (Mac/Linux or if you prefer):**

Requires Node 18+.

```bash
FRED_API_KEY=your_key_here node server.js
# open http://localhost:3000
```

On Windows (PowerShell): `$env:FRED_API_KEY="your_key_here"; node server.js`

## 3. Deploy free so friends can use it (Vercel)

1. Push this folder to a GitHub repo (or drag-and-drop at vercel.com/new).
2. On https://vercel.com, click **Add New → Project** and import the repo. No framework settings needed — Vercel auto-detects the static `index.html` and the `api/fred.js` serverless function.
3. Before deploying, open **Environment Variables** and add:
   - Name: `FRED_API_KEY`
   - Value: your key
4. Deploy. Share the `something.vercel.app` URL with your friends.

FRED's free tier allows 120 requests/minute per key. The proxy caches responses for 30 minutes and Vercel's edge caches them too, so even a group of friends won't come close to the limit.

## What the gauges mean

- **Policy stance (dovish ↔ hawkish):** CPI vs. the 2% target, 10-year breakeven inflation expectations, and the 6-month change in the Fed Funds rate.
- **Liquidity (draining ↔ expanding):** 13-week change in the Fed balance sheet (H.4.1 / WALCL), the overnight reverse repo drawdown, and the Chicago Fed NFCI.
- **Risk appetite (risk-off ↔ risk-on):** VIX level, the 2s10s yield-curve slope, and financial conditions.

Each gauge is a transparent −100…+100 heuristic. The formulas live in `index.html` (`computeSentiment`) — tweak the weights to match your own view of what matters.

## Interactivity, vol suite & the terminal wire

- **Interactive charts**: every line chart has a hover crosshair and tooltip with exact dated values for each series.
- **Generic 3D engine**: the yield surface and a new **Vol Surface 3D** (VIX term structure through the last 3 months) both run on it — drag to rotate. More surfaces can be added on any grid of data.
- **Vol & Hedging Flow widget**: 3M−spot VIX spread history (term-structure inversion = urgent hedging), volatility risk premium (VIX vs 21-day realized vol computed from SPY), and the VVIX/VIX ratio.
- **Adaptive board**: fewer enabled widgets → wider, bigger panels automatically.
- **Terminal-style wires**: numbered rows, per-headline sentiment score with bar (lexicon-based, −1 to +1), source column, mono headlines, and ALL / MOST NEGATIVE / NEUTRAL / MOST POSITIVE filter tabs.

## Hedging pressure & the deeper data set

- **Hedging Pressure valve**: a 0–100 gauge built from the VIX term structure (contango vs backwardation), VVIX (crash-hedge demand), SKEW (tail-risk put pricing), and the VIX level — via `api/vol.js` (Yahoo, keyless). Includes the term-structure curve (9D/1M/3M/6M).
- **Net Liquidity**: the liquidity widget now computes balance sheet − reverse repo − Treasury General Account — the number that actually tracks asset prices.
- **Core PCE** (the Fed's real target measure) added to the inflation panel; **GDPNow** feeds the regime's growth score; **Sahm rule**, **payrolls Δ**, and **JOLTS openings** added to the labor panel and snapshot.

## The v2 interface

- **Widget board**: a wide multi-column panel layout. The **WIDGETS ▾** dropdown in the masthead lets each user pick exactly which panels show (choices are remembered per browser).
- **Tabs**: TERMINAL (the board), DAILY THESIS (a generated morning note: The Setup / The Tension / What Would Change the View / Watchlist), and WIRES (market news + congressional activity).
- **3D Yield Surface**: drag to rotate the whole yield curve's last 12 months in three dimensions (uses three.js from a CDN).
- Every widget has a **WHY IT MOVES PRICE** and **WATCH** footer explaining its long-run link to asset prices and the specific tell to look for.
- Sector data now comes from **Yahoo Finance first, Stooq as fallback** — fixing the "Sector data unavailable" issue.

## Regime, snapshot, sensitivity & themes

- **Macro Regime**: classifies the moment into the classic growth × inflation quadrant (Goldilocks / Reflation / Stagflation risk / Slowdown) from unemployment trend, jobless claims, and CPI level & direction — with a quadrant map showing exactly where we sit and why.
- **Macro Snapshot**: one compact panel with the regime, all three gauge scores, and the key levels — the whole terminal at a glance.
- **Rates Sector Sensitivity**: estimated from ~3 months of daily co-movement between each sector ETF and the 10-year yield — shows expected % move per +10bp. Long-duration sectors (Utilities, Real Estate, Tech) typically show up most negative.
- **Themes**: dropdown in the masthead — Amber/Dark (default), Red/Black, Green/Black. Your choice is remembered in the browser.

## Fed Funds Path, sector heatmap & Washington wire

- **Fed Funds Path**: a 1-year chart of the effective rate (EFFR) inside the Fed's target band, alongside SOFR and IORB — the same money-market plumbing view pro terminals show. A HIKING / CUTTING / ON HOLD chip is derived from the target band's 6-month direction.
- **Sector heatmap**: 1-day and 1-month returns for the 11 S&P sector ETFs plus SPY, via Stooq's free keyless data (`api/sectors.js`). Includes a breadth/leadership read (defensives vs. cyclicals).
- **Washington wire**: congressional activity from Congress.gov's most-viewed-bills RSS, tagged like the news wire (FISCAL, etc.). Add more policy feeds in `api/news.js` with `channel: 'policy'`.

## News wire & macro analysis

- `api/news.js` pulls free RSS from the Federal Reserve press room, BLS, and CNBC Economy — no key needed. Add or swap feeds by editing the `FEEDS` list at the top of that file.
- Each headline is tagged (HAWKISH / DOVISH / RISK-ON / RISK-OFF / FED / JOBS / INFLATION) using the keyword rules in `LEXICON` in `index.html` — edit those regexes to tune the tagging.
- The **Macro Analysis** section is generated from rules: it describes the current regime, checks whether the news tone confirms or contradicts the hard data, and lays out what to expect plus the next releases to watch (jobs report, CPI, the Thursday H.4.1 update, FOMC).

## Troubleshooting "it's not loading"

- **Opened `index.html` by double-clicking?** That can't work — the page needs its server. Run `node server.js` and visit `http://localhost:3000`, or deploy to Vercel.
- **Deployed but blank cards?** Check that `FRED_API_KEY` is set in Vercel → Project → Settings → Environment Variables, then redeploy (env vars added after a deploy don't apply until the next one).
- **Node errors locally?** You need Node 18 or newer (`node --version`).

## Adding more series

1. Add the FRED series id to `ALLOWED_SERIES` in `api/fred.js`.
2. Add an entry to `CATALOG` in `index.html` with a name, unit, and an interpretation function.

Good candidates: `M2SL` (money supply), `BAMLH0A0HYM2` (high-yield credit spreads), `DTWEXBGS` (dollar index), `PAYEMS` (payrolls), `UMCSENT` (consumer sentiment).

*Educational tool — not investment advice.*
