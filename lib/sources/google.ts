import type { RawItem } from "./reddit";
import { fetchWithTimeout } from "./fetch-timeout";

const PREFIXES = ["how", "why", "what", "can", "should"];

async function fetchOne(query: string): Promise<string[]> {
  const url = `https://suggestqueries.google.com/complete/search?client=firefox&q=${encodeURIComponent(query)}`;
  const res = await fetchWithTimeout(url, { next: { revalidate: 0 } });
  if (!res.ok) return [];
  const data = await res.json().catch(() => null);
  const suggestions = data?.[1];
  if (!Array.isArray(suggestions)) return [];
  return suggestions.filter((s: unknown): s is string => typeof s === "string");
}

export async function fetchGoogleQuestions(niche: string): Promise<RawItem[]> {
  const queries = PREFIXES.map((p) => `${p} ${niche}`);
  const results = await Promise.allSettled(queries.map(fetchOne));
  const now = Date.now();
  const items: RawItem[] = [];
  const seen = new Set<string>();
  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    for (const s of r.value) {
      const key = s.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      items.push({
        text: s.trim(),
        score: 0,
        comments: 0,
        createdAt: now,
        url: `https://www.google.com/search?q=${encodeURIComponent(s)}`,
        source: "Search",
      });
    }
  }
  return items;
}
