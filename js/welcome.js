// First-visit welcome: what Unhyped is -> add it to the Home Screen -> (after picking stocks) the morning brief offer.
import { T } from './i18n.js';

const app = document.getElementById('app');
const nav = document.getElementById('nav');
const DONE = 'unhyped.welcomed';

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

export const welcomed = () => !!get(DONE);
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const UA = navigator.userAgent;
const PLATFORM = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(UA) ? 'android' : 'desktop';

// Android/Chrome can install with one tap: keep the browser's prompt for our button.
let installEvent = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; });

const SHARE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
const PLUS = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>';
const DOTS = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>';


// Little drawings of the real phone screens, with the thing to tap highlighted (.hot pulses, .tap is the finger dot).
const ICON = (d) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  back: ICON('<path d="m15 5-7 7 7 7"/>'), fwd: ICON('<path d="m9 5 7 7-7 7"/>'),
  share: ICON('<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>'),
  book: ICON('<path d="M4 5a2 2 0 0 1 2-2h5v17H6a2 2 0 0 0-2 2zM20 5a2 2 0 0 0-2-2h-5v17h5a2 2 0 0 1 2 2z"/>'),
  tabs: ICON('<rect x="4" y="7" width="13" height="13" rx="2"/><path d="M8 4h10a2 2 0 0 1 2 2v10"/>'),
  copy: ICON('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  plus: ICON('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>'),
  find: ICON('<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>'),
  star: ICON('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
  dots: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="12" cy="19" r="1.9"/></svg>',
  home: ICON('<path d="m3 11 9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
  lock: ICON('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
};
const APP = '<img src="/icons/icon-180.png" alt="" width="44" height="44">';
const row = (icon, text, hot) => `<div class="mk-row${hot ? ' hot' : ''}"><span>${text}</span>${icon}${hot ? '<i class="tap"></i>' : ''}</div>`;
const MOCK = {
  ios1: `<div class="mk-page"><span class="mk-line"></span><span class="mk-line s"></span></div>
    <div class="mk-bar ios"><div class="mk-url">${I.lock}unhyped-v2.vercel.app</div>
    <div class="mk-icons">${I.back}${I.fwd}<span class="hot">${I.share}<i class="tap"></i></span>${I.book}${I.tabs}</div></div>`,
  ios2: `<div class="mk-sheet">${row(I.copy, 'Copy')}${row(I.book, 'Add to Reading List')}${row(I.plus, 'Add to Home Screen', true)}${row(I.find, 'Find on Page')}</div>`,
  ios3: `<div class="mk-dialog"><div class="mk-dhead"><span class="mk-link">Cancel</span><b>Add to Home Screen</b><span class="mk-link strong hot">Add<i class="tap"></i></span></div>
    <div class="mk-app">${APP}<div><b>Unhyped</b><span>unhyped-v2.vercel.app</span></div></div></div>`,
  and1: `<div class="mk-bar and">${I.home}<div class="mk-url">${I.lock}unhyped-v2.vercel.app</div>${I.tabs}<span class="hot">${I.dots}<i class="tap"></i></span></div>
    <div class="mk-page"><span class="mk-line"></span><span class="mk-line s"></span></div>`,
  and2: `<div class="mk-sheet and">${row(I.plus, 'New tab')}${row(I.star, 'Bookmarks')}${row(I.home, 'Add to Home screen', true)}${row(I.find, 'Find in page')}</div>`,
  and3: `<div class="mk-dialog and"><b class="mk-dtitle">Add to Home screen</b><div class="mk-app">${APP}<div><b>Unhyped</b><span>unhyped-v2.vercel.app</span></div></div>
    <div class="mk-dbtns"><span class="mk-link">Cancel</span><span class="mk-link strong hot">Install<i class="tap"></i></span></div></div>`,
};

function frame(step, total, body, actions) {
  nav.hidden = true;
  const w = el('section', 'welcome');
  const top = el('div', 'wl-top');
  const logo = el('span', 'logo', 'unhyped'); logo.append(el('i', '', '.'));
  const dots = el('div', 'wl-dots');
  dots.setAttribute('aria-label', T(`Step ${step} of ${total}`, `שלב ${step} מתוך ${total}`));
  for (let i = 1; i <= total; i++) dots.append(el('span', i === step ? 'on' : ''));
  top.append(logo, dots);
  const bottom = el('div', 'wl-actions');
  bottom.append(...actions);
  w.append(top, body, bottom);
  app.replaceChildren(w);
  scrollTo(0, 0);
}

function btn(cls, text, onClick) {
  const b = el('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

// ---------- 1. what this is ----------
function intro(next, total) {
  const body = el('div', 'wl-body');
  const art = el('div', 'wl-flow');
  art.setAttribute('aria-hidden', 'true');
  const chips = el('div', 'wl-chips');
  for (const [tk, ch, up] of [['TSLA', '+2.4%', true], ['NVDA', '−1.1%', false], ['AAPL', '+0.6%', true]]) {
    const c = el('span', 'wl-chip'); c.append(el('b', '', tk), el('em', up ? 'up' : 'down', ch)); chips.append(c);
  }
  const arrow = el('div', 'wl-arrow');
  arrow.innerHTML = '<svg width="28" height="44" viewBox="0 0 28 44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 2v38M5 31l9 9 9-9"/></svg>';
  const card = el('div', 'wl-card');
  card.append(el('span', 'wl-card-k', T('WHAT CHANGED', 'מה השתנה')), el('span', 'wl-line l1'), el('span', 'wl-line l2'), el('span', 'wl-line l3'));
  art.append(chips, arrow, card);
  const h = el('h1', 'wl-title');
  h.append(T('Your stocks.', 'המניות שלך.'), document.createElement('br'), T('One place.', 'מקום אחד.'), document.createElement('br'));
  h.append(el('span', 'wl-accent', T('Zero digging.', 'בלי לחפור.')));
  const sub = el('p', 'wl-sub', T('Everything that moves your stocks, already read, summarized and sourced. Open it anytime and know what changed in 60 seconds.',
    'כל מה שמזיז את המניות שלך, כבר נקרא, מסוכם ועם מקורות. פותחים מתי שרוצים ויודעים מה השתנה תוך 60 שניות.'));
  body.append(art, h, sub, el('p', 'disclaimer', T('General information only. Not investment advice or a recommendation to buy or sell.', 'מידע כללי בלבד. אין לראות בכך ייעוץ השקעות או המלצה לקנות או למכור.')));
  frame(1, total, body, [btn('btn-primary', T('Let’s go →', 'יאללה ←'), next)]);
}

// ---------- 2. add to Home Screen ----------
function install(next, total) {
  let tab = PLATFORM === 'android' ? 'android' : 'ios';
  const body = el('div', 'wl-body');
  const h = el('h1', 'wl-title wl-title-s', T('Put Unhyped on your Home Screen', 'שימו את Unhyped במסך הבית'));
  const sub = el('p', 'wl-sub', T('It opens full screen like an app, one tap from your morning coffee. No App Store, no download.', 'נפתח במסך מלא כמו אפליקציה, בלחיצה אחת. בלי App Store ובלי הורדה.'));
  const tabs = el('div', 'wl-tabs');
  tabs.setAttribute('role', 'tablist');
  const steps = el('ol', 'wl-steps');
  const pointer = el('div', 'wl-pointer');
  pointer.setAttribute('aria-hidden', 'true');
  pointer.innerHTML = '<svg width="34" height="54" viewBox="0 0 34 54" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2v46M6 37l11 11 11-11"/></svg>';

  function step(n, html, text, mock) {
    const li = el('li', 'wl-step');
    const head = el('div', 'wl-step-head');
    const num = el('span', 'wl-num', String(n));
    const tx = el('span', 'wl-step-text');
    tx.append(text[0]);
    if (html) { const ic = el('span', 'wl-ic'); ic.innerHTML = html; tx.append(ic); }
    if (text[1]) tx.append(el('b', '', text[1]));
    head.append(num, tx);
    li.append(head);
    if (mock) { const m = el('div', 'wl-mock'); m.setAttribute('aria-hidden', 'true'); m.innerHTML = mock; li.append(m); }
    return li;
  }
  function paint() {
    for (const b of tabs.children) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    if (tab === 'ios') {
      steps.replaceChildren(
        step(1, SHARE, [T('In Safari, tap Share ', 'ב-Safari, לחצו על שיתוף '), T('(or ••• → Share)', '(או ••• ← שיתוף)')], MOCK.ios1),
        step(2, PLUS, [T('Scroll down and tap ', 'גללו למטה ולחצו '), T('Add to Home Screen', 'הוספה למסך הבית')], MOCK.ios2),
        step(3, null, [T('Tap ', 'לחצו '), T('Add', 'הוסף')], MOCK.ios3),
      );
    } else {
      steps.replaceChildren(
        step(1, DOTS, [T('In Chrome, tap the menu ', 'ב-Chrome, לחצו על התפריט '), ''], MOCK.and1),
        step(2, PLUS, [T('Tap ', 'לחצו '), T('Add to Home screen', 'הוספה למסך הבית')], MOCK.and2),
        step(3, null, [T('Tap ', 'לחצו '), T('Install', 'התקנה')], MOCK.and3),
      );
    }
    // the arrow points at the real button: bottom middle on iPhone Safari, top right on Android Chrome
    pointer.className = `wl-pointer ${tab}`;
    pointer.hidden = PLATFORM === 'desktop' || tab !== PLATFORM;
  }
  for (const [k, label] of [['ios', 'iPhone'], ['android', 'Android']]) {
    const b = btn('wl-tab', label, () => { tab = k; paint(); });
    b.dataset.tab = k; b.setAttribute('role', 'tab');
    tabs.append(b);
  }
  paint();
  body.append(h, sub, tabs, steps);
  if (PLATFORM === 'desktop') body.append(el('p', 'wl-note', T('On a computer? Open this site on your phone to add it.', 'במחשב? פתחו את האתר בטלפון כדי להוסיף אותו.')));
  document.body.append(pointer);

  const done = () => { pointer.remove(); next(); };
  const actions = [];
  if (installEvent) {
    actions.push(btn('btn-primary', T('Install Unhyped', 'התקנת Unhyped'), async () => {
      try { installEvent.prompt(); await installEvent.userChoice; } catch {}
      installEvent = null; done();
    }));
    actions.push(btn('wl-skip', T('Maybe later', 'אולי אחר כך'), done));
  } else {
    actions.push(btn('btn-primary', T('Done, next →', 'סיימתי, הלאה ←'), done));
    actions.push(btn('wl-skip', T('Skip for now', 'דלגו בינתיים'), done));
  }
  frame(2, total, body, actions);
  if (PLATFORM === 'ios') app.querySelector('.welcome').classList.add('room-ios');
}

// Runs before the stock picker on the very first visit.
export function welcome(onDone) {
  const skipInstall = isInstalled();
  const total = skipInstall ? 2 : 3; // the last step (morning brief) comes after picking stocks
  const finish = () => { put(DONE, '1'); onDone(); };
  intro(() => (skipInstall ? finish() : install(finish, total)), total);
}

// ---------- 3. morning brief (after the stock picker) ----------
// onYes / onNo get control back; the caller saves prefs and opens the account sheet.
export function briefOffer({ onYes, onNo }) {
  const total = isInstalled() ? 2 : 3;
  const body = el('div', 'wl-body');
  const art = el('div', 'wl-mail');
  art.setAttribute('aria-hidden', 'true');
  const env = el('div', 'wl-env');
  env.append(el('span', 'wl-env-time', '8:00'), el('b', '', T('Your morning brief', 'תדריך הבוקר שלך')), el('span', 'wl-line l1'), el('span', 'wl-line l2'));
  art.append(env);
  const h = el('h1', 'wl-title wl-title-s', T('Wake up already knowing.', 'קמים וכבר יודעים.'));
  const sub = el('p', 'wl-sub', T('Coming soon: every morning before the market opens (8:00 Israel time), one short email on what changed on your stocks overnight. Want to know when it’s live?',
    'בקרוב: כל בוקר לפני פתיחת המסחר (8:00 שעון ישראל), מייל קצר על מה שהשתנה במניות שלך בלילה. רוצים לדעת כשזה עולה?'));
  body.append(art, h, sub);
  frame(total, total, body, [
    btn('btn-primary', T('Notify me when it’s live', 'תודיעו לי כשזה עולה'), onYes),
    btn('wl-skip', T('Not now', 'לא עכשיו'), onNo),
  ]);
}
