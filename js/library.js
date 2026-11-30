// Saved stories and read state. Lives in this browser; js/account.js copies it to the account when signed in.
const SAVED = 'unhyped.saved';   // [{ id, slug, headline, bottom_line, label, importance, updated_at, saved_at }]
const READ = 'unhyped.read';     // { id: true }, last 300

const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export const saved = () => get(SAVED, []);
export const isSaved = (id) => saved().some(s => s.id === id);
export function toggleSave(story) {
  const list = saved();
  const i = list.findIndex(s => s.id === story.id);
  if (i >= 0) { list.splice(i, 1); set(SAVED, list); dispatchEvent(new Event('unhyped:sync')); return false; }
  list.unshift({ ...story, saved_at: new Date().toISOString() });
  set(SAVED, list.slice(0, 200));
  dispatchEvent(new Event('unhyped:sync'));
  dispatchEvent(new Event('unhyped:saved'));
  return true;
}

export const isRead = (id) => !!get(READ, {})[id];
export function markRead(id) {
  const r = get(READ, {});
  r[id] = true;
  const keys = Object.keys(r);
  if (keys.length > 300) for (const k of keys.slice(0, keys.length - 300)) delete r[k];
  set(READ, r);
}

// A tiny tap feel on phones that support it (Android). iPhone ignores it silently.
export const tick = (ms = 8) => { try { navigator.vibrate && navigator.vibrate(ms); } catch {} };
