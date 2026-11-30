// n8n Code node "Group stories" (mode: Run Once for All Items)
// Parse Flash-Lite answer -> one item per story -> build the Flash writer request.
// Runs once per topic: input item i = the filter answer for Collect RSS item i.
const cfg = $('Config').first().json;
const contexts = $('Collect RSS').all().map(i => i.json);
const out = [];

for (const [i, item] of $input.all().entries()) {
const ctx = contexts[i];
const res = item.json;
let parsed;
try {
  parsed = JSON.parse(res.candidates[0].content.parts[0].text);
} catch (e) {
  console.log('SKIPPED topic', ctx && ctx.topic && ctx.topic.slug, 'filter answer unreadable');
  continue;
}

const byId = new Map(ctx.articles.map(a => [a.id, a]));
const recentById = new Map(ctx.recent.map(s => [s.id, s]));
const topic = ctx.topic;
const minImportance = Number(cfg.min_importance) || 5;

const system = `You write short, calm story briefs for Unhyped, a news app for young investors and fans.
Topic: ${topic.name_en} (type: ${topic.kind}).

Hard rules:
1. Use only facts from the provided articles. Every claim must cite a source URL from the input.
2. If there is no information for a section, write exactly "Not enough information" in the "en" object, and exactly "אין מספיק מידע" in the "he" object. Never put Hebrew in "en". Never invent analyst opinions, numbers, prices or quotes.
3. Never say buy, sell or hold. Label: "official" = the company/club/body itself or an official filing confirms it. "report" = credible media report, not confirmed officially. "rumor" = a single non-official source, or unconfirmed claims.

Style: plain English, short sentences, no hype, no clickbait, no emojis. 1-3 sentences per section.
Write every text field twice: "en" in English and "he" in natural, simple Hebrew with the same meaning.

Sections:
- bottom_line: the one thing to know.
- what_happened
- why_it_matters
- impact_company: effect on the company (sports_team: on the team; field: on the field).
- impact_stock: possible effect on the share price, no advice (sports_team: league table and season; field: "Not relevant" unless a listed company is central).
- if_you_hold: one general sentence starting "If you hold the stock," / "אם אתה מחזיק במניה,". No advice. Non-company topics: "Not relevant".
- sentiment_note: tone of the coverage and why.
- bull_case: strongest argument for the positive side.
- bear_case: strongest argument for the negative side.
- analysts: what analysts said in the articles, else "Not enough information".

If an EXISTING story is given, update it with the new articles and keep facts that are still true.
Return JSON only, in this shape:
{"headline":{"en":"","he":""},"sections":{"en":{"bottom_line":"","what_happened":"","why_it_matters":"","impact_company":"","impact_stock":"","if_you_hold":"","sentiment_note":"","bull_case":"","bear_case":"","analysts":""},"he":{"same 10 keys":""}},"label":"official|report|rumor","sentiment":"positive|negative|neutral","sentiment_strength":1,"claims":[{"text":"","source_url":""}]}`;

// Backup dedupe in code: if the AI missed that a group is about an existing story,
// join it when the headlines share most of their important words.
const STOP = new Set(['about','after','again','amid','with','from','into','over','that','this','than','their','they','will','would','could','says','said','report','reports','suggest','suggests','potential','new','talks'].concat(topic.name_en.toLowerCase().split(/\s+/)));
const words = (t) => new Set(String(t || '').toLowerCase().replace(/[^a-z0-9$% ]+/g, ' ').split(/\s+/).map(w => (w.length > 4 && w.endsWith('s') ? w.slice(0, -1) : w)).filter(w => w.length > 3 && !STOP.has(w)));
function closestStory(arts) {
  const mine = words(arts.map(a => a.title).join(' '));
  let best = null, bestScore = 0;
  for (const st of ctx.recent) {
    const theirs = words(st.headline && st.headline.en);
    if (theirs.size < 2) continue;
    let common = 0;
    for (const w of theirs) if (mine.has(w)) common++;
    const score = common / theirs.size;
    if (common >= 2 && score > bestScore) { best = st; bestScore = score; }
  }
  return bestScore >= 0.6 ? best : null;
}

for (const g of (parsed.groups || [])) {
  const arts = (g.article_ids || []).map(id => byId.get(id)).filter(Boolean);
  if (arts.length === 0) continue;
  const importance = Math.max(1, Math.min(10, Math.round(Number(g.importance) || 1)));
  if (importance < minImportance) continue;
  let existing = g.story_id ? recentById.get(g.story_id) : null;
  if (!existing) {
    existing = closestStory(arts);
    if (existing) console.log('joined by headline match:', existing.headline && existing.headline.en);
  }

  const input = {
    articles: arts.map(a => ({ url: a.url, title: a.title, summary: a.summary, publisher: a.publisher, published: a.published_at })),
    existing_story: existing ? { headline: existing.headline, sections: existing.sections } : null,
  };

  out.push({ json: {
    story_id: existing ? existing.id : null,
    edited_by_admin: existing ? !!existing.edited_by_admin : false,
    existing_sources: existing ? (existing.sources || []) : [],
    importance,
    topic_id: topic.id,
    articles: arts,
    writer_request: {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: JSON.stringify(input) }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2, thinkingConfig: { thinkingLevel: 'low' } },
    },
  } });
}
}
console.log('groups kept', out.length);
return out;
