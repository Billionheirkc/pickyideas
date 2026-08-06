"use client";

import { useState } from "react";
import type { Card, Screen } from "@/lib/types";
import { usePickyStore, questionHash } from "@/lib/store";
import { pullDrop, draftScript, ApiError } from "@/lib/api-client";
import Landing from "./screens/Landing";
import Drop from "./screens/Drop";
import Deck from "./screens/Deck";
import Shelf from "./screens/Shelf";
import Detail from "./screens/Detail";

const DROP_MIN_MS = 2500;

function unlockedCluster(cards: Card[]): string | null {
  const counts: Record<string, number> = {};
  for (const c of cards) counts[c.cluster] = (counts[c.cluster] || 0) + 1;
  for (const [cluster, n] of Object.entries(counts)) if (n >= 5) return cluster;
  return null;
}

export default function PickyApp() {
  const [screen, setScreen] = useState<Screen>("landing");
  const [niche, setNiche] = useState("");
  const [deck, setDeck] = useState<Card[]>([]);
  const [dropDone, setDropDone] = useState(false);
  const [pullError, setPullError] = useState<string | null>(null);
  const [filter, setFilter] = useState("All");
  const [detailId, setDetailId] = useState<number | null>(null);
  const [stampShown, setStampShown] = useState(false);

  const savedCards = usePickyStore((s) => s.savedCards);
  const openedHashes = usePickyStore((s) => s.openedHashes);
  const saveCard = usePickyStore((s) => s.saveCard);
  const markOpened = usePickyStore((s) => s.markOpened);
  const recordPull = usePickyStore((s) => s.recordPull);
  const exportMarkdown = usePickyStore((s) => s.exportMarkdown);
  const exportCsv = usePickyStore((s) => s.exportCsv);
  const restockNiche = usePickyStore((s) => s.restockReadyNiche());

  const openDrop = async (nicheInput: string) => {
    const trimmed = nicheInput.trim() || "digital products for beginners";
    setNiche(trimmed);
    setScreen("drop");
    setDropDone(false);
    setPullError(null);

    const started = Date.now();
    try {
      const cards = await pullDrop(trimmed, openedHashes);
      const elapsed = Date.now() - started;
      if (elapsed < DROP_MIN_MS) {
        await new Promise((r) => setTimeout(r, DROP_MIN_MS - elapsed));
      }
      cards.forEach((c) => markOpened(questionHash(c.q)));
      recordPull(trimmed);
      setDeck(cards);
      setScreen("deck");
    } catch (e) {
      const elapsed = Date.now() - started;
      if (elapsed < 900) {
        await new Promise((r) => setTimeout(r, 900 - elapsed));
      }
      setPullError(e instanceof ApiError ? e.message : "This drop got lost in shipping. Pull again.");
      setScreen("landing");
    }
  };

  const goLanding = () => setScreen("landing");
  const goShelf = () => setScreen("shelf");
  const shelfBack = () => setScreen(dropDone ? "landing" : "deck");
  const backToShelf = () => {
    setDetailId(null);
    setScreen("shelf");
  };

  const handleExport = (format: "md" | "csv") => {
    const content = format === "md" ? exportMarkdown() : exportCsv();
    const blob = new Blob([content], { type: format === "md" ? "text/markdown" : "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `picky-ideas-shelf.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const detailCard = detailId != null ? savedCards.find((c) => c.id === detailId) ?? deck.find((c) => c.id === detailId) : null;

  return (
    <div style={{ minHeight: "100dvh", background: "#0e0e0e", display: "flex", justifyContent: "center", fontFamily: "var(--font-space-grotesk)", color: "#fff" }}>
      <div style={{ width: "100%", maxWidth: 430, minHeight: "100dvh", background: "#1a1a1a", position: "relative", overflow: "hidden", display: "flex", flexDirection: "column" }}>
        {screen === "landing" && <Landing onOpenDrop={openDrop} error={pullError} restockNiche={restockNiche} />}
        {screen === "drop" && <Drop />}
        {screen === "deck" && (
          <Deck
            deck={deck}
            niche={niche}
            savedCount={savedCards.length}
            onSave={(card) => saveCard(card)}
            onDiscard={(card) => markOpened(questionHash(card.q))}
            onBack={goLanding}
            onGoShelf={(fromDone) => {
              if (fromDone) setDropDone(true);
              goShelf();
            }}
          />
        )}
        {screen === "shelf" && (
          <Shelf
            savedCards={savedCards}
            filter={filter}
            setFilter={setFilter}
            onOpenDetail={(id) => {
              setDetailId(id);
              setScreen("detail");
            }}
            onBack={shelfBack}
            unlockedCluster={unlockedCluster(savedCards)}
            stampAlreadyShown={stampShown}
            onStampShown={() => setStampShown(true)}
            onExport={handleExport}
          />
        )}
        {screen === "detail" && detailCard && (
          <Detail card={detailCard} onBack={backToShelf} onDraftScript={(card) => draftScript(card, niche)} />
        )}
      </div>
    </div>
  );
}
