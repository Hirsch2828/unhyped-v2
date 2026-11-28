// Milestone 3: first visit (pick topics -> default + notifications) and the section screen.
// Preferences live in this browser only (localStorage). No signup.
import { icon } from './icons.js';

const app = document.getElementById('app');
const nav = document.getElementById('nav');
const PREFS = 'unhyped.prefs';      // { topics: [slug], default: slug, notify: 'off'|'important'|'all' }
const VISITS = 'unhyped.visits';    // { slug: iso time of last visit }
const MAX = 10;
const INK_TEXT = new Set(['nvidia', 'ai', 'robotics']); // light topic colors take dark text

// ---------- small helpers ----------
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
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
function patch(label) { return el('span', `patch patch-${label}`, label.toUpperCase()); }
async function getJSON(url) {
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
function header() {
  const h = el('header', 'top');
  h.append(el('span', 'logo', 'unhyped'));
  return h;
}

let TOPICS = [];
const topicBySlug = (s) => TOPICS.find(t => t.slug === s);

// ---------- screen 1: what do you follow? ----------
function pickTopics(prefs) {
  nav.hidden = true;
  const chosen = new Set(prefs?.topics || []);
  const title = el('h1', '', 'What do you follow?');
  const sub = el('p', 'muted', `Choose up to ${MAX} topics`);

  const search = el('label', 'search');
  search.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>';
  const input = el('input');
  input.type = 'search'; input.placeholder = 'Find a topic'; input.setAttribute('aria-label', 'Find a topic');
  search.append(input);

  const list = el('ul', 'pick-list');
  const count = el('p', 'count');
  const go = el('button', 'btn-primary', 'Continue →');

  function refresh() {
    count.textContent = `${chosen.size} / ${MAX} selected`;
    go.disabled = chosen.size === 0;
    for (const li of list.children) {
      const on = chosen.has(li.dataset.slug);
      li.classList.toggle('on', on);
      li.setAttribute('aria-checked', on);
      li.classList.toggle('locked', !on && chosen.size >= MAX);
    }
  }
  for (const t of TOPICS) {
    const li = el('li', 'pick');
    li.dataset.slug = t.slug;
    li.tabIndex = 0;
    li.setAttribute('role', 'checkbox');
    li.style.setProperty('--accent', `var(--${t.slug}, var(--ink))`);
    li.innerHTML = `<span class="pick-icon">${icon(t.slug)}</span><span class="pick-name"></span><span class="box" aria-hidden="true"></span>`;
    li.querySelector('.pick-name').textContent = t.name_en;
    const toggle = () => {
      if (chosen.has(t.slug)) chosen.delete(t.slug);
      else if (chosen.size < MAX) chosen.add(t.slug);
      refresh();
    };
    li.addEventListener('click', toggle);
    li.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } });
    list.append(li);
  }
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    for (const li of list.children) li.hidden = q && !topicBySlug(li.dataset.slug).name_en.toLowerCase().includes(q);
  });
  go.addEventListener('click', () => setupFeed({ ...prefs, topics: TOPICS.map(t => t.slug).filter(s => chosen.has(s)) }));

  app.replaceChildren(header(), title, sub, search, list, count, go);
  refresh();
}

