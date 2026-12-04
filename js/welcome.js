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
  body.append(art, h, sub);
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

  function step(n, html, text) {
    const li = el('li', 'wl-step');
    const num = el('span', 'wl-num', String(n));
    const tx = el('span', 'wl-step-text');
    tx.append(text[0]);
    if (html) { const ic = el('span', 'wl-ic'); ic.innerHTML = html; tx.append(ic); }
    if (text[1]) tx.append(el('b', '', text[1]));
    li.append(num, tx);
    return li;
  }
  function paint() {
    for (const b of tabs.children) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    if (tab === 'ios') {
      steps.replaceChildren(
        step(1, SHARE, [T('In Safari, tap Share ', 'ב-Safari, לחצו על שיתוף '), T('(or ••• → Share)', '(או ••• ← שיתוף)')]),
        step(2, PLUS, [T('Scroll down and tap ', 'גללו למטה ולחצו '), T('Add to Home Screen', 'הוספה למסך הבית')]),
        step(3, null, [T('Tap ', 'לחצו '), T('Add', 'הוסף')]),
      );
    } else {
      steps.replaceChildren(
        step(1, DOTS, [T('In Chrome, tap the menu ', 'ב-Chrome, לחצו על התפריט '), '']),
        step(2, PLUS, [T('Tap ', 'לחצו '), T('Add to Home screen', 'הוספה למסך הבית')]),
        step(3, null, [T('Tap ', 'לחצו '), T('Install', 'התקנה')]),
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
  const sub = el('p', 'wl-sub', T('Every morning before the market opens, one short email: what changed on your stocks overnight, in 60 seconds. Free, and off with one tap.',
    'כל בוקר לפני פתיחת המסחר, מייל אחד קצר: מה השתנה במניות שלך בלילה, ב-60 שניות. חינם, ומבטלים בלחיצה.'));
  body.append(art, h, sub);
  frame(total, total, body, [
    btn('btn-primary', T('Yes, email me every morning', 'כן, שלחו לי כל בוקר'), onYes),
    btn('wl-skip', T('Not now', 'לא עכשיו'), onNo),
  ]);
}
