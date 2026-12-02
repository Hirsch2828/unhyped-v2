// GET /api/chart?symbol=NVDA -> today's price line (5-minute points). When the market is closed,
// it returns the last trading session. Source: Yahoo Finance public chart endpoint (no key).
// { symbol, points: [[ms, price]], prev_close, open, last, state: 'open'|'pre'|'post'|'closed', start, end }
const SYMBOL = /^[A-Z.]{1,10}(-USD)?$/;

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  const symbol = String(req.query.symbol || '').toUpperCase();
  if (!SYMBOL.test(symbol)) return res.status(400).json({ error: 'Bad symbol' });

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=5m&range=1d&includePrePost=false`;
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Unhyped news app)', Accept: 'application/json' } });
    const j = await r.json();
    const c = j && j.chart && j.chart.result && j.chart.result[0];
    if (!r.ok || !c) throw new Error('chart ' + r.status);

    const ts = c.timestamp || [];
    const close = (c.indicators && c.indicators.quote && c.indicators.quote[0] && c.indicators.quote[0].close) || [];
    const points = [];
    for (let i = 0; i < ts.length; i++) if (close[i] != null) points.push([ts[i] * 1000, Math.round(close[i] * 100) / 100]);
    if (points.length < 2) throw new Error('no points');

    const m = c.meta || {};
    const reg = (m.currentTradingPeriod && m.currentTradingPeriod.regular) || {};
    const now = Date.now() / 1000;
    let state = 'closed';
    if (reg.start && now >= reg.start && now < reg.end) state = 'open';
    else if (m.currentTradingPeriod && m.currentTradingPeriod.pre && now >= m.currentTradingPeriod.pre.start && now < reg.start) state = 'pre';
    else if (m.currentTradingPeriod && m.currentTradingPeriod.post && now >= reg.end && now < m.currentTradingPeriod.post.end) state = 'post';

    // Session window of the points we return (so the chart can show the full day's width)
    const day = new Date(points[0][0]);
    const start = points[0][0];
    const end = state === 'open' && reg.end ? reg.end * 1000 : points[points.length - 1][0];

    res.setHeader('Cache-Control', state === 'open' ? 's-maxage=60, stale-while-revalidate=120' : 's-maxage=900, stale-while-revalidate=1800');
    return res.status(200).json({
      symbol, points, state, start, end, day: day.toISOString(),
      prev_close: m.chartPreviousClose || m.previousClose || null,
      last: m.regularMarketPrice || points[points.length - 1][1],
    });
  } catch (err) {
    console.error('chart failed', err.message);
    return res.status(502).json({ error: 'Chart unavailable' });
  }
}
