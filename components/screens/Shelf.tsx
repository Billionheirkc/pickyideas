"use client";

import { useEffect, useState } from "react";
import type { Card } from "@/lib/types";
import { R, FILTERS } from "@/lib/rarity-theme";

interface Slot {
  ghost: boolean;
  card?: Card;
}

export default function Shelf({
  savedCards,
  filter,
  setFilter,
  onOpenDetail,
  onBack,
  unlockedCluster,
  stampAlreadyShown,
  onStampShown,
  onExport,
}: {
  savedCards: Card[];
  filter: string;
  setFilter: (f: string) => void;
  onOpenDetail: (id: number) => void;
  onBack: () => void;
  unlockedCluster: string | null;
  stampAlreadyShown: boolean;
  onStampShown: () => void;
  onExport: (format: "md" | "csv") => void;
}) {
  const [showStamp, setShowStamp] = useState(false);

  useEffect(() => {
    if (unlockedCluster && !stampAlreadyShown) {
      const t1 = setTimeout(() => setShowStamp(true), 450);
      const t2 = setTimeout(() => {
        setShowStamp(false);
        onStampShown();
      }, 3600);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = filter === "All" ? savedCards : savedCards.filter((c) => c.pillar === filter || c.angle === filter);

  const slots: Slot[] = filtered.map((c) => ({ ghost: false, card: c }));
  const total = Math.max(12, Math.ceil(slots.length / 3) * 3);
  while (slots.length < total) slots.push({ ghost: true });
  const rows: Slot[][] = [];
  for (let i = 0; i < slots.length; i += 3) rows.push(slots.slice(i, i + 3));

  const n = savedCards.length;
  const weeks = n / 6;
  const savedLine =
    n === 0
      ? "Nothing on the shelf yet. Go pull."
      : `${n} ${n === 1 ? "pull" : "pulls"} saved` +
        (n >= 3
          ? ` — that's ${weeks >= 1 ? Math.round(weeks * 10) / 10 + (Math.round(weeks * 10) / 10 === 1 ? " week" : " weeks") : "almost a week"} of content.`
          : ". Keep pulling.");

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh", position: "relative" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px" }}>
        <button onClick={onBack} style={{ background: "#242424", border: "1px solid #333", color: "#ccc", borderRadius: 10, padding: "8px 12px", fontSize: 15, cursor: "pointer" }}>
          ‹
        </button>
        <div style={{ fontFamily: "var(--font-baloo)", fontWeight: 800, fontSize: 17, letterSpacing: 1 }}>COLLECTION SHELF</div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/assets/box-common.png" alt="" draggable={false} style={{ width: 34, display: "block", opacity: 0.9 }} />
      </div>
      <div style={{ padding: "2px 18px 12px", fontSize: 14, color: "#9fd9ff", fontWeight: 500 }}>{savedLine}</div>

      <div style={{ display: "flex", gap: 8, overflowX: "auto", padding: "0 16px 14px" }}>
        {FILTERS.map((f) => {
          const active = f === filter;
          return (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{
                flex: "0 0 auto",
                padding: "8px 14px",
                borderRadius: 999,
                border: `1px solid ${active ? "#38b6ff" : "#333"}`,
                background: active ? "#38b6ff" : "#222",
                color: active ? "#06121b" : "#aaa",
                fontSize: 13,
                fontWeight: 500,
                cursor: "pointer",
                fontFamily: "var(--font-space-grotesk)",
              }}
            >
              {f}
            </button>
          );
        })}
      </div>

      {savedCards.length > 0 && (
        <div style={{ display: "flex", gap: 8, padding: "0 18px 10px" }}>
          <button onClick={() => onExport("md")} style={exportBtnStyle}>
            Export .md
          </button>
          <button onClick={() => onExport("csv")} style={exportBtnStyle}>
            Export .csv
          </button>
        </div>
      )}

      <div style={{ flex: 1, overflowY: "auto", padding: "6px 18px 30px" }}>
        {rows.map((row, ri) => (
          <div key={ri} style={{ marginBottom: 6 }}>
            <div style={{ display: "flex", gap: 12, alignItems: "flex-end", padding: "0 4px" }}>
              {row.map((slot, si) =>
                slot.ghost ? (
                  <div
                    key={`ghost-${ri}-${si}`}
                    style={{
                      flex: 1,
                      aspectRatio: "1/1.06",
                      borderRadius: 12,
                      border: "1.5px dashed #333",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#3a3a3a",
                      fontFamily: "var(--font-baloo)",
                      fontWeight: 800,
                      fontSize: 22,
                      opacity: 0.7,
                    }}
                  >
                    ?
                  </div>
                ) : (
                  <div
                    key={`card-${slot.card!.id}`}
                    onClick={() => onOpenDetail(slot.card!.id)}
                    style={{ flex: 1, position: "relative", cursor: "pointer", transition: "transform .15s" }}
                  >
                    <div
                      style={{
                        width: "100%",
                        aspectRatio: "520/549",
                        backgroundImage: `url('${R[slot.card!.rarity].art}')`,
                        backgroundSize: "contain",
                        backgroundRepeat: "no-repeat",
                        backgroundPosition: "center",
                        filter: "drop-shadow(0 10px 14px rgba(0,0,0,.5))",
                      }}
                    />
                    <div
                      style={{
                        position: "absolute",
                        left: "4%",
                        right: "4%",
                        bottom: "3%",
                        background: "rgba(12,12,12,.85)",
                        borderRadius: 7,
                        padding: "5px 6px",
                        fontSize: 9.5,
                        lineHeight: 1.25,
                        color: "#ddd",
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                      }}
                    >
                      {slot.card!.q}
                    </div>
                    <div style={{ position: "absolute", top: "2%", right: "5%", fontSize: 12, fontWeight: 700, color: R[slot.card!.rarity].seal }}>
                      {slot.card!.rarity === "chase" ? "✨" : slot.card!.rarity === "rare" ? "◆" : ""}
                    </div>
                  </div>
                )
              )}
            </div>
            <div style={{ height: 8, marginTop: 8, borderRadius: 3, background: "linear-gradient(180deg,#2e2e2e,#181818)", boxShadow: "0 6px 10px rgba(0,0,0,.55)" }} />
          </div>
        ))}
      </div>

      {showStamp && (
        <div style={{ position: "absolute", inset: 0, background: "rgba(10,10,10,.72)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 20 }}>
          <div
            style={{
              animation: "stampIn .8s cubic-bezier(.2,1.4,.4,1) both",
              textAlign: "center",
              border: "4px solid #e9c04a",
              borderRadius: 18,
              padding: "26px 34px",
              background: "linear-gradient(135deg,#241c07,#161104)",
              boxShadow: "0 0 60px rgba(233,192,74,.35)",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-baloo)",
                fontWeight: 800,
                fontSize: 30,
                letterSpacing: 2,
                background:
                  "linear-gradient(105deg,#8a6410,#f7d774 30%,#fff3c4 48%,#c9971c 64%,#8a6410 100%)",
                backgroundSize: "200% 100%",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
                animation: "foilSweep 3s linear infinite",
              }}
            >
              SERIES UNLOCKED
            </div>
            <div style={{ marginTop: 6, fontSize: 14, color: "#e9c04a", letterSpacing: 1 }}>
              {unlockedCluster?.toUpperCase()} · 5 OF 5 PULLED
            </div>
            <div style={{ marginTop: 10, fontSize: 13, color: "#bbb" }}>That&apos;s a full content series. Post one a day.</div>
          </div>
        </div>
      )}
    </div>
  );
}

const exportBtnStyle: React.CSSProperties = {
  fontSize: 12,
  padding: "6px 12px",
  borderRadius: 999,
  background: "rgba(56,182,255,.1)",
  border: "1px solid rgba(56,182,255,.3)",
  color: "#7fd1ff",
  cursor: "pointer",
  fontFamily: "var(--font-space-grotesk)",
};
