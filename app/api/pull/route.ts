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

async function buildPool(niche: string): Promise<Card[]> {
  const cached = getCachedDrop(niche);
  if (cached && cached.length >= POOL_SIZE) return cached;

  const [reddit, google, youtube] = await Promise.allSettled([
    fetchRedditQuestions(niche),
    fetchGoogleQuestions(niche),
    fetchYouTubeQuestions(niche),
  ]);

  const raw = [
    ...(reddit.status === "fulfilled" ? reddit.value : []),
    ...(google.status === "fulfilled" ? google.value : []),
    ...(youtube.status === "fulfilled" ? youtube.value : []),
  ];

  if (raw.length === 0) {
    return [];
  }

  const clustered = await clusterAndTag(raw, niche);
  const scored = scoreAndAssignRarity(clustered);
  const pool = toCards(scored, niche, 1, Math.min(POOL_SIZE, scored.length));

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
      return NextResponse.json({ error: "This drop got lost in shipping. Pull again." }, { status: 502 });
    }

    const cards = fresh.slice(0, DROP_SIZE);
    return NextResponse.json({ cards });
  } catch {
    return NextResponse.json({ error: "This drop got lost in shipping. Pull again." }, { status: 502 });
  }
}
