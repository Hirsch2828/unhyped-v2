// Milestone 3: first visit (pick topics -> default + notifications) and the section screen.
// Preferences live in this browser (localStorage); signed-in users also get them synced (js/account.js).
import { icon, registerTickers } from './icons.js';
import { themeButton } from './theme.js';
import { mood } from './fx.js';
import { pickBrief, openBrief } from './brief.js';
import { saved, isSaved, isRead, markRead, tick, tracked, toggleTrack, milestoneUpdate } from './library.js';
import { priceChart } from './chart.js';
import { T, HE, pick, topicName, timeAgo, LABELS, stories as nStories, langButton } from './i18n.js';
import { swipeCards, pullToRefresh } from './gestures.js';
import { signedIn, pull, accountBox, pendingToast, openSheet, accountEmail } from './account.js';
import { fill, strong } from './highlight.js';
import { welcome, welcomed, briefOffer } from './welcome.js';

const app = document.getElementById('app');
const nav = document.getElementById('nav');
nav.querySelector('nav')?.setAttribute('aria-label', T('Main', 'ניווט ראשי'));
const PREFS = 'unhyped.prefs';      // { topics: [slug], default: slug, notify: 'off'|'important'|'all' }
const VISITS = 'unhyped.visits';    // { slug: iso time of last visit }
const MAX = 10;
const LIVE = ['tesla', 'nvidia']; // the engine updates only these for now (FOCUS in hourly.yml); others say "Coming soon"
const MAG7 = [['TSLA', 'Tesla', 'טסלה'], ['NVDA', 'Nvidia', 'אנבידיה'], ['AAPL', 'Apple', 'אפל'], ['MSFT', 'Microsoft', 'מיקרוסופט'], ['GOOGL', 'Alphabet', 'אלפבית (גוגל)'], ['AMZN', 'Amazon', 'אמזון'], ['META', 'Meta', 'מטא']];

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
function patch(label) { return el('span', `patch patch-${label}`, LABELS[label] || label.toUpperCase()); }
// bottom nav: the active page is styled and announced (aria-current) the same way
function markNav(tab) {
  document.querySelectorAll('#nav a').forEach(a => {
    const on = a.dataset.tab === tab;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

async function getJSON(url, tries = 2) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) }); // never hang on a slow request
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request failed');
      return data;
    } catch (err) { if (i >= tries) throw err; }
  }
}
const FEED = new Map(); // slug -> last loaded { stories, topic }, so switching topics shows stories at once
function header(center) {
  const h = el('header', 'top');
  const logo = el('span', 'logo', 'unhyped');
  logo.append(el('i', '', '.'));
  h.append(logo);
  const right = el('div', 'top-actions');
  right.append(langButton(), themeButton('icon-btn'));
  h.append(center || el('span'), right);
  return h;
}
function bars(n) {
  const w = el('span', 'imp');
  w.setAttribute('aria-label', T(`Importance ${n} of 10`, `חשיבות ${n} מתוך 10`));
  for (let i = 0; i < 10; i++) w.append(el('i', i < n ? 'f' : ''));
  return w;
}

let TOPICS = [];
let FIRST = false; // very first setup: the morning brief gets its own screen after this one
const topicBySlug = (s) => TOPICS.find(t => t.slug === s);

