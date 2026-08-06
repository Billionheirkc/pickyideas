"use client";

import { useEffect, useState } from "react";
import { PLACEHOLDERS } from "@/lib/mock-data";

const PREVIEW_BOXES = [
  { art: "/assets/box-common.png", delay: "0s" },
  { art: "/assets/box-rare.png", delay: ".5s" },
  { art: "/assets/box-chase.png", delay: "1s" },
  { art: "/assets/box-common.png", delay: "1.5s" },
];

export default function Landing({
  onOpenDrop,
  error,
  restockNiche,
}: {
  onOpenDrop: (niche: string) => void;
  error?: string | null;
  restockNiche?: string | null;
}) {
  const [niche, setNiche] = useState("");
  const [phIdx, setPhIdx] = useState(0);
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setPhIdx((i) => (i + 1) % PLACEHOLDERS.length), 2000);
    return () => clearInterval(id);
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh", animation: "fadeUp .5s ease both" }}>
      <div
        onClick={restockNiche ? () => onOpenDrop(restockNiche) : undefined}
        style={{
          margin: "14px 16px 0",
          padding: "10px 14px",
          border: "2px dashed #38b6ff",
          borderRadius: 10,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "rgba(56,182,255,.07)",
          cursor: restockNiche ? "pointer" : "default",
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-baloo)",
            fontWeight: 800,
            fontSize: 13,
            letterSpacing: 2,
            color: "#38b6ff",
            transform: "rotate(-1.5deg)",
          }}
        >
          {restockNiche ? "★ RESTOCK READY" : "★ NEW DROP"}
        </span>
        <span style={{ fontSize: 11, color: "#9fd9ff", letterSpacing: 0.4 }}>
          {restockNiche ? `Tap to re-pull "${restockNiche}"` : "12 fresh boxes every Monday"}
        </span>
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 24px", gap: 18 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/logo.png"
            alt="Picky Ideas"
            draggable={false}
            style={{ width: 250, display: "block", filter: "drop-shadow(0 0 32px rgba(56,182,255,.45))" }}
          />
          <div style={{ marginTop: 14, fontSize: 16, color: "#c9c9c9" }}>Be picky about what you post.</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label style={{ fontFamily: "var(--font-baloo)", fontWeight: 700, fontSize: 15, color: "#fff" }}>What&apos;s your niche?</label>
          <input
            value={niche}
            onChange={(e) => setNiche(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={`e.g. ${PLACEHOLDERS[phIdx]}`}
            style={{
              width: "100%",
              padding: "16px 18px",
              borderRadius: 14,
              border: focused ? "1.5px solid #38b6ff" : "1.5px solid #333",
              boxShadow: focused ? "0 0 0 3px rgba(56,182,255,.2)" : "none",
              background: "#111",
              color: "#fff",
              fontSize: 16,
              fontFamily: "var(--font-space-grotesk)",
            }}
          />
          <button
            onClick={() => onOpenDrop(niche)}
            onPointerDown={() => setPressed(true)}
            onPointerUp={() => setPressed(false)}
            onPointerLeave={() => setPressed(false)}
            style={{
              padding: 17,
              border: "none",
              borderRadius: 14,
              background: "#38b6ff",
              color: "#06121b",
              fontFamily: "var(--font-baloo)",
              fontWeight: 800,
              fontSize: 19,
              letterSpacing: 0.5,
              cursor: "pointer",
              transition: "transform .12s ease, box-shadow .12s ease",
              transform: pressed ? "translateY(3px) scale(.98)" : "none",
              boxShadow: pressed
                ? "0 0 14px rgba(56,182,255,.4), 0 1px 0 #1a76ad"
                : "0 0 28px rgba(56,182,255,.5), 0 4px 0 #1a76ad",
            }}
          >
            Open the Drop
          </button>
          {error && (
            <div style={{ textAlign: "center", fontSize: 13, color: "#ff5d5d", marginTop: -4 }}>{error}</div>
          )}
        </div>
      </div>

      <div style={{ padding: "0 24px 26px" }}>
        <div style={{ fontSize: 11, letterSpacing: 2, color: "#777", marginBottom: 10, textTransform: "uppercase" }}>
          This week&apos;s shelf
        </div>
        <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
          {PREVIEW_BOXES.map((b, i) => (
            <div key={i} style={{ width: 76, position: "relative" }}>
              <div
                style={{
                  width: "100%",
                  aspectRatio: "520/549",
                  backgroundImage: `url('${b.art}')`,
                  backgroundSize: "contain",
                  backgroundRepeat: "no-repeat",
                  backgroundPosition: "center",
                  filter: "drop-shadow(0 8px 12px rgba(0,0,0,.5))",
                }}
              />
              <div style={{ position: "absolute", inset: "8% 5%", overflow: "hidden", borderRadius: 8, pointerEvents: "none" }}>
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "linear-gradient(105deg,transparent 30%,rgba(255,255,255,.3) 50%,transparent 70%)",
                    width: "60%",
                    animation: "shimmerSweep 2.8s ease-in-out infinite",
                    animationDelay: b.delay,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
        <div
          style={{
            height: 9,
            marginTop: -2,
            borderRadius: 3,
            background: "linear-gradient(180deg,#2e2e2e,#191919)",
            boxShadow: "0 6px 10px rgba(0,0,0,.6)",
          }}
        />
      </div>
    </div>
  );
}
