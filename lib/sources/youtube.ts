import type { RawItem } from "./reddit";
import { fetchWithTimeout } from "./fetch-timeout";

function looksLikeQuestion(text: string): boolean {
  const t = text.trim();
  if (t.length < 8 || t.length > 200) return false;
  if (t.endsWith("?")) return true;
  return /^(how|why|what|is|are|should|can|do|does|did|will|would|which)\b/i.test(t);
}

export async function fetchYouTubeQuestions(niche: string): Promise<RawItem[]> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    console.log("[youtube] YOUTUBE_API_KEY not set — skipping source");
    return [];
  }

  try {
    const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&order=relevance&maxResults=6&q=${encodeURIComponent(
      niche
    )}&key=${apiKey}`;
    const searchRes = await fetchWithTimeout(searchUrl, { next: { revalidate: 0 } });
    if (!searchRes.ok) {
      console.error(`[youtube] search non-OK: ${searchRes.status} ${searchRes.statusText}`);
      return [];
    }
    const searchData = await searchRes.json();
    const videoIds: string[] = (searchData?.items ?? [])
      .map((it: { id?: { videoId?: string } }) => it?.id?.videoId)
      .filter((id: string | undefined): id is string => Boolean(id));

    if (videoIds.length === 0) {
      console.log(`[youtube] niche="${niche}" -> no videos found`);
      return [];
    }

    const commentResults = await Promise.allSettled(
      videoIds.map(async (videoId) => {
        const url = `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${videoId}&order=relevance&maxResults=20&key=${apiKey}`;
        const res = await fetchWithTimeout(url, { next: { revalidate: 0 } });
        if (!res.ok) {
          console.error(`[youtube] commentThreads non-OK for video ${videoId}: ${res.status} ${res.statusText}`);
          return [] as RawItem[];
        }
        const data = await res.json();
        const items: RawItem[] = [];
        for (const thread of data?.items ?? []) {
          const top = thread?.snippet?.topLevelComment?.snippet;
          if (!top?.textOriginal) continue;
          if (!looksLikeQuestion(top.textOriginal)) continue;
          items.push({
            text: top.textOriginal.trim(),
            score: top.likeCount ?? 0,
            comments: 0,
            createdAt: top.publishedAt ? new Date(top.publishedAt).getTime() : Date.now(),
            url: `https://www.youtube.com/watch?v=${videoId}`,
            source: "YouTube",
          });
        }
        return items;
      })
    );

    const out: RawItem[] = [];
    let failedVideos = 0;
    for (const r of commentResults) {
      if (r.status === "fulfilled") out.push(...r.value);
      else failedVideos++;
    }
    console.log(`[youtube] niche="${niche}" -> ${out.length} items from ${videoIds.length} videos (${failedVideos} rejected)`);
    return out;
  } catch (err) {
    console.error(`[youtube] threw for niche="${niche}":`, err instanceof Error ? err.message : err);
    return [];
  }
}
