// The hourly story engine (replaces the n8n workflow). Runs on GitHub Actions every hour.
// Same steps and prompts as the n8n version:
//   topics -> RSS (keyword filter, drop known/duplicate articles) -> Flash-Lite groups + scores
//   -> Flash writes each story in English and Hebrew -> checks -> save -> last_run_at.
// A topic with nothing new never calls Gemini. A bad AI answer is skipped and logged, never saved.
//
// Needs env: SUPABASE_URL, SUPABASE_SECRET_KEY, GEMINI_API_KEY. Optional: DRY_RUN=1 (no AI writes, no saves),
// ONLY=<topic slug>, SITE_URL + ALERTS_SECRET (then it asks the site to send email alerts at the end).
import { createClient } from '@supabase/supabase-js';

const CFG = { filter_model: 'gemini-3.1-flash-lite', write_model: 'gemini-3.1-flash-lite', hours_back: 6, max_articles: 30, min_importance: 5 };
const DRY = process.env.DRY_RUN === '1';
const ONLY = process.env.ONLY || '';
const PREVIEW = process.env.PREVIEW_WRITE === '1'; // with DRY_RUN: write up to 2 stories and print them, save nothing
const missing = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'GEMINI_API_KEY'].filter(k => !process.env[k]);
if (missing.length) { console.log(`Not set up yet, missing: ${missing.join(', ')}. Add them in GitHub > Settings > Secrets and variables > Actions.`); process.exit(0); }
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(...a);

// ---------- Gemini: retry up to 5 times, 5s apart; wait 4s between calls (same as n8n) ----------
let lastCall = 0;
let quotaOut = false; // daily free quota used up: stop asking for the rest of this run
// Backup models: if one is overloaded (503) or out of free quota, try the next one.
const FALLBACK = ['gemini-3.1-flash-lite', 'gemini-3.5-flash'];
async function gemini(model, request) {
  let res;
  for (const m of [model, ...FALLBACK.filter(x => x !== model)]) {
    res = await geminiOne(m, request);
    if (!res.error) return res;
    log(`  ${m} failed (${typeof res.error === 'string' ? res.error : JSON.stringify(res.error).slice(0, 80)}), trying next model`);
  }
  return res;
}
async function geminiOne(model, request) {
  if (quotaOut && model === CFG.write_model) return { error: 'daily quota used up (skipped)' };
  let q429 = 0;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const wait = lastCall + 4000 - Date.now();
    if (wait > 0) await sleep(wait);
    lastCall = Date.now();
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(300000),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) return j;
      log(`  gemini ${model} attempt ${attempt}: HTTP ${r.status} ${JSON.stringify(j.error || {}).slice(0, 160)}`);
      if (r.status < 500 && r.status !== 429) return { error: j.error || { status: r.status } };
      if (r.status === 429 && ++q429 >= 3 && /quota/i.test(JSON.stringify(j.error || ''))) { if (model === CFG.write_model) quotaOut = true; return { error: 'daily quota used up' }; }
    } catch (e) {
      log(`  gemini ${model} attempt ${attempt}: ${String(e.message || e).slice(0, 160)}`);
    }
    await sleep(5000);
  }
  return { error: 'gave up after 3 tries' };
}
const answerText = (j) => ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [])
  .filter(p => !p.thought && p.text).map(p => p.text).join('').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');