// ---------- screen 1: what do you follow? ----------
function pickTopics(prefs) {
  nav.hidden = true;
  const chosen = new Set(prefs?.topics || []);
  const title = el('h1', '', T('Which tickers do you follow?', 'אחרי אילו מניות אתם עוקבים?'));
  const sub = el('p', 'muted', T(`Pick up to ${MAX}. You can add more anytime.`, `בחרו עד ${MAX}. אפשר להוסיף עוד בכל רגע.`));

  const search = el('label', 'search');
  search.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>';
  const input = el('input');
  input.type = 'search'; input.autocapitalize = 'characters'; input.placeholder = T('Ticker or company: TSLA, AAPL, QQQ', 'מניה או חברה: TSLA, AAPL, QQQ'); input.setAttribute('aria-label', input.placeholder);
  search.append(input);

  const list = el('div', 'pick-list');
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', T('Tickers and topics', 'מניות ונושאים'));
  const count = el('p', 'count');
  const go = el('button', 'btn-primary', T('Continue →', 'המשך ←'));

  function refresh() {
    count.textContent = T(`${chosen.size} / ${MAX} selected`, `נבחרו ${chosen.size} מתוך ${MAX}`);
    go.disabled = chosen.size === 0;
    for (const li of list.children) {
      const on = chosen.has(li.dataset.slug);
      li.classList.toggle('on', on);
      li.setAttribute('aria-checked', on);
      li.classList.toggle('locked', !on && chosen.size >= MAX);
    }
  }
  function addRow(t, onTap) {
    registerTickers([t]);
    const li = el('div', 'pick');
    li.dataset.slug = t.slug;
    li.tabIndex = 0;
    li.setAttribute('role', 'checkbox');
    li.style.setProperty('--accent', `var(--${t.slug}, var(--ink))`);
    li.innerHTML = `<span class="pick-icon">${icon(t.slug)}</span><span class="pick-name"></span><span class="box" aria-hidden="true"></span>`;
    li.querySelector('.pick-name').textContent = topicName(t);
    if (t.ticker) li.querySelector('.pick-name').append(el('span', 'pick-ticker', t.ticker));
    if (!LIVE.includes(t.slug)) li.querySelector('.pick-name').append(el('span', 'pick-soon', T('Coming soon', 'בקרוב')));
    const toggle = onTap ? () => onTap(li) : () => {
      if (chosen.has(t.slug)) chosen.delete(t.slug);
      else if (chosen.size < MAX) chosen.add(t.slug);
      refresh();
    };
    li.addEventListener('click', toggle);
    li.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } });
    list.append(li);
    return li;
  }
  // The Magnificent 7 (Tesla, Nvidia, Apple first) plus anything already chosen. Everything else comes from search.
  // A Mag 7 name that isn't in the app yet is added the first time someone taps it.
  for (const [tk, name, nameHe] of MAG7) {
    const t = TOPICS.find(x => x.ticker === tk);
    if (t) { addRow(t); continue; }
    addRow({ slug: `new-${tk}`, ticker: tk, name_en: name, name_he: nameHe }, async (li) => {
      if (li.classList.contains('busy') || chosen.size >= MAX) return;
      li.classList.add('busy');
      try {
        const res = await fetch('/api/topic-suggest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, ticker: tk }) });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error);
        if (!topicBySlug(j.topic.slug)) TOPICS.push(j.topic);
        const real = addRow(j.topic);
        li.replaceWith(real);
        chosen.add(j.topic.slug); refresh();
      } catch (err) { li.classList.remove('busy'); add.replaceChildren(el('p', 'muted small', err.message || T('Could not add it. Try again.', 'לא הצלחנו להוסיף. נסו שוב.'))); }
    });
  }
  for (const t of TOPICS) if (chosen.has(t.slug) && !MAG7.some(([tk]) => tk === t.ticker)) addRow(t);

  // "+ Add topic": nothing matches what they typed -> offer to add it
  const add = el('div', 'add-topic');
  function choose(slug) {
    if (!chosen.has(slug) && chosen.size < MAX) chosen.add(slug);
    input.value = ''; filter(); refresh();
  }
  async function suggest(q) {
    add.replaceChildren(el('p', 'muted small', T('Looking…', 'מחפשים…')));
    let r;
    try { r = await getJSON(`/api/topic-suggest?q=${encodeURIComponent(q)}`); }
    catch (e) { add.replaceChildren(el('p', 'muted small', e.message)); return; }
    add.replaceChildren(el('p', 'add-q', T('Did you mean…', 'התכוונתם ל…')));
    const opts = el('div', 'add-opts');
    for (const t of r.existing) {
      const b = el('button', 'add-opt');
      b.type = 'button';
      b.append(el('b', '', topicName(t)), el('span', '', T('Already here', 'כבר קיים')));
      b.addEventListener('click', () => choose(t.slug));
      opts.append(b);
    }
    if (!r.full) for (const sg of r.suggestions.filter(x => x.ticker)) {
      const b = el('button', 'add-opt');
      b.type = 'button';
      b.append(el('b', '', sg.ticker), el('span', '', sg.name));
      b.addEventListener('click', async () => {
        b.disabled = true;
        try {
          const res = await fetch('/api/topic-suggest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sg) });
          const j = await res.json();
          if (!res.ok) throw new Error(j.error);
          if (!topicBySlug(j.topic.slug)) { TOPICS.push(j.topic); addRow(j.topic); }
          choose(j.topic.slug);
          add.replaceChildren(el('p', 'muted small', j.created ? T(`${j.topic.name_en} added. First stories arrive within an hour.`, `${j.topic.name_en} נוסף. הסיפורים הראשונים יגיעו תוך שעה.`) : T(`${j.topic.name_en} is already here, we picked it for you.`, `${j.topic.name_en} כבר קיים, בחרנו אותו בשבילכם.`)));
          if (prefs?.default) {
            const open = el('button', 'btn-primary', T(`Open ${j.topic.name_en} →`, `לפתיחת ${j.topic.name_en} ←`));
            open.addEventListener('click', () => {
              const p = { ...prefs, topics: TOPICS.map(t => t.slug).filter(x => chosen.has(x)) };
              store.set(PREFS, p); dispatchEvent(new Event('unhyped:sync'));
              history.replaceState(null, '', `/?topic=${j.topic.slug}`); section(p, j.topic.slug);
            });
            add.append(open);
          }
        } catch (e) { b.disabled = false; add.append(el('p', 'muted small', e.message || T('Could not add it. Try again.', 'לא הצלחנו להוסיף. נסו שוב.'))); }
      });
      opts.append(b);
    }
    if (r.full && !r.existing.length) add.append(el('p', 'muted small', T('We can’t add more topics right now.', 'אי אפשר להוסיף עוד נושאים כרגע.')));
    add.append(opts);
  }
  function filter() {
    const q = input.value.trim().toLowerCase();
    let shown = 0;
    for (const li of list.children) { const t = topicBySlug(li.dataset.slug); li.hidden = !!q && !(t.name_en.toLowerCase().includes(q) || (t.name_he || '').includes(q) || (t.ticker || '').toLowerCase().startsWith(q)); if (!li.hidden) shown++; }
    add.replaceChildren();
    if (q.length >= 2 && !shown) {
      const b = el('button', 'add-btn');
      b.type = 'button';
      b.textContent = T(`Search “${input.value.trim().toUpperCase()}”`, `חיפוש ״${input.value.trim()}״`);
      b.addEventListener('click', () => suggest(input.value.trim()));
      add.append(b);
    }
  }
  input.addEventListener('input', filter);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const b = add.querySelector('.add-btn'); if (b) b.click(); } });
  go.addEventListener('click', () => setupFeed({ ...prefs, topics: TOPICS.map(t => t.slug).filter(s => chosen.has(s)) }));

  app.replaceChildren(header(), title, sub, search, add, list, count, go);
  refresh();
}

