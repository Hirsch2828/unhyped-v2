// GET /api/quote?symbol=TSLA -> { symbol, price, change, change_pct, high, low, time }
// Finnhub free tier. The key lives only in Vercel (FINNHUB_API_KEY), never in the browser.
const SYMBOL = /^[A-Z.]{1,10}(-USD)?$/;

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  const symbol = String(req.query.symbol || '').toUpperCase();
  if (!SYMBOL.test(symbol)) return res.status(400).json({ error: 'Bad symbol' });
  // crypto (BTC-USD...) isn't on Finnhub's free plan: read it from Yahoo's public chart endpoint
  if (symbol.endsWith('-USD')) {
    try {
      const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d&range=1d`, { headers: { 'User-Agent': 'Mozilla/5.0 (Unhyped news app)' } });
      const m = (await r.json())?.chart?.result?.[0]?.meta;
      if (!r.ok || !m?.regularMarketPrice) throw new Error('Yahoo ' + r.status);
      const prev = m.chartPreviousClose ?? m.previousClose ?? m.regularMarketPrice;
      res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
      return res.status(200).json({ symbol, price: m.regularMarketPrice, change: m.regularMarketPrice - prev, change_pct: (m.regularMarketPrice / prev - 1) * 100,
        high: m.regularMarketDayHigh ?? m.regularMarketPrice, low: m.regularMarketDayLow ?? m.regularMarketPrice, time: (m.regularMarketTime || 0) * 1000 });
    } catch (err) { console.error('crypto quote failed', err); return res.status(502).json({ error: 'Price unavailable' }); }
  }
  if (!process.env.FINNHUB_API_KEY) return res.status(503).json({ error: 'No price service' });

  try {
    const r = await fetch(`https://finnhub.io/api/v1/quote?symbol=${symbol}`, {
      headers: { 'X-Finnhub-Token': process.env.FINNHUB_API_KEY },
    });
    const q = await r.json();
    if (!r.ok || !q || !q.c) throw new Error('Finnhub ' + r.status);
    // Cache 5 minutes at the edge so many friends = few Finnhub calls
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ symbol, price: q.c, change: q.d, change_pct: q.dp, high: q.h, low: q.l, time: q.t * 1000 });
  } catch (err) {
    console.error('quote failed', err);
    return res.status(502).json({ error: 'Price unavailable' });
  }
}
