import { supabase } from '../lib/supabase.js';
import { readBody } from '../lib/body.js';

// Admin API. Every call needs the admin's Supabase login token (Authorization: Bearer <token>)
// and the user must be ADMIN_USER_ID (set in Vercel). Everyone else gets 401/403.
//
// GET  ?view=topics                 -> topics with feeds, keywords, last run, story counts
// GET  ?view=stories&topic=<slug>   -> latest 60 stories of a topic, hidden ones included
// POST { action: 'hide' | 'unhide', id }
// POST { action: 'edit', id, headline: {en,he}, bottom_line: {en,he}, label }  (marks edited_by_admin)
// POST { action: 'topic', id, active, feeds: [url], keywords: [word] }
const UUID = /^[0-9a-f-]{36}$/i;
const SLUG = /^[a-z0-9-]{1,40}$/;
const LABELS = ['official', 'report', 'rumor'];
const clean = (s, max = 600) => String(s || '').trim().slice(0, max);

async function adminFrom(req) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token || !process.env.ADMIN_USER_ID) return null;
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data || !data.user) return null;
  return data.user.id === process.env.ADMIN_USER_ID ? data.user : false;
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  try {
    const admin = await adminFrom(req);
    if (admin === null) return res.status(401).json({ error: 'Please sign in' });
    if (admin === false) return res.status(403).json({ error: 'This account is not the admin' });

    if (req.method === 'GET') {
      const { view, topic } = req.query;
      if (view === 'topics') {
        const { data: topics, error } = await supabase.from('topics')
          .select('id, slug, name_en, name_he, kind, ticker, feeds, keywords, active, sort_order, last_run_at').order('sort_order');
        if (error) throw error;
        const since = new Date(Date.now() - 864e5).toISOString();
        const { data: recent, error: e2 } = await supabase.from('stories').select('topic_id, hidden').gte('created_at', since);
        if (e2) throw e2;
        const { count: subs } = await supabase.from('profiles').select('user_id', { count: 'exact', head: true }).neq('notify', 'off');
        for (const t of topics) {
          const mine = recent.filter(s => s.topic_id === t.id);
          t.stories_24h = mine.length;
          t.hidden_24h = mine.filter(s => s.hidden).length;
        }
        return res.status(200).json({ topics, subscribers: subs || 0 });
      }
      if (view === 'stories') {
        if (!SLUG.test(topic || '')) return res.status(400).json({ error: 'Bad topic' });
        const { data: t } = await supabase.from('topics').select('id').eq('slug', topic).maybeSingle();
        if (!t) return res.status(404).json({ error: 'Topic not found' });
        const { data, error } = await supabase.from('stories')
          .select('id, headline, sections, label, importance, sentiment, sources, hidden, edited_by_admin, created_at, updated_at')
          .eq('topic_id', t.id).order('updated_at', { ascending: false }).limit(60);
        if (error) throw error;
        return res.status(200).json({ stories: data });
      }
      return res.status(400).json({ error: 'Unknown view' });
    }

    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const b = readBody(req);
    if (!UUID.test(b.id || '')) return res.status(400).json({ error: 'Bad id' });

    if (b.action === 'hide' || b.action === 'unhide') {
      const { error } = await supabase.from('stories').update({ hidden: b.action === 'hide' }).eq('id', b.id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (b.action === 'edit') {
      const { data: s, error: e1 } = await supabase.from('stories').select('sections').eq('id', b.id).maybeSingle();
      if (e1) throw e1;
      if (!s) return res.status(404).json({ error: 'Story not found' });
      const headline = { en: clean(b.headline && b.headline.en, 200), he: clean(b.headline && b.headline.he, 200) };
      if (!headline.en) return res.status(400).json({ error: 'English headline is required' });
      const sections = { ...s.sections };
      sections.en = { ...(sections.en || {}), bottom_line: clean(b.bottom_line && b.bottom_line.en) || (sections.en || {}).bottom_line };
      sections.he = { ...(sections.he || {}), bottom_line: clean(b.bottom_line && b.bottom_line.he) || (sections.he || {}).bottom_line };
      const update = { headline, sections, edited_by_admin: true };
      if (LABELS.includes(b.label)) update.label = b.label;
      const { error } = await supabase.from('stories').update(update).eq('id', b.id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (b.action === 'topic') {
      const feeds = (Array.isArray(b.feeds) ? b.feeds : []).map(f => clean(f, 400)).filter(f => /^https:\/\/[^\s]+$/.test(f)).slice(0, 12);
      const keywords = (Array.isArray(b.keywords) ? b.keywords : []).map(k => clean(k, 60)).filter(Boolean).slice(0, 30);
      const update = { feeds, keywords };
      if (typeof b.active === 'boolean') update.active = b.active;
      const { error } = await supabase.from('topics').update(update).eq('id', b.id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'Unknown action' });
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ error: 'Bad request' });
    console.error('admin failed', err);
    return res.status(500).json({ error: 'Something went wrong' });
  }
}
