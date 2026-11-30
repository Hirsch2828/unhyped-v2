import { supabase } from '../lib/supabase.js';

// GET /api/subscribe?unsub=<token>  -> the one-tap unsubscribe link at the bottom of every alert email.
// Turns alerts off for that account (the account itself stays).
const UUID = /^[0-9a-f-]{36}$/i;
const page = (title, text) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font:18px/1.5 system-ui;padding:40px 24px;background:#F2F1EC;color:#0E1216"><h1 style="letter-spacing:-0.5px">${title}</h1><p>${text}</p><p><a href="/" style="color:#0E1216">Back to Unhyped</a></p>`;

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'GET' || !UUID.test(req.query.unsub || '')) return res.status(400).send(page('Bad link', 'This unsubscribe link is not valid.'));
    const { error } = await supabase.from('profiles').update({ notify: 'off' }).eq('unsub_token', req.query.unsub);
    if (error) throw error;
    return res.status(200).send(page('Unsubscribed', 'You will not get Unhyped email alerts any more. You can turn them back on in the app.'));
  } catch (err) {
    console.error('unsubscribe failed', err);
    return res.status(500).send(page('Something went wrong', 'Please try the link again in a minute.'));
  }
}