// ---------- screen 2: default topic + notifications ----------
function setupFeed(prefs) {
  nav.hidden = true;
  const top = el('header', 'top');
  const back = el('button', 'back', '←');
  back.setAttribute('aria-label', T('Back', 'חזרה'));
  back.addEventListener('click', () => pickTopics(prefs));
  const logo = el('span', 'logo', 'unhyped'); logo.append(el('i', '', '.'));
  top.append(back, logo, el('span', 'top-spacer'));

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
      if (Array.isArray(label)) { const tx = el('span', 'radio-text'); tx.append(el('b', '', label[0]), el('span', 'muted small', label[1])); row.append(tx); }
      else row.append(el('span', '', label));
      fs.append(row);
    }
    return fs;
  }
  const g1 = group('default', T('Opens first', 'נפתח ראשון'),
    prefs.topics.map(s => { const tt = topicBySlug(s); return [s, tt?.ticker ? `${tt.ticker} · ${topicName(tt)}` : topicName(tt), s]; }), def, v => { def = v; });
  // alerts are for account holders: signed in -> show where they go; guest -> offer a free account
  const alertBox = el('div', 'alert-box');
  const note = el('p', 'muted small', T('Short and calm. Turn it off anytime.', 'קצר ורגוע. אפשר לכבות בכל רגע.'));
  const save = () => { const p = { topics: prefs.topics, default: def, notify }; store.set(PREFS, p); dispatchEvent(new Event('unhyped:sync')); return p; };
  if (signedIn()) {
    alertBox.append(el('p', 'small', T(`Alerts go to ${accountEmail() || 'your account email'}.`, `ההתראות יגיעו אל ${accountEmail() || 'המייל של החשבון'}.`)));
  } else {
    const b = el('button', 'account-btn', T('Create a free account for alerts', 'פתיחת חשבון חינמי להתראות'));
    b.type = 'button';
    b.addEventListener('click', () => { save(); history.replaceState(null, '', `/?topic=${def}`); openSheet({ reason: 'alerts' }); });
    alertBox.append(el('p', 'small', T('Email alerts need a free account, so they reach only you.', 'התראות במייל דורשות חשבון חינמי, כדי שיגיעו רק אליכם.')), b);
  }
  const showEmail = () => { alertBox.hidden = notify === 'off'; note.hidden = notify === 'off'; };
  const g2 = group('notify', T('Email alerts', 'התראות במייל'), [
    ['off', T('Off', 'כבוי')],
    ['all', [T('Morning brief', 'תדריך בוקר'), T('Every morning before the open: what happened to your tickers, in 60 seconds.', 'כל בוקר לפני הפתיחה: מה קרה למניות שלך, ב-60 שניות.')]],
    ['important', [T('Only what moves the stock', 'רק מה שמזיז את המניה'), T('Right away, only for stories rated 7 or higher.', 'מיד, רק על כתבות בדירוג 7 ומעלה.')]],
  ], notify, v => { notify = v; showEmail(); });
  showEmail();

  const go = el('button', 'btn-primary', FIRST ? T('Continue →', 'המשך ←') : T('Open Unhyped →', 'לפתיחת Unhyped ←'));
  go.addEventListener('click', () => {
    if (FIRST) {
      const open = (n) => { notify = n; const p = save(); FIRST = false; history.replaceState(null, '', `/?topic=${def}`); section(p, def); return p; };
      return briefOffer({
        onYes: () => { open('all'); if (!signedIn()) setTimeout(() => openSheet({ reason: 'alerts' }), 400); else toast(T('Done. The brief goes to your account email.', 'בוצע. התדריך יגיע למייל של החשבון.')); },
        onNo: () => open('off'),
      });
    }
    const p = save();
    history.replaceState(null, '', `/?topic=${def}`);
    section(p, def);
  });

  if (FIRST) app.replaceChildren(top, el('h1', '', T('Your watchlist', 'רשימת המעקב שלך')), g1, go);
  else app.replaceChildren(top, el('h1', '', T('Your watchlist', 'רשימת המעקב שלך')), g1, g2, alertBox, note, go);
}

