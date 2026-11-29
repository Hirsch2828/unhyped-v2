// n8n Code node "Validate & build row" (mode: Run Once for All Items)
// Check the writer's JSON. Bad answer = story not saved (logged), never a broken row.
const groups = $('Group stories').all().map(i => i.json);
const KEYS = ['bottom_line','what_happened','why_it_matters','impact_company','impact_stock','if_you_hold','sentiment_note','bull_case','bear_case','analysts'];
const out = [];
const now = new Date().toISOString();

$input.all().forEach((item, i) => {
  const g = groups[i];
  const fail = (why) => console.log('SKIPPED story', i, why);
  if (!g) return fail('no matching group');

  const j = item.json;
  if (j.error || !j.candidates) return fail('Gemini error: ' + JSON.stringify(j.error || j).slice(0, 300));
  const cand = j.candidates[0] || {};
  const parts = (cand.content && cand.content.parts) || [];
  let text = parts.filter(p => !p.thought && p.text).map(p => p.text).join('').trim();
  text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let s;
  try { s = JSON.parse(text); }
  catch (e) { return fail('invalid JSON (finishReason ' + cand.finishReason + '): ' + text.slice(0, 200)); }

  if (!s.headline || !s.headline.en || !s.headline.he) return fail('missing headline');
  for (const lang of ['en', 'he']) {
    const sec = s.sections && s.sections[lang];
    if (!sec) return fail('missing sections.' + lang);
    for (const k of KEYS) if (typeof sec[k] !== 'string' || !sec[k].trim()) return fail('missing ' + lang + '.' + k);
  }
  for (const k of KEYS) if (s.sections.en[k] === 'אין מספיק מידע') s.sections.en[k] = 'Not enough information';
  if (!['official','report','rumor'].includes(s.label)) return fail('bad label');
  if (!['positive','negative','neutral'].includes(s.sentiment)) return fail('bad sentiment');
  const strength = Math.round(Number(s.sentiment_strength));
  if (!(strength >= 1 && strength <= 3)) return fail('bad sentiment_strength');

  const allowed = new Set(g.articles.map(a => a.url));
  const claims = Array.isArray(s.claims) ? s.claims : [];
  if (claims.length === 0) return fail('no claims');
  if (claims.some(c => !allowed.has(c.source_url))) return fail('claim cites a URL that was not in the input');

  const newSources = g.articles.map(a => ({ url: a.url, title: a.title, publisher: a.publisher, published_at: a.published_at }));
  const merged = [...g.existing_sources];
  for (const src of newSources) if (!merged.some(m => m.url === src.url)) merged.push(src);

  if (g.story_id && g.edited_by_admin) {
    out.push({ json: { mode: 'update', id: g.story_id, body: { sources: merged, updated_at: now } } });
    return;
  }

  const body = {
    headline: s.headline,
    sections: { en: s.sections.en, he: s.sections.he, claims },
    label: (s.label === 'report' && merged.length === 1) ? 'rumor' : s.label, // spec: single unofficial source = rumor
    sentiment: s.sentiment,
    sentiment_strength: strength,
    importance: g.importance,
    sources: merged,
    updated_at: now,
  };
  if (g.story_id) out.push({ json: { mode: 'update', id: g.story_id, body } });
  else out.push({ json: { mode: 'insert', body: { ...body, topic_id: g.topic_id } } });
});

console.log('rows to save', out.length);
return out;
