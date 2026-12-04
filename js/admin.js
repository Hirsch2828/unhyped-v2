// Admin panel. Ori signs in with Supabase Auth (email + password), then every call to
// /api/admin carries his login token. The server checks the token and the admin id.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';

// Public values (safe in the browser). The secret key lives only in Vercel.
const sb = createClient('https://jkmsxmqlixegztkuefix.supabase.co', 'sb_publishable_NFpys-wWgcl0GEgBp5LHsQ_Xe0-cvqy');
const root = document.getElementById('admin');
const LABELS = ['official', 'report', 'rumor'];
let topics = [], tab = 'stories', topicSlug = null, subs = 0;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
const ago = (iso) => {
  if (!iso) return 'never';
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  return m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
};

async function api(path, body) {
  const { data } = await sb.auth.getSession();
  const token = data.session && data.session.access_token;
  const r = await fetch(`/api/admin${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token || ''}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await r.json().catch(() => ({}));
  if (r.status === 401) { await sb.auth.signOut(); login(); throw new Error('signed out'); }
  if (!r.ok) throw new Error(json.error || 'Something went wrong');
  return json;
}

function toast(msg, bad) {
  document.querySelectorAll('.admin-toast').forEach(n => n.remove());
  const t = el('div', `admin-toast${bad ? ' bad' : ''}`, msg);
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}

// ---------- sign in ----------
function login(msg) {
  const box = el('form', 'admin-login');
  box.append(el('div', 'logo', 'Unhyped'), el('h1', 'admin-h', 'Admin sign in'));
  if (msg) box.append(el('p', 'admin-err', msg));
  const email = Object.assign(el('input', 'admin-input'), { type: 'email', placeholder: 'Email', autocomplete: 'username', required: true });
  const pass = Object.assign(el('input', 'admin-input'), { type: 'password', placeholder: 'Password', autocomplete: 'current-password', required: true });
  const go = Object.assign(el('button', 'btn-primary', 'Sign in'), { type: 'submit' });
  box.append(email, pass, go);
  box.addEventListener('submit', async (e) => {
    e.preventDefault();
    go.disabled = true; go.textContent = 'Signing in…';
    const { error } = await sb.auth.signInWithPassword({ email: email.value.trim(), password: pass.value });
    if (error) return login('Wrong email or password.');
    start();
  });
  root.replaceChildren(box);
  email.focus();
}

// ---------- shell ----------
async function start() {
  root.replaceChildren(el('p', 'muted', 'Loading…'));
  try {
    const r = await api('?view=topics');
    topics = r.topics; subs = r.subscribers;
  } catch (e) {
    if (e.message === 'signed out') return;
    return login(e.message === 'This account is not the admin' ? 'This account is not the admin.' : e.message);
  }
  topicSlug = topicSlug || (topics[0] && topics[0].slug);
  render();
}

function render() {
  const head = el('header', 'admin-head');
  const out = el('button', 'admin-link', 'Sign out');
  out.type = 'button';
  out.addEventListener('click', async () => { await sb.auth.signOut(); login(); });
  const left = el('div');
  left.append(el('div', 'logo', 'Unhyped'), el('div', 'admin-sub', `Admin · ${subs} account${subs === 1 ? "" : "s"} with email alerts`));
  head.append(left, out);

  const tabs = el('div', 'seg admin-tabs');
  tabs.setAttribute('role', 'tablist');
  for (const [k, name] of [['stories', 'Stories'], ['topics', 'Topics'], ['sources', 'Sources']]) {
    const b = el('button', 'tab', name);
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(tab === k));
    b.addEventListener('click', () => { tab = k; render(); });
    tabs.append(b);
  }
  const body = el('section', 'admin-body');
  root.replaceChildren(head, tabs, body);
  if (tab === 'stories') storiesTab(body);
  else if (tab === 'topics') topicsTab(body);
  else sourcesTab(body);
}

function topicPicker(onChange) {
  const sel = el('select', 'admin-input admin-select');
  for (const t of topics) {
    const o = el('option', '', `${t.name_en}${t.active ? '' : ' (off)'}`);
    o.value = t.slug;
    if (t.slug === topicSlug) o.selected = true;
    sel.append(o);
  }
  sel.addEventListener('change', () => { topicSlug = sel.value; onChange(); });
  return sel;
}

// ---------- Stories ----------
async function storiesTab(body) {
  const list = el('div', 'admin-list');
  body.append(topicPicker(() => render()), list);
  list.append(el('p', 'muted', 'Loading stories…'));
  let stories;
  try { stories = (await api(`?view=stories&topic=${topicSlug}`)).stories; } catch (e) { list.replaceChildren(el('p', 'admin-err', e.message)); return; }
  list.replaceChildren();
  if (!stories.length) list.append(el('p', 'muted', 'No stories yet for this topic.'));
  for (const s of stories) list.append(storyRow(s));
}

function storyRow(s) {
  const row = el('article', `admin-card${s.hidden ? ' is-hidden' : ''}`);
  const meta = el('div', 'admin-meta');
  meta.append(el('span', `patch patch-${s.label}`, s.label.toUpperCase()),
    el('span', 'admin-pill', `${s.importance}/10`),
    el('span', 'admin-pill', `${(s.sources || []).length} source${(s.sources || []).length === 1 ? '' : 's'}`),
    el('span', 'admin-time', ago(s.updated_at)));
  const review = s.sections && s.sections.review;
  if (s.hidden) meta.append(el('span', 'admin-pill warn', review ? 'Held for review' : 'Hidden'));
  else if (review) meta.append(el('span', 'admin-pill', 'Cleared'));
  if (s.edited_by_admin) meta.append(el('span', 'admin-pill', 'Edited'));
  const h = el('h3', 'admin-title', s.headline.en);
  const bl = el('p', 'admin-text', (s.sections && s.sections.en && s.sections.en.bottom_line) || '');
  if (review && s.hidden) bl.prepend(el('b', 'admin-review', `Why held: ${review.reason}. Read it, then Unhide to publish. `));

  const actions = el('div', 'admin-actions');
  const hide = el('button', 'admin-btn', s.hidden ? 'Unhide' : 'Hide');
  hide.type = 'button';
  hide.addEventListener('click', async () => {
    hide.disabled = true;
    try {
      await api('', { action: s.hidden ? 'unhide' : 'hide', id: s.id });
      s.hidden = !s.hidden;
      row.replaceWith(storyRow(s));
      toast(s.hidden ? 'Hidden from the app' : 'Visible again');
    } catch (e) { hide.disabled = false; toast(e.message, true); }
  });
  const edit = el('button', 'admin-btn', 'Edit');
  edit.type = 'button';
  edit.addEventListener('click', () => row.replaceWith(editForm(s)));
  const view = Object.assign(el('a', 'admin-btn ghost', 'Open'), { href: `/story.html?id=${s.id}`, target: '_blank', rel: 'noopener' });
  actions.append(hide, edit, view);
  row.append(meta, h, bl, actions);
  return row;
}

function field(label, value, { area, dir } = {}) {
  const wrap = el('label', 'admin-field');
  wrap.append(el('span', 'admin-label', label));
  const input = el(area ? 'textarea' : 'input', 'admin-input');
  input.value = value || '';
  if (area) input.rows = 3;
  if (dir) input.dir = dir;
  wrap.append(input);
  return [wrap, input];
}

function editForm(s) {
  const f = el('form', 'admin-card editing');
  const sec = s.sections || {};
  const [w1, hEn] = field('Headline (English)', s.headline.en);
  const [w2, hHe] = field('Headline (Hebrew)', s.headline.he, { dir: 'rtl' });
  const [w3, bEn] = field('Bottom line (English)', sec.en && sec.en.bottom_line, { area: true });
  const [w4, bHe] = field('Bottom line (Hebrew)', sec.he && sec.he.bottom_line, { area: true, dir: 'rtl' });
  const lw = el('label', 'admin-field');
  lw.append(el('span', 'admin-label', 'Label'));
  const label = el('select', 'admin-input admin-select');
  for (const l of LABELS) { const o = el('option', '', l); o.value = l; if (l === s.label) o.selected = true; label.append(o); }
  lw.append(label);
  const note = el('p', 'admin-note', 'Saved edits are locked: the hourly update will not overwrite this story.');
  const actions = el('div', 'admin-actions');
  const save = Object.assign(el('button', 'admin-btn primary', 'Save'), { type: 'submit' });
  const cancel = Object.assign(el('button', 'admin-btn ghost', 'Cancel'), { type: 'button' });
  cancel.addEventListener('click', () => f.replaceWith(storyRow(s)));
  actions.append(save, cancel);
  f.append(w1, w2, w3, w4, lw, note, actions);
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    save.disabled = true; save.textContent = 'Saving…';
    try {
      await api('', { action: 'edit', id: s.id, label: label.value,
        headline: { en: hEn.value, he: hHe.value }, bottom_line: { en: bEn.value, he: bHe.value } });
      s.headline = { en: hEn.value.trim(), he: hHe.value.trim() };
      s.sections = { ...sec, en: { ...(sec.en || {}), bottom_line: bEn.value.trim() || (sec.en || {}).bottom_line }, he: { ...(sec.he || {}), bottom_line: bHe.value.trim() || (sec.he || {}).bottom_line } };
      s.label = label.value; s.edited_by_admin = true;
      f.replaceWith(storyRow(s));
      toast('Saved');
    } catch (err) { save.disabled = false; save.textContent = 'Save'; toast(err.message, true); }
  });
  setTimeout(() => hEn.focus(), 0);
  return f;
}

// ---------- Topics ----------
function topicsTab(body) {
  const list = el('div', 'admin-list');
  for (const t of topics) {
    const row = el('article', 'admin-card admin-topic');
    const info = el('div');
    info.append(el('h3', 'admin-title', `${t.name_en}${t.ticker ? ` · ${t.ticker}` : ''}`),
      el('p', 'admin-text', `Last run ${ago(t.last_run_at)} · ${t.stories_24h} stor${t.stories_24h === 1 ? 'y' : 'ies'} in 24h${t.hidden_24h ? ` (${t.hidden_24h} hidden)` : ''} · ${(t.feeds || []).length} source${(t.feeds || []).length === 1 ? '' : 's'}`));
    const sw = el('label', 'admin-switch');
    const box = Object.assign(el('input'), { type: 'checkbox', checked: t.active });
    box.setAttribute('aria-label', `${t.name_en} active`);
    sw.append(box, el('span', '', t.active ? 'On' : 'Off'));
    box.addEventListener('change', async () => {
      box.disabled = true;
      try {
        await api('', { action: 'topic', id: t.id, active: box.checked, feeds: t.feeds || [], keywords: t.keywords || [] });
        t.active = box.checked;
        sw.lastChild.textContent = t.active ? 'On' : 'Off';
        toast(t.active ? `${t.name_en} is on` : `${t.name_en} is off: no more updates`);
      } catch (e) { box.checked = !box.checked; toast(e.message, true); }
      box.disabled = false;
    });
    row.append(info, sw);
    list.append(row);
  }
  body.append(el('p', 'admin-note', 'A topic that is off stops getting hourly updates and costs nothing. Its old stories stay.'), list);
}

// ---------- Sources ----------
function sourcesTab(body) {
  const t = topics.find(x => x.slug === topicSlug);
  const f = el('form', 'admin-card editing');
  const [w1, feeds] = field('RSS feeds (one https link per line, up to 12)', (t.feeds || []).join('\n'), { area: true });
  feeds.rows = 7; feeds.dir = 'ltr'; feeds.spellcheck = false;
  const [w2, kw] = field('Keywords (comma separated, up to 30)', (t.keywords || []).join(', '), { area: true });
  const save = Object.assign(el('button', 'admin-btn primary', 'Save sources'), { type: 'submit' });
  const actions = el('div', 'admin-actions');
  actions.append(save);
  f.append(w1, w2, el('p', 'admin-note', 'Only items that mention a keyword reach the AI. Changes apply from the next hourly run.'), actions);
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const list = feeds.value.split('\n').map(x => x.trim()).filter(Boolean);
    const bad = list.filter(x => !/^https:\/\/\S+$/.test(x));
    if (bad.length) return toast(`Not a valid https link: ${bad[0]}`, true);
    save.disabled = true;
    try {
      const keywords = kw.value.split(',').map(x => x.trim()).filter(Boolean);
      await api('', { action: 'topic', id: t.id, active: t.active, feeds: list, keywords });
      t.feeds = list.slice(0, 12); t.keywords = keywords.slice(0, 30);
      toast('Sources saved');
    } catch (err) { toast(err.message, true); }
    save.disabled = false;
  });
  body.append(topicPicker(() => render()), f);
}

const { data } = await sb.auth.getSession();
data.session ? start() : login();