// ---------- screen 3: section ----------
// "Since your last visit" compares with the visit before this one. The baseline is kept for
// this browser tab, so reading a story and coming back doesn't wipe the list. A reload starts over.
function baselineFor(slug) {
  const key = 'unhyped.base.' + slug;
  let base = sessionStorage.getItem(key); // same tab = same visit, also after a reload or language switch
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

function storyCard(s, lead) {
  const a = el('a', lead ? 'story-card lead' : 'story-card');
  a.href = `story.html?id=${s.id}`;
  a._story = { ...s, slug: s.slug || (CURRENT && CURRENT.slug) };
  if (isRead(s.id)) a.classList.add('read');
  if (isSaved(s.id)) a.classList.add('saved');
  const meta = el('div', 'meta');
  const n = (s.sources || []).length;
  meta.append(patch(s.label), el('span', 'time', `${n === 1 ? T('1 source · ', 'מקור אחד · ') : ''}${timeAgo(s.updated_at)}`), bars(s.importance || 0));
  if (isRead(s.id)) { const o = el('span', 'opened', T('Opened', 'נפתח')); o.insertAdjacentHTML('afterbegin', '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>'); meta.append(o); }
  a.append(meta, el('h3', 'card-title', pick(s.headline)), fill(el('p', 'card-text clamp2'), (HE && s.bottom_line_he) || s.bottom_line || '', strong(s.importance)));
  return a;
}

// Price next to the title, and a live intraday chart under it (falls back to a day-range bar).
async function stockParts(t, quoteSlot, rangeSlot) {
  if (!t.ticker) return null;
  const [qr, cr] = await Promise.allSettled([getJSON(`/api/quote?symbol=${t.ticker}`), getJSON(`/api/chart?symbol=${t.ticker}`)]);
  if (!document.body.contains(quoteSlot)) return null;
  const q = qr.status === 'fulfilled' ? qr.value : null;
  let c = cr.status === 'fulfilled' ? cr.value : null;
  let priceEl = null, changeEl = null;
  if (q || c) {
    const price = q ? q.price : c.last;
    const base = c && c.prev_close;
    const change = q ? q.change : price - base;
    const pct = q ? q.change_pct : (change / base) * 100;
    const up = change >= 0, sign = up ? '+' : '−';
    const quote = el('div', 'quote');
    priceEl = el('div', 'price', `$${price.toFixed(2)}`);
    changeEl = el('div', `change ${up ? 'up' : 'down'}`, `${sign}${Math.abs(change).toFixed(2)} · ${sign}${Math.abs(pct).toFixed(2)}%`);
    quote.append(priceEl, changeEl);
    quoteSlot.replaceWith(quote);
  }
  if (c && c.points && c.points.length > 1) {
    const opts = { priceEl, changeEl, onStory: id => { location.href = `story.html?id=${id}`; } };
    let ch = priceChart(c, opts);
    let range = '1d';
    const day = changeEl && { cls: changeEl.className, text: changeEl.textContent };
    // 1D 5D 1M 6M 1Y 5Y: the change next to the price follows the chosen range
    const pills = el('div', 'ranges');
    pills.setAttribute('role', 'group');
    pills.setAttribute('aria-label', T('Chart range', 'טווח הגרף'));
    for (const [r, en, he] of [['1d', '1D', 'יום'], ['5d', '5D', 'שבוע'], ['1mo', '1M', 'חודש'], ['6mo', '6M', '6 ח׳'], ['1y', '1Y', 'שנה'], ['5y', '5Y', '5 ש׳']]) {
      const b = el('button', 'range-pill', T(en, he));
      b.type = 'button';
      b.setAttribute('aria-pressed', String(r === range));
      b.addEventListener('click', async () => {
        if (r === range) return;
        range = r;
        for (const x of pills.children) x.setAttribute('aria-pressed', String(x === b));
        ch.el.classList.add('loading');
        try {
          const n = r === '1d' ? c : await getJSON(`/api/chart?symbol=${t.ticker}&range=${r}`);
          if (range !== r) return;
          if (changeEl) {
            if (r === '1d') { changeEl.className = day.cls; changeEl.textContent = day.text; }
            else {
              const d = n.last - n.prev_close, pc = (d / n.prev_close) * 100, sg = d >= 0 ? '+' : '\u2212';
              changeEl.className = `change ${d >= 0 ? 'up' : 'down'}`;
              changeEl.textContent = `${sg}${Math.abs(d).toFixed(2)} \u00b7 ${sg}${Math.abs(pc).toFixed(2)}%`;
            }
          }
          const next = priceChart(n, opts);
          next.mark(ch.stories);
          ch.el.replaceWith(next.el);
          ch = next;
        } catch (err) { ch.el.classList.remove('loading'); console.warn('chart range', err.message); }
      });
      pills.append(b);
    }
    const box = el('div', 'chart-box');
    box.append(ch.el, pills);
    rangeSlot.replaceWith(box);
    // Live: while the market is open, refresh the line and price every minute (1D only).
    if (c.state === 'open') {
      const handle = { mark: (l) => ch.mark(l) };
      const timer = setInterval(async () => {
        if (!document.body.contains(ch.el) && !document.body.contains(box)) return clearInterval(timer);
        if (range !== '1d') return;
        if (document.hidden || ch.el.classList.contains('scrubbing')) return;
        try {
          const n = await getJSON(`/api/chart?symbol=${t.ticker}`);
          const d = n.last - n.prev_close, pc = (d / n.prev_close) * 100, sg = d >= 0 ? '+' : '\u2212';
          priceEl.textContent = `$${n.last.toFixed(2)}`;
          changeEl.className = `change ${d >= 0 ? 'up' : 'down'}`;
          changeEl.textContent = `${sg}${Math.abs(d).toFixed(2)} \u00b7 ${sg}${Math.abs(pc).toFixed(2)}%`;
          day.cls = changeEl.className; day.text = changeEl.textContent; c = n;
          const next = priceChart(n, opts);
          next.el.classList.add('no-anim');
          next.mark(ch.stories);
          ch.el.replaceWith(next.el);
          ch = next;
        } catch (err) { console.warn('chart refresh', err.message); }
      }, 60000);
      return handle;
    }
    return { mark: (l) => ch.mark(l) };
  }
  if (q && q.high > q.low) {
    const pos = Math.min(100, Math.max(0, ((q.price - q.low) / (q.high - q.low)) * 100));
    const range = el('div', 'range');
    const bar = el('div', 'bar');
    const fill = el('i'); fill.style.width = pos + '%';
    const mark = el('u'); mark.style.left = pos + '%';
    bar.append(fill, mark);
    const labels = el('div', 'range-labels');
    labels.append(el('span', '', `L ${q.low.toFixed(2)}`), el('span', '', T(`${q.symbol} · DAY RANGE · 15 MIN DELAY`, `${q.symbol} · טווח יומי · באיחור 15 דק׳`)), el('span', '', `H ${q.high.toFixed(2)}`));
    range.append(bar, labels);
    rangeSlot.replaceWith(range);
  }
  return null;
}

let CURRENT = null; // { prefs, slug } of the open section, for swipe
function goTopic(prefs, s) {
  history.replaceState(null, '', `/?topic=${s}`);
  const run = () => section(prefs, s);
  if (document.startViewTransition) document.startViewTransition(run); else run();
}

async function section(prefs, slug) {
  CURRENT = { prefs, slug };
  nav.hidden = false;
  markNav('home');
  const t = topicBySlug(slug);
  document.body.style.setProperty('--accent', `var(--${slug}, var(--ink))`);

  // tabs: same order, same place, every time
  // these switch pages, so they are links-like buttons with aria-current (not a tablist)
  const tabs = el('nav', 'seg');
  tabs.setAttribute('aria-label', T('Your tickers', 'המניות שלך'));
  for (const s of prefs.topics) {
    const tt = topicBySlug(s), full = topicName(tt) || s;
    const b = el('button', 'tab', tt && tt.ticker ? tt.ticker : full); // traders read tickers
    b.type = 'button';
    if (s === slug) b.setAttribute('aria-current', 'page');
    if (tt && tt.ticker && full !== tt.ticker) b.setAttribute('aria-label', `${tt.ticker}, ${full}`);
    b.style.setProperty('--accent', `var(--${s}, var(--ink))`);
    b.addEventListener('click', () => { if (s !== slug) goTopic(prefs, s); });
    tabs.append(b);
  }
  const plus = el('a', 'tab tab-add', '+');
  plus.href = '/?setup=1';
  plus.setAttribute('aria-label', T('Add tickers', 'הוספת מניות'));
  tabs.append(plus);

  const eyebrow = el('div', 'eyebrow', T('Following', 'במעקב'));
  const titleRow = el('div', 'topic-title');
  const name = el('h1', 'topic-name');
  name.innerHTML = `<span class="topic-icon">${icon(slug, 28)}</span>`;
  name.append(topicName(t));
  const quoteSlot = el('span');
  titleRow.append(name, quoteSlot);
  const rangeSlot = el('div');

  const body = el('div', 'section-list');
  const skel = el('div', 'story-list');
  skel.append(el('div', 'skel lead'), el('div', 'skel'), el('div', 'skel'));
  body.append(skel);
  const head = header(el('span', 'updated'));
  const chrome = el('div', 'chrome');
  chrome.append(head, tabs);
  const block = el('div', 'topic-block');
  block.append(eyebrow, titleRow, rangeSlot);
  app.replaceChildren(chrome, block, body);
  window.scrollTo(0, 0);
  tabs.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });

  const chartP = stockParts(t, quoteSlot, rangeSlot).catch(err => { console.warn('no price', err.message); return null; });

  const base = baselineFor(slug);
  let marked = false;
  const render = ({ stories, topic: info }) => {
    if (!marked) { marked = true; chartP.then(ch => ch && ch.mark(stories)); }
    block.querySelector('.catchup')?.remove();
    const day = stories.filter(s => Date.now() - new Date(s.updated_at) < 864e5);
    head.querySelector('.updated').textContent = info && info.last_run_at ? T(`Updated ${timeAgo(info.last_run_at)}`, `עודכן ${timeAgo(info.last_run_at)}`) : '';
    const today = day.length;
    eyebrow.textContent = T(`${nStories(today)} in 24h`, `${nStories(today)} ב-24 שעות`);
    const brief = pickBrief(stories);
    if (brief.length) {
      const i = prefs.topics.indexOf(slug);
      const nextT = topicBySlug(prefs.topics[i + 1]);
      const btn = el('button', 'catchup');
      btn.type = 'button';
      btn.innerHTML = '<span class="catchup-play" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg></span>';
      const txt = el('span', 'catchup-text');
      txt.append(el('b', '', T('Catch me up', 'תעדכן אותי')), el('span', '', T(`${nStories(brief.length)} · ${brief.length * 7} sec`, `${nStories(brief.length)} · ${brief.length * 7} שניות`)));
      const dots = el('span', 'catchup-dots');
      for (const st of brief) { const d = el('i'); d.style.height = `${6 + st.importance * 1.6}px`; dots.append(d); }
      btn.append(txt, dots);
      btn.addEventListener('click', () => openBrief({ topic: t, stories: brief, next: nextT, timeAgo, onNext: s2 => goTopic(prefs, s2) }));
      block.append(btn);
    }
    if (stories.length) mood(stories); // background tint only; no "Mood" chip (it told readers nothing)
    else delete document.body.dataset.mood;
    const isNew = s => !base || s.updated_at > base || (!isRead(s.id) && Date.now() - new Date(s.updated_at) < 864e5);
    const TOP = 7; // Latest shows only stories that matter (7+); the rest wait under "More stories"
    const fresh = stories.filter(s => isNew(s) && s.importance >= TOP);
    const minor = stories.filter(s => isNew(s) && s.importance < TOP).sort((a, b) => (b.updated_at > a.updated_at ? 1 : -1));
    const older = stories.filter(s => !isNew(s));
    fresh.sort((a, b) => (b.updated_at > a.updated_at ? 1 : -1)); // Latest = newest first

    const secHead = (title, note, cls) => {
      const h = el('div', cls ? `sec-head ${cls}` : 'sec-head');
      h.append(el('h2', 'h2', title), el('span', 'eyebrow', note));
      return h;
    };
    const parts = [];
    if (!LIVE.includes(slug)) {
      const last = stories.length ? stories.reduce((m, s) => s.updated_at > m ? s.updated_at : m, '') : '';
      const when = last ? new Date(last).toLocaleDateString(HE ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'short' }) : '';
      parts.push(el('p', 'soon-banner', last
        ? T(`This stock isn’t updating yet. Latest news from ${when}.`, `המניה הזו עוד לא מתעדכנת. החדשות האחרונות מ-${when}.`)
        : T('This stock isn’t updating yet. Coming soon.', 'המניה הזו עוד לא מתעדכנת. בקרוב.')));
    }
    parts.push(secHead(T('Latest', 'אחרונות'), ''));
    if (fresh.length) {
      const l = el('div', 'story-list'); fresh.forEach((s, i) => l.append(storyCard(s, i === 0))); parts.push(l);
    } else {
      const empty = el('div', 'empty');
      empty.innerHTML = `<svg width="64" height="56" viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="8" y="4" width="48" height="36" rx="3"/><rect x="14" y="10" width="36" height="22"/><path d="M24 40v6h16v-6M16 52h32"/><path d="M22 21h4M38 21h4M28 26c2 1.5 6 1.5 8 0"/></svg>`;
      empty.append(el('p', 'empty-title', T('Nothing important new', 'אין משהו חשוב חדש')),
        el('p', 'muted small', stories.length ? T('You’re up to date. Older stories are below.', 'אתם מעודכנים. כתבות קודמות למטה.') : T('No stories on this topic yet. Check back soon.', 'עדיין אין כתבות בנושא. בדקו שוב בקרוב.')));
      parts.push(empty);
    }
    if (minor.length) {
      parts.push(secHead(T('More stories', 'עוד כתבות'), T('below 7/10', 'מתחת ל-7/10'), 'earlier'));
      const l = el('div', 'story-list'); minor.forEach(s => l.append(storyCard(s))); parts.push(l);
    }
    if (older.length) {
      parts.push(secHead(T('Earlier', 'קודם'), `${older.length}`, 'earlier'));
      const l = el('div', 'story-list'); older.forEach(s => l.append(storyCard(s))); parts.push(l);
    }
    body.replaceChildren(...parts);
  };

  const cached = FEED.get(slug);
  if (cached) render(cached);
  try {
    const data = await getJSON(`/api/stories?topic=${slug}`);
    if (!document.body.contains(body)) return; // user switched tab meanwhile
    FEED.set(slug, data);
    if (!cached || JSON.stringify(cached.stories) !== JSON.stringify(data.stories)) render(data);
  } catch (err) {
    console.error(err);
    if (cached || !document.body.contains(body)) return; // keep what is on screen
    const retry = el('button', 'account-btn', T('Try again', 'לנסות שוב'));
    retry.type = 'button';
    retry.addEventListener('click', () => section(prefs, slug));
    body.replaceChildren(el('p', 'muted', T('Could not load stories.', 'לא הצלחנו לטעון את הכתבות.')), retry);
  }
}

