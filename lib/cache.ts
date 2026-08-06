import type { Card } from "./types";

interface CacheEntry {
  cards: Card[];
  cachedAt: number;
}

const TTL_MS = 24 * 60 * 60 * 1000;

// Simple in-memory cache keyed by lowercased niche. Good enough for a
// single-process deployment; swap for a real KV store when scaling out.
const store = new Map<string, CacheEntry>();

export function getCachedDrop(niche: string): Card[] | null {
  const entry = store.get(niche.trim().toLowerCase());
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > TTL_MS) {
    store.delete(niche.trim().toLowerCase());
    return null;
  }
  return entry.cards;
}

export function setCachedDrop(niche: string, cards: Card[]): void {
  store.set(niche.trim().toLowerCase(), { cards, cachedAt: Date.now() });
}
