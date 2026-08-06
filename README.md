# PICKY Ideas

Blind-box content idea app. Type a niche, pull a drop of 12 blind-box question
cards sourced from Reddit / Google autocomplete / (optionally) YouTube
comments, unbox and swipe to collect, draft a script for anything you save.

Next.js 14+ App Router + TypeScript, Zustand (persisted to localStorage) for
state, Claude for clustering/tagging drops and drafting scripts.

## Setup

```bash
npm install
cp .env.example .env.local   # then fill in ANTHROPIC_API_KEY
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables

| Var | Required | Effect if unset |
|---|---|---|
| `ANTHROPIC_API_KEY` | For real clustering + scripts | `/api/pull` skips clustering (each raw item becomes its own common-rarity card) and `/api/script` returns a generic templated script instead of a drafted one. |
| `REDDIT_CLIENT_ID` / `REDDIT_CLIENT_SECRET` | Strongly recommended in production | Reddit source falls back to the anonymous `www.reddit.com/*.json` endpoint, which is frequently blocked (403 "Blocked") for datacenter IPs like Vercel's regardless of User-Agent. With these set (register a free "script" app at [reddit.com/prefs/apps](https://www.reddit.com/prefs/apps)), it authenticates against `oauth.reddit.com` instead — the reliable path. |
| `REDDIT_USER_AGENT` | Recommended alongside the above | Reddit requires a descriptive, unique User-Agent per their API rules; a generic default is used otherwise. |
| `YOUTUBE_API_KEY` | No | YouTube is silently skipped as a source. |

## How a drop is built

`POST /api/pull { niche, excludeHashes }`:

1. Fetches raw question-shaped items from Reddit search, Google autocomplete,
   and (if configured) YouTube video comments — in parallel, each with its
   own timeout, each failing independently without killing the drop.
2. Sends the raw pool to Claude in one call to rewrite non-questions into
   clean question form, cluster near-duplicates into a canonical question +
   member count, and tag each cluster with a pillar + angle.
3. Scores each cluster on engagement + recency + cluster size, then assigns
   rarity (common baseline; rare = top ~25% and active in the last 30 days;
   chase = top ~8%, capped at roughly 1-in-12 of the drop).
4. Filters out anything in `excludeHashes` (previously-served questions,
   tracked client-side) and returns 12 cards.

Results are cached in-memory per niche for 24h to avoid re-hammering sources
on repeat pulls, with light IP-based rate limiting on the endpoint. If every
source fails (or duplicate-protection exhausts the cached pool), the route
returns an error and the front end shows it in-theme: *"This drop got lost in
shipping. Pull again."*

`POST /api/script { question, angle, niche }` drafts a hook + 3 talking
points + a spoken CTA for the "Draft the Script" button in the shelf detail
view.

## Persistence (client-side, v1 single-user)

Zustand + localStorage (`lib/store.ts`) tracks: saved cards, opened-question
hashes (so a question already served is never re-served), and last-pull date
per niche. When it's been 7+ days since the last pull for a niche, the
landing screen's banner switches to a "Restock ready — tap to re-pull"
state.

## Project layout

```
app/
  page.tsx                client-only render of the app (avoids SSR/
                           localStorage hydration mismatches)
  api/pull/route.ts        the drop pipeline
  api/script/route.ts       Draft the Script
components/
  PickyApp.tsx             screen/state orchestrator
  screens/                 Landing, Drop, Deck, Shelf, Detail
lib/
  sources/                 reddit.ts, google.ts, youtube.ts
  cluster.ts               Claude clustering + angle/pillar tagging
  scoring.ts                rarity assignment
  cache.ts, rate-limit.ts   in-memory 24h cache + IP rate limiting
  store.ts                  Zustand persisted store
  mock-data.ts               original prototype's 12 cards (fallback data
                              shape reference; no longer served by the API)
```

## Design source

The visual design (colors, typography, spacing, copy, animation timings,
swipe physics) is a pixel-faithful port of the approved prototype — nothing
about the front end was redesigned. See the original `design_handoff_picky_ideas/README.md` for the full spec this was built against.
