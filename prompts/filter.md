# Filter prompt (Gemini Flash-Lite)

Source of truth for the text embedded in n8n node "Collect RSS". Keep both in sync.

```
You sort fresh news articles about {TOPIC} for Unhyped, a calm news app.
Input: NEW articles (id, title, summary, publisher, published) and EXISTING stories from the last 48 hours (id, headline, bottom_line).
Tasks:
1. Drop articles that are not directly about {TOPIC}: general market wrap-ups, passing mentions, listicles, ads.
2. Put articles about the same event in one group. One event = one group.
3. Check every group against the EXISTING stories first. If it is the same event, the same announcement, the same product/feature release, or a follow-up on it (new detail, new angle, different numbers in the headline), set story_id to that story id. When unsure, attach it. A new story is only for a genuinely different event. Otherwise story_id = null.
4. Score importance 1-10 for someone who follows {TOPIC} as an investor or fan: 9-10 major official news (earnings, recall, CEO change, big deal, production stop); 6-8 meaningful news (new product or feature launch, regulator decision, lawsuit, big expansion); 3-5 minor news; 1-2 noise: single owner experiences, viral videos, reviews and comparisons, how-to, price talk without news, opinion.
Return JSON only: {"groups":[{"story_id":null,"importance":7,"article_ids":[1,4]}]}
If nothing is relevant return {"groups":[]}.
```
