import { supabase } from '../lib/supabase.js';

// POST /api/subscribe { email, topics: [slug], level: 'important'|'all', lang: 'en'|'he' } -> save or update
// GET  /api/subscribe?unsub=<token>                                                   -> remove the email
const EMAIL = /^[^@\s]{1,64}@[^@\s]{1,120}\.[^@\s]{2,20}$/;
const SLUG = /^[a-z0-9-]{1,40}$/;
const UUID = /^[0-9a-f-]{36}$/i;

export default async function handler(req, res) {
  try {
    if (req.method === 'GET' && req.query.unsub) {
      if (!UUID.test(req.query.unsub)) return res.status(400).send('Bad link');
      await supabase.from('subscribers').delete().eq('token', req.query.unsub);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(200).send('<!doctype html><meta name="viewport" content="width=device-width"><body style="font:18px system-ui;padding:40px;background:#F2F1EC;color:#0E1216"><h1>Unsubscribed</h1><p>You will not get Unhyped alerts any more.</p><p><a href="/">Back to Unhyped</a></p>');
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const email = String(body.email || '').trim().toLowerCase();
    if (!EMAIL.test(email)) return res.status(400).json({ error: 'Please check the email address' });
    const topics = (Array.isArray(body.topics) ? body.topics : []).filter(s => SLUG.test(s)).slice(0, 10);
    const level = body.level === 'all' ? 'all' : 'important';
    const lang = body.lang === 'he' ? 'he' : 'en';

    const { error } = await supabase.from('subscribers').upsert({ email, topics, level, lang }, { onConflict: 'email' });
    if (error) throw error;
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('subscribe failed', err);
    return res.status(500).json({ error: 'Could not save. Try again in a minute.' });
  }
}
