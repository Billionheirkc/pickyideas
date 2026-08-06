import type { Rarity } from "./types";

export interface RarityTheme {
  art: string;
  label: string;
  seal: string;
  sealGlow: string;
  boxGlow: string;
  cardBg: string;
  cardBorder: string;
  cardGlow: string;
  badgeBg: string;
  badgeTxt: string;
  q: string;
  muted: string;
  stat: string;
  flash: string;
  particle: string[];
}

export const R: Record<Rarity, RarityTheme> = {
  common: {
    art: "/assets/box-common.png",
    label: "COMMON",
    seal: "#38b6ff",
    sealGlow: "rgba(56,182,255,.4)",
    boxGlow: "0 0 0 rgba(0,0,0,0)",
    cardBg: "linear-gradient(165deg,#242424,#1b1b1b)",
    cardBorder: "#3a3a3a",
    cardGlow: "0 0 0 rgba(0,0,0,0)",
    badgeBg: "#2e2e2e",
    badgeTxt: "#bbb",
    q: "#ffffff",
    muted: "#888",
    stat: "#a8a8a8",
    flash: "radial-gradient(closest-side,rgba(180,225,255,.9),rgba(56,182,255,.4),transparent)",
    particle: ["#38b6ff", "#9fd9ff", "#ffffff"],
  },
  rare: {
    art: "/assets/box-rare.png",
    label: "RARE ◆",
    seal: "#b18cff",
    sealGlow: "rgba(177,140,255,.45)",
    boxGlow: "0 0 0 rgba(0,0,0,0)",
    cardBg: "linear-gradient(150deg,#2a2440 0%,#1c2f42 35%,#2b1e3e 65%,#173a42 100%)",
    cardBorder: "#6e5aa8",
    cardGlow: "0 0 34px rgba(150,120,255,.28)",
    badgeBg: "linear-gradient(105deg,#b18cff,#7fd1ff,#ff9ad5)",
    badgeTxt: "#141414",
    q: "#ffffff",
    muted: "#b9a8d8",
    stat: "#cbb8e8",
    flash: "radial-gradient(closest-side,rgba(220,200,255,.95),rgba(150,120,255,.45),transparent)",
    particle: ["#b18cff", "#7fd1ff", "#ff9ad5", "#ffffff"],
  },
  chase: {
    art: "/assets/box-chase.png",
    label: "CHASE ✨",
    seal: "#e9c04a",
    sealGlow: "rgba(233,192,74,.55)",
    boxGlow: "0 0 46px rgba(233,192,74,.4)",
    cardBg: "linear-gradient(150deg,#3a2c0d 0%,#211804 45%,#43340f 100%)",
    cardBorder: "#c9971c",
    cardGlow: "0 0 44px rgba(233,192,74,.45)",
    badgeBg: "linear-gradient(105deg,#8a6410,#f7d774 40%,#fff3c4 55%,#c9971c 75%)",
    badgeTxt: "#1c1503",
    q: "#ffe9a0",
    muted: "#c9a94f",
    stat: "#e0c470",
    flash: "radial-gradient(closest-side,rgba(255,240,180,.98),rgba(233,192,74,.5),transparent)",
    particle: ["#f7d774", "#fff3c4", "#c9971c", "#e9c04a"],
  },
};

export const FILTERS = ["All", "Educate", "Entertain", "Sell", "Story", "Tutorial", "Hot Take", "Myth-Bust", "Storytime", "Listicle"];
