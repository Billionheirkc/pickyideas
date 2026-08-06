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

/**
 * Scores each cluster on engagement + recency + cluster size, then assigns
 * rarity by percentile: rare = top ~25% (and active in the last 30 days),
 * chase = top ~8%, capped at roughly 1-in-12 of the drop so a single pull
 * never lands more than one chase.
 */
export function scoreAndAssignRarity(clusters: ClusteredQuestion[]): ScoredCluster[] {
  const scored: ScoredCluster[] = clusters
    .map((c) => ({ ...c, compositeScore: scoreCluster(c), rarity: "common" as Rarity }))
    .sort((a, b) => b.compositeScore - a.compositeScore);

  const n = scored.length;
  if (n === 0) return scored;

  const chaseCap = Math.max(1, Math.floor(n / 12));
  const chaseCount = Math.min(chaseCap, Math.max(0, Math.round(n * 0.08)));
  const rareCount = Math.max(0, Math.round(n * 0.25));

  for (let i = 0; i < n; i++) {
    const c = scored[i];
    const activeRecently = Date.now() - c.mostRecentAt <= 30 * 86400000;
    if (i < chaseCount && c.memberCount >= 2) {
      c.rarity = "chase";
    } else if (i < chaseCount + rareCount && activeRecently) {
      c.rarity = "rare";
    } else {
      c.rarity = "common";
    }
  }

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
  return picked.map((c, i) => ({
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
    sources: c.sources.length > 0 ? c.sources : ["Search"],
    script: { hook: "", pts: [], cta: "" },
  }));
}

export { scoreCluster, formatRecency };
