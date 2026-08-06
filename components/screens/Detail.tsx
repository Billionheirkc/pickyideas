"use client";

import { useState } from "react";
import type { Card, Script } from "@/lib/types";
import { R } from "@/lib/rarity-theme";

export default function Detail({
  card,
  onBack,
  onDraftScript,
}: {
  card: Card;
  onBack: () => void;
  onDraftScript: (card: Card) => Promise<Script>;
}) {
  const [showScript, setShowScript] = useState(false);
  const [script, setScript] = useState<Script>(card.script);
  const [drafting, setDrafting] = useState(false);
  const T = R[card.rarity];

  const handleDraft = async () => {
    setDrafting(true);
    try {
      const s = await onDraftScript(card);
      setScript(s);
    } finally {
      setDrafting(false);
      setShowScript(true);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh", animation: "fadeUp .4s ease both" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px" }}>
        <button onClick={onBack} style={{ background: "#242424", border: "1px solid #333", color: "#ccc", borderRadius: 10, padding: "8px 12px", fontSize: 15, cursor: "pointer" }}>
          ‹
        </button>
        <div style={{ fontFamily: "var(--font-baloo)", fontWeight: 700, fontSize: 15, color: "#bbb" }}>Saved pull</div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "6px 20px 34px", display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ borderRadius: 22, background: T.cardBg, border: `1.5px solid ${T.cardBorder}`, padding: "22px 20px", position: "relative", overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <span
              style={{
                fontFamily: "var(--font-baloo)",
                fontWeight: 800,
                fontSize: 12,
                letterSpacing: 2,
                padding: "5px 12px",
                borderRadius: 999,
                background: T.badgeBg,
                color: T.badgeTxt,
              }}
            >
              {T.label}
            </span>
            <span style={{ fontSize: 11, color: "#888" }}>{card.rec}</span>
          </div>
          <div style={{ fontFamily: "var(--font-baloo)", fontWeight: 700, fontSize: 24, lineHeight: 1.18, color: T.q }}>{card.q}</div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {card.hasStats && (
            <>
              <StatTile value={String(card.eng)} label="engagements" />
              <StatTile value={String(card.com)} label="comments" />
            </>
          )}
          <StatTile value={`~${card.asked}×`} label="asked this month" />
          <div style={{ background: "#202020", border: "1px solid #2e2e2e", borderRadius: 14, padding: 14 }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: "#fff", marginTop: 3 }}>{card.angle}</div>
            <div style={{ fontSize: 12, color: "#888" }}>best angle</div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {card.sources.map((src) => (
            <a
              key={src}
              href="#"
              onClick={(e) => e.preventDefault()}
              style={{ fontSize: 13, padding: "7px 14px", borderRadius: 999, background: "rgba(56,182,255,.1)", border: "1px solid rgba(56,182,255,.3)" }}
            >
              {src} ↗
            </a>
          ))}
        </div>

        {!showScript && (
          <button
            onClick={handleDraft}
            disabled={drafting}
            style={{
              padding: 16,
              border: "none",
              borderRadius: 14,
              background: "#38b6ff",
              color: "#06121b",
              fontFamily: "var(--font-baloo)",
              fontWeight: 800,
              fontSize: 17,
              cursor: drafting ? "default" : "pointer",
              boxShadow: "0 0 22px rgba(56,182,255,.45)",
              opacity: drafting ? 0.7 : 1,
            }}
          >
            {drafting ? "Drafting…" : "Draft the Script"}
          </button>
        )}

        {showScript && (
          <div
            style={{
              borderRadius: 18,
              border: "1px solid rgba(56,182,255,.35)",
              background: "#12212c",
              padding: 20,
              display: "flex",
              flexDirection: "column",
              gap: 14,
              animation: "fadeUp .4s ease both",
            }}
          >
            <div style={{ fontSize: 11, letterSpacing: 2, color: "#7fd1ff", fontWeight: 700 }}>YOUR SCRIPT</div>
            <div style={{ fontFamily: "var(--font-baloo)", fontWeight: 700, fontSize: 18, lineHeight: 1.3, color: "#fff" }}>&quot;{script.hook}&quot;</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              {script.pts.map((pt, i) => (
                <div key={i} style={{ display: "flex", gap: 10, fontSize: 14, color: "#cfe8f7", lineHeight: 1.4 }}>
                  <span style={{ color: "#38b6ff", fontWeight: 700 }}>{i + 1}.</span>
                  <span>{pt}</span>
                </div>
              ))}
            </div>
            <div style={{ borderTop: "1px solid rgba(56,182,255,.2)", paddingTop: 12, fontSize: 14, color: "#9fd9ff", fontStyle: "italic" }}>
              CTA: &quot;{script.cta}&quot;
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <div style={{ background: "#202020", border: "1px solid #2e2e2e", borderRadius: 14, padding: 14 }}>
      <div style={{ fontSize: 22, fontWeight: 700, color: "#38b6ff" }}>{value}</div>
      <div style={{ fontSize: 12, color: "#888" }}>{label}</div>
    </div>
  );
}
