import { NextRequest, NextResponse } from "next/server";
import { fetchRedditQuestions } from "@/lib/sources/reddit";
import { fetchGoogleQuestions } from "@/lib/sources/google";
import { fetchYouTubeQuestions } from "@/lib/sources/youtube";
import { clusterAndTag } from "@/lib/cluster";
import { scoreAndAssignRarity, toCards } from "@/lib/scoring";
import { getCachedDrop, setCachedDrop } from "@/lib/cache";
import { isRateLimited, clientKeyFrom } from "@/lib/rate-limit";
import type { Card } from "@/lib/types";

const DROP_SIZE = 12;
const POOL_SIZE = 20;

function questionHash(q: string): string {
  return q.trim().toLowerCase().replace(/\s+/g, " ");
}

function tally(cards: Card[]): { bySource: Record<string, number>; byRarity: Record<string, number> } {
  const bySource: Record<string, number> = {};
  const byRarity: Record<string, number> = {};
  for (const c of cards) {
    byRarity[c.rarity] = (byRarity[c.rarity] ?? 0) + 1;
    for (const s of c.sources) bySource[s] = (bySource[s] ?? 0) + 1;
  }
  return { bySource, byRarity };
}

async function buildPool(niche: string): Promise<Card[]> {
  const cached = getCachedDrop(niche);
  if (cached && cached.length >= POOL_SIZE) {
    console.log(`[pull] niche="${niche}" -> serving ${cached.length} cards from cache`, tally(cached));
    return cached;
  }

  const [reddit, google, youtube] = await Promise.allSettled([
    fetchRedditQuestions(niche),
    fetchGoogleQuestions(niche),
    fetchYouTubeQuestions(niche),
  ]);

  const redditItems = reddit.status === "fulfilled" ? reddit.value : [];
  const googleItems = google.status === "fulfilled" ? google.value : [];
  const youtubeItems = youtube.status === "fulfilled" ? youtube.value : [];
  if (reddit.status === "rejected") console.error("[pull] reddit source rejected:", reddit.reason);
  if (google.status === "rejected") console.error("[pull] google source rejected:", google.reason);
  if (youtube.status === "rejected") console.error("[pull] youtube source rejected:", youtube.reason);

  const raw = [...redditItems, ...googleItems, ...youtubeItems];
  console.log(
    `[pull] niche="${niche}" raw pool: reddit=${redditItems.length} google=${googleItems.length} youtube=${youtubeItems.length} total=${raw.length}`
  );

  if (raw.length === 0) {
    console.error(`[pull] niche="${niche}" -> every source returned zero items`);
    return [];
  }

  const clustered = await clusterAndTag(raw, niche);
  const scored = scoreAndAssignRarity(clustered);
  const pool = toCards(scored, niche, 1, Math.min(POOL_SIZE, scored.length));

  console.log(`[pull] niche="${niche}" -> built pool of ${pool.length} cards`, tally(pool));

  if (pool.length > 0) setCachedDrop(niche, pool);
  return pool;
}

export async function POST(req: NextRequest) {
  const clientKey = clientKeyFrom(req);
  if (isRateLimited(clientKey)) {
    return NextResponse.json({ error: "Too many pulls — wait a moment and try again." }, { status: 429 });
  }

  const body = await req.json().catch(() => ({}));
  const niche = typeof body?.niche === "string" && body.niche.trim() ? body.niche.trim() : "digital products for beginners";
  const excludeHashes: string[] = Array.isArray(body?.excludeHashes) ? body.excludeHashes : [];
  const excluded = new Set(excludeHashes.map((h) => h.toLowerCase()));

  try {
    let pool = await buildPool(niche);
    let fresh = pool.filter((c) => !excluded.has(questionHash(c.q)));

    // If duplicate-protection filtered out too much of the cached pool,
    // force a fresh (uncached) pull once before giving up.
    if (fresh.length < 8) {
      setCachedDrop(niche, []); // invalidate so buildPool re-fetches
      pool = await buildPool(niche);
      fresh = pool.filter((c) => !excluded.has(questionHash(c.q)));
    }

    if (fresh.length === 0) {
      // Every source failed, or duplicate-protection exhausted the pool —
      // surface the in-theme error rather than pretending with fake cards.
      console.error(`[pull] niche="${niche}" -> no fresh cards after exclusion, returning error`);
      return NextResponse.json({ error: "This drop got lost in shipping. Pull again." }, { status: 502 });
    }

    const cards = fresh.slice(0, DROP_SIZE);
    return NextResponse.json({ cards, meta: tally(cards) });
  } catch (err) {
    console.error(`[pull] niche="${niche}" -> unhandled error:`, err);
    return NextResponse.json({ error: "This drop got lost in shipping. Pull again." }, { status: 502 });
  }
}
