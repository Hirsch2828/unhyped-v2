// Optional account (email + password). A guest keeps everything in this browser.
// Signing in copies topics, saved stories and language to the account, so they show on every device.
// The Supabase library only loads when someone signs in, or already is, so guests download nothing extra.
import { T, LANG } from './i18n.js';

const URL_ = 'https://jkmsxmqlixegztkuefix.supabase.co';
const KEY = 'sb_publishable_NFpys-wWgcl0GEgBp5LHsQ_Xe0-cvqy'; // public key, safe in the browser
const SESSION_KEY = 'sb-jkmsxmqlixegztkuefix-auth-token';
const PREFS = 'unhyped.prefs', SAVED = 'unhyped.saved', LANG_KEY = 'unhyped.lang';

const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

let sbP = null;
function client() {
  sbP = sbP || import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm')
    .then(m => m.createClient(URL_, KEY));
  return sbP;
}
export const accountEmail = () => get('unhyped.account', {}).email || '';
export const signedIn = () => { try { return !!localStorage.getItem(SESSION_KEY); } catch { return false; } };

async function api(method, body) {
  const sb = await client();
  const { data } = await sb.auth.getSession();
  if (!data.session) throw Object.assign(new Error('signed out'), { status: 401 });
  const r = await fetch('/api/profile', {
    method,
    headers: { Authorization: `Bearer ${data.session.access_token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(json.error || 'Something went wrong'), { status: r.status });
  return json;
}

function localState() {
  const p = get(PREFS, null) || {};
  return { topics: p.topics || [], default_topic: p.default || null, notify: p.notify || 'important', lang: LANG, saved: get(SAVED, []) };
}

// Join two saved lists by story id, newest save first.
function mergeSaved(a, b) {
  const m = new Map();
  for (const s of [...a, ...b]) if (s && s.id && !m.has(s.id)) m.set(s.id, s);
  return [...m.values()].sort((x, y) => String(y.saved_at || '').localeCompare(String(x.saved_at || ''))).slice(0, 200);
}

// Account -> this browser. On a fresh sign-in the account's topics and language win (if it has any).
// Returns true when something on screen should change.
export async function pull({ fresh = false } = {}) {
  if (!signedIn()) return false;
  try {
    const { profile, email } = await api('GET');
    if (email) set('unhyped.account', { email });
    const local = localState();
    if (!profile) { await api('POST', local); return false; }
    const saved = mergeSaved(local.saved, profile.saved || []);
    const prefs = get(PREFS, null) || {};
    let changed = saved.length !== local.saved.length;
    if (profile.topics && profile.topics.length && (fresh || !local.topics.length || JSON.stringify(profile.topics) !== JSON.stringify(local.topics))) {
      changed = changed || JSON.stringify(profile.topics) !== JSON.stringify(local.topics) || profile.default_topic !== local.default_topic;
      set(PREFS, { ...prefs, topics: profile.topics, default: profile.default_topic || profile.topics[0], notify: profile.notify });
    }
    set(SAVED, saved);
    if (fresh && profile.lang && profile.lang !== LANG) { localStorage.setItem(LANG_KEY, profile.lang); changed = true; }
    if (saved.length !== (profile.saved || []).length || !profile.topics.length || (!fresh && profile.lang !== LANG)) push();
    return changed;
  } catch (e) {
    if (e.status === 401) { forget(); }
    return false;
  }
}

// This browser -> account (a moment after each change, so quick taps send one request).
let pushT = 0;
export function push() {
  if (!signedIn()) return;
  clearTimeout(pushT);
  pushT = setTimeout(() => api('POST', localState()).catch(() => {}), 700);
}
addEventListener('unhyped:sync', push);

function forget() {
  try { localStorage.removeItem(SESSION_KEY); localStorage.removeItem('unhyped.account'); } catch {}
}

export async function signOut() {
  const sb = await client();
  await sb.auth.signOut().catch(() => {});
  forget();
  location.reload();
}

// ---------- the sign-up / sign-in sheet ----------
export function openSheet({ reason } = {}) {
  if (document.querySelector('.sheet-wrap')) return;
  let mode = 'up';
  const prevFocus = document.activeElement;
  const wrap = el('div', 'sheet-wrap');
  const sheet = el('form', 'sheet');
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.noValidate = true;
  const grab = el('span', 'sheet-grab');
  const title = el('h2', 'sheet-title');
  const sub = el('p', 'sheet-sub');
  const email = Object.assign(el('input', 'sheet-input'), { type: 'email', autocomplete: 'email', placeholder: T('Email', 'מייל'), dir: 'ltr' });
  const pass = Object.assign(el('input', 'sheet-input'), { type: 'password', placeholder: T('Password (6+ characters)', 'סיסמה (6 תווים לפחות)'), dir: 'ltr' });
  const err = el('p', 'sheet-err');
  err.setAttribute('role', 'alert');
  const go = Object.assign(el('button', 'btn-primary'), { type: 'submit' });
  const swap = Object.assign(el('button', 'sheet-link'), { type: 'button' });
  const later = Object.assign(el('button', 'sheet-link quiet', T('Not now', 'לא עכשיו')), { type: 'button' });
  const fine = el('p', 'sheet-fine', T('Free. No spam. Delete your account any time from the Saved tab.', 'חינם. בלי ספאם. אפשר למחוק את החשבון מתי שרוצים, מהשמורים.'));

  function paint() {
    title.textContent = mode === 'up' ? T('Keep your stories everywhere', 'הסיפורים שלכם בכל מכשיר') : T('Welcome back', 'ברוכים השבים');
    sub.textContent = mode === 'up'
      ? (reason === 'alerts' ? T('Alerts go to this email, only when it matters. Your topics and saved stories sync too.', 'ההתראות יגיעו למייל הזה, רק כשזה חשוב. גם הנושאים והשמורים יסתנכרנו.')
        : reason === 'save' ? T('Saved on this phone. Create a free account to keep your saved stories and topics on every device.', 'נשמר בטלפון הזה. פתחו חשבון חינמי כדי שהשמורים והנושאים יחכו לכם בכל מכשיר.')
        : T('Create a free account to keep your saved stories and topics on every device.', 'פתחו חשבון חינמי כדי שהשמורים והנושאים יחכו לכם בכל מכשיר.'))
      : T('Sign in to bring your topics and saved stories to this device.', 'התחברו כדי להביא את הנושאים והשמורים למכשיר הזה.');
    go.textContent = mode === 'up' ? T('Create account', 'פתיחת חשבון') : T('Sign in', 'התחברות');
    swap.textContent = mode === 'up' ? T('I already have an account', 'כבר יש לי חשבון') : T('New here? Create an account', 'חדשים? פתחו חשבון');
    pass.autocomplete = mode === 'up' ? 'new-password' : 'current-password';
    err.textContent = '';
  }
  paint();
  swap.addEventListener('click', () => { mode = mode === 'up' ? 'in' : 'up'; paint(); });

  sheet.append(grab, title, sub, email, pass, err, go, swap, later, fine);
  wrap.append(sheet);
  document.body.append(wrap);
  document.documentElement.classList.add('sheet-open');
  requestAnimationFrame(() => wrap.classList.add('in'));
  setTimeout(() => email.focus(), 250);
  client(); // start loading the library while the person types

  function close() {
    wrap.classList.remove('in');
    document.documentElement.classList.remove('sheet-open');
    removeEventListener('keydown', onKey);
    setTimeout(() => wrap.remove(), 300);
    prevFocus && prevFocus.focus && prevFocus.focus();
  }
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', onKey);
  later.addEventListener('click', close);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });

  sheet.addEventListener('submit', async (e) => {
    e.preventDefault();
    const mail = email.value.trim(), pw = pass.value;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { err.textContent = T('That email doesn’t look right.', 'המייל לא נראה תקין.'); return email.focus(); }
    if (pw.length < 6) { err.textContent = T('The password needs at least 6 characters.', 'הסיסמה צריכה לפחות 6 תווים.'); return pass.focus(); }
    go.disabled = true; go.textContent = T('One moment…', 'רגע…');
    try {
      const sb = await client();
      const r = mode === 'up'
        ? await sb.auth.signUp({ email: mail, password: pw })
        : await sb.auth.signInWithPassword({ email: mail, password: pw });
      if (r.error) throw r.error;
      if (!r.data.session) { // email confirmation is switched on in Supabase
        err.textContent = T('Check your inbox and tap the link to finish.', 'בדקו את המייל ולחצו על הקישור כדי לסיים.');
        go.disabled = false; paint(); return;
      }
      set('unhyped.account', { email: mail });
      if (mode === 'up') await api('POST', localState());
      else await pull({ fresh: true });
      sessionStorage.setItem('unhyped.toast', mode === 'up' ? T('Account ready. Your stories are synced.', 'החשבון מוכן. הסיפורים מסונכרנים.') : T('Signed in. Everything is synced.', 'התחברתם. הכול מסונכרן.'));
      location.reload();
    } catch (ex) {
      const m = String(ex.message || '');
      err.textContent = /invalid login/i.test(m) ? T('Wrong email or password.', 'מייל או סיסמה שגויים.')
        : /already registered|already exists/i.test(m) ? T('This email already has an account. Sign in instead.', 'למייל הזה כבר יש חשבון. נסו להתחבר.')
        : /signups not allowed|disabled/i.test(m) ? T('Sign-ups are closed for now.', 'ההרשמה סגורה כרגע.')
        : T('Something went wrong. Try again.', 'משהו השתבש. נסו שוב.');
      if (/already registered|already exists/i.test(m)) { mode = 'in'; const keep = err.textContent; paint(); err.textContent = keep; }
      go.disabled = false; go.textContent = mode === 'up' ? T('Create account', 'פתיחת חשבון') : T('Sign in', 'התחברות');
    }
  });
}

// Offer an account once per visit, right after a guest saves something.
addEventListener('unhyped:saved', () => {
  if (signedIn()) return;
  try { if (sessionStorage.getItem('unhyped.offered')) return; sessionStorage.setItem('unhyped.offered', '1'); } catch {}
  setTimeout(() => openSheet({ reason: 'save' }), 650);
});

// ---------- the account box on the Saved screen ----------
export function accountBox() {
  const box = el('div', 'account');
  if (!signedIn()) {
    const txt = el('div', 'account-txt');
    txt.append(el('b', '', T('Only on this device', 'רק במכשיר הזה')), el('span', '', T('Sign in to keep your saved stories and topics everywhere.', 'התחברו כדי לשמור את השמורים והנושאים בכל מכשיר.')));
    const b = Object.assign(el('button', 'account-btn', T('Sign in', 'התחברות')), { type: 'button' });
    b.addEventListener('click', () => openSheet());
    box.append(txt, b);
    return box;
  }
  const who = get('unhyped.account', {}).email || '';
  const txt = el('div', 'account-txt');
  txt.append(el('b', '', T('Synced to your account', 'מסונכרן לחשבון שלכם')), el('span', 'account-mail', who));
  const row = el('div', 'account-row');
  const out = Object.assign(el('button', 'account-btn', T('Sign out', 'התנתקות')), { type: 'button' });
  out.addEventListener('click', signOut);
  const del = Object.assign(el('button', 'account-btn danger', T('Delete account', 'מחיקת חשבון')), { type: 'button' });
  let armed = false;
  del.addEventListener('click', async () => {
    if (!armed) { armed = true; del.textContent = T('Tap again to delete forever', 'לחצו שוב למחיקה לצמיתות'); setTimeout(() => { armed = false; del.textContent = T('Delete account', 'מחיקת חשבון'); }, 4000); return; }
    del.disabled = true;
    try { await api('DELETE'); forget(); sessionStorage.setItem('unhyped.toast', T('Account deleted. Your stories stay on this device.', 'החשבון נמחק. הסיפורים נשארו במכשיר הזה.')); location.reload(); }
    catch (e) { del.disabled = false; del.textContent = e.message; }
  });
  row.append(out, del);
  box.classList.add('on');
  box.append(txt, row);
  return box;
}

// A message carried over a reload (after sign-in, sign-out or delete).
export function pendingToast() {
  try { const m = sessionStorage.getItem('unhyped.toast'); sessionStorage.removeItem('unhyped.toast'); return m; } catch { return null; }
}
