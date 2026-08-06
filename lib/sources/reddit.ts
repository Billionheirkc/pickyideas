import { fetchWithTimeout } from "./fetch-timeout";

export interface RawItem {
  text: string;
  score: number;
  comments: number;
  createdAt: number; // epoch ms
  url: string;
  source: string;
}

const QUESTION_PATTERNS = ["how do I", "why does", "is it worth", "what's the best"];
const UA = "PickyIdeasBot/1.0 (content research; +https://pickyideas.app)";

function looksLikeQuestion(title: string): boolean {
  const t = title.trim();
  if (t.endsWith("?")) return true;
  return /^(how|why|what|is|are|should|can|do|does|did|will|would|which)\b/i.test(t);
}

async function fetchOne(query: string): Promise<RawItem[]> {
  const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(query)}&sort=relevance&limit=25&t=year`;
  let res: Response;
  try {
    res = await fetchWithTimeout(url, { headers: { "User-Agent": UA }, next: { revalidate: 0 } });
  } catch (err) {
    console.error(`[reddit] fetch threw for query "${query}":`, err instanceof Error ? err.message : err);
    return [];
  }
  if (!res.ok) {
    console.error(`[reddit] non-OK response for query "${query}": ${res.status} ${res.statusText}`);
    return [];
  }
  const data = await res.json().catch((err) => {
    console.error(`[reddit] JSON parse failed for query "${query}":`, err instanceof Error ? err.message : err);
    return null;
  });
  const children = data?.data?.children;
  if (!Array.isArray(children)) {
    console.error(`[reddit] unexpected response shape for query "${query}"`);
    return [];
  }
  const items: RawItem[] = [];
  for (const child of children) {
    const d = child?.data;
    if (!d?.title) continue;
    if (!looksLikeQuestion(d.title)) continue;
    items.push({
      text: d.title.trim(),
      score: d.score ?? 0,
      comments: d.num_comments ?? 0,
      createdAt: (d.created_utc ?? Date.now() / 1000) * 1000,
      url: `https://www.reddit.com${d.permalink ?? ""}`,
      source: "Reddit",
    });
  }
  return items;
}

export async function fetchRedditQuestions(niche: string): Promise<RawItem[]> {
  const queries = QUESTION_PATTERNS.map((p) => `${p} ${niche}`);
  queries.push(niche);
  const results = await Promise.allSettled(queries.map(fetchOne));
  const out: RawItem[] = [];
  let failedQueries = 0;
  for (const r of results) {
    if (r.status === "fulfilled") out.push(...r.value);
    else failedQueries++;
  }
  console.log(`[reddit] niche="${niche}" -> ${out.length} items from ${queries.length} queries (${failedQueries} rejected)`);
  return out;
}
