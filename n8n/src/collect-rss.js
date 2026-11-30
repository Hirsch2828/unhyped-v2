// n8n Code node "Collect RSS" (mode: Run Once for All Items)
// Fetch RSS -> keep recent -> keyword filter -> drop duplicates -> build Flash-Lite request.
// Runs for every active topic. One output item per topic that has new articles.
// Returns [] when nothing is new anywhere, so the AI steps never run.
const cfg = $('Config').first().json;
const topics = $('Get topic').all().map(i => i.json).filter(t => t && t.id && (t.feeds || []).length);
const allRecent = $('Get recent stories').all().map(i => i.json).filter(s => s && s.id);
const helpers = this.helpers;

function cleanText(s) {
  if (!s) return '';
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;|&#039;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function tag(block, name) {
  const m = block.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>', 'i'));
  return m ? m[1] : '';
}
function linkOf(block) {
  const text = cleanText(tag(block, 'link'));
  if (text) return text;
  const m = block.match(/<link[^>]*href="([^"]+)"/i);
  return m ? m[1] : '';
}

async function collect(topic, recent) {
  const hoursBack = Number(cfg.hours_back) || 6;
  const since = Date.now() - hoursBack * 3600 * 1000;
  const keywords = (topic.keywords || []).map(k => k.toLowerCase());
  const knownUrls = new Set();
  for (const s of recent) for (const src of (s.sources || [])) knownUrls.add(src.url);

  const articles = [];
  const seenTitles = new Set();
  const feedReport = [];

  for (const feedUrl of (topic.feeds || [])) {
    let xml = '';
    try {
      xml = await helpers.httpRequest({ url: feedUrl, timeout: 20000, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; UnhypedBot/1.0)' } });
    } catch (e) {
      feedReport.push({ feed: feedUrl, ok: false, error: String(e.message || e).slice(0, 120) });
      continue;
    }
    const blocks = String(xml).match(/<(item|entry)[\s>][\s\S]*?<\/(item|entry)>/gi) || [];
    let kept = 0;
    for (const b of blocks) {
      const url = linkOf(b);
      const rawTitle = cleanText(tag(b, 'title'));
      const publisher = cleanText(tag(b, 'source')) || (String(feedUrl).match(/^https?:\/\/(?:www\.)?([^\/?#]+)/i) || [])[1] || 'source';
      const title = rawTitle.replace(/\s+-\s+[^-]+$/, '').trim(); // Google News adds " - Publisher"
      const summary = cleanText(tag(b, 'description') || tag(b, 'summary') || tag(b, 'content')).slice(0, 400);
      const dateStr = cleanText(tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date'));
      const time = Date.parse(dateStr);
      if (!url || !title) continue;
      if (!isNaN(time) && time < since) continue;
      const hay = (title + ' ' + summary).toLowerCase();
      if (keywords.length && !keywords.some(k => hay.includes(k))) continue;
      if (knownUrls.has(url)) continue;
      const titleKey = title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (seenTitles.has(titleKey)) continue;
      seenTitles.add(titleKey);
      articles.push({ url, title, summary, publisher, published_at: isNaN(time) ? null : new Date(time).toISOString() });
      kept++;
    }
    feedReport.push({ feed: feedUrl, ok: true, items: blocks.length, kept });
  }

  console.log('feeds', topic.slug, JSON.stringify(feedReport));
  if (articles.length === 0) return null;

  articles.sort((a, b) => (b.published_at || '').localeCompare(a.published_at || ''));
  const batch = articles.slice(0, Number(cfg.max_articles) || 30).map((a, i) => ({ id: i + 1, ...a }));

  const system = `You sort fresh news articles about ${topic.name_en} for Unhyped, a calm news app.
  Input: NEW articles (id, title, summary, publisher, published) and EXISTING stories from the last 48 hours (id, headline, bottom_line).
  Tasks:
  1. Drop articles that are not directly about ${topic.name_en}: general market wrap-ups, passing mentions, listicles, ads.
  2. Put articles about the same event in one group. One event = one group.
  3. Check every group against the EXISTING stories first. If it is the same event, the same announcement, the same product/feature release, or a follow-up on it (new detail, new angle, different numbers in the headline), set story_id to that story id. When unsure, attach it. A new story is only for a genuinely different event. Otherwise story_id = null.
  4. Score importance 1-10 for someone who follows ${topic.name_en} as an investor or fan: 9-10 major official news (earnings, recall, CEO change, big deal, production stop); 6-8 meaningful news (new product or feature launch, regulator decision, lawsuit, big expansion); 3-5 minor news; 1-2 noise: single owner experiences, viral videos, reviews and comparisons, how-to, price talk without news, opinion.
  Return JSON only: {"groups":[{"story_id":null,"importance":7,"article_ids":[1,4]}]}
  If nothing is relevant return {"groups":[]}.`;

  const input = {
    new_articles: batch.map(a => ({ id: a.id, title: a.title, summary: a.summary, publisher: a.publisher, published: a.published_at })),
    existing_stories: recent.map(s => ({ id: s.id, headline: (s.headline && s.headline.en) || '', bottom_line: (s.sections && s.sections.en && s.sections.en.bottom_line) || '' })),
  };

  return { json: {
    topic, recent, articles: batch, feed_report: feedReport,
    filter_request: {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: JSON.stringify(input) }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
    },
  } };
}

const out = [];
for (const topic of topics) {
  const item = await collect(topic, allRecent.filter(r => r.topic_id === topic.id));
  if (item) out.push(item);
}
return out;
