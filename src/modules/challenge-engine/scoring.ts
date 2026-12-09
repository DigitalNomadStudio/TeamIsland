/**
 * Scoring and immunity.
 *
 * The score itself comes from outside: the host scores what it can, a judged
 * type like a creative challenge is scored by a vote, and either way it arrives
 * here as a number. What this file owns is what a set of scores *means* — the
 * ladder, and who cannot be voted out because of it.
 *
 * Two rules in here are not settled in the PRD and are parameters rather than
 * assumptions. See the README.
 */
import type {
  Challenge,
  Entry,
  ImmunityResult,
  ImmunityTieRule,
  NoCompletionRule,
  ScoredEntry,
} from "./types";

export const DEFAULT_NO_COMPLETION: NoCompletionRule = "unawarded";
export const DEFAULT_IMMUNITY_TIE: ImmunityTieRule = "share";

/** Record a score. An entry the bunker struck cannot be scored back into life. */
export function scoreEntry(entry: Entry, score: number): Entry {
  if (entry.status === "struck" || entry.status === "missed") return entry;
  return { ...entry, score, status: "scored" };
}

/**
 * The ladder. Best first, dead heats sharing a rank, and the player id breaking
 * the display order so it never wobbles between runs.
 */
export function rankEntries(entries: Entry[]): ScoredEntry[] {
  const scored = entries
    .filter((e) => e.status === "scored" && e.score !== null)
    .map((e) => ({ entry: e, score: e.score as number }))
    .sort((a, b) => b.score - a.score || a.entry.playerId.localeCompare(b.entry.playerId));

  let rank = 0;
  let lastScore: number | null = null;
  return scored.map((s, i) => {
    if (lastScore === null || s.score !== lastScore) {
      rank = i + 1;
      lastScore = s.score;
    }
    return { ...s, rank };
  });
}

export interface ImmunityArgs {
  challenge: Challenge;
  entries: Entry[];
  /**
   * The tribes in play. Needed pre-merge, when immunity is per tribe.
   * Ignored once the challenge is not `perTribe`.
   */
  tribeIds?: string[];
  noCompletion?: NoCompletionRule;
  tie?: ImmunityTieRule;
}

function topOf(standings: ScoredEntry[], tie: ImmunityTieRule): string[] {
  if (standings.length === 0) return [];
  const best = standings[0].score;
  const leaders = standings.filter((s) => s.score === best).map((s) => s.entry.playerId);
  if (leaders.length === 1) return leaders;
  return tie === "share" ? leaders : [];
}

/**
 * Who cannot be voted out.
 *
 * Pre-merge both tribes council on the same night, so immunity cannot be a
 * tribal prize — a tribe that won safety would not be voting. It protects the
 * best individual in each tribe instead. That reading is the walkthrough's and
 * it is still an open question in the PRD, which is why `perTribe` comes off the
 * challenge rather than being decided here.
 */
export function awardImmunity(args: ImmunityArgs): ImmunityResult {
  const tie = args.tie ?? DEFAULT_IMMUNITY_TIE;
  const noCompletion = args.noCompletion ?? DEFAULT_NO_COMPLETION;

  const mine = args.entries.filter((e) => e.challengeId === args.challenge.id);
  const standings = rankEntries(mine);

  if (!args.challenge.stakes.includes("immunity")) {
    return {
      challengeId: args.challenge.id,
      immuneIds: [],
      standings,
      unawarded: true,
      summary: "This one pays reputation and clues. Nobody is safe from the vote.",
    };
  }

  const finished = standings.filter((s) => !s.entry.partial);

  // Nobody finished the task. Open in the PRD, so it is a rule the caller sets.
  if (finished.length === 0) {
    if (noCompletion === "unawarded" || standings.length === 0) {
      return {
        challengeId: args.challenge.id,
        immuneIds: [],
        standings,
        unawarded: true,
        summary:
          standings.length === 0
            ? "Nothing came in. Immunity goes unawarded and everybody is in the vote."
            : "Nobody finished it, so immunity goes unawarded. Everybody is in the vote.",
      };
    }
    const best = awardFrom(standings, args, tie);
    return {
      ...best,
      summary: `Nobody finished it, so immunity goes to the best effort. ${describe(best.immuneIds)}`,
    };
  }

  const result = awardFrom(finished, args, tie);
  return { ...result, standings, summary: describe(result.immuneIds) };
}

function awardFrom(
  pool: ScoredEntry[],
  args: ImmunityArgs,
  tie: ImmunityTieRule,
): ImmunityResult {
  let immuneIds: string[];

  if (args.challenge.perTribe) {
    const tribes = args.tribeIds ?? [
      ...new Set(pool.map((s) => s.entry.tribeId).filter((t): t is string => Boolean(t))),
    ];
    immuneIds = tribes.flatMap((tribeId) =>
      topOf(
        pool.filter((s) => s.entry.tribeId === tribeId),
        tie,
      ),
    );
  } else {
    immuneIds = topOf(pool, tie);
  }

  return {
    challengeId: args.challenge.id,
    immuneIds,
    standings: pool,
    unawarded: immuneIds.length === 0,
    summary: "",
  };
}

function describe(immuneIds: string[]): string {
  if (immuneIds.length === 0) return "The scores are level at the top, so nobody is safe.";
  if (immuneIds.length === 1) return "One player cannot be voted out tonight.";
  return `${immuneIds.length} players cannot be voted out tonight.`;
}
