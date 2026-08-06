"use client";

import { useEffect, useRef, useState } from "react";
import type { Card, Phase, Rarity } from "@/lib/types";
import { R } from "@/lib/rarity-theme";

interface Particle {
  id: number;
  left: number;
  top: number;
  color: string;
  size: number;
  isCircle: boolean;
  tx: number;
  ty: number;
  rot: number;
  dur: number;
  delay: number;
}

function makeParticles(rarity: Rarity, n: number): Particle[] {
  const colors = R[rarity].particle;
  const out: Particle[] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 70 + Math.random() * 150;
    out.push({
      id: i,
      left: 0,
      top: 0,
      color: colors[i % colors.length],
      size: 6 + Math.random() * 7,
      isCircle: Math.random() > 0.5,
      tx: Math.cos(a) * d,
      ty: Math.sin(a) * d - 60,
      rot: Math.random() * 540 - 270,
      dur: 0.7 + Math.random() * 0.7,
      delay: Math.random() * 0.15,
    });
  }
  return out;
}

export default function Deck({
  deck,
  niche,
  savedCount,
  onSave,
  onDiscard,
  onBack,
  onGoShelf,
}: {
  deck: Card[];
  niche: string;
  savedCount: number;
  onSave: (card: Card) => void;
  onDiscard: (card: Card) => void;
  onBack: () => void;
  onGoShelf: (fromDone?: boolean) => void;
}) {
  const [deckIdx, setDeckIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>("sealed");
  const [teaser, setTeaser] = useState(false);
  const [particles, setParticles] = useState<Particle[] | null>(null);
  const [plusPop, setPlusPop] = useState(0);
  const [flying, setFlying] = useState(false);

  const reducedRef = useRef(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ x0: number; y0: number; lx: number; lt: number; vx: number } | null>(null);
  const lpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lpFiredRef = useRef(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const flyingRef = useRef(false);

  useEffect(() => {
    reducedRef.current = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    return () => {
      timersRef.current.forEach(clearTimeout);
    };
  }, []);

  const t = (fn: () => void, ms: number) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  const card = deck[deckIdx];
  const rarity: Rarity = card?.rarity ?? "common";
  const T = R[rarity];
  const chase = rarity === "chase";

  const openBox = () => {
    if (!card) return;
    const n = chase ? 30 : 14;
    setParticles(makeParticles(rarity, n));
    setPhase("opening");
    setTeaser(false);
    t(() => setPhase("revealed"), chase ? 1750 : 950);
    t(() => setParticles(null), chase ? 2600 : 1700);
  };

  const boxDown = () => {
    lpFiredRef.current = false;
    lpTimerRef.current = setTimeout(() => {
      lpFiredRef.current = true;
      setTeaser(true);
    }, 380);
  };
  const boxUp = () => {
    if (lpTimerRef.current) clearTimeout(lpTimerRef.current);
    if (lpFiredRef.current) {
      t(() => setTeaser(false), 700);
    } else {
      openBox();
    }
  };
  const boxCancel = () => {
    if (lpTimerRef.current) clearTimeout(lpTimerRef.current);
    setTeaser(false);
  };

  const advance = () => {
    const i = deckIdx + 1;
    if (i >= deck.length) {
      setPhase("done");
    } else {
      setDeckIdx(i);
      setPhase("sealed");
    }
  };

  const fly = (dir: 1 | -1) => {
    const el = cardRef.current;
    if (!el || flyingRef.current) return;
    flyingRef.current = true;
    setFlying(true);
    const reduced = reducedRef.current;
    el.style.transition = reduced ? "opacity .2s" : "transform .48s cubic-bezier(.3,.6,.5,1), opacity .48s";
    el.style.transform = `translate(${dir * 560}px,${dir > 0 ? -240 : 90}px) rotate(${dir * 36}deg)`;
    el.style.opacity = "0";
    if (dir > 0) {
      onSave(card);
      setPlusPop((p) => p + 1);
      t(() => setPlusPop(0), 950);
    } else {
      onDiscard(card);
    }
    t(
      () => {
        flyingRef.current = false;
        setFlying(false);
        advance();
      },
      reduced ? 200 : 460
    );
  };

  const cardDown = (e: React.PointerEvent) => {
    if (phase !== "revealed" || flyingRef.current) return;
    const el = cardRef.current;
    if (!el) return;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {}
    dragRef.current = { x0: e.clientX, y0: e.clientY, lx: e.clientX, lt: performance.now(), vx: 0 };
    el.style.transition = "none";
    el.style.cursor = "grabbing";
  };
  const cardMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    const now = performance.now();
    drag.vx = 0.6 * drag.vx + 0.4 * ((e.clientX - drag.lx) / Math.max(1, now - drag.lt));
    drag.lx = e.clientX;
    drag.lt = now;
    if (cardRef.current) {
      cardRef.current.style.transform = `translate(${dx}px,${dy * 0.35}px) rotate(${dx * 0.07}deg)`;
    }
  };
  const cardUp = () => {
    const drag = dragRef.current;
    if (!drag) return;
    const el = cardRef.current;
    dragRef.current = null;
    if (el) el.style.cursor = "grab";
    const dx = drag.lx - drag.x0;
    const vx = drag.vx;
    if (dx > 90 || vx > 0.55) fly(1);
    else if (dx < -90 || vx < -0.55) fly(-1);
    else if (el) {
      el.style.transition = reducedRef.current ? "none" : "transform .45s cubic-bezier(.2,1.8,.4,1)";
      el.style.transform = "translate(0,0) rotate(0deg)";
    }
  };

  if (phase === "done") {
    return (
      <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh", position: "relative" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px" }}>
          <button onClick={onBack} style={backBtnStyle}>‹</button>
          <div style={{ fontFamily: "var(--font-baloo)", fontWeight: 700, fontSize: 14, color: "#bbb" }}>Drop complete</div>
          <button onClick={() => onGoShelf(false)} style={shelfBtnStyle}>
            Shelf
            <span style={badgeStyle}>{savedCount}</span>
          </button>
        </div>
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, padding: "0 30px", textAlign: "center", animation: "fadeUp .5s ease both" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/box-common.png" alt="" draggable={false} style={{ width: 110, filter: "drop-shadow(0 14px 22px rgba(0,0,0,.5))" }} />
            <div style={{ fontFamily: "var(--font-baloo)", fontWeight: 800, fontSize: 32 }}>Drop complete.</div>
            <div style={{ color: "#aaa", fontSize: 15 }}>{savedCount} keepers pulled. Restock lands Monday.</div>
            <button
              onClick={() => onGoShelf(true)}
              style={{
                padding: "15px 30px",
                border: "none",
                borderRadius: 14,
                background: "#38b6ff",
                color: "#06121b",
                fontFamily: "var(--font-baloo)",
                fontWeight: 800,
                fontSize: 17,
                cursor: "pointer",
                boxShadow: "0 0 24px rgba(56,182,255,.5)",
              }}
            >
              See your shelf
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh", position: "relative" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px" }}>
        <button onClick={onBack} style={backBtnStyle}>‹</button>
        <div style={{ fontFamily: "var(--font-baloo)", fontWeight: 700, fontSize: 14, color: "#bbb" }}>
          {deck.length - deckIdx} boxes left in this drop
        </div>
        <button onClick={() => onGoShelf(false)} style={{ ...shelfBtnStyle, position: "relative" }}>
          Shelf
          <span style={badgeStyle}>{savedCount}</span>
          {plusPop > 0 && (
            <span key={plusPop} style={plusPopStyle}>+1</span>
          )}
        </button>
      </div>
      <div style={{ textAlign: "center", fontSize: 12, color: "#666", letterSpacing: 0.4 }}>Drop: {niche || "digital products for beginners"}</div>

      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden" }}>
        {chase && (phase === "opening" || phase === "revealed") && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              background: "radial-gradient(circle at 50% 55%, rgba(233,192,74,.22), transparent 65%)",
              animation: "glowPulse 2.2s ease-in-out infinite",
              zIndex: 1,
            }}
          />
        )}

        {phase === "sealed" && card && (
          <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
            {teaser && (
              <div
                style={{
                  position: "absolute",
                  top: -40,
                  left: "50%",
                  transform: "translateX(-50%)",
                  zIndex: 3,
                  whiteSpace: "nowrap",
                  background: "#0f0f0f",
                  border: "1px solid #38b6ff",
                  borderRadius: 20,
                  padding: "9px 16px",
                  fontSize: 14,
                  color: "#9fd9ff",
                  boxShadow: "0 0 18px rgba(56,182,255,.3)",
                }}
              >
                <span style={{ filter: "blur(2.5px)" }}>something about {card.cluster.toLowerCase()}…</span>
              </div>
            )}
            <div
              onPointerDown={boxDown}
              onPointerUp={boxUp}
              onPointerLeave={boxCancel}
              style={{
                width: 245,
                position: "relative",
                cursor: "pointer",
                touchAction: "manipulation",
                userSelect: "none",
                animation: teaser ? "wiggle .5s ease-in-out infinite" : "none",
                filter: "drop-shadow(0 24px 40px rgba(0,0,0,.6))" + (chase ? " drop-shadow(0 0 30px rgba(233,192,74,.45))" : ""),
              }}
            >
              <div
                style={{
                  width: "100%",
                  aspectRatio: "520/549",
                  backgroundImage: `url('${T.art}')`,
                  backgroundSize: "contain",
                  backgroundRepeat: "no-repeat",
                  backgroundPosition: "center",
                  pointerEvents: "none",
                }}
              />
            </div>
            <div style={{ fontSize: 13, color: "#666" }}>Tap to open · hold to shake</div>
          </div>
        )}

        {(phase === "opening" || phase === "revealed") && card && (
          <div style={{ position: "relative", width: 300, height: 430, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {phase === "opening" && (
              <>
                <div
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    transform: "translate(-50%,-50%)",
                    width: 230,
                    height: 120,
                    borderRadius: "50%",
                    background: T.flash,
                    animation: `flashBurst ${chase ? "1.3s" : ".7s"} ease-out both`,
                    pointerEvents: "none",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    bottom: 20,
                    left: "50%",
                    marginLeft: -105,
                    width: 210,
                    aspectRatio: "520/549",
                    backgroundImage: `url('${T.art}')`,
                    backgroundSize: "contain",
                    backgroundRepeat: "no-repeat",
                    backgroundPosition: "center",
                    animation: `boxOpen ${chase ? "1.1s" : ".55s"} ease-in both`,
                    pointerEvents: "none",
                  }}
                />
              </>
            )}

            {particles && (
              <div style={{ position: "absolute", left: "50%", top: "58%", pointerEvents: "none", zIndex: 5 }}>
                {particles.map((p) => (
                  <span
                    key={p.id}
                    style={
                      {
                        position: "absolute",
                        width: p.size,
                        height: p.size,
                        borderRadius: p.isCircle ? "50%" : 2,
                        background: p.color,
                        "--tx": `${p.tx}px`,
                        "--ty": `${p.ty}px`,
                        "--rot": `${p.rot}deg`,
                        animation: `particleFly ${p.dur}s ease-out both`,
                        animationDelay: `${p.delay}s`,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            <div
              ref={cardRef}
              onPointerDown={cardDown}
              onPointerMove={cardMove}
              onPointerUp={cardUp}
              onPointerCancel={cardUp}
              style={{
                width: 290,
                borderRadius: 22,
                background: T.cardBg,
                border: `1.5px solid ${T.cardBorder}`,
                padding: "22px 20px 18px",
                position: "relative",
                overflow: "hidden",
                touchAction: "none",
                cursor: "grab",
                boxShadow: `0 26px 50px rgba(0,0,0,.65), ${T.cardGlow}`,
                animation:
                  phase === "opening"
                    ? `cardRise ${chase ? "1.7s" : ".95s"} cubic-bezier(.3,1.3,.4,1) ${chase ? ".35s" : ".12s"} both`
                    : "none",
                userSelect: "none",
              }}
            >
              {rarity === "rare" && (
                <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      background:
                        "conic-gradient(from 210deg at 60% 30%, rgba(255,120,200,.16), rgba(120,220,255,.18), rgba(180,140,255,.16), rgba(120,255,210,.14), rgba(255,120,200,.16))",
                      animation: "holoShift 7s linear infinite",
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: "linear-gradient(105deg,transparent 35%,rgba(255,255,255,.35) 50%,transparent 65%)",
                      width: "70%",
                      animation: "shimmerSweep 1.4s ease-out .9s both",
                    }}
                  />
                </div>
              )}
              {chase && (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    pointerEvents: "none",
                    background: "linear-gradient(105deg,transparent 30%,rgba(255,240,180,.22) 50%,transparent 70%)",
                    backgroundSize: "200% 100%",
                    animation: "foilSweep 3.2s linear infinite",
                  }}
                />
              )}

              <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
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
                <span style={{ fontSize: 11, color: T.muted }}>{card.rec}</span>
              </div>
              <div
                style={{
                  position: "relative",
                  fontFamily: "var(--font-baloo)",
                  fontWeight: 700,
                  fontSize: 25,
                  lineHeight: 1.16,
                  color: T.q,
                  minHeight: 120,
                }}
              >
                {card.q}
              </div>
              <div style={{ position: "relative", display: "flex", gap: 14, margin: "16px 0 12px", fontSize: 13, color: T.stat }}>
                {card.hasStats && (
                  <>
                    <span>▲ {card.eng}</span>
                    <span>💬 {card.com}</span>
                  </>
                )}
                <span>asked ~{card.asked}×</span>
              </div>
              <div style={{ position: "relative", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    padding: "5px 11px",
                    borderRadius: 999,
                    background: "rgba(56,182,255,.16)",
                    color: "#7fd1ff",
                    border: "1px solid rgba(56,182,255,.35)",
                  }}
                >
                  {card.angle}
                </span>
                {card.sources.map((src) => (
                  <span
                    key={src}
                    style={{
                      fontSize: 12,
                      padding: "5px 11px",
                      borderRadius: 999,
                      background: "rgba(255,255,255,.07)",
                      color: T.muted,
                      border: "1px solid rgba(255,255,255,.12)",
                    }}
                  >
                    {src}
                  </span>
                ))}
              </div>
            </div>

            {chase && phase === "revealed" && (
              <div
                style={{
                  position: "absolute",
                  top: -14,
                  right: -10,
                  zIndex: 6,
                  pointerEvents: "none",
                  animation: "stampIn .7s cubic-bezier(.2,1.4,.4,1) .15s both",
                  border: "3px solid #e9c04a",
                  borderRadius: 10,
                  padding: "6px 12px",
                  background: "rgba(28,21,3,.92)",
                  fontFamily: "var(--font-baloo)",
                  fontWeight: 800,
                  fontSize: 14,
                  letterSpacing: 2,
                  color: "#f7d774",
                  boxShadow: "0 0 26px rgba(233,192,74,.5)",
                }}
              >
                CHASE PULL
              </div>
            )}
          </div>
        )}
      </div>

      <div style={{ display: "flex", justifyContent: "center", gap: 34, padding: "10px 0 30px", minHeight: 96 }}>
        {phase === "revealed" && (
          <>
            <button
              onClick={() => !flying && fly(-1)}
              style={{
                width: 62,
                height: 62,
                borderRadius: "50%",
                border: "1.5px solid #444",
                background: "#1f1f1f",
                color: "#ff5d5d",
                fontSize: 24,
                cursor: "pointer",
                transition: "transform .12s",
              }}
            >
              ✕
            </button>
            <button
              onClick={() => !flying && fly(1)}
              style={{
                width: 62,
                height: 62,
                borderRadius: "50%",
                border: "1.5px solid rgba(56,182,255,.5)",
                background: "#12212c",
                color: "#38b6ff",
                fontSize: 24,
                cursor: "pointer",
                boxShadow: "0 0 18px rgba(56,182,255,.3)",
                transition: "transform .12s",
              }}
            >
              ♥
            </button>
          </>
        )}
      </div>
    </div>
  );
}

const backBtnStyle: React.CSSProperties = {
  background: "#242424",
  border: "1px solid #333",
  color: "#ccc",
  borderRadius: 10,
  padding: "8px 12px",
  fontSize: 15,
  cursor: "pointer",
};

const shelfBtnStyle: React.CSSProperties = {
  background: "#242424",
  border: "1px solid #333",
  color: "#38b6ff",
  borderRadius: 10,
  padding: "8px 12px",
  fontSize: 14,
  cursor: "pointer",
  fontFamily: "var(--font-baloo)",
  fontWeight: 700,
};

const badgeStyle: React.CSSProperties = {
  position: "absolute",
  top: -8,
  right: -8,
  minWidth: 20,
  height: 20,
  borderRadius: 10,
  background: "#38b6ff",
  color: "#06121b",
  fontSize: 12,
  fontWeight: 700,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0 5px",
};

const plusPopStyle: React.CSSProperties = {
  position: "absolute",
  top: -4,
  right: 0,
  fontFamily: "var(--font-baloo)",
  fontWeight: 800,
  fontSize: 17,
  color: "#38b6ff",
  animation: "plusPop .9s ease-out both",
  pointerEvents: "none",
  textShadow: "0 0 10px rgba(56,182,255,.8)",
};
