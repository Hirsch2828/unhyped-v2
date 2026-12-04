# Unhyped v2

Personal news, no hype. Spec: see the numbered files in the parent folder (1–11).

## Milestone 1: Walking Skeleton
- Supabase project: `unhyped-v2` (eu-central-1). Migration: `supabase/migrations/001_init.sql`.
- Vercel env vars: `SUPABASE_URL` (Config), `SUPABASE_SECRET_KEY` (Secret, Production + Preview).
- n8n: import `n8n/hourly-update.json`, add a Supabase credential, run once by hand.

## Milestone 3
First visit: pick topics, then default topic and alerts (saved in localStorage). Section screen with tabs, "Since your last visit", stock card (api/quote.js, needs FINNHUB_API_KEY in Vercel).

## Security headers
`vercel.json` sets the security headers, including a Content-Security-Policy. The small theme script in the
`<head>` of index.html, story.html and admin.html is allowed by its sha256 hash: if you change that script,
update the hash in `vercel.json` (or the page loses its saved light/dark theme on load). A new outside
service (a script, font or API host) also has to be added to the policy.

## Claude Code skills
`.claude/skills/` holds the project's skills for Claude Code (design, accessibility, Hebrew/RTL, Supabase,
n8n, testing and more). They are not deployed (`.vercelignore`).
