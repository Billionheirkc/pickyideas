import type { Card, Script } from "./types";

export class ApiError extends Error {}

export async function pullDrop(niche: string, excludeHashes: string[]): Promise<Card[]> {
  const res = await fetch("/api/pull", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ niche, excludeHashes }),
  });
  if (!res.ok) {
    throw new ApiError("This drop got lost in shipping. Pull again.");
  }
  const data = await res.json();
  if (!Array.isArray(data.cards) || data.cards.length === 0) {
    throw new ApiError("This drop got lost in shipping. Pull again.");
  }
  return data.cards as Card[];
}

export async function draftScript(card: Card, niche: string): Promise<Script> {
  const res = await fetch("/api/script", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: card.q, angle: card.angle, niche }),
  });
  if (!res.ok) {
    return card.script;
  }
  const data = await res.json();
  if (!data?.hook || !Array.isArray(data?.pts) || !data?.cta) {
    return card.script;
  }
  return data as Script;
}