// ---------- "Since you last checked": the 3 things worth knowing across the whole watchlist ----------
// Every new story on the watchlist stays here until the reader opens it, swipes it away, or taps Close all.
const SINCE_DAYS = 3;
async function sinceCard(prefs, box) {
  const from = new Date(Date.now() - SINCE_DAYS * 864e5).toISOString();
  const feeds = await Promise.allSettled(prefs.topics.map(async s => {
    const d = FEED.get(s) || await getJSON(`/api/stories?topic=${s}`);
    if (!FEED.has(s)) FEED.set(s, d);
    return d.stories.map(st => ({ ...st, slug: s }));
  }));
  if (!document.body.contains(box)) return;
  const items = feeds.flatMap(f => f.status === 'fulfilled' ? f.value : [])
    .filter(st => st.updated_at > from && !isRead(st.id))
    .sort((a, b) => b.importance - a.importance || (b.updated_at > a.updated_at ? 1 : -1));
  box.replaceChildren();
  // coming back from a story (back button keeps the old page): rebuild so opened stories drop off
  addEventListener('pageshow', e => { if (e.persisted && document.body.contains(box)) sinceCard(prefs, box); }, { once: true });
  const head = el('div', 'since-head');
  const count = el('span', 'eyebrow');
  const paintCount = (n) => { count.textContent = n ? T(`New since you last checked · ${n}`, `חדש מאז שבדקת · ${n}`) : T('Since you last checked', 'מאז שבדקת'); };
  paintCount(items.length);
  head.append(count);
  box.append(head);
  const done = () => {
    box.replaceChildren(head);
    paintCount(0);
    head.querySelector('.since-all')?.remove();
    const q = el('p', 'since-quiet');
    q.append(el('b', '', T('You’re all caught up.', 'ראית הכל.')), ' ', T('New stories on your tickers will show up here.', 'כתבות חדשות על המניות שלך יופיעו כאן.'));
    box.append(q);
  };
  if (!items.length) return done();

  const all = el('button', 'since-all', T('Close all', 'סגירת הכל'));
  all.type = 'button';
  all.addEventListener('click', () => { for (const st of items) markRead(st.id); tick(12); done(); });
  head.append(all);

  const list = el('ul', 'since-list');
  const left = () => list.children.length;
  for (const st of items) {
    const tt = topicBySlug(st.slug);
    const li = el('li', 'since-item');
    const del = el('button', 'since-del');
    del.type = 'button';
    del.setAttribute('aria-label', T(`Remove: ${pick(st.headline)}`, `הסרה: ${pick(st.headline)}`));
    del.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    const a = el('a', 'since-row');
    a.href = `story.html?id=${st.id}`;
    a.style.setProperty('--accent', `var(--${st.slug}, var(--ink))`);
    const tag = el('span', 'since-tk');
    tag.innerHTML = icon(st.slug, 16);
    tag.append(tt?.ticker || topicName(tt));
    const txt = el('span', 'since-text');
    const meta = el('span', 'since-meta');
    meta.append(tag, el('span', 'time', timeAgo(st.updated_at)), bars(st.importance || 0));
    txt.append(meta, el('span', 'since-title', pick(st.headline)));
    a.append(txt);
    li.append(del, a);
    list.append(li);
    const remove = () => {
      markRead(st.id); tick(10);
      li.classList.add('gone');
      setTimeout(() => { li.remove(); paintCount(left()); if (!left()) done(); }, 220);
    };
    del.addEventListener('click', remove);
    // swipe the row toward the start (left, or right in Hebrew) to show the X
    const dir = HE ? 1 : -1, OPEN = 72;
    let sx = 0, sy = 0, dx = 0, lock = null, open = false;
    a.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; lock = null; }, { passive: true });
    a.addEventListener('touchmove', e => {
      const mx = e.touches[0].clientX - sx, my = e.touches[0].clientY - sy;
      if (!lock) { if (Math.abs(mx) < 8 && Math.abs(my) < 8) return; lock = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; }
      if (lock !== 'x') return;
      e.preventDefault();
      dx = Math.max(-OPEN * 1.3, Math.min(OPEN * 1.3, (open ? dir * OPEN : 0) + mx)) ;
      if (dx * dir < 0) dx = 0;
      a.style.transition = 'none';
      a.style.transform = `translateX(${dx}px)`;
    }, { passive: false });
    a.addEventListener('touchend', () => {
      if (lock !== 'x') return;
      a.style.transition = '';
      open = Math.abs(dx) > OPEN / 2;
      a.style.transform = open ? `translateX(${dir * OPEN}px)` : '';
      li.classList.toggle('open', open);
      a._swiped = true; setTimeout(() => { a._swiped = false; }, 300);
    });
    a.addEventListener('click', e => { if (a._swiped || open) { e.preventDefault(); if (open && !a._swiped) { open = false; a.style.transform = ''; li.classList.remove('open'); } } });
  }
  box.append(list);
  // show 5 at first so the ticker stays in view; the rest one tap away
  const SHOW = 5;
  const moreBtn = el('button', 'since-moreall');
  moreBtn.type = 'button';
  const paintMore = () => {
    const hidden = [...list.children].filter(li => li.hidden).length;
    moreBtn.hidden = !hidden;
    moreBtn.textContent = T(`Show ${hidden} more`, `עוד ${hidden}`);
  };
  [...list.children].forEach((li, i) => { li.hidden = i >= SHOW; });
  moreBtn.addEventListener('click', () => { [...list.children].forEach(li => { li.hidden = false; }); paintMore(); });
  new MutationObserver(() => { const shown = [...list.children].filter(li => !li.hidden).length; const next = [...list.children].find(li => li.hidden); if (shown < SHOW && next) next.hidden = false; paintMore(); }).observe(list, { childList: true });
  paintMore();
  box.append(moreBtn);
  // Share to the group: a clean WhatsApp-ready summary of the top stories
  const share = el('button', 'since-share');
  share.type = 'button';
  share.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/></svg>';
  share.append(T('Share to group', 'שיתוף לקבוצה'));
  share.addEventListener('click', async () => {
    const lines = items.slice(0, 5).map(st => `• ${topicBySlug(st.slug)?.ticker || topicName(topicBySlug(st.slug))} (${st.importance}/10): ${pick(st.headline)}\n${location.origin}/story.html?id=${st.id}`);
    const text = `${T('What changed on my watchlist', 'מה השתנה ברשימת המעקב שלי')} 📈\n\n${lines.join('\n\n')}\n\n${T('via Unhyped', 'דרך Unhyped')}`;
    try { if (navigator.share) return await navigator.share({ text }); } catch (e) { if (e.name === 'AbortError') return; }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  });
  box.append(share);
}

