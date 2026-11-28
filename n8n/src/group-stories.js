// n8n Code node "Group stories" (mode: Run Once for All Items)
// Parse Flash-Lite answer -> one item per story -> build the Flash writer request.
const ctx = $('Collect RSS').first().json;
const cfg = $('Config').first().json;
const res = $input.first().json;

let parsed;
try {
  parsed = JSON.parse(res.candidates[0].content.parts[0].text);
} catch (e) {
  throw new Error('Filter model returned invalid JSON');
}

const byId = new Map(ctx.articles.map(a => [a.id, a]));
const recentById = new Map(ctx.recent.map(s => [s.id, s]));
const topic = ctx.topic;
const minImportance = Number(cfg.min_importance) || 3;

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

const out = [];
for (const g of (parsed.groups || [])) {
  const arts = (g.article_ids || []).map(id => byId.get(id)).filter(Boolean);
  if (arts.length === 0) continue;
  const importance = Math.max(1, Math.min(10, Math.round(Number(g.importance) || 1)));
  if (importance < minImportance) continue;
  const existing = g.story_id ? recentById.get(g.story_id) : null;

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
console.log('groups kept', out.length);
return out;
