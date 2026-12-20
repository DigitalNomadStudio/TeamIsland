/**
 * Scoring: the ladder, the fairness rule, the tie-break cascade and immunity.
 *
 * Built to the shape in
 * [the engine proposal](../../../docs/challenges/engine-proposal.md).
 *
 * The score itself comes from outside — the app scores what it can, a judged
 * type is scored by a vote or the organiser — and arrives here as a number.
 * What this file owns is what a pile of numbers *means*, which is the hard half
 * of the module: the direction the mode ranks in, how the PRD's fairness rule
 * changes the comparable value, how a dead heat is separated, and who cannot be
 * voted out as a result.
 *
 * Pure. No clock reads, no unseeded randomness.
 */
import { scoreTogether } from "./together";
import type {
  Challenge,
  ChallengeInstance,
  ChallengeResult,
  Entry,
  Normalise,
  ScoringMode,
  Standing,
  TieBreaker,
  TiePolicy,
} from "./types";

/**
 * Which way each mode ranks. Lowest wins for a time, a distance from a target
 * and a bracket position; highest wins for everything else.
 *
 * This is the bug a bare "higher is better" ranking hides: every timed
 * challenge in the catalogue comes out backwards.
 */
const RANKS_LOWEST_FIRST: ScoringMode[] = ["fastest", "closest", "headToHead"];

/**
 * The mode's natural secondary, from the proposal's table. 1 means a higher
 * secondary is better, -1 that a lower one is.
 */
const SECONDARY_DIRECTION: Partial<Record<ScoringMode, 1 | -1>> = {
  fastest: -1, // fewer wrong moves
  mostCorrect: -1, // less time taken
  checklist: -1, // less time taken
  progress: -1, // less time
  survival: 1, // better score in the last round survived
  headToHead: 1, // better score in the losing round
  peerVote: 1, // more first places
};

/** `bid` hands out items and never ranks anybody. */
export const RANKLESS_MODES: ScoringMode[] = ["bid"];

export function ranksLowestFirst(mode: ScoringMode): boolean {
  return RANKS_LOWEST_FIRST.includes(mode);
}

/** Normalising only ever applies to the two physical modes. */
export function normaliseApplies(mode: ScoringMode, normalise: Normalise): boolean {
  return normalise === "personal-best" && (mode === "highest" || mode === "longest");
}

