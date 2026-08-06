import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Card } from "./types";

interface NicheRecord {
  lastPullAt: string; // ISO timestamp
}

interface PickyState {
  savedCards: Card[];
  openedHashes: string[];
  niches: Record<string, NicheRecord>;
  saveCard: (card: Card) => void;
  markOpened: (hash: string) => void;
  isOpened: (hash: string) => boolean;
  recordPull: (niche: string) => void;
  weeksSinceLastPull: (niche: string) => number | null;
  restockReadyNiche: () => string | null;
  exportMarkdown: () => string;
  exportCsv: () => string;
}

function questionHash(q: string): string {
  return q.trim().toLowerCase().replace(/\s+/g, " ");
}

export const usePickyStore = create<PickyState>()(
  persist(
    (set, get) => ({
      savedCards: [],
      openedHashes: [],
      niches: {},

      saveCard: (card) =>
        set((s) => ({
          savedCards: s.savedCards.some((c) => c.id === card.id)
            ? s.savedCards
            : [...s.savedCards, card],
          openedHashes: s.openedHashes.includes(questionHash(card.q))
            ? s.openedHashes
            : [...s.openedHashes, questionHash(card.q)],
        })),

      markOpened: (hash) =>
        set((s) => ({
          openedHashes: s.openedHashes.includes(hash) ? s.openedHashes : [...s.openedHashes, hash],
        })),

      isOpened: (hash) => get().openedHashes.includes(hash),

      recordPull: (niche) =>
        set((s) => ({
          niches: { ...s.niches, [niche]: { lastPullAt: new Date().toISOString() } },
        })),

      weeksSinceLastPull: (niche) => {
        const rec = get().niches[niche];
        if (!rec) return null;
        const days = (Date.now() - new Date(rec.lastPullAt).getTime()) / 86400000;
        return days / 7;
      },

      // The most-recently-pulled niche, if it's been 7+ days since — this
      // powers the "NEW DROP" banner's restock-ready state on Landing.
      restockReadyNiche: () => {
        const niches = get().niches;
        let best: { niche: string; at: number } | null = null;
        for (const [niche, rec] of Object.entries(niches)) {
          const at = new Date(rec.lastPullAt).getTime();
          if (!best || at > best.at) best = { niche, at };
        }
        if (!best) return null;
        const days = (Date.now() - best.at) / 86400000;
        return days >= 7 ? best.niche : null;
      },

      exportMarkdown: () => {
        const cards = get().savedCards;
        const lines = ["# PICKY Ideas — Saved Shelf", ""];
        for (const c of cards) {
          lines.push(`## ${c.q}`);
          lines.push(`- Rarity: ${c.rarity} | Cluster: ${c.cluster} | Angle: ${c.angle} | Pillar: ${c.pillar}`);
          lines.push(
            c.hasStats
              ? `- Engagement: ${c.eng} | Comments: ${c.com} | Asked ~${c.asked}x`
              : `- Asked ~${c.asked}x (Search suggestion — no engagement data)`
          );
          lines.push("");
          lines.push(`**Hook:** ${c.script.hook}`);
          lines.push("");
          c.script.pts.forEach((pt, i) => lines.push(`${i + 1}. ${pt}`));
          lines.push("");
          lines.push(`**CTA:** ${c.script.cta}`);
          lines.push("");
          lines.push("---");
          lines.push("");
        }
        return lines.join("\n");
      },

      exportCsv: () => {
        const cards = get().savedCards;
        const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
        const header = ["question", "rarity", "cluster", "pillar", "angle", "engagements", "comments", "asked", "hook", "cta"].join(",");
        const rows = cards.map((c) =>
          [c.q, c.rarity, c.cluster, c.pillar, c.angle, c.hasStats ? c.eng : "", c.hasStats ? c.com : "", c.asked, c.script.hook, c.script.cta]
            .map((v) => esc(String(v)))
            .join(",")
        );
        return [header, ...rows].join("\n");
      },
    }),
    { name: "picky-ideas-store" }
  )
);

export { questionHash };
