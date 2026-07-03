// Local dev server — zero dependencies. Run: FRED_API_KEY=yourkey node server.js
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import handler from './api/fred.js';
import newsHandler from './api/news.js';
import sectorsHandler from './api/sectors.js';
import volHandler from './api/vol.js';

const PORT = process.env.PORT || 3000;

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (['/api/fred','/api/news','/api/sectors','/api/vol'].includes(url.pathname)) {
    // Adapt to the Vercel-style handler
    const shim = {
      setHeader: (k, v) => res.setHeader(k, v),
      status: code => ({ json: obj => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); } }),
    };
    const fn = url.pathname === '/api/news' ? newsHandler : url.pathname === '/api/sectors' ? sectorsHandler : url.pathname === '/api/vol' ? volHandler : handler;
    await fn({ query: Object.fromEntries(url.searchParams) }, shim);
    return;
  }

  try {
    const html = await readFile(new URL('./index.html', import.meta.url));
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  } catch {
    res.writeHead(404); res.end('Not found');
  }
}).listen(PORT, () => {
  console.log(`MACRO/TERMINAL running at http://localhost:${PORT}`);
  if (!process.env.FRED_API_KEY) console.log('⚠  FRED_API_KEY is not set — the dashboard will show setup instructions.');
});
