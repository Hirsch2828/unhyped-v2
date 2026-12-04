import { timingSafeEqual } from 'node:crypto';
import { supabase } from '../lib/supabase.js';

// POST /api/alerts  (called by n8n at the end of every hourly run, header x-alerts-secret)
// Finds new stories not yet alerted and emails each account holder who follows that topic, via Resend.
// notify "important" gets stories with importance >= 7 right away; "all" now means the morning brief
// (one email a day, sent by a separate daily job), so it gets nothing here; "off" gets nothing.
// Needs Vercel env: RESEND_API_KEY, ALERTS_SECRET, ALERTS_FROM (e.g. "Unhyped <alerts@yourdomain>").
const SITE = 'https://unhyped-v2.vercel.app';
// constant-time compare, so the secret can't be guessed one character at a time
const sameSecret = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || '')); return x.length === y.length && timingSafeEqual(x, y); };
const esc = (s) => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!process.env.ALERTS_SECRET || !sameSecret(req.headers['x-alerts-secret'], process.env.ALERTS_SECRET)) return res.status(401).json({ error: 'Unauthorized' });
  if (!process.env.RESEND_API_KEY || !process.env.ALERTS_FROM) return res.status(200).json({ ok: true, skipped: 'email not set up yet' });

  try {
    const since = new Date(Date.now() - 3 * 3600e3).toISOString();
    const { data: stories, error } = await supabase.from('stories')
      .select('id, headline, sections, label, importance, topics(slug, name_en, name_he)')
      .is('alerted_at', null).eq('hidden', false).gte('created_at', since)
      .order('importance', { ascending: false }).limit(30);
    if (error) throw error;
    if (!stories.length) return res.status(200).json({ ok: true, sent: 0 });

    const { data: profiles, error: sErr } = await supabase.from('profiles').select('user_id, topics, notify, lang, unsub_token').neq('notify', 'off');
    if (sErr) throw sErr;
    const { data: users, error: uErr } = await supabase.auth.admin.listUsers({ perPage: 1000 });
    if (uErr) throw uErr;
    const emailOf = new Map(users.users.map(u => [u.id, u.email]));
    const subs = profiles.filter(p => emailOf.get(p.user_id))
      .map(p => ({ email: emailOf.get(p.user_id), topics: p.topics || [], level: p.notify, lang: p.lang, token: p.unsub_token }));

    let sent = 0;
    for (const sub of subs) {
      const mine = stories.filter(s => sub.topics.includes(s.topics.slug) && sub.level === 'important' && s.importance >= 7);
      if (!mine.length) continue;
      const he = sub.lang === 'he';
      const top = mine[0];
      const subject = (he ? top.headline.he : top.headline.en) || top.headline.en;
      const items = mine.map(s => {
        const h = (he && s.headline.he) || s.headline.en;
        const b = (he && s.sections.he && s.sections.he.bottom_line) || s.sections.en.bottom_line;
        return `<tr><td style="padding:18px 0;border-bottom:1px solid #E6E2D9">
          <div style="font:600 11px monospace;letter-spacing:1px;color:#5A646E">${esc(he ? s.topics.name_he || s.topics.name_en : s.topics.name_en)} · ${esc(s.label.toUpperCase())} · ${s.importance}/10</div>
          <a href="${SITE}/story.html?id=${s.id}" style="display:block;margin:6px 0;font:700 20px/26px system-ui;color:#0E1216;text-decoration:none">${esc(h)}</a>
          <div style="font:16px/24px system-ui;color:#5A646E">${esc(b)}</div></td></tr>`;
      }).join('');
      const html = `<div dir="${he ? 'rtl' : 'ltr'}" style="background:#F2F1EC;padding:24px"><table style="max-width:520px;margin:0 auto;background:#fff;border-radius:18px;padding:8px 24px" width="100%">
        <tr><td style="padding:16px 0 4px;font:800 22px system-ui;color:#0E1216">unhyped<span style="color:#34C759">.</span></td></tr>${items}
        <tr><td style="padding:18px 0;font:13px system-ui;color:#8D959D">${he ? 'קיבלת את זה כי ביקשת התראות.' : 'You get this because you asked for alerts.'} <a href="${SITE}/api/subscribe?unsub=${encodeURIComponent(sub.token)}" style="color:#8D959D">${he ? 'הסרה' : 'Unsubscribe'}</a></td></tr></table></div>`;
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: process.env.ALERTS_FROM, to: [sub.email], subject, html }),
      });
      if (r.ok) sent++; else console.error('resend', r.status, await r.text());
    }

    await supabase.from('stories').update({ alerted_at: new Date().toISOString() }).in('id', stories.map(s => s.id));
    return res.status(200).json({ ok: true, sent, stories: stories.length });
  } catch (err) {
    console.error('alerts failed', err);
    return res.status(500).json({ error: 'Alerts failed' });
  }
}
