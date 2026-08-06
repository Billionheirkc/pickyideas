export type Rarity = "common" | "rare" | "chase";
export type Pillar = "Educate" | "Entertain" | "Sell" | "Story";
export type Angle = "Tutorial" | "Hot Take" | "Myth-Bust" | "Storytime" | "Listicle";

export interface Script {
  hook: string;
  pts: string[];
  cta: string;
}

export interface Card {
  id: number;
  q: string;
  rarity: Rarity;
  cluster: string;
  pillar: Pillar;
  angle: Angle;
  eng: number;
  com: number;
  rec: string;
  asked: number;
  sources: string[];
  script: Script;
}

export type Screen = "landing" | "drop" | "deck" | "shelf" | "detail";
export type Phase = "sealed" | "opening" | "revealed" | "done";