// ---------- saved stories ----------
// "Waiting for": milestones tracked from stories, with the result once a newer story covers it
function waitingFor() {
  const items = tracked();
  if (!items.length) return null;
  const box = el('section', 'waiting');
  box.append(el('div', 'eyebrow', T('Waiting for', 'מחכים ל')));
  const ul = el('ul', 'waiting-list');
  for (const it of items) {
    const li = el('li', 'waiting-item');
    li.style.setProperty('--accent', `var(--${it.slug}, var(--ink))`);
    const top = el('div', 'waiting-top');
    const tag = el('span', 'since-tk');
    tag.innerHTML = icon(it.slug, 16);
    tag.append(it.ticker || it.name || it.slug);
    const x = el('button', 'since-x', '×');
    x.type = 'button'; x.setAttribute('aria-label', T('Stop tracking', 'הפסקת מעקב'));
    x.addEventListener('click', () => { toggleTrack(it); li.remove(); if (!ul.children.length) box.remove(); });
    top.append(tag, el('span', 'time', T(`tracked ${timeAgo(it.tracked_at)}`, `במעקב ${timeAgo(it.tracked_at)}`)), x);
    const from = el('a', 'waiting-from', T(`From: ${pick(it.headline)}`, `מתוך: ${pick(it.headline)}`));
    from.href = `story.html?id=${it.id}`;
    const result = el('p', 'waiting-result muted small', T('Checking for news…', 'בודקים אם יש חדש…'));
    li.append(top, el('p', 'waiting-what', it.what), from, result);
    ul.append(li);
    (async () => {
      try {
        const d = FEED.get(it.slug) || await getJSON(`/api/stories?topic=${it.slug}`);
        if (!FEED.has(it.slug)) FEED.set(it.slug, d);
        const up = milestoneUpdate(it, d.stories);
        if (!up) { result.textContent = T('No result yet. It will show up here.', 'עוד אין תוצאה. היא תופיע כאן.'); return; }
        const a = el('a', 'waiting-hit');
        a.href = `story.html?id=${up.id}`;
        a.append(el('b', '', T('Update', 'עדכון')), el('span', 'time', timeAgo(up.updated_at)), el('span', 'waiting-hit-title', pick(up.headline)));
        result.replaceWith(a);
        li.classList.add('has-update');
      } catch { result.textContent = T('Could not check right now.', 'לא הצלחנו לבדוק כרגע.'); }
    })();
  }
  box.append(ul);
  return box;
}

