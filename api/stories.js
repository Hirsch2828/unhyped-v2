import { supabase } from '../lib/supabase.js';

// GET /api/stories?topics=1          -> active topics
// GET /api/stories?topic=tesla       -> visible stories of a topic, by importance then time
// GET /api/stories?id=<uuid>         -> one visible story
const UUID = /^[0-9a-f-]{36}$/i;
const SLUG = /^[a-z0-9-]{1,40}$/;

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { topics, topic, id } = req.query;

    if (topics) {
      const { data, error } = await supabase
        .from('topics').select('slug, name_en, name_he, kind, ticker')
        .eq('active', true).order('sort_order');
      if (error) throw error;
      return res.status(200).json({ topics: data });
    }

    if (id) {
      if (!UUID.test(id)) return res.status(400).json({ error: 'Bad id' });
      const { data, error } = await supabase
        .from('stories')
        .select('id, headline, sections, label, sentiment, sentiment_strength, importance, sources, created_at, updated_at, topics(slug, name_en, name_he, kind, ticker)')
        .eq('id', id).eq('hidden', false).maybeSingle();
      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'Story not found' });
      return res.status(200).json({ story: data });
    }

    if (topic) {
      if (!SLUG.test(topic)) return res.status(400).json({ error: 'Bad topic' });
      const { data: t, error: tErr } = await supabase
        .from('topics').select('id, slug, name_en, name_he, kind, ticker, last_run_at').eq('slug', topic).maybeSingle();
      if (tErr) throw tErr;
      if (!t) return res.status(404).json({ error: 'Topic not found' });

      const { data, error } = await supabase
        .from('stories')
        .select('id, headline, bottom_line:sections->en->>bottom_line, bottom_line_he:sections->he->>bottom_line, label, sentiment, importance, sources, updated_at')
        .eq('topic_id', t.id).eq('hidden', false)
        .order('updated_at', { ascending: false }).limit(50);
      if (error) throw error;
      return res.status(200).json({ topic: t, stories: data });
    }

    return res.status(400).json({ error: 'Unknown request' });
  } catch (err) {
    console.error('stories api failed', err);
    return res.status(500).json({ error: 'Could not load stories' });
  }
}
