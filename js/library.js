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

// Milestones the reader tracks from a story's "What to watch next".
const TRACKED = 'unhyped.tracked'; // [{ id, slug, headline, what, updated_at, tracked_at }]
export const tracked = () => get(TRACKED, []);
export const isTracked = (id) => tracked().some(t => t.id === id);
export function toggleTrack(item) {
  const list = tracked();
  const i = list.findIndex(t => t.id === item.id);
  if (i >= 0) { list.splice(i, 1); set(TRACKED, list); return false; }
  list.unshift({ ...item, tracked_at: new Date().toISOString() });
  set(TRACKED, list.slice(0, 30));
  return true;
}

// Has a newer story on the same ticker covered this milestone? Shared key words, no AI.
const STOP = new Set('about after again also amid among another around because before being between could during every first from have having into itself just more most next other over said says should since some such than that their them then there these they this those through under until upon very what when where which while will with within would year years week weeks month months company shares stock investors analysts market'.split(' '));
const words = (s) => new Set(String(s || '').toLowerCase().match(/[a-z0-9$%.-]{4,}/g)?.map(w => w.replace(/[.-]+$/, '')).filter(w => w.length >= 4 && !STOP.has(w)) || []);
export function milestoneUpdate(item, stories) {
  const want = words(`${item.what} ${item.headline && item.headline.en}`);
  for (const w of [item.slug, ...String(item.name || '').toLowerCase().split(' ')]) want.delete(w); // the company name is in every story
  let best = null, bestHits = 1;
  for (const s of stories) {
    if (s.id === item.id || s.updated_at <= item.updated_at) continue;
    const got = words(`${s.headline && s.headline.en} ${s.bottom_line}`);
    let hits = 0;
    for (const w of want) if (got.has(w)) hits++;
    if (hits > bestHits) { best = s; bestHits = hits; }
  }
  return best;
}
