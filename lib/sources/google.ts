import type { RawItem } from "./reddit";
import { fetchWithTimeout } from "./fetch-timeout";

const PREFIXES = ["how", "why", "what", "can", "should"];

async function fetchOne(query: string): Promise<string[]> {
  const url = `https://suggestqueries.google.com/complete/search?client=firefox&q=${encodeURIComponent(query)}`;
  let res: Response;
  try {
    res = await fetchWithTimeout(url, { next: { revalidate: 0 } });
  } catch (err) {
    console.error(`[google] fetch threw for query "${query}":`, err instanceof Error ? err.message : err);
    return [];
  }
  if (!res.ok) {
    console.error(`[google] non-OK response for query "${query}": ${res.status} ${res.statusText}`);
    return [];
  }
  const data = await res.json().catch((err) => {
    console.error(`[google] JSON parse failed for query "${query}":`, err instanceof Error ? err.message : err);
    return null;
  });
  const suggestions = data?.[1];
  if (!Array.isArray(suggestions)) {
    console.error(`[google] unexpected response shape for query "${query}"`);
    return [];
  }
  return suggestions.filter((s: unknown): s is string => typeof s === "string");
}

export async function fetchGoogleQuestions(niche: string): Promise<RawItem[]> {
  const queries = PREFIXES.map((p) => `${p} ${niche}`);
  const results = await Promise.allSettled(queries.map(fetchOne));
  const now = Date.now();
  const items: RawItem[] = [];
  const seen = new Set<string>();
  let failedQueries = 0;
  for (const r of results) {
    if (r.status !== "fulfilled") {
      failedQueries++;
      continue;
    }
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
  console.log(
    `[google] niche="${niche}" -> ${items.length} suggestions from ${queries.length} queries (${failedQueries} rejected). ` +
      `Note: autocomplete carries no real score/comments — these always score 0 and can never qualify as rare/chase.`
  );
  return items;
}
