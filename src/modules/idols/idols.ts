/**
 * The rules of the hidden immunity idol. Les's call, 23 December 2026: the winning
 * tribe's best in the quick-fire gets a secret puzzle. Beat it and they have an idol.
 * Don't, and they haven't. Nobody in their tribe is told which.
 *
 * Pure. The caller passes the time in.
 */
import type { IdolChance, IdolStage } from "./types";

/** How long the puzzle runs once it is opened. */
export const IDOL_PUZZLE_MS = 5 * 60_000;

/** A guess sent on the buzzer still has to travel. */
const GRACE_MS = 3_000;

export function openPuzzle(args: { period: number; playerId: string; seed: string; nowMs: number }): IdolChance {
  return {
    period: args.period,
    playerId: args.playerId,
    seed: args.seed,
    startedAt: new Date(args.nowMs).toISOString(),
    endsAt: new Date(args.nowMs + IDOL_PUZZLE_MS).toISOString(),
  };
}

/** Where one chance is up to. Running out of time is a miss, whether or not anybody wrote it down. */
export function chanceStage(chance: IdolChance, nowMs: number): Exclude<IdolStage, "nothing" | "ready"> {
  if (chance.result) return chance.result;
  return nowMs > Date.parse(chance.endsAt) + GRACE_MS ? "missed" : "playing";
}

/** One guess. Wrong ones cost nothing but the time. */
export function takeGuess(chance: IdolChance, right: boolean, nowMs: number): IdolChance {
  const stage = chanceStage(chance, nowMs);
  if (stage === "missed") return { ...chance, result: "missed" };
  return stage === "playing" && right ? { ...chance, result: "found" } : chance;
}

/** The idols a player has and hasn't used, oldest first. */
export function idolsHeld(chances: IdolChance[], playerId: string): IdolChance[] {
  return chances
    .filter((c) => c.playerId === playerId && c.result === "found" && !c.playedAt)
    .sort((a, b) => a.period - b.period);
}
