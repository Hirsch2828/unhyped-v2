import { T, LABELS } from './i18n.js';
// Design v4 effects: mood sky. Plain DOM, no libraries.

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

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
