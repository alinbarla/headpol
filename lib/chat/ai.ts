import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import type { ChatLine } from "@/lib/chat/core";
import { RULES, TOOLS, toTurns, turnNote, type TurnFacts } from "@/lib/chat/prompt";

/** Same model and settings as the digitaltlyft chat: Opus 5.5 at effort low. */
export const MODEL = "claude-opus-5-5";
/** Ceiling of one reply, thinking included. A receptionist answer is ~300 tokens. */
export const MAX_TOKENS = 2000;

// USD per million tokens (Opus 5.5): input 4, output 20, cache write 1.25x, cache read 0.20.
const PRICE = { input: 4, output: 20, cacheWrite: 5, cacheRead: 0.2 };

export type ToolCall = { name: string; input: Record<string, unknown> };

export type AiReply = {
  text: string;
  stop: string | null;
  tools: ToolCall[];
  usd: number;
};

let client: Anthropic | null = null;
function anthropic(): Anthropic {
  client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 60_000, maxRetries: 1 });
  return client;
}

function systemBlocks(knowledgeText: string): Anthropic.Beta.BetaTextBlockParam[] {
  return [
    { type: "text", text: RULES },
    { type: "text", text: `Faktaunderlag:\n\n${knowledgeText}`, cache_control: { type: "ephemeral" } },
  ];
}

function buildMessages(lines: ChatLine[], facts: TurnFacts): Anthropic.Beta.BetaMessageParam[] {
  const turns = toTurns(lines);
  // Mid-conversation system message: the operator channel, after the last
  // user turn, so the cached prefix (tools + system + history) stays intact.
  const note = { role: "system", content: turnNote(facts) } as unknown as Anthropic.Beta.BetaMessageParam;
  return [...turns, note];
}

/** Upper bound of one reply's cost, reserved before the call. */
export function estimateUsd(knowledgeText: string, lines: ChatLine[], facts: TurnFacts): number {
  const chars =
    RULES.length + knowledgeText.length + JSON.stringify(TOOLS).length + JSON.stringify(buildMessages(lines, facts)).length;
  const inputTokens = Math.ceil(chars / 3) + 500;
  return (inputTokens * PRICE.cacheWrite + MAX_TOKENS * PRICE.output) / 1_000_000;
}

function costOf(usage: Anthropic.Beta.BetaUsage): number {
  const input = usage.input_tokens ?? 0;
  const output = usage.output_tokens ?? 0;
  const write = usage.cache_creation_input_tokens ?? 0;
  const read = usage.cache_read_input_tokens ?? 0;
  return (input * PRICE.input + output * PRICE.output + write * PRICE.cacheWrite + read * PRICE.cacheRead) / 1_000_000;
}

export async function runAi(knowledgeText: string, lines: ChatLine[], facts: TurnFacts): Promise<AiReply> {
  const messages = buildMessages(lines, facts);
  if (messages.length < 2) throw new Error("nothing to answer");
  const msg = await anthropic().beta.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    system: systemBlocks(knowledgeText),
    tools: TOOLS,
    messages,
  } as Anthropic.Beta.MessageCreateParamsNonStreaming);

  const stop = msg.stop_reason ?? null;
  // Only what comes after the last fallback block is the answer.
  let start = 0;
  msg.content.forEach((block, index) => {
    if ((block as { type: string }).type === "fallback") start = index + 1;
  });
  const content = msg.content.slice(start);
  const usable = stop !== "refusal" && stop !== "max_tokens";
  const text =
    stop === "refusal"
      ? ""
      : content
          .map((block) => (block.type === "text" ? block.text : ""))
          .join("")
          .trim();
  const tools: ToolCall[] = usable
    ? content.flatMap((block) =>
        block.type === "tool_use" && block.input && typeof block.input === "object"
          ? [{ name: block.name, input: block.input as Record<string, unknown> }]
          : []
      )
    : [];
  return { text, stop, tools, usd: costOf(msg.usage) };
}