// ---------- screen 2: default topic + notifications ----------
function setupFeed(prefs) {
  nav.hidden = true;
  const top = el('header', 'top');
  const back = el('button', 'back', '←');
  back.setAttribute('aria-label', 'Back');
  back.addEventListener('click', () => pickTopics(prefs));
  top.append(back, el('span', 'logo', 'unhyped'), el('span', 'top-spacer'));

  let def = prefs.topics.includes(prefs.default) ? prefs.default : prefs.topics[0];
  let notify = prefs.notify || 'important';

  function group(name, legend, options, current, onPick) {
    const fs = el('fieldset', 'group');
    fs.append(el('legend', 'h2', legend));
    for (const [value, label, slug] of options) {
      const row = el('label', 'radio');
      if (slug) row.style.setProperty('--accent', `var(--${slug}, var(--ink))`);
      const r = el('input');
      r.type = 'radio'; r.name = name; r.value = value; r.checked = value === current;
      r.addEventListener('change', () => onPick(value));
      row.append(r);
      if (slug) { const i = el('span', 'pick-icon'); i.innerHTML = icon(slug, 20); row.append(i); }
      row.append(el('span', '', label));
      fs.append(row);
    }
    return fs;
  }
  const g1 = group('default', 'Default topic',
    prefs.topics.map(s => [s, topicBySlug(s).name_en, s]), def, v => { def = v; });
  const g2 = group('notify', 'Notifications',
    [['off', 'Off'], ['important', 'Important only'], ['all', 'All new stories']], notify, v => { notify = v; });
  const note = el('p', 'muted small', 'Email alerts are coming soon. We’ll save your choice.');

  const go = el('button', 'btn-primary', 'Open Unhyped →');
  go.addEventListener('click', () => {
    const p = { topics: prefs.topics, default: def, notify };
    store.set(PREFS, p);
    history.replaceState(null, '', `/?topic=${def}`);
    section(p, def);
  });

  app.replaceChildren(top, el('h1', '', 'Set up your feed'), g1, g2, note, go);
}

// ---------- screen 3: section ----------
// "Since your last visit" compares with the visit before this one. The baseline is kept for
// this browser tab, so reading a story and coming back doesn't wipe the list. A reload starts over.
function baselineFor(slug) {
  const nav0 = performance.getEntriesByType('navigation')[0];
  const key = 'unhyped.base.' + slug;
  let base = nav0 && nav0.type === 'reload' ? null : sessionStorage.getItem(key);
  if (base === null) {
    const visits = store.get(VISITS) || {};
    base = visits[slug] || '';
    sessionStorage.setItem(key, base);
  }
  const visits = store.get(VISITS) || {};
  visits[slug] = new Date().toISOString();
  store.set(VISITS, visits);
  return base;
}

function storyCard(s) {
  const a = el('a', 'story-card');
  a.href = `story.html?id=${s.id}`;
  const meta = el('div', 'meta');
  meta.append(patch(s.label), el('span', 'time', timeAgo(s.updated_at)));
  a.append(meta, el('h3', 'card-title', s.headline.en), el('p', 'card-text clamp2', s.bottom_line || ''));
  return a;
}

async function stockCard(t) {
  if (!t.ticker) return null;
  const card = el('section', 'stock');
  card.hidden = true;
  try {
    const q = await getJSON(`/api/quote?symbol=${t.ticker}`);
    const up = q.change >= 0;
    const sign = up ? '+' : '−';
    card.innerHTML = `<div class="stock-row"><span class="ticker"></span><span class="price"></span></div>
      <div class="stock-row"><span class="change ${up ? 'up' : 'down'}"></span><span class="delay">15 min delay</span></div>`;
    card.querySelector('.ticker').textContent = q.symbol;
    card.querySelector('.price').textContent = `$${q.price.toFixed(2)}`;
    card.querySelector('.change').textContent =
      `${up ? '▲' : '▼'} ${sign}${Math.abs(q.change).toFixed(2)} (${sign}${Math.abs(q.change_pct).toFixed(2)}%)`;
    card.hidden = false;
  } catch (err) {
    console.warn('no quote', err.message); // no price service: hide the card
  }
  return card;
}

