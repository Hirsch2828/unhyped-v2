// story.html?id=<uuid>  -> one story (Bottom line, key numbers, importance, sections that have content, sources)
// story.html?topic=tesla -> temporary list of a topic's stories (the real section screen comes in Milestone 3)
import { themeButton } from './theme.js';
import { isSaved, toggleSave, markRead, tick, isTracked, toggleTrack } from './library.js';
import { pull, signedIn } from './account.js';
import { fill, strong, tone } from './highlight.js';
import { T, HE, pick, topicName, timeAgo, LABELS, langButton } from './i18n.js';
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
  ['what_happened', T('What happened', 'מה קרה')],
  ['background', T('Background', 'רקע')],
  ['timeline', T('Timeline', 'ציר זמן')],
  ['why_it_matters', T('Why it matters', 'למה זה חשוב')],
  ['impact_company', T('Company impact', 'השפעה על החברה')],
  ['impact_stock', T('How it could affect the stock', 'איך זה יכול להשפיע על המניה')],
  ['for_you', T('What it means for you', 'מה זה אומר עבורך')],
  ['bull_bear', T('Bull vs. Bear', 'שורים מול דובים')],
  ['analysts', T('Analysts', 'אנליסטים')],
  ['what_to_watch', T('What to watch next', 'מה לעקוב אחריו')],
  ['unknowns', T('Still unknown', 'מה עוד לא ידוע')],
  ['key_terms', T('Key terms', 'מושגים')],
];
// Empty or filler sections are not shown at all
const EMPTY = new Set(['', 'Not enough information', 'Not relevant', 'אין מספיק מידע', 'לא רלוונטי']);
const has = (v) => typeof v === 'string' && !EMPTY.has(v.trim().replace(/\.$/, ''));
const tier = (n) => n >= 8 ? ['high', T('High importance', 'חשיבות גבוהה')] : n >= 6 ? ['medium', T('Medium importance', 'חשיבות בינונית')] : ['low', T('Low importance', 'חשיבות נמוכה')];
const SECTIONS_TEAM = { impact_company: T('Team impact', 'השפעה על הקבוצה'), impact_stock: T('Table & season', 'טבלה ועונה'), for_you: T('What it means for fans', 'מה זה אומר לאוהדים') };
const SECTIONS_FIELD = { impact_company: T('Impact on the field', 'השפעה על התחום'), impact_stock: T('Market impact', 'השפעה על השוק'), for_you: T('What it means for you', 'מה זה אומר עבורך') };

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function patch(label) {
  return el('span', `patch patch-${label}`, LABELS[label] || label.toUpperCase());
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
  // "en" holds the sections in the reader's language (Hebrew falls back to English per field)
  const en = { ...story.sections.en };
  if (HE && story.sections.he) for (const k in story.sections.he) {
    const v = story.sections.he[k];
    if (Array.isArray(v) ? v.length : has(v)) en[k] = v;
  }
  const headline = pick(story.headline);
  const HL = strong(story.importance); // 6+ stories get highlighted numbers
  const P = (text) => fill(el('p'), text, HL);
  if (HL) document.body.classList.add('hl-on');
  document.title = `${headline} · Unhyped`;
  document.body.style.setProperty('--accent', `var(--${t.slug}, var(--ink))`);
  const back = document.getElementById('back');
  back.href = `/?topic=${t.slug}`;
  // go back to where the reader came from (Saved, a feed, the briefing) and keep its scroll position
  if (document.referrer.startsWith(location.origin) && history.length > 1) back.addEventListener('click', e => { e.preventDefault(); history.back(); });
  document.getElementById('top-title').textContent = `${topicName(t)} · ${T('Story', 'כתבה')}`;
  status.textContent = '';

  const n = (story.sources || []).length;
  const meta = el('div', 'meta');
  meta.append(patch(story.label), el('span', 'time', `${HE ? (n === 1 ? 'מקור אחד' : `${n} מקורות`) : `${n} ${n === 1 ? 'source' : 'sources'}`} · ${timeAgo(story.updated_at)}`));

  const why = has(en.label_reason) ? el('p', 'label-reason', en.label_reason) : null;

  const bottom = el('section', 'bottom-line');
  bottom.append(el('div', 'eyebrow', T('Bottom line', 'בשורה התחתונה')), P(en.bottom_line));

  const extras = [];
  if (has(en.what_changed)) {
    const c = el('section', 'changed');
    c.append(el('div', 'eyebrow', T('What changed', 'מה השתנה')), P(en.what_changed));
    extras.push(c);
  }
  const nums = Array.isArray(en.key_numbers) ? en.key_numbers.filter(x => x && x.value) : [];
  if (nums.length) {
    const box = el('section', 'key-numbers');
    box.append(el('div', 'eyebrow', T('Key numbers', 'מספרים חשובים')));
    const grid = el('div', 'kn-grid');
    for (const n of nums) { const cell = el('div', `kn kn-${tone(n.value, n.what)}`); cell.append(el('b', '', n.value), el('span', '', n.what)); grid.append(cell); }
    box.append(grid);
    extras.push(box);
  }
  const [tk, tl] = tier(story.importance || 1);
  const imp = el('section', `importance imp-${tk}`);
  const meter = el('span', 'imp-meter');
  for (let i = 0; i < 3; i++) meter.append(el('i', i < { low: 1, medium: 2, high: 3 }[tk] ? 'f' : ''));
  const impHead = el('div', 'imp-head');
  impHead.append(meter, el('b', '', tl), el('span', 'imp-score', `${story.importance || 1}/10`));
  imp.append(impHead);
  if (has(en.importance_reason)) imp.append(P(en.importance_reason));
  extras.push(imp);

  // Next milestone: the first point of "What to watch next", with a button to track it
  if (has(en.what_to_watch)) {
    const what = firstSentence(en.what_to_watch);
    const ms = el('section', 'milestone');
    const top = el('div', 'milestone-head');
    top.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
    top.append(el('span', 'eyebrow', T('Next milestone', 'אבן הדרך הבאה')));
    const btn = el('button', 'track-btn');
    btn.type = 'button';
    const paint = (on) => { btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', String(on)); btn.textContent = on ? T('Tracking ✓', 'במעקב ✓') : T('Track this', 'לעקוב'); };
    paint(isTracked(story.id));
    btn.addEventListener('click', () => {
      const on = toggleTrack({ id: story.id, slug: t.slug, name: t.name_en, ticker: t.ticker, headline: story.headline, what, updated_at: story.updated_at });
      paint(on); tick(12);
      toast(on ? T('Tracking. You’ll see the result in Saved → Waiting for.', 'במעקב. התוצאה תופיע בשמורים ← מחכים ל.') : T('Stopped tracking', 'הפסקנו לעקוב'));
    });
    top.append(btn);
    ms.append(top, P(what));
    extras.push(ms);
  }

  const names = t.kind === 'sports_team' ? SECTIONS_TEAM : t.kind === 'field' ? SECTIONS_FIELD : {};
  const parts = el('div', 'sections');
  let shown = 0;
  for (const [key, label] of SECTIONS) {
    const LISTS = { timeline: ['date', 'event'], key_terms: ['term', 'meaning'] };
    if (LISTS[key] ? !(Array.isArray(en[key]) && en[key].length) : key === 'bull_bear' ? !(has(en.bull_case) && has(en.bear_case)) : !has(en[key])) continue;
    const d = el('details', 'section');
    // all closed: the reader opens only what they want to know
    shown++;
    const sum = el('summary');
    sum.append(el('span', 'num', String(shown).padStart(2, '0')), el('span', 'label', names[key] || label));
    d.append(sum);
    const body = el('div', 'section-body');
    if (key === 'bull_bear') {
      const bull = P(en.bull_case); bull.prepend(el('span', 'label-inline', T('BULL', 'שורי')));
      const bear = P(en.bear_case); bear.prepend(el('span', 'label-inline', T('BEAR', 'דובי')));
      body.append(bull, bear);
    } else if (LISTS[key]) {
      const [a, b] = LISTS[key];
      const ul = el('ul', `list-${key}`);
      for (const it of en[key]) { const li = el('li'); li.append(el('b', '', it[a]), el('span', '', it[b])); ul.append(li); }
      body.append(ul);
    } else body.append(P(en[key]));
    d.append(body);
    parts.append(d);
  }

  const src = el('section', 'sources');
  const srcList = el('div', 'source-list');
  src.append(el('div', 'eyebrow', T('Sources', 'מקורות')), srcList);
  // feeds are outside input: only real web links become clickable (never javascript: or data:)
  const safeUrl = (u) => { try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch { return null; } };
  story.sources = (story.sources || []).filter(s => s && safeUrl(s.url));
  story.sources.forEach((s, i) => {
    const a = el('a', 'source-link');
    a.append(el('span', '', `${s.publisher || T('Source', 'מקור')}: ${s.title || s.url}`), el('span', '', '↗'));
    a.href = safeUrl(s.url);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    if (i >= 3) a.hidden = true; // first 3 visible, the rest behind a button
    srcList.append(a);
  });
  if (story.sources.length > 3) {
    const more = el('button', 'more-sources', T(`Show all ${story.sources.length} sources`, `הצגת כל ${story.sources.length} המקורות`));
    more.type = 'button';
    more.addEventListener('click', () => { srcList.querySelectorAll('[hidden]').forEach(x => { x.hidden = false; }); more.remove(); });
    src.append(more);
  }

  const head = el('div', 'story-head');
  head.append(meta, el('h1', 'story-title', headline));
  if (why) head.append(why);
  head.append(actions(story, en));
  const legal = el('p', 'disclaimer', T('General information only. Not investment advice or a recommendation to buy or sell.', 'מידע כללי בלבד. אין לראות בכך ייעוץ השקעות או המלצה לקנות או למכור.'));
  view.replaceChildren(head, bottom, ...extras, ...(shown ? [parts] : []), src, legal);
  markRead(story.id);
  nextStory(story);
}

// First sentence, without cutting at "Dec." or "U.S." style abbreviations
function firstSentence(text) {
  const t = String(text).trim(), re = /[.!?](?=\s+\S)/g;
  let m;
  while ((m = re.exec(t))) {
    const word = t.slice(0, m.index).split(/\s/).pop();
    if (/^(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Inc|Corp|Co|Ltd|vs|St|Mr|Ms|Dr|No|[A-Z]|[A-Z]\.[A-Z])$/.test(word)) continue;
    return t.slice(0, m.index + 1);
  }
  return t.length > 220 ? t.slice(0, 217) + '…' : t;
}

// ---------- Save / Listen / Share ----------
const ICONS = {
  save: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12v16l-6-4-6 4z"/></svg>',
  listen: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  share: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/></svg>',
};
function actBtn(kind, label) {
  const b = el('button', `act act-${kind}`);
  b.type = 'button';
  b.innerHTML = ICONS[kind];
  b.append(el('span', '', label));
  return b;
}
function toast(msg) {
  document.querySelector('.toast')?.remove();
  const t = el('div', 'toast', msg);
  t.setAttribute('role', 'status');
  document.body.append(t);
  setTimeout(() => t.remove(), 2200);
}
function actions(story, en) {
  const bar = el('div', 'actions');
  const summary = { id: story.id, slug: story.topics.slug, headline: story.headline, bottom_line: story.sections.en.bottom_line, bottom_line_he: story.sections.he && story.sections.he.bottom_line,
    label: story.label, importance: story.importance, sources: story.sources, updated_at: story.updated_at };

  const save = actBtn('save', isSaved(story.id) ? T('Saved', 'נשמר') : T('Save', 'שמירה'));
  const paintSave = (on) => { save.classList.toggle('on', on); save.setAttribute('aria-pressed', String(on)); save.lastChild.textContent = on ? T('Saved', 'נשמר') : T('Save', 'שמירה'); };
  paintSave(isSaved(story.id));
  save.addEventListener('click', () => {
    const on = toggleSave(summary); paintSave(on); tick(12);
    save.classList.remove('pop'); void save.offsetWidth; save.classList.add('pop');
    toast(on ? T('Saved. Find it in the Saved tab.', 'נשמר. תמצאו את זה בשמורים.') : T('Removed from Saved', 'הוסר מהשמורים'));
  });
  bar.append(save);

  if ('speechSynthesis' in window) {
    const listen = actBtn('listen', T('Listen', 'האזנה'));
    const wave = el('span', 'wave');
    for (let i = 0; i < 4; i++) wave.append(el('i'));
    listen.append(wave);
    const stop = () => { speechSynthesis.cancel(); listen.classList.remove('on'); listen.setAttribute('aria-pressed', 'false'); listen.children[1].textContent = T('Listen', 'האזנה'); };
    listen.addEventListener('click', () => {
      if (listen.classList.contains('on')) return stop();
      const text = [headline, en.bottom_line, en.what_changed, en.what_happened, en.why_it_matters, en.impact_stock, en.for_you, en.what_to_watch]
        .filter(has).join('. ');
      const u = new SpeechSynthesisUtterance(text);
      u.lang = HE ? 'he-IL' : 'en-US'; u.rate = 1.02;
      u.onend = u.onerror = stop;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
      listen.classList.add('on'); listen.setAttribute('aria-pressed', 'true'); listen.children[1].textContent = T('Stop', 'עצירה'); tick();
    });
    addEventListener('pagehide', () => speechSynthesis.cancel());
    bar.append(listen);
  }

  const share = actBtn('share', T('Share', 'שיתוף'));
  share.addEventListener('click', async () => {
    const data = { title: headline, text: `${en.bottom_line}\n\nvia Unhyped`, url: location.href };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(`${headline}\n${location.href}`); toast(T('Link copied', 'הקישור הועתק')); }
    } catch (err) { if (err.name !== 'AbortError') toast(T('Could not share', 'לא הצלחנו לשתף')); }
  });
  bar.append(share);
  return bar;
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
    a.append(m, el('h2', 'card-title', pick(nxt.headline)), fill(el('p', 'card-text clamp2'), (HE && nxt.bottom_line_he) || nxt.bottom_line || '', strong(nxt.importance)));
    wrap.append(el('div', 'eyebrow', T(`Up next in ${topicName(story.topics)}`, `הבא ב${topicName(story.topics)}`)), a);
    view.append(wrap);
  } catch (err) { console.warn('no next story', err.message); }
}

if (signedIn()) pull();
document.getElementById('back')?.setAttribute('aria-label', T('Back', 'חזרה'));
const id = params.get('id');
const topic = params.get('topic');
if (!id) location.replace(topic ? `/?topic=${encodeURIComponent(topic)}` : '/');
(id ? showStory(id) : Promise.resolve()).catch(err => {
  console.error(err);
  status.textContent = T('Could not load. Try again in a minute.', 'לא הצלחנו לטעון. נסו שוב בעוד דקה.');
});