function savedScreen() {
  CURRENT = null;
  nav.hidden = false;
  markNav('saved');
  document.body.style.removeProperty('--accent');
  delete document.body.dataset.mood;
  const chrome = el('div', 'chrome');
  chrome.append(header());
  const list = saved();
  const h = el('h1', '', T('Saved', 'שמורים'));
  const where = signedIn() ? T('synced to your account', 'מסונכרנות לחשבון') : T('kept on this device', 'שמורות במכשיר הזה');
  const sub = el('p', 'muted', list.length ? `${nStories(list.length)}, ${where}` : '');
  const parts = [chrome, h, sub, accountBox()];
  const waiting = waitingFor();
  if (waiting) parts.push(waiting);
  if (list.length) {
    const l = el('div', 'story-list saved-list');
    for (const s of list) { const c = storyCard(s); c.style.setProperty('--accent', `var(--${s.slug}, var(--ink))`); l.append(c); }
    parts.push(l);
  } else {
    const empty = el('div', 'empty');
    empty.innerHTML = '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12v16l-6-4-6 4z"/></svg>';
    empty.append(el('p', 'empty-title', T('Nothing saved yet', 'עוד לא שמרתם כלום')), el('p', 'muted small', T('Tap Save on any story, or swipe a card right.', 'לחצו ״שמירה״ בכתבה, או החליקו כרטיס ימינה.')));
    parts.push(empty);
  }
  app.replaceChildren(...parts);
  window.scrollTo(0, 0);
}

