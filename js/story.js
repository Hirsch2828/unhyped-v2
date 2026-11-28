// story.html?id=<uuid>  -> one story (Bottom line open, 7 sections collapsed, sources)
// story.html?topic=tesla -> temporary list of a topic's stories (the real section screen comes in Milestone 3)
import { themeButton } from './theme.js';
const params = new URLSearchParams(location.search);
document.getElementById('theme-slot').replaceWith(themeButton('glass-btn'));

// reading progress bar in the topic color
const bar = document.getElementById('progress');
addEventListener('scroll', () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  bar.style.width = (max > 0 ? Math.min(100, (scrollY / max) * 100) : 0) + '%';
}, { passive: true });
const view = document.getElementById('view');
const status = document.getElementById('status');

const SECTIONS = [
  ['what_happened', 'What happened'],
  ['why_it_matters', 'Why it matters'],
  ['impact_company', 'Company impact'],
  ['impact_stock', 'Stock impact'],
  ['sentiment_note', 'Sentiment & intensity'],
  ['bull_bear', 'Bull vs. Bear'],
  ['analysts', 'Analysts'],
];
const SECTIONS_TEAM = { impact_company: 'Team impact', impact_stock: 'Table & season' };
const SECTIONS_FIELD = { impact_company: 'Impact on the field', impact_stock: 'Market impact' };

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function timeAgo(iso) {
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 60) return `${Math.max(m, 1)}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}
function patch(label) {
  return el('span', `patch patch-${label}`, label.toUpperCase());
}

async function getJSON(url) {
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

async function showStory(id) {
  const { story } = await getJSON(`/api/stories?id=${encodeURIComponent(id)}`);
  const t = story.topics;
  const en = { ...story.sections.en };
  // The model sometimes writes the Hebrew 'not enough info' in the English text
  for (const k in en) if (en[k] === 'אין מספיק מידע') en[k] = 'Not enough information';
  document.title = `${story.headline.en} · Unhyped`;
  document.body.style.setProperty('--accent', `var(--${t.slug})`);
  document.getElementById('back').href = `/?topic=${t.slug}`;
  document.getElementById('top-title').textContent = `${t.name_en} · Story`;
  status.textContent = '';

  const n = (story.sources || []).length;
  const meta = el('div', 'meta');
  meta.append(patch(story.label), el('span', 'time', `${n} ${n === 1 ? 'source' : 'sources'} · ${timeAgo(story.updated_at)}`));

  const bottom = el('section', 'bottom-line');
  bottom.append(el('div', 'eyebrow', 'Bottom line'), el('p', '', en.bottom_line));

  // Importance + sentiment panel
  const gauges = el('div', 'gauges');
  const g1 = el('div', 'gauge');
  g1.append(el('span', 'eyebrow', 'Importance'), el('b', '', `${story.importance} / 10`));
  const g2 = el('div', 'gauge');
  const sent = story.sentiment || 'neutral';
  const color = sent === 'positive' ? 'var(--up)' : sent === 'negative' ? 'var(--down)' : 'var(--ink2)';
  const sb = el('b', '', sent[0].toUpperCase() + sent.slice(1));
  sb.style.color = color;
  const strength = el('div', 'strength');
  for (let i = 0; i < 3; i++) {
    const seg = el('i');
    if (i < (story.sentiment_strength || 1)) seg.style.background = color;
    strength.append(seg);
  }
  strength.setAttribute('aria-label', `Intensity ${story.sentiment_strength || 1} of 3`);
  g2.append(el('span', 'eyebrow', 'Sentiment'), sb, strength);
  gauges.append(g1, g2);

  const names = t.kind === 'sports_team' ? SECTIONS_TEAM : t.kind === 'field' ? SECTIONS_FIELD : {};
  const parts = el('div', 'sections');
  SECTIONS.forEach(([key, label], i) => {
    const d = el('details', 'section');
    if (i === 0) d.open = true;
    const sum = el('summary');
    sum.append(el('span', 'num', String(i + 1).padStart(2, '0')), el('span', 'label', names[key] || label));
    d.append(sum);
    const body = el('div', 'section-body');
    if (key === 'bull_bear') {
      const bull = el('p'); bull.append(el('span', 'label-inline', 'BULL'), en.bull_case);
      const bear = el('p'); bear.append(el('span', 'label-inline', 'BEAR'), en.bear_case);
      body.append(bull, bear);
    } else {
      body.append(el('p', '', en[key]));
      if (key === 'impact_stock' && en.if_you_hold && en.if_you_hold !== 'Not relevant') {
        body.append(el('p', '', en.if_you_hold));
      }
    }
    d.append(body);
    parts.append(d);
  });

  const src = el('section', 'sources');
  const srcList = el('div', 'source-list');
  src.append(el('div', 'eyebrow', 'Sources'), srcList);
  for (const s of story.sources) {
    const a = el('a', 'source-link');
    a.append(el('span', '', `${s.publisher || 'Source'}: ${s.title || s.url}`), el('span', '', '↗'));
    a.href = s.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    srcList.append(a);
  }

  const head = el('div', 'story-head');
  head.append(meta, el('h1', 'story-title', story.headline.en));
  view.replaceChildren(head, bottom, gauges, parts, src);
  nextStory(story);
}

// "Up next": the next story in the same topic, so reading flows without going back
async function nextStory(story) {
  try {
    const { stories } = await getJSON(`/api/stories?topic=${story.topics.slug}`);
    const i = stories.findIndex(x => x.id === story.id);
    const nxt = stories[i + 1] || (i > 0 ? stories[0] : null);
    if (!nxt || nxt.id === story.id) return;
    const wrap = el('section', 'next');
    const a = el('a', 'story-card');
    a.href = `story.html?id=${nxt.id}`;
    const m = el('div', 'meta');
    m.append(patch(nxt.label), el('span', 'time', timeAgo(nxt.updated_at)));
    a.append(m, el('h3', 'card-title', nxt.headline.en), el('p', 'card-text clamp2', nxt.bottom_line || ''));
    wrap.append(el('div', 'eyebrow', `Up next in ${story.topics.name_en}`), a);
    view.append(wrap);
  } catch (err) { console.warn('no next story', err.message); }
}

const id = params.get('id');
const topic = params.get('topic');
if (!id) location.replace(topic ? `/?topic=${encodeURIComponent(topic)}` : '/');
(id ? showStory(id) : Promise.resolve()).catch(err => {
  console.error(err);
  status.textContent = 'Could not load. Try again in a minute.';
});