// ---------- Full article text ----------
// Gemini writes better (numbers, dates, who said what) from the article body than from the 1-2 line RSS snippet.
// Google News links are redirects: decode them to the publisher URL first. Paywalled or blocked sites fall back to the snippet.
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
async function decodeGoogleNews(url) {
  const m = url.match(/news\.google\.com\/(?:rss\/)?articles\/([^?/]+)/);
  if (!m) return url;
  const id = m[1];
  const page = await fetch(`https://news.google.com/articles/${id}`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000) }).then(r => r.text());
  const sg = (page.match(/data-n-a-sg="([^"]+)"/) || [])[1], ts = (page.match(/data-n-a-ts="([^"]+)"/) || [])[1];
  if (!sg || !ts) return null;
  const inner = JSON.stringify(['garturlreq', [['X', 'X', ['X', 'X'], null, null, 1, 1, 'US:en', null, 1, null, null, null, null, null, 0, 1], 'X', 'X', 1, [1, 1, 1], 1, 1, null, 0, 0, null, 0], id, Number(ts), sg]);
  const body = 'f.req=' + encodeURIComponent(JSON.stringify([[['Fbv4je', inner, null, 'generic']]]));
  const res = await fetch('https://news.google.com/_/DotsSplashUi/data/batchexecute', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', 'User-Agent': UA }, body, signal: AbortSignal.timeout(10000) }).then(r => r.text());
  const found = res.match(/\\"garturlres\\",\\"(https?:[^\\"]+)\\"/) || res.match(/"garturlres","(https?:[^"]+)"/);
  return found ? found[1].replace(/\\u003d/g, '=').replace(/\\u0026/g, '&') : null;
}
function articleText(html) {
  const body = html.replace(/<(script|style|noscript|svg|header|footer|nav|aside|form)[\s\S]*?<\/\1>/gi, ' ');
  const paras = [...body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map(m => cleanText(m[1])).filter(t => t.length > 60 && !/cookie|subscribe|newsletter|all rights reserved|sign up|advertis|outdated browser|betting content|enable javascript/i.test(t));
  return paras.join('\n').slice(0, 5000);
}
async function fullText(a) {
  try {
    const real = await decodeGoogleNews(a.url);
    if (!real) return { text: '', why: 'decode failed' };
    const r = await fetch(real, { headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en' }, redirect: 'follow', signal: AbortSignal.timeout(12000) });
    if (!r.ok) return { text: '', why: `HTTP ${r.status} ${new URL(real).hostname}` };
    const text = articleText(await r.text());
    return text.length > 400 ? { text, real } : { text: '', why: `too short ${new URL(real).hostname}` };
  } catch (e) { return { text: '', why: String(e.message || e).slice(0, 60) }; }
}
// Fetch the body of the first few articles of a group (most informative first), in parallel.
async function withFullText(arts, max = 4) {
  const out = await Promise.all(arts.map((a, i) => i < max ? fullText(a) : Promise.resolve({ text: '' })));
  const got = out.filter(o => o.text).length;
  log(`  full text ${got}/${Math.min(max, arts.length)}${out.filter(o => o.why).map(o => ' · ' + o.why).join('')}`);
  return arts.map((a, i) => ({ ...a, text: out[i].text || '' }));
}

// ---------- RSS ----------
function cleanText(s) {
  if (!s) return '';
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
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
  const since = Date.now() - CFG.hours_back * 3600e3;
  const keywords = (topic.keywords || []).map(k => k.toLowerCase());
  const knownUrls = new Set(), knownTitles = new Set();
  for (const s of recent) for (const src of (s.sources || [])) { knownUrls.add(src.url); knownTitles.add(titleKey(src.title)); }
  const articles = [], seenTitles = new Set(), report = [];

  for (const feedUrl of (topic.feeds || [])) {
    let xml = '';
    try {
      const r = await fetch(feedUrl, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; UnhypedBot/1.0)' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      xml = await r.text();
    } catch (e) { report.push({ feed: feedUrl.slice(0, 70), ok: false, error: String(e.message || e).slice(0, 80) }); continue; }
    const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/(item|entry)>/gi) || [];
    let kept = 0;
    for (const b of blocks) {
      const url = linkOf(b);
      const rawTitle = cleanText(tag(b, 'title'));
      const publisher = cleanText(tag(b, 'source')) || (feedUrl.match(/^https?:\/\/(?:www\.)?([^\/?#]+)/i) || [])[1] || 'source';
      const title = rawTitle.replace(/\s+-\s+[^-]+$/, '').trim(); // Google News adds " - Publisher"
      const summary = cleanText(tag(b, 'description') || tag(b, 'summary') || tag(b, 'content')).slice(0, 400);
      const time = Date.parse(cleanText(tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date')));
      if (!url || !title) continue;
      if (!isNaN(time) && time < since) continue;
      const hay = (title + ' ' + summary).toLowerCase();
      if (keywords.length && !keywords.some(k => hay.includes(k))) continue;
      if (knownUrls.has(url)) continue;
      // syndicated copies (Yahoo/MSN/etc. reposting the same wire story) share the title: keep one
      const key = titleKey(title);
      if (seenTitles.has(key) || knownTitles.has(key)) continue;
      seenTitles.add(key);
      articles.push({ url, title, summary, publisher, published_at: isNaN(time) ? null : new Date(time).toISOString() });
      kept++;
    }
    report.push({ feed: feedUrl.slice(0, 70), ok: true, items: blocks.length, kept });
  }
  log(`  feeds ${JSON.stringify(report)}`);
  articles.sort((a, b) => (b.published_at || '').localeCompare(a.published_at || ''));
  return articles.slice(0, CFG.max_articles).map((a, i) => ({ id: i + 1, ...a }));
}

// ---------- prompts (same text as the n8n workflow) ----------
const filterSystem = (topic) => `You sort fresh news articles about ${topic.name_en} for Unhyped, a calm news app.
  Input: NEW articles (id, title, summary, publisher, published) and EXISTING stories from the last 48 hours (id, headline, bottom_line).
  Tasks:
  1. Drop articles that are not directly about ${topic.name_en}: general market wrap-ups, passing mentions, listicles, ads.
  2. Put articles about the same event in one group. One event = one group.
  3. Check every group against the EXISTING stories first. If it is the same event, the same announcement, the same product/feature release, or a follow-up on it (new detail, new angle, different numbers in the headline), set story_id to that story id. When unsure, attach it. A new story is only for a genuinely different event. Otherwise story_id = null.
  4. Score importance 1-10 for someone who follows ${topic.name_en} as an investor or fan: 9-10 major official news (earnings, recall, CEO change, big deal, production stop); 6-8 meaningful news (new product or feature launch, regulator decision, lawsuit, big expansion); 3-5 minor news (routine calendar notices such as a meeting date, small partnerships, accessories, single-market data without surprise); 1-2 noise: single owner experiences, viral videos, reviews and comparisons, how-to, price talk without news, opinion.
  Return JSON only: {"groups":[{"story_id":null,"importance":7,"article_ids":[1,4]}]}
  If nothing is relevant return {"groups":[]}.`;

const writerSystem = (topic) => `You are the editor of Unhyped, a calm news app for young investors and fans.
Topic: ${topic.name_en} (type: ${topic.kind}). You turn the provided articles into one short, accurate brief.

ACCURACY RULES (most important):
1. Use only facts in the provided articles (title, summary, full_text when given, publisher, date). Never add facts, numbers, prices, quotes, dates or analyst names from memory.
2. Keep who said it, what exactly they did, and the stage. Use precise verbs: "filed", "announced", "reported", "alleged", "denied", "targeted", "is in talks". Never turn an allegation into a fact, a plan into a done deal, a target date into an achievement, or a company's statement into a government's.
3. If one side accuses or sues, include the other side's response when the articles have it.
4. Numbers: give the unit, what is counted (for example registrations, not deliveries), the comparison base (vs last year, vs last month) and the date. When sources disagree, attribute each number ("Fortune estimated X; WSJ reported Y").
5. Stock moves: give the ticker and exchange (for example "NVDA on Nasdaq"), the size and the date if the articles give them. Never say the news caused a move unless an article says so; if the whole market moved too, say so.
6. No hype or filler words: critical, cements, significant, massive, game-changer, signals, poised, notably. No generic advice. Never say buy, sell or hold.
7. ATTRIBUTION AND UNCERTAINTY: every material fact, every number and every disputed claim gets an entry in "claims" with who says it and its status. When the main claim is only reported, alleged, disputed or rumored, the headline AND bottom_line must say so in words ("Reuters reports...", "...according to a lawsuit", "...Tesla denies"). Never make the headline more certain than the weakest source behind its main claim.
8. SERIOUS PERSONAL ALLEGATIONS: if the story reports an accusation against a NAMED PERSON of a crime, fraud, sexual misconduct, harassment, abuse, corruption or similar wrongdoing that is not yet proven in court, set review.needed = true and give the reason in one sentence. A human checks it before anyone sees it. Accusations against a company only (lawsuits, regulator probes) do not need review.
9. ${topic.kind === 'public_company' ? 'For a company, EVERY section must be filled, so a reader of any ticker gets the full picture. When the articles are thin, fill background, impact_company, bull_case, bear_case, what_to_watch, unknowns and key_terms from well-established, stable knowledge about the company (what it does, its main business lines and customers, how it makes money, its usual events such as quarterly earnings and annual meetings). Never invent news: no new numbers, prices, quotes, dates or analyst names that are not in the articles. analysts stays "" when no named analyst is in the articles; timeline and key_numbers stay [] when the articles have none.' : 'If a section has nothing real to say from the articles, return an empty string "" for it (in both languages). Empty is better than filler.'} Never write "Not enough information".

LABEL: "official" ONLY when one of the provided articles is published by the company/club/body itself (its newsroom, investor relations, press-release wire) or is an official filing or regulator notice. Media coverage of an announcement, however many outlets, is "report". "rumor" = a single non-official source, or unconfirmed claims. label_reason: one short sentence saying who supports the main claim ("Tesla's proxy filing sets the date." / "Reuters reported the talks; the companies have not confirmed.").

LENGTH: readers should spend about 3 minutes and come away really understanding the story. Aim for 700-1000 English words in total across sections; go below 500 only when the articles are really thin. Depth comes from facts, context and explanation found in the articles (use full_text when given), never from repetition or filler.

SECTIONS (plain English, short sentences, explain any jargon, no emojis; "he" = the same in natural, simple Hebrew):
- bottom_line (required, 40-60 words): the one fact that changes my understanding, with its key number if there is one.
- what_changed (only when an EXISTING story is given, else ""): 1-2 sentences on what is new since the last version.
- background (60-100 words or ""): the context a newcomer needs to follow this story: what the company, product, deal, case or person is, and how we got here. Here you may use well-established general knowledge (what a company does, what a term means), but no new numbers, dates or claims that are not in the articles.
- what_happened (required, 100-160 words): who did what, when, at what stage, the details that matter, and the other side's response.
- timeline: 0-6 items {"date":"Nov 27","event":"Tesla filed acquisition plans with Germany's antitrust office"}, oldest first, only dates in the articles. [] if none.
- why_it_matters (required, 40-70 words): ${topic.ticker ? `specifically for ${topic.ticker} holders: ` : ''}the concrete consequence of THIS event, in plain words. Do not repeat the bottom line; impact_company covers the business mechanism, impact_stock the share price, for_you the personal takeaway.
- key_numbers: 0-6 items {"value":"9,211","what":"Tesla registrations in France in November, up 479% vs a year earlier"}. Only numbers stated in the articles. [] if none.
- impact_company (60-100 words or ""): the mechanism (revenue, costs, capacity, demand, legal, leadership), the size if known, and what is still undisclosed. ${topic.kind === 'sports_team' ? 'For a team: effect on the squad and results.' : topic.kind === 'field' ? 'For a field: effect on the main companies in it.' : ''}
- impact_stock (60-100 words${topic.kind === 'public_company' ? ', required' : ' or ""'}): ${topic.kind === 'sports_team' ? 'effect on the league table and the season.' : 'Write two short parts. Start with "What the stock did:" (a measured move with ticker, exchange, date, market session (regular, premarket or after-hours) and size, naming the outlet that reported it; or "No clear move reported."). Any reason for a move must be attributed ("Reuters tied the drop to..."); if no article explains the move, say the cause is not stated. Then "What could move it next:" HOW this news could affect the share price: which part of the valuation it touches (growth, margins, risk, sentiment), what would make the effect bigger or smaller, and any measured move with ticker, date and size from the articles. Never invent a move; never say the news caused a move unless an article says so.'}
- for_you (40-70 words or ""): what this means in plain words for someone who ${topic.kind === 'public_company' ? 'holds or follows the stock: what changes for them, what risk or opportunity to understand. No advice, never buy/sell/hold.' : 'follows this topic.'}
- bull_case and bear_case (each 40-70 words, or both ""): the strongest argument on each side and the assumption it depends on.
- analysts (30-80 words or ""): only NAMED firms or analysts with their view, rating or target. "" if no named analyst.
- what_to_watch (40-80 words or ""): the next dated events or documents that would move this story (vote, filing, launch, earnings date, court date) and what to look for in them. Mark estimated dates as estimates.
- unknowns (30-60 words or ""): the most important things still not known and why they matter.
- key_terms: 0-3 items {"term":"exchange ratio","meaning":"how many shares of the buyer each share of the target turns into"} for jargon used in the story. [] if none.
- label_reason and importance_reason: see below.

IMPORTANCE: importance_reason = one short sentence on why this matters at its current stage and size ("Possible $1T+ merger, still only in talks." / "Routine meeting date; agenda has no surprises.").

If an EXISTING story is given, update it with the new articles, keep facts that are still true, and fill what_changed.
Return JSON only, in this shape:
{"headline":{"en":"","he":""},"sections":{"en":{"bottom_line":"","what_changed":"","background":"","what_happened":"","timeline":[{"date":"","event":""}],"why_it_matters":"","key_numbers":[{"value":"","what":""}],"impact_company":"","impact_stock":"","for_you":"","bull_case":"","bear_case":"","analysts":"","what_to_watch":"","unknowns":"","key_terms":[{"term":"","meaning":""}],"label_reason":"","importance_reason":""},"he":{"same keys, Hebrew":""}},"label":"official|report|rumor","sentiment":"positive|negative|neutral","sentiment_strength":1,"claims":[{"text":"","who":"Reuters","status":"confirmed|reported|alleged|disputed","source_url":""}],"stock_move":{"status":"reported|none","ticker":"","when":"Dec 3","session":"regular|premarket|after-hours","size":"-3.1%","source_url":""},"review":{"needed":false,"reason":""}}
claims: 3-10 items, one per material fact, number or disputed claim; source_url must be one of the input article urls.
stock_move: "reported" only when an article states a measured move of this ticker; source_url is that article. Otherwise {"status":"none"}.`;

// Backup dedupe: join an existing story when the headlines share most of their important words.
function closestStory(topic, recent, arts) {
  const STOP = new Set(['about', 'after', 'again', 'amid', 'with', 'from', 'into', 'over', 'that', 'this', 'than', 'their', 'they', 'will', 'would', 'could', 'says', 'said', 'report', 'reports', 'suggest', 'suggests', 'potential', 'new', 'talks'].concat(topic.name_en.toLowerCase().split(/\s+/)));
  const words = (t) => new Set(String(t || '').toLowerCase().replace(/[^a-z0-9$% ]+/g, ' ').split(/\s+/).map(w => (w.length > 4 && w.endsWith('s') ? w.slice(0, -1) : w)).filter(w => w.length > 3 && !STOP.has(w)));
  const mine = words(arts.map(a => a.title).join(' '));
  let best = null, bestScore = 0;
  for (const st of recent) {
    const theirs = words(st.headline && st.headline.en);
    if (theirs.size < 2) continue;
    let common = 0;
    for (const w of theirs) if (mine.has(w)) common++;
    const score = common / theirs.size;
    if (common >= 2 && score > bestScore) { best = st; bestScore = score; }
  }
  return bestScore >= 0.6 ? best : null;
}

// "official" needs a primary source in the input: the company itself, a press-release wire, or a government/regulator site.
// Otherwise it becomes "report" (never "rumor", so the feed does not turn red).
function hasPrimarySource(topic, arts) { return arts.some(a => isPrimary(topic, a)); }
function isPrimary(topic, a) {
  const name = String(topic.name_en || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
  const wires = /(business wire|businesswire|pr newswire|prnewswire|globenewswire|globe newswire|sec\.gov|\.gov\b|investor relations|newsroom)/i;
  {
    const pub = String(a.publisher || '').toLowerCase().replace(/[^a-z0-9. ]/g, '').trim();
    let host = '';
    try { host = new URL(a.url).hostname.replace(/^www\./, ''); } catch {}
    if (wires.test(pub) || wires.test(host)) return true;
    if (name && (pub === name || pub === name + '.com' || new RegExp('^' + name + ' (newsroom|ir|investors?|inc|corp|corporation|fc|football club)$').test(pub))) return true;
    const first = name.split(' ')[0];
    return !!(first && host && !host.includes('google.') && (host === first + '.com' || host.endsWith('.' + first + '.com')));
  }
}
// Primary evidence (company, wire, regulator) first; then original reporting before reposts (by time).
const primaryFirst = (topic, list) => [...list].sort((a, b) => (isPrimary(topic, b) - isPrimary(topic, a)) || String(a.published_at || '').localeCompare(String(b.published_at || '')));

// Hedge words a headline needs when its main claim is not confirmed
const HEDGE = /\b(reports?|reported|reportedly|says?|said|according|alleg\w*|accus\w*|claims?|denies|denied|disput\w*|may|might|could|in talks|sources?|lawsuit|sues?|sued|probe|weighs?|considers?|plans?|expects?|seeks?)\b|\?/i;
// Stray punctuation from the model: double periods, space before a mark, empty brackets
const tidy = (t) => typeof t === 'string' ? t.replace(/\s+([.,;:!?])/g, '$1').replace(/([.!?])\.+/g, '$1').replace(/,\s*\./g, '.').replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim() : t;
const PERSONAL = /\b(sexual|harass\w*|assault\w*|rape|abus\w*|molest\w*|stalk\w*)\b/i;

// Same article reached two ways (Google News link and direct link) counts once.
const titleKey = (t) => String(t || '').toLowerCase().replace(/&#?[a-z0-9]+;/g, '').replace(/[’'`]/g, '')
  .replace(/\s+[-|–—]\s+[^-|–—]+$/, '').replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 60); // same start = same article

// ---------- checks (same as n8n "Validate & build row") ----------
const REQUIRED = ['bottom_line', 'what_happened', 'why_it_matters', 'label_reason', 'importance_reason'];
// for a company these must be filled too (from the articles, or stable company knowledge)
const COMPANY = ['background', 'impact_company', 'impact_stock', 'for_you', 'bull_case', 'bear_case', 'what_to_watch', 'unknowns'];
const OPTIONAL = ['what_changed', 'background', 'for_you', 'impact_company', 'impact_stock', 'bull_case', 'bear_case', 'analysts', 'what_to_watch', 'unknowns'];
const FILLER = /^(not enough information|not relevant|n\/a|none|אין מספיק מידע|לא רלוונטי)\.?$/i;
function validate(j, g, topic) {
  if (j.error || !j.candidates) return { why: 'Gemini error: ' + JSON.stringify(j.error || j).slice(0, 200) };
  const text = answerText(j);
  let s;
  try { s = JSON.parse(text); } catch { return { why: 'invalid JSON: ' + text.slice(0, 160) }; }
  if (!s.headline || !s.headline.en || !s.headline.he) return { why: 'missing headline' };
  for (const lang of ['en', 'he']) {
    const sec = s.sections && s.sections[lang];
    if (!sec) return { why: 'missing sections.' + lang };
    for (const k of REQUIRED) if (typeof sec[k] !== 'string' || !sec[k].trim()) return { why: `missing ${lang}.${k}` };
    if (topic && topic.kind === 'public_company' && lang === 'en') { const miss = COMPANY.filter(k => typeof sec[k] !== 'string' || !sec[k].trim() || FILLER.test(sec[k].trim())); if (miss.length) log(`  note: company story left empty: ${miss.join(', ')}`); } // saved anyway: news beats a perfect layout
    for (const k of OPTIONAL) sec[k] = typeof sec[k] === 'string' && !FILLER.test(sec[k].trim()) ? sec[k].trim() : '';
    const list = (v, a, b, max) => (Array.isArray(v) ? v : []).filter(n => n && n[a] && n[b]).slice(0, max).map(n => ({ [a]: String(n[a]), [b]: String(n[b]) }));
    sec.key_numbers = list(sec.key_numbers, 'value', 'what', 6);
    sec.timeline = list(sec.timeline, 'date', 'event', 6);
    sec.key_terms = list(sec.key_terms, 'term', 'meaning', 3);
  }
  if (/[\u0590-\u05FF]/.test(JSON.stringify(s.sections.en))) return { why: 'Hebrew inside English text' };
  for (const l of ['en', 'he']) { s.headline[l] = tidy(s.headline[l]); for (const k in s.sections[l]) s.sections[l][k] = tidy(s.sections[l][k]); }
  // a section exists in Hebrew only if it exists in English
  for (const k of OPTIONAL) if (!s.sections.en[k]) s.sections.he[k] = '';
  if (!s.sections.en.bull_case || !s.sections.en.bear_case) for (const l of ['en', 'he']) { s.sections[l].bull_case = ''; s.sections[l].bear_case = ''; }
  if (!g.existing) for (const l of ['en', 'he']) s.sections[l].what_changed = '';
  if (!['official', 'report', 'rumor'].includes(s.label)) return { why: 'bad label' };
  if (!['positive', 'negative', 'neutral'].includes(s.sentiment)) return { why: 'bad sentiment' };
  const strength = Math.round(Number(s.sentiment_strength));
  if (!(strength >= 1 && strength <= 3)) return { why: 'bad sentiment_strength' };
  const allowed = new Set(g.articles.map(a => a.url));
  const claims = Array.isArray(s.claims) ? s.claims : [];
  if (!claims.length) return { why: 'no claims' };
  if (claims.some(c => !allowed.has(c.source_url))) return { why: 'claim cites a URL that was not in the input' };
  const STATUS = ['confirmed', 'reported', 'alleged', 'disputed'];
  const pubOf = new Map(g.articles.map(a => [a.url, a.publisher]));
  const cleanClaims = claims.filter(c => c && c.text).slice(0, 10).map(c => ({ text: tidy(String(c.text)), who: String(c.who || pubOf.get(c.source_url) || ''), status: STATUS.includes(c.status) ? c.status : 'reported', source_url: c.source_url }));
  // P0.4 stock move: must be this ticker and cite an input article, else it is shown as unverified
  const m = s.stock_move && typeof s.stock_move === 'object' ? s.stock_move : {};
  let stock_move = { status: 'none' };
  if (m.status === 'reported') {
    const ok = topic && topic.ticker && String(m.ticker || '').toUpperCase() === topic.ticker.toUpperCase() && allowed.has(m.source_url) && m.when;
    stock_move = { status: ok ? 'verified' : 'unverified', ticker: String(m.ticker || ''), when: String(m.when || ''), session: ['regular', 'premarket', 'after-hours'].includes(m.session) ? m.session : '', size: String(m.size || ''), source_url: allowed.has(m.source_url) ? m.source_url : '', who: pubOf.get(m.source_url) || '' };
    if (!ok) log(`  note: stock move unverified (${m.ticker} / ${m.source_url ? 'source' : 'no source'})`);
  }
  // P0.1 serious personal allegations: hold for a human
  const r = s.review && typeof s.review === 'object' ? s.review : {};
  const enText = s.headline.en + ' ' + JSON.stringify(s.sections.en);
  const review = r.needed === true ? { reason: tidy(String(r.reason || 'Serious allegation against a named person')) }
    : PERSONAL.test(enText) ? { reason: 'Mentions sexual misconduct, harassment, assault or abuse' } : null;
  // P0.2 uncertainty must survive in the headline
  const weak = s.label !== 'official' && cleanClaims.some(c => c.status === 'alleged' || c.status === 'disputed');
  if ((s.label === 'rumor' || weak) && !HEDGE.test(s.headline.en)) log(`  note: headline sounds certain for a ${s.label}: ${s.headline.en}`);
  return { s, strength, claims: cleanClaims, stock_move, review };
}

// ---------- one topic ----------
async function runTopic(topic, stats) {
  log(`\n# ${topic.slug}`);
  const since48 = new Date(Date.now() - 48 * 3600e3).toISOString();
  const { data: recent, error } = await sb.from('stories').select('id, topic_id, headline, sections, sources, edited_by_admin, importance, hidden')
    .eq('topic_id', topic.id).gte('created_at', since48);
  if (error) throw error;
  const articles = await collect(topic, recent);
  if (!DRY) await sb.from('topics').update({ last_run_at: new Date().toISOString() }).eq('id', topic.id);
  if (!articles.length) { log('  nothing new, no AI call'); return; }
  stats.articles += articles.length;

  const fj = await gemini(CFG.filter_model, {
    systemInstruction: { parts: [{ text: filterSystem(topic) }] },
    contents: [{ role: 'user', parts: [{ text: JSON.stringify({
      new_articles: articles.map(a => ({ id: a.id, title: a.title, summary: a.summary, publisher: a.publisher, published: a.published_at })),
      existing_stories: recent.map(s => ({ id: s.id, headline: (s.headline && s.headline.en) || '', bottom_line: (s.sections && s.sections.en && s.sections.en.bottom_line) || '' })),
    }) }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
  });
  stats.ai_calls++;
  let parsed;
  try { parsed = JSON.parse(answerText(fj)); } catch { log('  SKIPPED topic: filter answer unreadable'); stats.skipped++; return; }

  const byId = new Map(articles.map(a => [a.id, a]));
  const recentById = new Map(recent.map(s => [s.id, s]));
  for (const grp of (parsed.groups || [])) {
    const arts = (grp.article_ids || []).map(id => byId.get(id)).filter(Boolean);
    if (!arts.length) continue;
    const importance = Math.max(1, Math.min(10, Math.round(Number(grp.importance) || 1)));
    if (importance < CFG.min_importance) continue;
    let existing = grp.story_id ? recentById.get(grp.story_id) : null;
    if (!existing) { existing = closestStory(topic, recent, arts); if (existing) log(`  joined by headline match: ${existing.headline && existing.headline.en}`); }
    const g = { articles: arts, importance, existing };
    log(`  group: importance ${importance}, ${arts.length} article(s), ${existing ? 'update' : 'new'}: ${arts[0].title.slice(0, 80)}`);
    if (DRY && !(PREVIEW && stats.previews < 2)) continue;
    // Free-quota saver: more articles on an event we already wrote in full, and it didn't get more important
    // -> just add the new sources, no AI call. The story is rewritten only when the event grows.
    const full = existing && existing.sections && existing.sections.en && existing.sections.en.background && existing.sections.en.what_to_watch;
    if (existing && full && importance <= (existing.importance || 0) && !existing.edited_by_admin) {
      const merged = [...(existing.sources || [])];
      for (const a of arts) if (!merged.some(m => m.url === a.url || titleKey(m.title) === titleKey(a.title))) merged.push({ url: a.url, title: a.title, publisher: a.publisher, published_at: a.published_at });
      const res = await sb.from('stories').update({ sources: merged }).eq('id', existing.id);
      log(res.error ? `  SAVE FAILED: ${res.error.message}` : `  sources added (no rewrite): ${existing.headline && existing.headline.en}`);
      continue;
    }

    const wj = await gemini(CFG.write_model, {
      systemInstruction: { parts: [{ text: writerSystem(topic) }] },
      contents: [{ role: 'user', parts: [{ text: JSON.stringify({
        articles: (await withFullText(primaryFirst(topic, arts))).map(a => ({ url: a.url, title: a.title, summary: a.summary, publisher: a.publisher, published: a.published_at, primary_source: isPrimary(topic, a) || undefined, full_text: a.text || undefined })),
        existing_story: existing ? { headline: existing.headline, sections: { en: existing.sections && existing.sections.en, he: existing.sections && existing.sections.he } } : null,
      }) }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2, maxOutputTokens: 16000, thinkingConfig: { thinkingLevel: 'low' } },
    });
    stats.ai_calls++;
    const v = validate(wj, g, topic);
    if (v.why) { log(`  SKIPPED story: ${v.why}`); stats.skipped++; continue; }
    if (DRY) { stats.previews++; log('  PREVIEW (not saved): ' + JSON.stringify({ label: v.s.label, headline: v.s.headline.en, review: v.review, stock_move: v.stock_move, claims: v.claims, en: v.s.sections.en }, null, 1)); continue; }

    const now = new Date().toISOString();
    const merged = [...(existing ? existing.sources || [] : [])];
    if (v.s.label === 'official' && !hasPrimarySource(topic, [...arts, ...merged])) { v.s.label = 'report'; v.s.sections.en.label_reason = 'Reported by the media; no company or regulator source in our list yet.'; v.s.sections.he.label_reason = 'דווח בתקשורת; עדיין אין לנו מקור רשמי של החברה או של רגולטור.'; log('  label official -> report (no primary source)'); }
    for (const a of arts) if (!merged.some(m => m.url === a.url || titleKey(m.title) === titleKey(a.title))) merged.push({ url: a.url, title: a.title, publisher: a.publisher, published_at: a.published_at });
    const sources = primaryFirst(topic, merged).map(m => ({ ...m, primary: isPrimary(topic, m) || undefined }));
    // A story an admin already cleared (review on record, now visible) stays visible.
    const cleared = existing && existing.sections && existing.sections.review && existing.hidden === false;
    const hold = v.review && !cleared;
    if (hold) log(`  HELD FOR REVIEW (hidden): ${v.review.reason}`);
    let res;
    if (existing && existing.edited_by_admin) {
      res = await sb.from('stories').update({ sources, updated_at: now }).eq('id', existing.id); // admin text stays
    } else {
      const review = hold ? { ...v.review, held_at: now } : (existing && existing.sections && existing.sections.review) || undefined;
      const body = { headline: v.s.headline, sections: { en: v.s.sections.en, he: v.s.sections.he, claims: v.claims, stock_move: v.stock_move, review }, label: v.s.label,
        sentiment: v.s.sentiment, sentiment_strength: v.strength, importance, sources, updated_at: now, ...(hold ? { hidden: true } : {}) };
      res = existing ? await sb.from('stories').update(body).eq('id', existing.id) : await sb.from('stories').insert({ ...body, topic_id: topic.id });
    }
    if (res.error) { log(`  SAVE FAILED: ${res.error.message}`); stats.skipped++; continue; }
    if (hold) stats.held = (stats.held || 0) + 1;
    existing ? stats.updated++ : stats.created++;
    log(`  saved (${existing ? 'updated' : 'new'}): ${v.s.headline.en}`);
  }
}

// ---------- main ----------
const stats = { previews: 0, topics: 0, articles: 0, ai_calls: 0, created: 0, updated: 0, skipped: 0 };
const { data: allTopics, error } = await sb.from('topics').select('*').eq('active', true).order('sort_order');
// MVP for Ori: only these topics are processed (free Gemini quota). Others stay in the app with their old stories.
const FOCUS = (process.env.FOCUS || 'tesla,nvidia').split(',').map(x => x.trim()).filter(Boolean);
const topics = (allTopics || []).filter(t => FOCUS.includes(t.slug));
if (error) { console.error(error); process.exit(1); }
if (process.env.FULLTEXT_TEST === '1') { // check which sites we can read, no AI calls
  for (const t of topics.filter(t => (t.feeds || []).length && (!ONLY || t.slug === ONLY))) {
    log(`\n# ${t.slug}`);
    const arts = await collect(t, []);
    const res = await withFullText(arts.slice(0, 6), 6);
    for (const a of res) log(`  ${a.text ? 'OK ' + a.text.length : '-- '} ${a.publisher} | ${a.title.slice(0, 60)}${a.text ? ' :: ' + a.text.slice(0, 140).replace(/\n/g, ' ') : ''}`);
  }
  process.exit(0);
}
// REWRITE=N: rewrite the newest N short stories per company in the full format, from their own sources. No new news.
const REWRITE = Number(process.env.REWRITE || 0);
if (REWRITE > 0) {
  log(`Rewrite run: up to ${REWRITE} per company${DRY ? ' (DRY RUN)' : ''}`);
  for (const t of topics.filter(t => t.kind === 'public_company' && (!ONLY || t.slug === ONLY))) {
    const { data: rows } = await sb.from('stories').select('id, headline, sections, sources, importance, label, edited_by_admin, updated_at')
      .eq('topic_id', t.id).or('hidden.is.null,hidden.eq.false').order('updated_at', { ascending: false }).limit(15);
    const todo = (rows || []).filter(r => !r.edited_by_admin && !(r.sections && r.sections.en && r.sections.en.what_to_watch && r.sections.en.background)).slice(0, REWRITE);
    log(`\n# ${t.slug}: ${todo.length} to rewrite`);
    for (const r of todo) {
      const arts = (r.sources || []).slice(0, 8).map(x => ({ url: x.url, title: x.title, summary: '', publisher: x.publisher, published_at: x.published_at }));
      if (!arts.length) continue;
      const wj = await gemini(CFG.write_model, {
        systemInstruction: { parts: [{ text: writerSystem(t) }] },
        contents: [{ role: 'user', parts: [{ text: JSON.stringify({
          articles: (await withFullText(arts)).map(a => ({ url: a.url, title: a.title, publisher: a.publisher, published: a.published_at, full_text: a.text || undefined })),
          existing_story: { headline: r.headline, sections: r.sections },
          note: 'Same news, no new articles: rewrite this story in the full format. Leave what_changed empty.',
        }) }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2, maxOutputTokens: 16000, thinkingConfig: { thinkingLevel: 'low' } },
      });
      stats.ai_calls++;
      const v = validate(wj, { articles: arts, existing: null }, t);
      if (v.why) { log(`  SKIPPED ${r.id}: ${v.why}`); stats.skipped++; continue; }
      if (DRY) { log(`  would rewrite: ${v.s.headline.en}`); continue; }
      // keep the label, importance, sources and time: only the text gets the new format
      const res = await sb.from('stories').update({ headline: v.s.headline, sections: { en: v.s.sections.en, he: v.s.sections.he, claims: v.claims, stock_move: v.stock_move, review: (r.sections && r.sections.review) || (v.review ? { ...v.review, held_at: new Date().toISOString() } : undefined) }, ...(v.review && !(r.sections && r.sections.review) ? { hidden: true } : {}) }).eq('id', r.id);
      if (res.error) { log(`  SAVE FAILED: ${res.error.message}`); stats.skipped++; continue; }
      stats.updated++;
      log(`  rewritten: ${v.s.headline.en}`);
    }
  }
  log(`\nDone: ${JSON.stringify(stats)}`);
  process.exit(0);
}
log(`Unhyped hourly run ${new Date().toISOString()}${DRY ? ' (DRY RUN: no writing, no saving)' : ''}`);
for (const t of topics.filter(t => (t.feeds || []).length && (!ONLY || t.slug === ONLY))) {
  stats.topics++;
  try { await runTopic(t, stats); } catch (e) { log(`  TOPIC FAILED: ${String(e.message || e).slice(0, 200)}`); }
}
log(`\nDone: ${JSON.stringify(stats)}`);

if (!DRY && process.env.SITE_URL && process.env.ALERTS_SECRET && stats.created + stats.updated > 0) {
  try {
    const r = await fetch(`${process.env.SITE_URL}/api/alerts`, { method: 'POST', headers: { 'x-alerts-secret': process.env.ALERTS_SECRET } });
    log(`alerts: ${r.status} ${(await r.text()).slice(0, 120)}`);
  } catch (e) { log(`alerts failed: ${e.message}`); }
}

// Fail loudly: stories were found but none could be written (Gemini quota/overload etc.).
// A failed run makes GitHub email the owner, instead of a silent "success".
if (!DRY && stats.skipped > 0 && stats.created + stats.updated === 0) {
  console.error(`FAILED: ${stats.skipped} stories skipped and nothing written. Check the SKIPPED lines above.`);
  process.exit(1);
}
