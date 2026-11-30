-- Milestone 3: RSS sources for the other 4 preset topics. Feeds that fail are skipped by the workflow.
update public.topics set feeds = '[
  "https://news.google.com/rss/search?q=Nvidia+OR+NVDA+when:1d&hl=en-US&gl=US&ceid=US:en",
  "https://nvidianews.nvidia.com/releases.xml"
]'::jsonb where slug = 'nvidia';

update public.topics set feeds = '[
  "https://news.google.com/rss/search?q=%22artificial+intelligence%22+OR+OpenAI+OR+Anthropic+OR+%22Google+DeepMind%22+when:1d&hl=en-US&gl=US&ceid=US:en",
  "https://techcrunch.com/category/artificial-intelligence/feed/"
]'::jsonb where slug = 'ai';

update public.topics set feeds = '[
  "https://news.google.com/rss/search?q=%22Arsenal%22+Arteta+OR+Gunners+OR+%22Premier+League%22+when:1d&hl=en-GB&gl=GB&ceid=GB:en",
  "https://feeds.bbci.co.uk/sport/football/teams/arsenal/rss.xml"
]'::jsonb where slug = 'arsenal';

update public.topics set feeds = '[
  "https://news.google.com/rss/search?q=robotics+OR+%22humanoid+robot%22+when:1d&hl=en-US&gl=US&ceid=US:en",
  "https://www.therobotreport.com/feed/"
]'::jsonb where slug = 'robotics';
