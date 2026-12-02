// "Catch me up": a full-screen, story-style briefing of a topic's top stories.
// Tap right = next, tap left = back, hold = pause, swipe down or Esc = close.
import { tick } from './library.js';
import { T, HE, LABELS, topicName, stories as nStories } from './i18n.js';

const SLIDE_MS = 7000;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function pickBrief(stories) {
  const day = stories.filter(s => Date.now() - new Date(s.updated_at) < 864e5);
  const pool = day.length >= 3 ? day : stories.slice(0, 8);
  return [...pool].sort((a, b) => b.importance - a.importance).slice(0, 5);
}

export function openBrief({ topic, stories, next, timeAgo, onNext }) {
  if (!stories.length) return;
  const prevFocus = document.activeElement;
  const root = el('div', 'brief');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', `${topicName(topic)} ${T('briefing', 'תדריך')}`);

  const bars = el('div', 'brief-bars');
  const total = stories.length + 1; // + the "caught up" end card
  const fills = [];
  for (let i = 0; i < total; i++) { const b = el('span', 'brief-bar'); const f = el('i'); b.append(f); bars.append(b); fills.push(f); }

  const top = el('div', 'brief-top');
  const title = el('span', 'brief-title', `${topicName(topic)} · ${T('Catch me up', 'תעדכן אותי')}`);
  const close = el('button', 'brief-close');
  close.type = 'button';
  close.setAttribute('aria-label', T('Close briefing', 'סגירת התדריך'));
  close.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  top.append(title, close);

  const stage = el('div', 'brief-stage');
  root.append(bars, top, stage);
  document.body.append(root);
  document.documentElement.classList.add('brief-open');
  requestAnimationFrame(() => root.classList.add('in'));

  let i = 0, start = 0, elapsed = 0, paused = false, raf = 0;

  function slide(idx) {
    const s = el('article', 'brief-slide');
    if (idx < stories.length) {
      const st = stories[idx];
      const meta = el('div', 'brief-meta');
      meta.append(el('span', `patch patch-${st.label}`, LABELS[st.label] || st.label.toUpperCase()), el('span', 'brief-time', timeAgo(st.updated_at)));
      const meter = el('span', 'brief-meter');
      const k3 = st.importance >= 8 ? 3 : st.importance >= 6 ? 2 : 1;
      meter.setAttribute('aria-label', [T('Low importance', 'חשיבות נמוכה'), T('Medium importance', 'חשיבות בינונית'), T('High importance', 'חשיבות גבוהה')][k3 - 1]);
      for (let k = 0; k < 3; k++) meter.append(el('i', k < k3 ? 'f' : ''));
      meta.append(meter);
      const n = el('div', 'brief-num', `${idx + 1}/${stories.length}`);
      const h = el('h2', 'brief-head', HE && st.headline.he ? st.headline.he : st.headline.en);
      const p = el('p', 'brief-text', (HE && st.bottom_line_he) || st.bottom_line || '');
      const go = el('a', 'brief-go', T('Read the full story', 'לכתבה המלאה'));
      go.href = `story.html?id=${st.id}`;
      s.append(n, meta, h, p, go);
    } else {
      s.classList.add('end');
      const check = el('div', 'brief-check');
      check.innerHTML = '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="tick" d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
      s.append(check, el('h2', 'brief-head', T('You’re caught up', 'אתם מעודכנים')),
        el('p', 'brief-text', T(`${nStories(stories.length)} on ${topicName(topic)}, in about ${Math.max(1, Math.round(stories.length * 7 / 60 * 2) / 2)} min.`, `${nStories(stories.length)} על ${topicName(topic)}, בערך ${Math.max(1, Math.round(stories.length * 7 / 60 * 2) / 2)} דקות.`)));
      if (next) {
        const b = el('button', 'brief-go', T(`Next: ${topicName(next)}`, `הבא: ${topicName(next)}`));
        b.type = 'button';
        b.addEventListener('click', e => { e.stopPropagation(); shut(); onNext && onNext(next.slug); });
        s.append(b);
      }
      const done = el('button', 'brief-done', T('Done', 'סיום'));
      done.type = 'button';
      done.addEventListener('click', e => { e.stopPropagation(); shut(); });
      s.append(done);
    }
    return s;
  }

  function show(idx, dir = 1) {
    i = Math.max(0, Math.min(total - 1, idx));
    fills.forEach((f, k) => { f.style.transform = `scaleX(${k < i ? 1 : 0})`; });
    const s = slide(i);
    s.style.setProperty('--dir', dir);
    stage.replaceChildren(s);
    elapsed = 0; start = performance.now();
    tick();
  }

  function frame(now) {
    if (!paused && i < total - 1) {
      const t = elapsed + (now - start);
      fills[i].style.transform = `scaleX(${Math.min(1, t / SLIDE_MS)})`;
      if (t >= SLIDE_MS) show(i + 1);
    }
    raf = requestAnimationFrame(frame);
  }
  const pause = () => { if (!paused) { paused = true; elapsed += performance.now() - start; root.classList.add('paused'); } };
  const resume = () => { if (paused) { paused = false; start = performance.now(); root.classList.remove('paused'); } };

  // taps, hold, swipe down
  let down = null, held = 0;
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('a, button')) return;
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
    held = setTimeout(pause, 220);
  });
  stage.addEventListener('pointerup', e => {
    clearTimeout(held);
    if (!down) return;
    const dy = e.clientY - down.y, dt = performance.now() - down.t;
    const wasHold = paused; resume();
    if (dy > 90) return shut();
    if (!wasHold && dt < 400) {
      const left = e.clientX < innerWidth * 0.3;
      const back = HE ? e.clientX > innerWidth * 0.7 : left;
      show(i + (back ? -1 : 1), back ? -1 : 1);
    }
    down = null;
  });
  stage.addEventListener('pointercancel', () => { clearTimeout(held); resume(); down = null; });

  function key(e) {
    if (e.key === 'Escape') shut();
    else if (e.key === (HE ? 'ArrowLeft' : 'ArrowRight') || e.key === ' ') { e.preventDefault(); show(i + 1); }
    else if (e.key === (HE ? 'ArrowRight' : 'ArrowLeft')) show(i - 1, -1);
  }
  function vis() { document.hidden ? pause() : resume(); }
  close.addEventListener('click', shut);
  addEventListener('keydown', key);
  document.addEventListener('visibilitychange', vis);

  function shut() {
    cancelAnimationFrame(raf);
    removeEventListener('keydown', key);
    document.removeEventListener('visibilitychange', vis);
    root.classList.remove('in');
    document.documentElement.classList.remove('brief-open');
    setTimeout(() => root.remove(), reduce ? 0 : 320);
    prevFocus && prevFocus.focus && prevFocus.focus();
  }

  show(0);
  close.focus();
  raf = requestAnimationFrame(frame);
}
