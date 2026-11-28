# AI tests: Tesla story engine (Milestone 2)

Goal from MVP.md: read 20 real Tesla stories. Pass = at most 1 story with a factual error, and every claim has a link.

Models: filter `gemini-3.1-flash-lite`, writer `gemini-3.5-flash` (set in the n8n Config node).

## How to check one story
1. Open the story, then open each source link.
2. Every sentence in the 8 sections is supported by a source. Nothing invented (numbers, quotes, analysts).
3. Label fits: official = Tesla/regulator confirmed; report = media; rumor = single unofficial source.
4. No buy/sell/hold language. "Not enough information" where there is nothing.
5. Hebrew says the same as English.

## Results

| # | Story | Label OK | Facts OK | Links OK | Notes |
|---|---|---|---|---|---|
| 1 | | | | | |

**Score:** _ / 20 with no factual error. **Cost per day:** _ (from AI Studio usage).
