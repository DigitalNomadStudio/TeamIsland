/**
 * Individual results rolled up into a tribe result, for the weeks before the
 * merge. After it there is nothing to do: one pool, rank them, immunity to the
 * top of the ladder.
 *
 * The obvious options are all wrong in a specific way. `sum` punishes the tribe
 * with a quiet player twice over. `mean` punishes it once but still punishes it.
 * `best` means nineteen people's effort did not count.
 *
 * **`mean-of-best-n`, where n is the size of the smaller tribe**, is the default,
 * and it is also the rule — *a pre-merge evacuation leaves tribes at 10 v 9, does
 * the short-handed tribe get an advantage?* No. Both are scored on their best
 * nine, so being a player down costs depth and not the challenge, and there is no
 * advantage to hand out, explain or balance. Les's call, 10 December 2026.
 */
import { ranksLowestFirst } from "./score";
import type { Aggregate, ScoringMode, Standing } from "./types";

export const DEFAULT_AGGREGATE: Aggregate = "mean-of-best-n";

export interface TribeStanding {
  tribeId: string;
  value: number;
  rank: number;
  /** How many results went into it, after the best-n cut. */
  counted: number;
}

export interface AggregateArgs {
  standings: Standing[];
  /** Which tribe each player is in. */
  tribeOf: Record<string, string>;
  /** The tribes in play, so an empty one still appears. */
  tribeIds: string[];
  mode: ScoringMode;
  aggregate?: Aggregate;
}

/** Best first, by the mode's own direction. */
function bestFirst(values: number[], mode: ScoringMode): number[] {
  return [...values].sort((a, b) => (ranksLowestFirst(mode) ? a - b : b - a));
}

const mean = (values: number[]) => values.reduce((n, v) => n + v, 0) / values.length;

/**
 * Roll the ladder up per tribe.
 *
 * A player who never submitted but falls inside the best n is scored at the
 * worst value anybody in the game managed — not zero, not infinity. That keeps
 * one missing person from swamping a whole tribe's result while still costing
 * them something.
 */
export function aggregateTribes(args: AggregateArgs): TribeStanding[] {
  const rule = args.aggregate ?? DEFAULT_AGGREGATE;
  const scored = args.standings.filter((s) => s.state === "scored" && s.value !== null);

  if (scored.length === 0) {
    return args.tribeIds.map((tribeId) => ({ tribeId, value: 0, rank: 1, counted: 0 }));
  }

  const worst = bestFirst(
    scored.map((s) => s.value as number),
    args.mode,
  ).slice(-1)[0];

  // Everybody on a tribe has a number: their own, or the worst in the game.
  const perTribe = new Map<string, number[]>(args.tribeIds.map((id) => [id, []]));
  for (const standing of args.standings) {
    const tribeId = args.tribeOf[standing.playerId];
    if (!tribeId || !perTribe.has(tribeId)) continue;
    const value = standing.state === "scored" && standing.value !== null ? standing.value : worst;
    perTribe.get(tribeId)!.push(value);
  }

  const sizes = [...perTribe.values()].map((v) => v.length).filter((n) => n > 0);
  const n = sizes.length > 0 ? Math.min(...sizes) : 0;

  const rolled = args.tribeIds.map((tribeId) => {
    const values = perTribe.get(tribeId) ?? [];
    if (values.length === 0) return { tribeId, value: worst, counted: 0 };
    const ordered = bestFirst(values, args.mode);
    switch (rule) {
      case "best":
        return { tribeId, value: ordered[0], counted: 1 };
      case "sum":
        return { tribeId, value: ordered.reduce((a, b) => a + b, 0), counted: ordered.length };
      case "mean":
        return { tribeId, value: mean(ordered), counted: ordered.length };
      case "mean-of-best-n":
      default: {
        const cut = ordered.slice(0, Math.max(1, n));
        return { tribeId, value: mean(cut), counted: cut.length };
      }
    }
  });

  // `sum` is the one rule where more is better even on a lowest-first mode,
  // because a total time is still a time: the direction follows the mode.
  const sorted = [...rolled].sort((a, b) =>
    ranksLowestFirst(args.mode) ? a.value - b.value : b.value - a.value,
  );

  let rank = 0;
  let last: number | null = null;
  const ranked = new Map<string, number>();
  sorted.forEach((row, i) => {
    if (last === null || row.value !== last) {
      rank = i + 1;
      last = row.value;
    }
    ranked.set(row.tribeId, rank);
  });

  return sorted.map((row) => ({ ...row, rank: ranked.get(row.tribeId) as number }));
}

/** The tribe on top, or null when the roll-up could not separate them. */
export function winningTribe(standings: TribeStanding[]): string | null {
  const top = standings.filter((s) => s.rank === 1);
  return top.length === 1 ? top[0].tribeId : null;
}
