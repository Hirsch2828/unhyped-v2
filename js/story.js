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
  status.textContent = '';

  const meta = el('div', 'meta');
  meta.append(patch(story.label), el('span', 'time', timeAgo(story.updated_at)));

  const bottom = el('section', 'bottom-line');
  bottom.append(el('h2', 'bl-title', 'Bottom line'), el('p', '', en.bottom_line));

  const names = t.kind === 'sports_team' ? SECTIONS_TEAM : t.kind === 'field' ? SECTIONS_FIELD : {};
  const parts = el('div', 'sections');
  for (const [key, label] of SECTIONS) {
    const d = el('details', 'section');
    d.append(el('summary', '', names[key] || label));
    const body = el('div', 'section-body');
    if (key === 'bull_bear') {
      body.append(el('p', '', `Bull: ${en.bull_case}`), el('p', '', `Bear: ${en.bear_case}`));
    } else {
      body.append(el('p', '', en[key]));
      if (key === 'impact_stock' && en.if_you_hold && en.if_you_hold !== 'Not relevant') {
        body.append(el('p', 'muted', en.if_you_hold));
      }
    }
    d.append(body);
    parts.append(d);
  }

  const src = el('section', 'sources');
  src.append(el('h2', 'h2', 'Sources'));
  for (const s of story.sources) {
    const a = el('a', 'source-link', `${s.publisher || 'Source'}: ${s.title || s.url}`);
    a.href = s.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    src.append(a);
  }

  view.replaceChildren(meta, el('h1', 'story-title', story.headline.en), bottom, parts, src);
}

const id = params.get('id');
const topic = params.get('topic');
if (!id) location.replace(topic ? `/?topic=${encodeURIComponent(topic)}` : '/');
(id ? showStory(id) : Promise.resolve()).catch(err => {
  console.error(err);
  status.textContent = 'Could not load. Try again in a minute.';
});
