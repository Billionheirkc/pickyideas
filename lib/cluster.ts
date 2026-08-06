import Anthropic from "@anthropic-ai/sdk";
import type { RawItem } from "./sources/reddit";
import type { Angle, Pillar } from "./types";

export interface ClusteredQuestion {
  question: string;
  cluster: string;
  pillar: Pillar;
  angle: Angle;
  memberCount: number;
  sources: string[];
  totalScore: number;
  totalComments: number;
  mostRecentAt: number;
}

const ANGLES: Angle[] = ["Tutorial", "Hot Take", "Myth-Bust", "Storytime", "Listicle"];
const PILLARS: Pillar[] = ["Educate", "Entertain", "Sell", "Story"];

let client: Anthropic | null = null;
function getClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  if (!client) client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return client;
}

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1] : trimmed;
  return JSON.parse(raw);
}

/**
 * Clusters near-duplicate questions and tags each cluster with a canonical
 * question, content pillar, and angle. Falls back to an unclustered,
 * one-item-per-cluster shape if the model call or parse fails — a drop
 * should never fail outright because clustering did.
 */
export async function clusterAndTag(items: RawItem[], niche: string): Promise<ClusteredQuestion[]> {
  if (items.length === 0) return [];

  const anthropic = getClient();
  if (!anthropic) return fallbackCluster(items, "ANTHROPIC_API_KEY not set");

  const listing = items
    .slice(0, 120)
    .map((it, i) => `${i}: "${it.text}" (source=${it.source}, score=${it.score}, comments=${it.comments})`)
    .join("\n");

  const prompt = `You are clustering raw content-idea questions scraped from the internet for the niche "${niche}".

Below is a numbered list of raw items (some may not be phrased as questions — rewrite them into clean question form first).

${listing}

Do two things:
1. Group near-duplicate / semantically-equivalent items into clusters. Each cluster gets one canonical, well-phrased question (rewrite awkward phrasing into a natural question a content creator could read aloud).
2. For each cluster, assign exactly one "pillar" from [${PILLARS.join(", ")}] and exactly one "angle" from [${ANGLES.join(", ")}] — pick whichever best fits how a creator would cover this question.

Return ONLY raw JSON (no markdown code fences, no commentary) matching this exact shape:
{"clusters":[{"question":"...","pillar":"Educate","angle":"Tutorial","memberIndices":[0,4,7]}]}

Every input index (0 to ${items.length - 1 < 119 ? items.length - 1 : 119}) must appear in exactly one cluster's memberIndices. Produce between 8 and 20 clusters total.`;

  try {
    const response = await anthropic.messages.create(
      {
        model: "claude-sonnet-4-6",
        max_tokens: 4096,
        messages: [{ role: "user", content: prompt }],
      },
      { timeout: 20_000 }
    );
    const textBlock = response.content.find((b) => b.type === "text");
    if (!textBlock || textBlock.type !== "text") {
      return fallbackCluster(items, "Claude response had no text block");
    }

    const parsed = extractJson(textBlock.text) as {
      clusters?: { question?: string; pillar?: string; angle?: string; memberIndices?: number[] }[];
    };
    if (!Array.isArray(parsed?.clusters) || parsed.clusters.length === 0) {
      return fallbackCluster(items, "parsed JSON had no clusters array");
    }

    const out: ClusteredQuestion[] = [];
    for (const c of parsed.clusters) {
      if (!c.question || !Array.isArray(c.memberIndices) || c.memberIndices.length === 0) continue;
      const members = c.memberIndices.map((i) => items[i]).filter((x): x is RawItem => Boolean(x));
      if (members.length === 0) continue;
      // Google autocomplete has no real content behind it beyond the literal
      // suggestion string — if every member of this cluster is Search-only,
      // use the raw suggestion verbatim instead of Claude's rewritten
      // "clean question form" (which can stitch/invent phrasing that was
      // never actually suggested). Clusters with any Reddit/YouTube member
      // keep the rewritten canonical question as before.
      const isSearchOnly = members.every((m) => m.source === "Search");
      const question = isSearchOnly ? pickRawText(members) : c.question.trim();
      out.push({
        question,
        cluster: deriveClusterLabel(c.question),
        pillar: PILLARS.includes(c.pillar as Pillar) ? (c.pillar as Pillar) : "Educate",
        angle: ANGLES.includes(c.angle as Angle) ? (c.angle as Angle) : "Tutorial",
        memberCount: members.length,
        sources: [...new Set(members.map((m) => m.source))],
        totalScore: members.reduce((s, m) => s + m.score, 0),
        totalComments: members.reduce((s, m) => s + m.comments, 0),
        mostRecentAt: Math.max(...members.map((m) => m.createdAt)),
      });
    }
    if (out.length === 0) return fallbackCluster(items, "no cluster in the response had valid members");

    console.log(`[cluster] niche="${niche}" -> ${items.length} raw items clustered into ${out.length} clusters via Claude`);
    return out;
  } catch (err) {
    return fallbackCluster(items, err instanceof Error ? `Claude call threw: ${err.message}` : "Claude call threw");
  }
}

// Picks the most informative raw string verbatim (longest — usually the
// most complete autocomplete suggestion) rather than synthesizing one.
function pickRawText(members: RawItem[]): string {
  return members.reduce((longest, m) => (m.text.length > longest.length ? m.text : longest), members[0].text);
}

function deriveClusterLabel(question: string): string {
  const words = question
    .replace(/[?.!]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !/^(what|when|where|which|how|does|do|the|and|for|with|your|you|are|is)$/i.test(w));
  return words.slice(0, 2).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ") || "General";
}

function fallbackCluster(items: RawItem[], reason: string): ClusteredQuestion[] {
  console.warn(
    `[cluster] falling back to unclustered (1 cluster per raw item, memberCount always 1) — ${reason}. ` +
      `This means every card in the drop will be common: rare/chase require memberCount/engagement signal ` +
      `that only real clustering produces.`
  );
  return items.slice(0, 20).map((it) => ({
    // Search items are shown exactly as the autocomplete API returned them —
    // no invented punctuation. Reddit/YouTube titles get a "?" only if
    // they're clearly a question missing its mark.
    question: it.source === "Search" ? it.text : it.text.endsWith("?") ? it.text : `${it.text}?`,
    cluster: deriveClusterLabel(it.text),
    pillar: "Educate" as Pillar,
    angle: "Tutorial" as Angle,
    memberCount: 1,
    sources: [it.source],
    totalScore: it.score,
    totalComments: it.comments,
    mostRecentAt: it.createdAt,
  }));
}
