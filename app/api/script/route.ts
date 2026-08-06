import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import type { Script } from "@/lib/types";

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return JSON.parse(fenced ? fenced[1] : trimmed);
}

function fallbackScript(question: string): Script {
  return {
    hook: question,
    pts: ["Open with why this matters right now", "Give the one concrete answer, no hedging", "Back it with a specific example"],
    cta: "Tell me what you'd add in the comments.",
  };
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const question = typeof body?.question === "string" ? body.question : "";
  const angle = typeof body?.angle === "string" ? body.angle : "Tutorial";
  const niche = typeof body?.niche === "string" ? body.niche : "";

  if (!question) {
    return NextResponse.json({ error: "question is required" }, { status: 400 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(fallbackScript(question));
  }

  const prompt = `Write a short-form video script for a creator in the niche "${niche}", answering this content-idea question: "${question}"

Angle: ${angle}.
Voice: direct, warm, punchy. Short sentences. No filler, no corporate hedging, no "in today's video".

Return ONLY raw JSON (no markdown fences, no commentary) matching this exact shape:
{"hook":"one punchy opening line, said straight to camera","pts":["talking point 1","talking point 2","talking point 3"],"cta":"a short spoken call to action"}`;

  try {
    const anthropic = new Anthropic({ apiKey });
    const response = await anthropic.messages.create(
      {
        model: "claude-sonnet-4-6",
        max_tokens: 1024,
        messages: [{ role: "user", content: prompt }],
      },
      { timeout: 15_000 }
    );
    const textBlock = response.content.find((b) => b.type === "text");
    if (!textBlock || textBlock.type !== "text") return NextResponse.json(fallbackScript(question));

    const parsed = extractJson(textBlock.text) as Partial<Script>;
    if (!parsed?.hook || !Array.isArray(parsed?.pts) || parsed.pts.length === 0 || !parsed?.cta) {
      return NextResponse.json(fallbackScript(question));
    }
    return NextResponse.json({ hook: parsed.hook, pts: parsed.pts.slice(0, 4), cta: parsed.cta } satisfies Script);
  } catch {
    return NextResponse.json(fallbackScript(question));
  }
}