// ---------- start ----------

document.getElementById('theme-slot')?.remove();
function toast(msg) {
  document.querySelector('.toast')?.remove();
  const t = el('div', 'toast', msg);
  t.setAttribute('role', 'status');
  document.body.append(t);
  setTimeout(() => t.remove(), 1800);
}
swipeCards(app, { onToast: toast });
if (HE) {
  const names = { home: 'בית', topics: 'הגדרות', saved: 'שמורים' };
  nav.querySelectorAll('a').forEach(l => { l.lastChild.textContent = names[l.dataset.tab]; });
}
pullToRefresh(() => CURRENT ? section(CURRENT.prefs, CURRENT.slug) : Promise.resolve());

// Swipe left / right on the section to move to the next / previous topic
let touch = null;
app.addEventListener('touchstart', e => { touch = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { passive: true });
app.addEventListener('touchend', e => {
  if (!touch || !CURRENT || nav.hidden) return;
  const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
  touch = null;
  if (Math.abs(dx) < 70 || Math.abs(dy) > 50) return;
  if (e.target.closest('.seg, .story-card, .chart-svg, .since-item')) return; // these handle their own sideways moves
  const list = CURRENT.prefs.topics, i = list.indexOf(CURRENT.slug);
  const next = list[i + (dx < 0 ? 1 : -1)];
  if (next) goTopic(CURRENT.prefs, next);
}, { passive: true });

async function start() {
  try {
    ({ topics: TOPICS } = await getJSON('/api/stories?topics=1'));
    registerTickers(TOPICS);
  } catch (err) {
    console.error(err);
    app.replaceChildren(header(), el('p', 'muted', T('Could not load topics. Try again in a minute.', 'לא הצלחנו לטעון. נסו שוב בעוד דקה.')));
    return;
  }
  // signed in: bring the account's topics and saved stories first (never wait more than 2.5s)
  if (signedIn()) await Promise.race([pull(), new Promise(r => setTimeout(r, 2500))]);
  const params = new URLSearchParams(location.search);
  let prefs = store.get(PREFS);
  if (prefs) prefs.topics = (prefs.topics || []).filter(s => topicBySlug(s));
  if (params.has('saved')) return savedScreen();
  if (!prefs || !prefs.topics.length) {
    FIRST = true;
    if (!welcomed()) return welcome(() => pickTopics(prefs));
    return pickTopics(prefs);
  }
  if (params.has('setup')) return pickTopics(prefs);

  const want = params.get('topic');
  const slug = prefs.topics.includes(want) ? want : (prefs.topics.includes(prefs.default) ? prefs.default : prefs.topics[0]);
  section(prefs, slug);
}
start().then(() => { const m = pendingToast(); if (m) toast(m); });