async function section(prefs, slug) {
  nav.hidden = false;
  nav.querySelectorAll('a').forEach(a => a.classList.toggle('active', a.dataset.tab === 'home'));
  const t = topicBySlug(slug);
  document.body.style.setProperty('--accent', `var(--${slug}, var(--ink))`);

  // tabs: same order, same place, every time
  const tabs = el('div', 'tabs');
  tabs.setAttribute('role', 'tablist');
  for (const s of prefs.topics) {
    const b = el('button', INK_TEXT.has(s) ? 'tab ink-text' : 'tab', topicBySlug(s)?.name_en || s);
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', s === slug);
    b.style.setProperty('--accent', `var(--${s}, var(--ink))`);
    b.addEventListener('click', () => {
      if (s === slug) return;
      history.replaceState(null, '', `/?topic=${s}`);
      section(prefs, s);
    });
    tabs.append(b);
  }

  const head = el('div', 'topic-head');
  const name = el('h1', 'topic-name');
  name.innerHTML = `<span class="topic-icon">${icon(slug, 28)}</span>`;
  name.append(t.name_en);
  head.append(name, el('span', 'following', 'Following'));

  const body = el('div', 'section-list');
  body.append(el('p', 'muted', 'Loading…'));
  const stockSlot = el('div');
  app.replaceChildren(header(), tabs, head, stockSlot, body);
  tabs.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });

  stockCard(t).then(c => { if (c && document.body.contains(stockSlot)) stockSlot.replaceWith(c); });

  const base = baselineFor(slug);
  try {
    const { stories } = await getJSON(`/api/stories?topic=${slug}`);
    if (!document.body.contains(body)) return; // user switched tab meanwhile
    const fresh = base ? stories.filter(s => s.updated_at > base) : stories;
    const older = base ? stories.filter(s => s.updated_at <= base) : [];
    fresh.sort((a, b) => b.importance - a.importance || (b.updated_at > a.updated_at ? 1 : -1));

    const parts = [];
    parts.push(el('h2', 'h2', base ? 'Since your last visit' : 'Latest'));
    if (fresh.length) {
      const l = el('div', 'story-list'); fresh.forEach(s => l.append(storyCard(s))); parts.push(l);
    } else {
      const empty = el('div', 'empty');
      empty.innerHTML = `<svg width="64" height="56" viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="8" y="4" width="48" height="36" rx="3"/><rect x="14" y="10" width="36" height="22"/><path d="M24 40v6h16v-6M16 52h32"/><path d="M22 21h4M38 21h4M28 26c2 1.5 6 1.5 8 0"/></svg>`;
      empty.append(el('p', 'empty-title', 'Nothing important new'),
        el('p', 'muted small', stories.length ? 'You’re up to date. Older stories are below.' : 'No stories on this topic yet. Check back soon.'));
      parts.push(empty);
    }
    if (older.length) {
      parts.push(el('h2', 'h2 earlier', 'Earlier'));
      const l = el('div', 'story-list'); older.forEach(s => l.append(storyCard(s))); parts.push(l);
    }
    body.replaceChildren(...parts);
  } catch (err) {
    console.error(err);
    body.replaceChildren(el('p', 'muted', 'Could not load stories. Try again in a minute.'));
  }
}

// ---------- start ----------
document.getElementById('nav-saved').addEventListener('click', e => {
  e.preventDefault();
  alertBox('Saved stories are coming soon.');
});
function alertBox(msg) {
  const t = el('div', 'toast', msg);
  document.body.append(t);
  setTimeout(() => t.remove(), 2500);
}

async function start() {
  try {
    ({ topics: TOPICS } = await getJSON('/api/stories?topics=1'));
  } catch (err) {
    console.error(err);
    app.replaceChildren(header(), el('p', 'muted', 'Could not load topics. Try again in a minute.'));
    return;
  }
  const params = new URLSearchParams(location.search);
  let prefs = store.get(PREFS);
  if (prefs) prefs.topics = (prefs.topics || []).filter(s => topicBySlug(s));
  if (!prefs || !prefs.topics.length || params.has('setup')) return pickTopics(prefs);

  const want = params.get('topic');
  const slug = prefs.topics.includes(want) ? want : (prefs.topics.includes(prefs.default) ? prefs.default : prefs.topics[0]);
  section(prefs, slug);
}
start();
