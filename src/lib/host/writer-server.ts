/**
 * The model behind the host's judgement duties.
 *
 * Optional, like the database: with no key configured this returns null and
 * every duty speaks its written line. The key is the only switch. It is read
 * from `ANTHROPIC_API_KEY` and passed in explicitly, so a developer's own
 * signed-in tools never turn paid calls on by accident.
 *
 * What it costs is bounded by the clock, not by the players: each judgement
 * duty is spoken once per beat and the beat is claimed before it is spoken.
 * See the host README for the per-season figure.
 *
 * Server only.
 */
import Anthropic from "@anthropic-ai/sdk";
import type { LineWriter } from "@/modules/host";

/** Settable with `HOST_MODEL`, so a cheaper model is a config change, not a build. */
export const DEFAULT_HOST_MODEL = "claude-opus-5-5";

/** A line is a sentence or three; this is room for the model to think first. */
const MAX_TOKENS = 4000;

/**
 * The tick runs every minute and speaks every season in turn. One slow answer
 * must not hold the island's clock, so give up quickly and say the written line.
 */
const TIMEOUT_MS = 30_000;

export function hostModel(): string {
  return process.env.HOST_MODEL?.trim() || DEFAULT_HOST_MODEL;
}

export function getLineWriter(): LineWriter | null {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return null;

  const client = new Anthropic({ apiKey, timeout: TIMEOUT_MS, maxRetries: 1 });
  const model = hostModel();
  // The smallest model has no server-side fallback on a refusal; the written line covers it.
  const fallbacks = model.includes("haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };

  return async (prompt) => {
    try {
      const response = await client.beta.messages.create({
        model,
        max_tokens: MAX_TOKENS,
        // A line in a voice, not a proof: little thinking is plenty.
        output_config: { effort: "low" },
        system: prompt.system,
        messages: [{ role: "user", content: prompt.user }],
        ...fallbacks,
      });
      // A refusal, or a line cut off at the cap, is not a line.
      if (response.stop_reason !== "end_turn") return null;
      const text = response.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
        .map((b) => b.text)
        .join(" ");
      return text || null;
    } catch (error) {
      // Never the prompt or the facts in a log: they can carry player names.
      if (error instanceof Anthropic.RateLimitError) console.warn("Host line: rate limited");
      else if (error instanceof Anthropic.APIError) console.warn(`Host line: model error ${error.status ?? ""}`);
      else console.warn("Host line: model unreachable");
      return null;
    }
  };
}
