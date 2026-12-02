// Thin line icons, original and generic (no brand logos). 24x24, stroke = currentColor.
const CHIP = '<rect x="6" y="6" width="12" height="12" rx="1"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>';
const CHIP2 = '<rect x="5" y="5" width="14" height="14" rx="2.5"/><path d="M9 9h6v6H9z"/><path d="M9 2v3M12 2v3M15 2v3M9 19v3M12 19v3M15 19v3"/>';
const BOLT = '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>';
const BARS = '<path d="M4 20h16M7 17v-5M12 17V6M17 17v-8"/>';
const COIN = '<circle cx="12" cy="12" r="9"/><path d="M10 7.5v9M10 7.5h3a2.25 2.25 0 0 1 0 4.5h-3m0 0h3.5a2.25 2.25 0 0 1 0 4.5H10M11.5 6v1.5M11.5 16.5V18"/>';
const P = {
  tesla: BOLT,
  nvidia: CHIP,
  ai: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a3 3 0 0 0-3-1z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/>',
  arsenal: '<circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 4.5h-5L8 10z"/><path d="M12 3v4M16 10l4.5-1.5M14.5 14.5l2.5 4M9.5 14.5 7 18.5M8 10 3.5 8.5"/>',
  robotics: '<rect x="5" y="8" width="14" height="11" rx="2"/><path d="M12 4v4M9 13h.01M15 13h.01M9 16h6M2 12v3M22 12v3"/><circle cx="12" cy="3.5" r="1"/>',
};
// by ticker: a simple object that says what the company is about
const TK = {
  TSLA: BOLT,
  NVDA: CHIP,
  AMD: CHIP2, AVGO: CHIP2, TSM: CHIP2, INTC: CHIP2, QCOM: CHIP2, MU: CHIP2, ARM: CHIP2,
  AAPL: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  MSFT: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  GOOGL: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  GOOG: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  AMZN: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="m3 7.5 9 4.5 9-4.5M12 12v9M7.5 5.25l9 4.5"/>',
  META: '<path d="M7 8.5c-2.4 0-4 1.6-4 3.5s1.6 3.5 4 3.5c3.5 0 6.5-7 10-7 2.4 0 4 1.6 4 3.5s-1.6 3.5-4 3.5c-3.5 0-6.5-7-10-7z"/>',
  NFLX: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  PLTR: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  SPY: BARS, VOO: BARS, QQQ: BARS, DIA: BARS, IWM: BARS,
  'BTC-USD': COIN, IBIT: COIN, MSTR: COIN, COIN: COIN,
  'ETH-USD': '<path d="M12 2 5 12l7 4 7-4z"/><path d="m5 12 7 10 7-10"/>',
};
const DOT = '<circle cx="12" cy="12" r="4"/>';

// slug -> ticker, filled once the topic list loads
const TICK = {};
export function registerTickers(topics) { for (const t of topics || []) if (t.ticker) TICK[t.slug] = t.ticker; }

// No drawing for this ticker -> its letters in a rounded square
function monogram(tk) {
  const s = tk.replace(/-USD$/, '').replace(/[^A-Z]/g, '').slice(0, 4);
  const fs = s.length <= 2 ? 9 : s.length === 3 ? 7.5 : 6;
  return `<rect x="2.5" y="2.5" width="19" height="19" rx="5"/><text x="12" y="${12 + fs * 0.36}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="currentColor" stroke="none" font-family="-apple-system, system-ui, sans-serif" letter-spacing="-0.2">${s}</text>`;
}

export function icon(slug, size = 24) {
  const tk = TICK[slug] || (String(slug).startsWith('new-') ? slug.slice(4) : null);
  const d = P[slug] || (tk && (TK[tk] || monogram(tk))) || DOT;
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
}
