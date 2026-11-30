import { T, LABELS } from './i18n.js';
// Design v4 effects: Dynamic Island, depth tilt, mood sky. Plain DOM, no libraries.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// ---------- Dynamic Island ----------
// A black capsule at the top. Collapsed: live dot + last update. Tap: it morphs open
// into a Live Activity with the most important story of the day.
export function island({ updated, top, timeAgo }) {
  const wrap = el('div', 'island-slot');
  const isl = el('button', 'island');
  isl.type = 'button';
  isl.setAttribute('aria-expanded', 'false');

  const pill = el('span', 'island-pill');
  pill.append(el('b', 'island-dot'), el('span', 'island-text', updated ? `${T('Live', 'חי')} · ${timeAgo(updated)}` : T('Live', 'חי')));
  if (top) pill.append(el('span', 'island-imp', String(top.importance)));
  isl.setAttribute('aria-label', updated ? T(`Updated ${timeAgo(updated)}. Show top story`, `עודכן ${timeAgo(updated)}. הצגת הכתבה המובילה`) : T('Live', 'חי'));

  const panel = el('span', 'island-panel');
  if (top) {
    const row = el('span', 'island-row');
    row.append(el('span', `island-label is-${top.label}`, LABELS[top.label] || top.label.toUpperCase()), el('span', 'island-time', timeAgo(top.updated_at)));
    const meter = el('span', 'island-meter');
    for (let i = 0; i < 10; i++) meter.append(el('i', i < top.importance ? 'f' : ''));
    row.append(meter);
    const head = el('span', 'island-head', T(top.headline.en, top.headline.he || top.headline.en));
    const go = el('a', 'island-go', T('Open story', 'לכתבה'));
    go.href = `story.html?id=${top.id}`;
    go.addEventListener('click', e => e.stopPropagation());
    panel.append(row, head, go);
  }
  isl.append(pill, panel);
  wrap.append(isl);

  if (!top) { isl.disabled = true; return wrap; }
  const set = (open) => {
    isl.classList.toggle('open', open);
    isl.setAttribute('aria-expanded', String(open));
    isl.style.setProperty('--h', open ? `${panel.scrollHeight + 20}px` : '');
  };
  isl.addEventListener('click', () => set(!isl.classList.contains('open')));
  document.addEventListener('click', e => { if (!wrap.contains(e.target)) set(false); });
  addEventListener('scroll', () => isl.classList.contains('open') && set(false), { passive: true });
  if (top.importance >= 8) isl.classList.add('hot');

  // One authored moment: once per session, a big story "peeks" open for a few seconds.
  const key = `unhyped.peek.${top.id}`;
  if (!reduce && top.importance >= 7 && !sessionStorage.getItem(key)) {
    try { sessionStorage.setItem(key, '1'); } catch {}
    setTimeout(() => { set(true); setTimeout(() => { if (!isl.matches(':hover')) set(false); }, 3200); }, 700);
  }
  return wrap;
}

// ---------- Depth: cards tilt toward the pointer and catch a moving light ----------
export function depth(root) {
  if (reduce || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  root.addEventListener('pointermove', e => {
    const c = e.target.closest('.story-card');
    if (!c) return;
    const r = c.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.style.setProperty('--rx', `${(0.5 - y) * 5}deg`);
    c.style.setProperty('--ry', `${(x - 0.5) * 6}deg`);
    c.style.setProperty('--mx', `${x * 100}%`);
    c.style.setProperty('--my', `${y * 100}%`);
    c.classList.add('tilt');
  });
  root.addEventListener('pointerout', e => {
    const c = e.target.closest('.story-card');
    if (c && !c.contains(e.relatedTarget)) c.classList.remove('tilt');
  });
}

// ---------- Mood sky: background follows the tone of today's coverage ----------
// score -1..1 from sentiment weighted by importance. Returns a short word for the UI.
export function mood(stories) {
  const day = stories.filter(s => Date.now() - new Date(s.updated_at) < 864e5);
  const list = day.length ? day : stories.slice(0, 8);
  let sum = 0, w = 0;
  for (const s of list) {
    const k = s.importance || 1;
    sum += (s.sentiment === 'positive' ? 1 : s.sentiment === 'negative' ? -1 : 0) * k;
    w += k;
  }
  const score = w ? sum / w : 0;
  const word = score > 0.2 ? 'positive' : score < -0.2 ? 'negative' : 'mixed';
  document.body.dataset.mood = word;
  document.body.style.setProperty('--mood-strength', String(Math.min(1, Math.abs(score) * 1.6 + 0.25)));
  return word;
}
