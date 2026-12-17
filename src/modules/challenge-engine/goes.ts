/**
 * Having more than one go. Les's call, 17 December 2026: a challenge that is over in
 * half a minute gives three goes, and the best one counts. They are never added up.
 */
import { ranksLowestFirst, secondaryDirection } from "./score";
import type { Challenge, ScoringMode } from "./types";

export interface Go {
  score: number;
  secondary?: number;
  partial?: boolean;
}

/** How many goes the app deals out. A challenge you can repeat all week is not dealt goes. */
export function goesFor(challenge: Challenge): number {
  return challenge.attempts === "best-of-three" ? 3 : 1;
}

/**
 * What each go is dealt from. A second go at the same lights would be a memory test of
 * the first, so each one is new. Everybody's second go is still the same as everybody
 * else's, which is what keeps it fair.
 */
export function goSeed(seed: string, go: number): string {
  return go === 0 ? seed : `${seed}:go-${go + 1}`;
}

/**
 * Which go counts, judged the way the ladder would judge it: finishing beats not
 * finishing, then the score, then the mode's own decider. The earlier go wins a dead
 * heat. Returns the index, or -1 when there are none.
 */
export function bestGo(mode: ScoringMode, goes: Go[]): number {
  const lowest = ranksLowestFirst(mode) ? -1 : 1;
  const decider = secondaryDirection(mode);
  const better = (a: Go, b: Go): boolean => {
    if (Boolean(a.partial) !== Boolean(b.partial)) return !a.partial;
    if (a.score !== b.score) return (a.score - b.score) * lowest > 0;
    return ((a.secondary ?? 0) - (b.secondary ?? 0)) * decider > 0;
  };
  return goes.reduce((best, go, i) => (best === -1 || better(go, goes[best]) ? i : best), -1);
}
