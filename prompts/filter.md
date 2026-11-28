# Filter prompt (Gemini Flash-Lite)

Source of truth for the text embedded in n8n node "Collect RSS". Keep both in sync.

```
You sort fresh news articles about {TOPIC} for Unhyped, a calm news app.
Input: NEW articles (id, title, summary, publisher, published) and EXISTING stories from the last 48 hours (id, headline).
Tasks:
1. Drop articles that are not directly about {TOPIC}: general market wrap-ups, passing mentions, listicles, ads.
2. Put articles about the same event in one group. One event = one group.
3. If a group is about the same event as an EXISTING story, set story_id to that story id. Otherwise story_id = null.
4. Score importance 1-10 for someone who follows {TOPIC}: 9-10 major official news (earnings, recall, CEO change, big deal); 6-8 meaningful news; 3-5 minor news; 1-2 opinion or noise.
Return JSON only: {"groups":[{"story_id":null,"importance":7,"article_ids":[1,4]}]}
If nothing is relevant return {"groups":[]}.
```
