// Intraday price chart (Apple Stocks feel): line + soft area, dashed previous close,
// story markers on the line, and touch/mouse scrubbing that updates the price above.
import { T, HE } from './i18n.js';
const NS = 'http://www.w3.org/2000/svg';
const H = 120, PAD_T = 14, PAD_B = 6;

function svg(tag, attrs = {}) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}
const fmtTime = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
const fmtDay = (ms) => new Date(ms).toLocaleDateString(HE ? 'he-IL' : 'en-US', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtDate = (ms, long) => new Date(ms).toLocaleDateString(HE ? 'he-IL' : 'en-US', long ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
const RANGE_NAME = { '5d': T('Past 5 days', '5 ימים אחרונים'), '1mo': T('Past month', 'חודש אחרון'), '6mo': T('Past 6 months', 'חצי שנה אחרונה'), '1y': T('Past year', 'שנה אחרונה'), '5y': T('Past 5 years', '5 שנים אחרונות') };

export function priceChart(data, { priceEl, changeEl, onStory } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'chart';
  const pts = data.points;
  const base = data.prev_close || pts[0][1];
  const last = pts[pts.length - 1][1];
  const up = last >= base;
  wrap.classList.add(up ? 'up' : 'down');

  const status = document.createElement('div');
  status.className = 'chart-status';
  const range = data.range || '1d', intraday = range === '1d';
  const live = intraday && data.state === 'open';
  // label for a point on the line: time for 1D, day + time for 5D, date for longer ranges
  const fmtPoint = (ms) => intraday ? fmtTime(ms) : (range === '5d' || range === '1mo') ? `${fmtDay(ms)} ${fmtTime(ms)}` : fmtDate(ms, range === '1y' || range === '5y');
  status.innerHTML = live ? '<b class="chart-live"></b>' : '';
  if (!intraday) status.append(`${RANGE_NAME[range]} · \u2066${up ? '+' : '−'}${Math.abs((last / base - 1) * 100).toFixed(2)}%\u2069`);
  else status.append(live ? T('Market open · live', 'המסחר פתוח · חי') : data.state === 'pre' ? T(`Pre-market · last session ${fmtDay(data.start)}`, `לפני פתיחה · סשן אחרון ${fmtDay(data.start)}`) : T(`Market closed · ${fmtDay(data.start)} session`, `המסחר סגור · סשן ${fmtDay(data.start)}`));
  const host = svg('svg', { class: 'chart-svg', height: H, role: 'img', 'aria-label': `${data.symbol} today: ${up ? 'up' : 'down'} from ${base.toFixed(2)} to ${last.toFixed(2)}` });
  const tip = document.createElement('div');
  tip.className = 'chart-tip';
  const axis = document.createElement('div');
  axis.className = 'chart-axis';
  axis.append(Object.assign(document.createElement('span'), { textContent: intraday ? fmtTime(data.start) : fmtDate(data.start, range === '1y' || range === '5y') }),
    Object.assign(document.createElement('span'), { textContent: intraday ? T(`Prev close ${base.toFixed(2)}`, `סגירה קודמת ${base.toFixed(2)}`) : '' }),
    Object.assign(document.createElement('span'), { textContent: intraday ? fmtTime(data.end) : fmtDate(data.end, range === '1y' || range === '5y') }));
  wrap.append(status, host, tip, axis);

  let W = 0, x, y, markers = [], stories = [];
  const restore = { price: priceEl && priceEl.textContent, change: changeEl && changeEl.innerHTML };

  function draw() {
    W = wrap.clientWidth || 358;
    host.setAttribute('width', W);
    host.setAttribute('viewBox', `0 0 ${W} ${H}`);
    host.replaceChildren();
    const vals = pts.map(p => p[1]).concat(base);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
    // 1D: real time across the session. Longer ranges: evenly spaced points, so nights and
    // weekends don't leave flat gaps (like Yahoo Finance)
    x = intraday ? (t) => ((t - data.start) / (data.end - data.start)) * W : (t) => (idxAt(t) / (pts.length - 1)) * W;
    y = (v) => PAD_T + (1 - (v - lo) / (hi - lo)) * (H - PAD_T - PAD_B);

    const id = `g${Math.random().toString(36).slice(2, 8)}`;
    const defs = svg('defs');
    const g = svg('linearGradient', { id, x1: 0, x2: 0, y1: 0, y2: 1 });
    g.append(svg('stop', { offset: '0', class: 'chart-stop-a' }), svg('stop', { offset: '1', class: 'chart-stop-b' }));
    defs.append(g);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join('');
    const area = `${line}L${x(pts[pts.length - 1][0]).toFixed(1)},${H - PAD_B}L${x(pts[0][0]).toFixed(1)},${H - PAD_B}Z`;
    host.append(defs,
      svg('line', { class: 'chart-base', x1: 0, x2: W, y1: y(base), y2: y(base) }),
      svg('path', { class: 'chart-area', d: area, fill: `url(#${id})` }),
      svg('path', { class: 'chart-line', d: line, pathLength: 1 }));
    const lx = x(pts[pts.length - 1][0]), ly = y(last);
    if (live) host.append(svg('circle', { class: 'chart-pulse', cx: lx, cy: ly, r: 4 }));
    host.append(svg('circle', { class: 'chart-now', cx: lx, cy: ly, r: 3.5 }));
    const cross = svg('g', { class: 'chart-cross' });
    cross.append(svg('line', { y1: PAD_T - 6, y2: H - PAD_B }), svg('circle', { r: 4.5 }));
    host.append(cross);
    drawMarkers();
  }

  function idxAt(t) {
    let i = 0;
    while (i < pts.length - 1 && pts[i + 1][0] <= t) i++;
    return i;
  }
  const priceAt = (t) => pts[idxAt(t)];

  function drawMarkers() {
    host.querySelectorAll('.chart-mark').forEach(n => n.remove());
    markers = [];
    for (const s of stories) {
      const t = new Date(s.updated_at).getTime();
      if (!intraday && range !== '5d') continue; // story dots only where they can be told apart
      if (t < data.start || t > pts[pts.length - 1][0] + 15 * 60e3) continue;
      const p = priceAt(t);
      const m = svg('g', { class: `chart-mark imp-${s.importance >= 8 ? 'hi' : 'lo'}`, transform: `translate(${x(t).toFixed(1)},${y(p[1]).toFixed(1)})` });
      m.append(svg('circle', { r: s.importance >= 8 ? 6 : 4.5 }));
      host.append(m);
      markers.push({ t, s, px: x(t) });
    }
  }

  // scrubbing
  function scrub(clientX) {
    const r = host.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    const p = intraday ? priceAt(Math.min(data.start + f * (data.end - data.start), pts[pts.length - 1][0])) : pts[Math.round(f * (pts.length - 1))];
    const cx = x(p[0]), cy = y(p[1]);
    const cross = host.querySelector('.chart-cross');
    cross.setAttribute('transform', `translate(${cx},0)`);
    cross.querySelector('circle').setAttribute('cy', cy);
    wrap.classList.add('scrubbing');
    const near = markers.find(m => Math.abs(m.px - cx) < 10);
    tip.textContent = near ? `${fmtPoint(p[0])} · ${HE && near.s.headline.he ? near.s.headline.he : near.s.headline.en}` : fmtPoint(p[0]);
    tip.style.left = `${Math.max(0, Math.min(W - tip.offsetWidth, cx - tip.offsetWidth / 2))}px`;
    tip.dataset.story = near ? near.s.id : '';
    if (priceEl) {
      priceEl.textContent = `$${p[1].toFixed(2)}`;
      const d = p[1] - base, pc = (d / base) * 100, s = d >= 0 ? '+' : '−';
      if (changeEl) { changeEl.className = `change ${d >= 0 ? 'up' : 'down'}`; changeEl.textContent = `${s}${Math.abs(d).toFixed(2)} · ${s}${Math.abs(pc).toFixed(2)}%`; }
    }
  }
  function end() {
    wrap.classList.remove('scrubbing');
    if (priceEl) priceEl.textContent = restore.price;
    if (changeEl) { changeEl.className = changeEl.dataset.cls || changeEl.className; changeEl.innerHTML = restore.change; }
  }
  host.addEventListener('pointerdown', e => { host.setPointerCapture(e.pointerId); scrub(e.clientX); });
  host.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || host.hasPointerCapture(e.pointerId)) scrub(e.clientX); });
  host.addEventListener('pointerup', e => {
    const id = tip.dataset.story;
    if (e.pointerType !== 'mouse') end();
    if (id && onStory) onStory(id);
  });
  host.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') end(); });
  host.addEventListener('pointercancel', end);

  if (changeEl) changeEl.dataset.cls = changeEl.className;
  requestAnimationFrame(draw);
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(draw, 120); });

  return {
    el: wrap,
    mark(list) { stories = list || []; if (W) drawMarkers(); },
    get stories() { return stories; },
  };
}
