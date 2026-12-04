import { supabase } from '../lib/supabase.js';
import { readBody } from '../lib/body.js';

// "+ Add topic": someone types anything ("apple", "real madrid").
// GET  ?q=apple          -> { existing: [topics already in the app], suggestions: [{ name, ticker }] } (max 3)
// POST { name, ticker }  -> creates the topic (or returns the one that already exists) -> { topic }
// A new topic gets a Google News feed for its name, and the next hourly run writes its first stories.
// No AI and no key needed: company names come from Yahoo Finance search.
const MAX_TOPICS = 25; // keeps the hourly run (and the free AI quota) under control
const TICKER = /^[A-Z][A-Z0-9.\-]{0,9}$/;
const clean = (s) => String(s || '').replace(/[<>"`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9֐-׿]+/g, '');
const shortName = (s) => clean(String(s || '').replace(/,?\s+(Inc\.?|Corporation|Corp\.?|Company|Co\.?|Ltd\.?|plc|N\.V\.|S\.A\.|Holdings?|Group|Class [A-C]|Common Stock)\b\.?/gi, ''));
const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const title = (s) => s.replace(/\b[a-z]/g, c => c.toUpperCase());

const OTC = new Set(['PNK', 'OQB', 'OQX', 'OEM', 'OTC', 'OBB']);
// well-known names Yahoo search misses
const ALIAS = { tsmc: 'TSM', 'taiwan semiconductor': 'TSM', btc: 'BTC-USD', bitcoin: 'BTC-USD', eth: 'ETH-USD', ethereum: 'ETH-USD', sol: 'SOL-USD', solana: 'SOL-USD' };

async function yahoo(q) {
  q = ALIAS[q.toLowerCase().trim()] || q;
  try {
    const r = await fetch(`https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=6&newsCount=0&listsCount=0`,
      { headers: { 'User-Agent': 'Mozilla/5.0 (Unhyped news app)', Accept: 'application/json' }, signal: AbortSignal.timeout(4000) });
    if (!r.ok) return [];
    const j = await r.json();
    return (j.quotes || [])
      // real US listings only: skip OTC / pink-sheet tickers (e.g. "TSMC" -> TESMEC TSMCF)
      // US stocks and ETFs, plus the main cryptos (BTC-USD, ETH-USD...); skip OTC / pink-sheet tickers
      .filter(x => (((x.quoteType === 'EQUITY' || x.quoteType === 'ETF') && !String(x.symbol).includes('.') && !String(x.symbol).includes('-') && !OTC.has(x.exchange))
        || (x.quoteType === 'CRYPTOCURRENCY' && /-USD$/.test(x.symbol || ''))) && TICKER.test(x.symbol || ''))
      .map(x => ({ name: shortName(String(x.shortname || x.longname || x.symbol).replace(/ USD$/, '')), ticker: x.symbol }))
      .filter(x => x.name);
  } catch { return []; }
}

function feedFor(name, ticker) {
  const q = ticker ? `"${name}" OR "${ticker} stock"` : `"${name}"`;
  return `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:2d')}&hl=en-US&gl=US&ceid=US:en`;
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  try {
    const { data: topics, error } = await supabase.from('topics').select('id, slug, name_en, name_he, kind, ticker, keywords, active, sort_order');
    if (error) throw error;

    if (req.method === 'GET') {
      const q = clean(req.query.q);
      if (norm(q).length < 2) return res.status(400).json({ error: 'Type at least 2 letters' });
      const nq = norm(q);
      const existing = topics.filter(t => t.active && [t.slug, t.name_en, t.name_he, t.ticker, ...(t.keywords || [])]
        .some(x => { const n = norm(x); return n && (n === nq || (nq.length >= 3 && (n.includes(nq) || (n.length >= 3 && nq.includes(n))))); }))
        .slice(0, 3).map(({ slug, name_en, name_he, kind, ticker }) => ({ slug, name_en, name_he, kind, ticker }));
      const taken = new Set(topics.map(t => t.ticker).filter(Boolean));
      const seen = new Set();
      const suggestions = (await yahoo(q))
        .filter(s => !taken.has(s.ticker) && !seen.has(s.ticker) && seen.add(s.ticker))
        .slice(0, 2);
      if (!/[֐-׿]/.test(q) && !suggestions.some(s => norm(s.name) === nq) && !existing.some(t => norm(t.name_en) === nq)) {
        suggestions.push({ name: title(q), ticker: null });
      }
      return res.status(200).json({ existing, suggestions: existing.length ? [] : suggestions.slice(0, 3), full: topics.filter(t => t.active).length >= MAX_TOPICS });
    }

    if (req.method === 'POST') {
      const b = readBody(req);
      const name = clean(b.name);
      const ticker = b.ticker && TICKER.test(b.ticker) ? b.ticker : null;
      const slug = slugify(name);
      if (slug.length < 2) return res.status(400).json({ error: 'Please use English letters for the topic name' });

      const same = topics.find(t => t.slug === slug || (ticker && t.ticker === ticker));
      if (same) {
        if (!same.active) return res.status(409).json({ error: 'This topic is paused for now' });
        return res.status(200).json({ topic: { slug: same.slug, name_en: same.name_en, name_he: same.name_he, kind: same.kind, ticker: same.ticker }, existed: true });
      }
      if (topics.filter(t => t.active).length >= MAX_TOPICS) return res.status(429).json({ error: 'We can’t add more topics right now' });

      const words = name.toLowerCase().split(' ').filter(w => w.length > 3);
      const row = {
        slug, name_en: name, name_he: name,
        kind: ticker ? 'public_company' : 'field',
        ticker,
        keywords: [...new Set([name.toLowerCase(), ...(ticker ? [ticker] : []), ...words])].slice(0, 6),
        feeds: [feedFor(name, ticker)],
        active: true,
        sort_order: Math.max(0, ...topics.map(t => t.sort_order || 0)) + 1,
      };
      const { data, error: e2 } = await supabase.from('topics').insert(row).select('slug, name_en, name_he, kind, ticker').single();
      if (e2) throw e2;
      return res.status(201).json({ topic: data, created: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ error: 'Bad request' });
    console.error('topic-suggest failed', err);
    return res.status(500).json({ error: 'Something went wrong' });
  }
}
