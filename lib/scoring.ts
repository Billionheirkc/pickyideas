import type { ClusteredQuestion } from "./cluster";
import type { Card, Rarity } from "./types";

interface ScoredCluster extends ClusteredQuestion {
  compositeScore: number;
  rarity: Rarity;
}

function recencyBoost(mostRecentAt: number): number {
  const ageDays = (Date.now() - mostRecentAt) / 86400000;
  if (ageDays <= 1) return 1;
  if (ageDays <= 7) return 0.75;
  if (ageDays <= 30) return 0.4;
  return 0.15;
}

function formatRecency(mostRecentAt: number): string {
  const ageMs = Date.now() - mostRecentAt;
  const hours = ageMs / 3600000;
  if (hours < 20) return hours < 2 ? "asked 1 hour ago" : `asked ${Math.round(hours)} hours ago`;
  const days = Math.round(ageMs / 86400000);
  if (days <= 1) return "asked yesterday";
  if (days < 7) return `asked ${days} days ago`;
  if (days < 14) return "asked 1 week ago";
  const weeks = Math.round(days / 7);
  if (weeks < 5) return `asked ${weeks} weeks ago`;
  return "asked over a month ago";
}

function scoreCluster(c: ClusteredQuestion): number {
  const engagement = c.totalScore + c.totalComments * 1.5;
  const engagementNorm = Math.log10(engagement + 1);
  const clusterSizeNorm = Math.log2(c.memberCount + 1);
  return engagementNorm * 2 + recencyBoost(c.mostRecentAt) * 3 + clusterSizeNorm;
}

// Absolute floors a cluster must clear before it's even eligible to be
// ranked for rare/chase. Percentile-only ranking (the old approach) breaks
// down when the whole pool is weak — e.g. a Reddit-fetch failure leaving
// only Google autocomplete suggestions, which always carry 0 score/0
// comments — because "top 25% of a field that's uniformly zero" still
// promotes something. These floors mean a 0-engagement, asked-once cluster
// can never be anything but common, no matter how it ranks.
const MIN_RARE_ENGAGEMENT = 15; // totalScore + totalComments*1.5
const MIN_CHASE_ENGAGEMENT = 100;
const MIN_CHASE_MEMBERS = 3; // chase requires real demonstrated repeat demand

function rawEngagement(c: ClusteredQuestion): number {
  return c.totalScore + c.totalComments * 1.5;
}

function isActiveRecently(c: ClusteredQuestion): boolean {
  return Date.now() - c.mostRecentAt <= 30 * 86400000;
}

/**
 * Scores each cluster on engagement + recency + cluster size, then assigns
 * rarity: a cluster must first clear an absolute engagement floor (see
 * MIN_RARE_ENGAGEMENT / MIN_CHASE_ENGAGEMENT above) to even be eligible;
 * only among clusters that clear it do we take the top ~25% (rare) / top
 * ~8% capped at roughly 1-in-12 of the drop (chase). Everything else,
 * including every cluster that didn't clear a floor, stays common.
 */
export function scoreAndAssignRarity(clusters: ClusteredQuestion[]): ScoredCluster[] {
  const scored: ScoredCluster[] = clusters.map((c) => ({ ...c, compositeScore: scoreCluster(c), rarity: "common" as Rarity }));
  const n = scored.length;
  if (n === 0) return scored;

  const chaseEligible = scored
    .filter((c) => rawEngagement(c) >= MIN_CHASE_ENGAGEMENT && c.memberCount >= MIN_CHASE_MEMBERS && isActiveRecently(c))
    .sort((a, b) => b.compositeScore - a.compositeScore);
  const chaseCap = Math.max(1, Math.floor(n / 12));
  const chaseCount = Math.min(chaseCap, Math.round(n * 0.08), chaseEligible.length);
  for (const c of chaseEligible.slice(0, chaseCount)) c.rarity = "chase";

  const rareEligible = scored
    .filter((c) => c.rarity !== "chase" && rawEngagement(c) >= MIN_RARE_ENGAGEMENT && isActiveRecently(c))
    .sort((a, b) => b.compositeScore - a.compositeScore);
  const rareCount = Math.min(Math.round(n * 0.25), rareEligible.length);
  for (const c of rareEligible.slice(0, rareCount)) c.rarity = "rare";

  console.log(
    `[scoring] ${n} clusters -> ${chaseCount} chase, ${rareCount} rare, ${n - chaseCount - rareCount} common ` +
      `(chase-eligible=${chaseEligible.length}, rare-eligible=${rareEligible.length})`
  );

  return scored;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function toCards(scored: ScoredCluster[], niche: string, idOffset: number, count: number): Card[] {
  const picked = shuffle(scored).slice(0, count);
  return picked.map((c, i) => {
    const sources = c.sources.length > 0 ? c.sources : ["Search"];
    // Google autocomplete has no real score/comments — never present those
    // as if they were measured engagement.
    const hasStats = !(sources.length === 1 && sources[0] === "Search");
    return {
      id: idOffset + i,
      q: c.question,
      rarity: c.rarity,
      cluster: c.cluster,
      pillar: c.pillar,
      angle: c.angle,
      eng: Math.round(c.totalScore),
      com: Math.round(c.totalComments),
      rec: formatRecency(c.mostRecentAt),
      asked: c.memberCount,
      sources,
      script: { hook: "", pts: [], cta: "" },
      hasStats,
    };
  });
}

export { scoreCluster, formatRecency };
