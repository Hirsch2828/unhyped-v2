// story.html?id=<uuid>  -> one story (Bottom line open, 7 sections collapsed, sources)
// story.html?topic=tesla -> temporary list of a topic's stories (the real section screen comes in Milestone 3)
const params = new URLSearchParams(location.search);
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
  src.append(el('div', 'eyebrow', 'Sources'));
  for (const s of story.sources) {
    const a = el('a', 'source-link');
    a.append(el('span', '', `${s.publisher || 'Source'}: ${s.title || s.url}`), el('span', '', '↗'));
    a.href = s.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    src.append(a);
  }

  view.replaceChildren(meta, el('h1', 'story-title', story.headline.en), bottom, gauges, parts, src);
}

const id = params.get('id');
const topic = params.get('topic');
if (!id) location.replace(topic ? `/?topic=${encodeURIComponent(topic)}` : '/');
(id ? showStory(id) : Promise.resolve()).catch(err => {
  console.error(err);
  status.textContent = 'Could not load. Try again in a minute.';
});
