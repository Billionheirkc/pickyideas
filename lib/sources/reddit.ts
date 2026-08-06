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

// Reddit requires a descriptive, unique User-Agent per their API rules
// (https://github.com/reddit-archive/reddit/wiki/API#rules) — the default
// is a reasonable placeholder, but set REDDIT_USER_AGENT in production.
const UA = process.env.REDDIT_USER_AGENT || "web:pickyideas-content-research:v1.0 (by /u/pickyideas-app)";

function looksLikeQuestion(title: string): boolean {
  const t = title.trim();
  if (t.endsWith("?")) return true;
  return /^(how|why|what|is|are|should|can|do|does|did|will|would|which)\b/i.test(t);
}

// --- OAuth (app-only / client_credentials) ---------------------------------
//
// The public, unauthenticated `www.reddit.com/*.json` endpoints are
// increasingly blocked at the Cloudflare layer for datacenter/cloud IPs
// (Vercel, AWS, etc.) regardless of User-Agent — this returns a 403 with
// body "Blocked" rather than a normal API error. Reddit's own guidance is
// to authenticate: register a free "script" app at
// https://www.reddit.com/prefs/apps, then set REDDIT_CLIENT_ID and
// REDDIT_CLIENT_SECRET. With those set, requests go through
// oauth.reddit.com with a proper app-only bearer token, which is the
// sanctioned, reliable path from a server. Without them, we fall back to
// the anonymous endpoint (best-effort, may get blocked).
let cachedToken: { token: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string | null> {
  const clientId = process.env.REDDIT_CLIENT_ID;
  const clientSecret = process.env.REDDIT_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.token;
  }

  try {
    const res = await fetchWithTimeout(
      "https://www.reddit.com/api/v1/access_token",
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": UA,
        },
        body: "grant_type=client_credentials",
      },
      8000
    );
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error(`[reddit] OAuth token request failed: ${res.status} ${res.statusText} — ${body.slice(0, 200)}`);
      return null;
    }
    const data = await res.json();
    if (!data?.access_token) {
      console.error("[reddit] OAuth token response had no access_token");
      return null;
    }
    cachedToken = { token: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 };
    return cachedToken.token;
  } catch (err) {
    console.error("[reddit] OAuth token request threw:", err instanceof Error ? err.message : err);
    return null;
  }
}

async function fetchOne(query: string): Promise<RawItem[]> {
  const token = await getAccessToken();
  const base = token ? "https://oauth.reddit.com" : "https://www.reddit.com";
  const url = `${base}/search.json?q=${encodeURIComponent(query)}&sort=relevance&limit=25&t=year`;
  const headers: Record<string, string> = { "User-Agent": UA };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetchWithTimeout(url, { headers, next: { revalidate: 0 } });
  } catch (err) {
    console.error(`[reddit] fetch threw for query "${query}" (${token ? "oauth" : "anonymous"}):`, err instanceof Error ? err.message : err);
    return [];
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error(
      `[reddit] non-OK response for query "${query}" (${token ? "oauth" : "anonymous"}): ${res.status} ${res.statusText} — ${body.slice(0, 200)}`
    );
    // Invalid/expired token — drop it so the next call re-authenticates.
    if (token && res.status === 401) cachedToken = null;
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
  const usingOAuth = Boolean(process.env.REDDIT_CLIENT_ID && process.env.REDDIT_CLIENT_SECRET);
  const queries = QUESTION_PATTERNS.map((p) => `${p} ${niche}`);
  queries.push(niche);
  const results = await Promise.allSettled(queries.map(fetchOne));
  const out: RawItem[] = [];
  let failedQueries = 0;
  for (const r of results) {
    if (r.status === "fulfilled") out.push(...r.value);
    else failedQueries++;
  }
  console.log(
    `[reddit] niche="${niche}" (${usingOAuth ? "oauth" : "anonymous — set REDDIT_CLIENT_ID/SECRET for reliability"}) -> ` +
      `${out.length} items from ${queries.length} queries (${failedQueries} rejected)`
  );
  return out;
}
