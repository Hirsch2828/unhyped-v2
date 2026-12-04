import { supabase } from '../lib/supabase.js';
import { readBody } from '../lib/body.js';

// The signed-in user's own profile. Every call needs the user's login token
// (Authorization: Bearer <token>). A user can only ever read or change their own row.
//
// GET                -> { profile } (null if the user has none yet)
// POST { topics, default_topic, notify, lang, saved } -> saves and returns { profile }
// DELETE             -> deletes the profile and the account itself
const SLUG = /^[a-z0-9-]{1,40}$/;
const UUID = /^[0-9a-f-]{36}$/i;
const LABELS = ['official', 'report', 'rumor'];
const str = (s, max) => (typeof s === 'string' ? s.slice(0, max) : undefined);

async function userFrom(req) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  return error || !data || !data.user ? null : data.user;
}

// Keep only the small summary fields the Saved screen needs.
function cleanSaved(list) {
  if (!Array.isArray(list)) return [];
  const out = [], seen = new Set();
  for (const s of list) {
    if (!s || !UUID.test(s.id || '') || seen.has(s.id)) continue;
    seen.add(s.id);
    out.push({
      id: s.id,
      slug: SLUG.test(s.slug || '') ? s.slug : null,
      headline: { en: str(s.headline && s.headline.en, 200) || '', he: str(s.headline && s.headline.he, 200) },
      bottom_line: str(s.bottom_line, 600),
      bottom_line_he: str(s.bottom_line_he, 600),
      label: LABELS.includes(s.label) ? s.label : 'report',
      importance: Math.max(1, Math.min(10, Number(s.importance) || 5)),
      sources: Array.isArray(s.sources) ? s.sources.slice(0, 8).map(x => ({ name: str(x && x.name, 80), url: str(x && x.url, 400) })) : [],
      updated_at: str(s.updated_at, 40),
      saved_at: str(s.saved_at, 40),
    });
    if (out.length >= 200) break;
  }
  return out;
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  try {
    const user = await userFrom(req);
    if (!user) return res.status(401).json({ error: 'Please sign in' });

    if (req.method === 'GET') {
      const { data, error } = await supabase.from('profiles')
        .select('topics, default_topic, notify, lang, saved, updated_at').eq('user_id', user.id).maybeSingle();
      if (error) throw error;
      return res.status(200).json({ profile: data, email: user.email });
    }

    if (req.method === 'POST') {
      const b = readBody(req);
      const row = { user_id: user.id, updated_at: new Date().toISOString() };
      if (Array.isArray(b.topics)) row.topics = [...new Set(b.topics.filter(t => SLUG.test(t)))].slice(0, 10);
      if (b.default_topic === null || SLUG.test(b.default_topic || '')) row.default_topic = b.default_topic || null;
      if (['off', 'important', 'all'].includes(b.notify)) row.notify = b.notify;
      if (['en', 'he'].includes(b.lang)) row.lang = b.lang;
      if (b.saved !== undefined) row.saved = cleanSaved(b.saved);
      const { data, error } = await supabase.from('profiles').upsert(row, { onConflict: 'user_id' })
        .select('topics, default_topic, notify, lang, saved, updated_at').single();
      if (error) throw error;
      return res.status(200).json({ profile: data });
    }

    if (req.method === 'DELETE') {
      if (process.env.ADMIN_USER_ID && user.id === process.env.ADMIN_USER_ID) {
        return res.status(400).json({ error: 'The admin account cannot be deleted from the app' });
      }
      const { error } = await supabase.auth.admin.deleteUser(user.id); // the profile row goes with it (on delete cascade)
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ error: 'Bad request' });
    console.error('profile failed', err);
    return res.status(500).json({ error: 'Something went wrong' });
  }
}