/** Deterministic draw, seeded from the instance and the tied ids. */
function drawOrder(ids: string[], seed: string): string[] {
  const sorted = [...ids].sort();
  return sorted
    .map((id) => {
      let h = 2166136261;
      for (const ch of `${seed}:${id}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
      return { id, key: Math.abs(h) };
    })
    .sort((a, b) => a.key - b.key || a.id.localeCompare(b.id))
    .map((x) => x.id);
}

export interface Marks {
  /** The player's previous best on this challenge's family. */
  [playerId: string]: number;
}

export interface RankOptions {
  mode: ScoringMode;
  normalise?: Normalise;
  /** Previous personal bests on this family, by player. */
  marks?: Marks;
  /** Everybody who could have entered, so a non-submitter appears on the ladder. */
  eligiblePlayerIds?: string[];
  /** For the reputation step of the cascade. */
  reputations?: Record<string, number>;
  /** Seeds the draw, which is the cascade's last resort. */
  seed?: string;
  /** Whether a dead heat may be left standing. */
  tiePolicy?: TiePolicy;
}

export interface RankedLadder {
  standings: Standing[];
  tieBreaks: { playerIds: string[]; brokenBy: TieBreaker }[];
  /** New personal bests this challenge set, for the caller to keep. */
  newMarks: Marks;
}

/**
 * The comparable value, after the fairness rule.
 *
 * `personal-best` ranks on how far a player beat their own previous mark, as a
 * proportion, so a bigger or younger body is not the thing that wins.
 *
 * The proposal left one case open and this is now the rule, Les's call,
 * 10 December 2026: when nobody has a mark the whole field is ranked raw, which is
 * internally fair and is the one unfair outing it describes. When *some* have
 * marks, a player without one is treated as having matched their own baseline — an
 * improvement of nothing — because a raw duration and a proportion are not
 * comparable numbers and ranking them against each other would be worse than
 * either. Neither rewarded nor punished for having no mark. The upstream question,
 * where a baseline comes from in the first place, is still open.
 */
function comparable(entry: Entry, options: RankOptions, anyMarks: boolean): number {
  const raw = entry.score as number;
  if (!normaliseApplies(options.mode, options.normalise ?? "raw")) return raw;
  const mark = options.marks?.[entry.playerId];
  if (mark === undefined) return anyMarks ? 0 : raw;
  if (mark === 0) return raw;
  return (raw - mark) / Math.abs(mark);
}

/**
 * The ladder, best first, with non-submitters in a block at the bottom.
 *
 * A player who tried and did badly is always above a player who did not try,
 * which is why that is a `state` and not a score of zero: zero would sometimes
 * beat a negative number.
 */
export function rankEntries(entries: Entry[], options: RankOptions): RankedLadder {
  const tieBreaks: { playerIds: string[]; brokenBy: TieBreaker }[] = [];
  const newMarks: Marks = {};

  const scored = entries.filter((e) => e.status === "scored" && e.score !== null);
  const anyMarks = scored.some((e) => options.marks?.[e.playerId] !== undefined);

  if (normaliseApplies(options.mode, options.normalise ?? "raw")) {
    for (const e of scored) {
      const previous = options.marks?.[e.playerId];
      if (previous === undefined || (e.score as number) > previous) {
        newMarks[e.playerId] = e.score as number;
      }
    }
  }

  const valued = scored.map((e) => ({ entry: e, value: comparable(e, options, anyMarks) }));
  const lowFirst = ranksLowestFirst(options.mode);
  const secondDir = SECONDARY_DIRECTION[options.mode];
  const policy = options.tiePolicy ?? "break";

  // Primary, then the mode's own secondary. Everything after that is the cascade.
  valued.sort((a, b) => {
    // Somebody who finished is above somebody who did not, whatever the numbers
    // say: an unbroken code is not a quick time, and over the number is out of it.
    if (a.entry.partial !== b.entry.partial) return a.entry.partial ? 1 : -1;
    const primary = lowFirst ? a.value - b.value : b.value - a.value;
    if (primary !== 0) return primary;
    if (secondDir !== undefined) {
      const as = a.entry.secondary ?? 0;
      const bs = b.entry.secondary ?? 0;
      const sec = secondDir === 1 ? bs - as : as - bs;
      if (sec !== 0) return sec;
    }
    return 0;
  });

  // Group whatever the primary and secondary could not separate.
  const groups: (typeof valued)[] = [];
  for (const row of valued) {
    const last = groups[groups.length - 1];
    const same =
      last &&
      last[0].value === row.value &&
      last[0].entry.partial === row.entry.partial &&
      (secondDir === undefined || (last[0].entry.secondary ?? 0) === (row.entry.secondary ?? 0));
    if (same) last.push(row);
    else groups.push([row]);
  }

  const ordered: { playerId: string; value: number }[] = [];
  const shareRanks: number[] = [];

  for (const group of groups) {
    if (group.length === 1) {
      ordered.push({ playerId: group[0].entry.playerId, value: group[0].value });
      shareRanks.push(ordered.length);
      continue;
    }

    if (policy === "share") {
      // A dead heat that may stand. Everybody in the group shares the rank.
      const rank = ordered.length + 1;
      for (const row of group) {
        ordered.push({ playerId: row.entry.playerId, value: row.value });
        shareRanks.push(rank);
      }
      continue;
    }

    // The cascade. It runs until it resolves, because two immune players change
    // the council maths and the planner has already fixed how many go out.
    const byEarlier = [...group].sort(
      (a, b) =>
        Date.parse(a.entry.submittedAt) - Date.parse(b.entry.submittedAt) ||
        a.entry.playerId.localeCompare(b.entry.playerId),
    );
    const earlierSeparates = new Set(byEarlier.map((r) => r.entry.submittedAt)).size > 1;
    if (earlierSeparates) {
      tieBreaks.push({
        playerIds: group.map((r) => r.entry.playerId),
        brokenBy: "earlier-submission",
      });
      for (const row of byEarlier) {
        ordered.push({ playerId: row.entry.playerId, value: row.value });
        shareRanks.push(ordered.length);
      }
      continue;
    }

    const reps = options.reputations ?? {};
    const byReputation = [...group].sort(
      (a, b) =>
        (reps[b.entry.playerId] ?? 0) - (reps[a.entry.playerId] ?? 0) ||
        a.entry.playerId.localeCompare(b.entry.playerId),
    );
    const repSeparates =
      new Set(group.map((r) => reps[r.entry.playerId] ?? 0)).size > 1;
    if (repSeparates) {
      tieBreaks.push({
        playerIds: group.map((r) => r.entry.playerId),
        brokenBy: "reputation",
      });
      for (const row of byReputation) {
        ordered.push({ playerId: row.entry.playerId, value: row.value });
        shareRanks.push(ordered.length);
      }
      continue;
    }

    // A draw from the urn, announced as one rather than dressed up as skill.
    const drawn = drawOrder(
      group.map((r) => r.entry.playerId),
      options.seed ?? "island",
    );
    tieBreaks.push({ playerIds: group.map((r) => r.entry.playerId), brokenBy: "draw" });
    for (const playerId of drawn) {
      const row = group.find((r) => r.entry.playerId === playerId) as (typeof group)[number];
      ordered.push({ playerId, value: row.value });
      shareRanks.push(ordered.length);
    }
  }

  const standings: Standing[] = ordered.map((row, i) => ({
    playerId: row.playerId,
    rank: shareRanks[i],
    value: row.value,
    state: "scored",
  }));

  // Non-submitters, in a block, sharing the last rank.
  const submitted = new Set(entries.map((e) => e.playerId));
  const missing = (options.eligiblePlayerIds ?? []).filter((id) => !submitted.has(id));
  const blockRank = standings.length + 1;
  for (const playerId of [...missing].sort()) {
    standings.push({ playerId, rank: blockRank, value: null, state: "did-not-submit" });
  }

  // Anything struck or voided sits with them: it is not a result either.
  const voided = entries.filter((e) => e.status === "struck");
  for (const e of [...voided].sort((a, b) => a.playerId.localeCompare(b.playerId))) {
    standings.push({ playerId: e.playerId, rank: blockRank, value: null, state: "voided" });
  }

  return { standings, tieBreaks, newMarks };
}

/** Record a score. An entry the bunker struck cannot be scored back into life. */
export function scoreEntry(entry: Entry, score: number, secondary?: number): Entry {
  if (entry.status === "struck" || entry.status === "missed") return entry;
  return { ...entry, score, secondary: secondary ?? entry.secondary ?? null, status: "scored" };
}

export interface SettleArgs {
  instance: ChallengeInstance;
  challenge: Challenge;
  entries: Entry[];
  settledAt: string;
  marks?: Marks;
  reputations?: Record<string, number>;
}

function describe(result: Omit<ChallengeResult, "summary">, howMany: number): string {
  if (result.immunityUnawarded) return result.immunityUnawarded;
  if (howMany === 1) return "One player cannot be voted out tonight.";
  return `${howMany} players cannot be voted out tonight.`;
}

/**
 * Settle an instance: the ladder, who is immune, and what the host says.
 *
 * **When nobody completes it**, settled 10 December 2026: immunity goes to the best
 * effort, however poor, and unawarded is kept for the week where nothing came in at
 * all. Les's call, closing the PRD's open question. Three ways, not a voided week:
 *
 * 1. At least one entry finished → immunity to the best of them, however poor.
 *    The host says it was ugly. Drama, not a void.
 * 2. Entries exist but none finished → immunity to the best partial attempt.
 * 3. Nothing came in at all → immunity unawarded, and the council still runs.
 *    Nobody is safe, which is the most dramatic outcome available.
 */
export function settleChallenge(args: SettleArgs): ChallengeResult {
  const { instance, challenge, entries } = args;
  const mine = scoreTogether(entries.filter((e) => e.instanceId === instance.id), challenge, instance);
  const tiePolicy: TiePolicy =
    challenge.tiePolicy ?? (instance.awardsImmunity ? "break" : "share");

  const options: RankOptions = {
    mode: challenge.scoring,
    normalise: challenge.normalise,
    marks: args.marks,
    eligiblePlayerIds: instance.eligiblePlayerIds,
    reputations: args.reputations,
    seed: instance.seed ?? instance.id,
    tiePolicy,
  };

  const live = mine.filter((e) => e.status === "scored" && e.score !== null);
  const finished = live.filter((e) => !e.partial);
  const rankable = finished.length > 0 ? finished : live;

  const ladder = rankEntries([...rankable, ...mine.filter((e) => e.status === "struck")], options);

  const base: Omit<ChallengeResult, "summary"> = {
    instanceId: instance.id,
    settledAt: args.settledAt,
    standings: ladder.standings,
    immunePlayerIds: [],
    tieBreaks: ladder.tieBreaks.length > 0 ? ladder.tieBreaks : undefined,
  };

  if (!instance.awardsImmunity || RANKLESS_MODES.includes(challenge.scoring)) {
    return {
      ...base,
      immunityUnawarded: "This one pays reputation and clues. Nobody is safe from the vote.",
      summary: "This one pays reputation and clues. Nobody is safe from the vote.",
    };
  }

  if (live.length === 0) {
    const reason =
      mine.length === 0
        ? "Nothing came in. Immunity goes unawarded and everybody is in the vote."
        : "No entry survived. Immunity goes unawarded and everybody is in the vote.";
    return { ...base, immunityUnawarded: reason, summary: reason };
  }

  const top = ladder.standings.filter((s) => s.state === "scored" && s.rank === 1);
  const immunePlayerIds = top.map((s) => s.playerId);
  const ugly = finished.length === 0;
  const result: ChallengeResult = {
    ...base,
    immunePlayerIds,
    summary: "",
  };
  result.summary = ugly
    ? `Nobody finished it, so immunity goes to the best effort. ${describe(result, immunePlayerIds.length)}`
    : describe(result, immunePlayerIds.length);
  return result;
}
