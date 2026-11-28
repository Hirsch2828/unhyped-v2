-- Milestone 2: RSS sources for Tesla. The admin page (Milestone 4) will manage these.
update public.topics
set feeds = '[
  "https://news.google.com/rss/search?q=Tesla+OR+TSLA+when:1d&hl=en-US&gl=US&ceid=US:en",
  "https://electrek.co/guides/tesla/feed/",
  "https://www.teslarati.com/feed/"
]'::jsonb
where slug = 'tesla';
