/**
 * Tribal council: the ballots, the count, the one-at-a-time reveal and the
 * tie-breaks.
 *
 * Pure functions over plain objects. Nothing here reads a clock or a database:
 * the caller passes the time in, the same rule the planner follows.
 *
 * The one thing this module guards above all others is that no ballot is
 * readable before the reveal. `tally` and `revealSteps` are the only ways out,
 * and a screen that wants a sneak preview has to go looking for it.
 */
import type {
  Ballot,
  BallotCheck,
  BallotRefusal,
  Council,
  CouncilOutcome,
  RevealStep,
  TallyLine,
  DiceThrow,
  TieBreak,
  TieBreakRule,
} from "./types";

/**
 * Deterministic RNG, so a draw can be replayed and audited.
 *
 * Copied rather than imported: game core keeps its own copy private, and widening
 * another module's public surface for twelve lines is the worse trade.
 */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], seed: number): T[] {
  const rand = mulberry32(seed);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Enough throws that a jam is impossible in practice; past it a seeded draw finishes. */
const MOST_THROWS = 50;

/**
 * The tied throw a dice and the highest number is picked. Anybody level at the top
 * throws again, only them, until one is ahead. Repeated for each place to fill.
 * Seeded, so the throws can be replayed and checked.
 */
export function throwDice(
  tiedIds: string[],
  slots: number,
  seed: number,
): { picked: string[]; throws: DiceThrow[] } {
  const rand = mulberry32(seed ^ 0x5eed_d1ce);
  const throws: DiceThrow[] = [];
  const picked: string[] = [];
  let left = [...tiedIds].sort();
  let throwing = left;
  while (picked.length < slots && left.length > 0) {
    if (left.length <= slots - picked.length) {
      picked.push(...left);
      break;
    }
    if (throws.length >= MOST_THROWS) {
      picked.push(...shuffle(left, seed).slice(0, slots - picked.length));
      break;
    }
    const rolls = throwing.map((playerId) => ({ playerId, roll: 1 + Math.floor(rand() * 6) }));
    throws.push({ rolls });
    const top = Math.max(...rolls.map((r) => r.roll));
    const leaders = rolls.filter((r) => r.roll === top).map((r) => r.playerId);
    if (leaders.length === 1) {
      picked.push(leaders[0]);
      left = left.filter((id) => id !== leaders[0]);
      throwing = left;
    } else {
      throwing = leaders;
    }
  }
  return { picked, throws };
}

export const DEFAULT_TIE_BREAK: TieBreakRule = "revote-then-reputation";

const REFUSAL_MESSAGES: Record<BallotRefusal, string> = {
  "council-closed": "Council has closed. Your vote did not go through.",
  "not-a-voter": "You are not voting at this council.",
  "not-a-candidate": "That player is not at this council.",
  "candidate-immune": "They hold immunity tonight. Pick somebody else.",
  "self-vote": "You cannot vote for yourself.",
  "sitting-out-revote": "The vote is tied on you. This round is for everybody else.",
};

export interface OpenCouncilArgs {
  id: string;
  seasonId: string;
  period: number;
  at: string;
  /** Who may cast a ballot. */
  voterIds: string[];
  /** Who may be named. Usually the same list as the voters. */
  candidateIds?: string[];
  /** Holds immunity, so cannot be named. */
  immuneIds?: string[];
  /**
   * How many torches go out here. Pre-merge both tribes council on the same
   * night, so this is per tribe and the two need not match. Which tribe loses
   * two is an open question in the PRD, so it is passed in rather than decided.
   */
  eliminations?: number;
  /** The tribe voting. Left off after the merge, when there is one council. */
  tribeId?: string;
}

export function openCouncil(args: OpenCouncilArgs): Council {
  const voterIds = [...new Set(args.voterIds)];
  const immuneIds = [...new Set(args.immuneIds ?? [])];
  const candidateIds = [...new Set(args.candidateIds ?? voterIds)];
  return {
    id: args.id,
    seasonId: args.seasonId,
    kind: "tribal",
    period: args.period,
    tribeId: args.tribeId,
    at: args.at,
    status: "open",
    voterIds,
    candidateIds,
    immuneIds,
    eliminations: Math.max(1, Math.round(args.eliminations ?? 1)),
    ballots: [],
    revoteRound: 0,
  };
}

/** Who can be named at the first count: a candidate who does not hold immunity. */
export function standingCandidates(council: Council): string[] {
  return council.candidateIds.filter((id) => !council.immuneIds.includes(id));
}

/**
 * Can this voter name this candidate? Pure, so a screen can grey out a button
 * with the same rule that will reject the tap.
 */
export function checkBallot(council: Council, voterId: string, candidateId: string): BallotCheck {
  const refuse = (reason: BallotRefusal): BallotCheck => ({
    ok: false,
    reason,
    message: REFUSAL_MESSAGES[reason],
  });

  if (council.status !== "open" && council.status !== "revote") return refuse("council-closed");
  if (!council.voterIds.includes(voterId)) return refuse("not-a-voter");

  // A revote is the untied voting on the tied, so both lists narrow.
  if (council.status === "revote") {
    const tied = council.revoteCandidateIds ?? [];
    if (tied.includes(voterId)) return refuse("sitting-out-revote");
    if (!tied.includes(candidateId)) return refuse("not-a-candidate");
  } else if (!council.candidateIds.includes(candidateId)) {
    return refuse("not-a-candidate");
  }

  if (council.immuneIds.includes(candidateId)) return refuse("candidate-immune");
  if (voterId === candidateId) return refuse("self-vote");

  return { ok: true };
}

/**
 * Record a ballot. A voter who votes twice in the same round replaces their own
 * ballot: this is a game played on a phone with a thumb, and changing your mind
 * before council closes is part of the scramble, not cheating.
 */
export function castBallot(
  council: Council,
  voterId: string,
  candidateId: string,
  castAt: string,
): { council: Council; check: BallotCheck } {
  const check = checkBallot(council, voterId, candidateId);
  if (!check.ok) return { council, check };

  const round = council.revoteRound;
  const ballot: Ballot = { councilId: council.id, voterId, candidateId, castAt, round };
  const kept = council.ballots.filter((b) => !(b.voterId === voterId && b.round === round));
  return { council: { ...council, ballots: [...kept, ballot] }, check };
}

/** Ballots for one round, in the order they were cast. */
export function ballotsForRound(council: Council, round = council.revoteRound): Ballot[] {
  return council.ballots.filter((b) => b.round === round);
}

/**
 * The count. Every eligible candidate appears, including those on nothing, so a
 * caller can tell "nobody named them" from "they were never up".
 */
export function tally(ballots: Ballot[], candidateIds: string[] = []): TallyLine[] {
  const counts = new Map<string, number>();
  for (const id of candidateIds) counts.set(id, 0);
  for (const b of ballots) counts.set(b.candidateId, (counts.get(b.candidateId) ?? 0) + 1);
  return [...counts.entries()]
    .map(([candidateId, votes]) => ({ candidateId, votes }))
    .sort((a, b) => b.votes - a.votes || a.candidateId.localeCompare(b.candidateId));
}

/**
 * The order the ballots are read in. Shuffled from a seed: the reveal has to feel
 * random and has to be replayable, and a fixed seed per council gives both.
 */
export function revealOrder(ballots: Ballot[], seed: number): Ballot[] {
  return shuffle(ballots, seed);
}

/**
 * The reveal, built as steps so a screen and the host can walk it together.
 *
 * `decisive` is a sufficient test, not a necessary one: it is true once the gap
 * between the last player going out and the best-placed player staying in is
 * wider than the ballots still unread. When it trips, the room already knows.
 */
export function revealSteps(council: Council, seed: number, round = council.revoteRound): RevealStep[] {
  const ordered = revealOrder(ballotsForRound(council, round), seed);
  const pool =
    round > 0 ? (council.revoteCandidateIds ?? []) : standingCandidates(council);
  const slots = round > 0 ? (council.revoteSlots ?? 1) : council.eliminations;

  const counts = new Map<string, number>(pool.map((id) => [id, 0]));
  const steps: RevealStep[] = [];

  ordered.forEach((ballot, i) => {
    counts.set(ballot.candidateId, (counts.get(ballot.candidateId) ?? 0) + 1);
    const running = [...counts.entries()]
      .map(([candidateId, votes]) => ({ candidateId, votes }))
      .sort((a, b) => b.votes - a.votes || a.candidateId.localeCompare(b.candidateId));
    const remaining = ordered.length - (i + 1);
    const nth = running[slots - 1]?.votes ?? 0;
    const nextBest = running[slots]?.votes ?? 0;
    steps.push({
      index: i + 1,
      ballot,
      runningTally: running,
      decisive: running.length > slots && nth - nextBest > remaining,
    });
  });

  return steps;
}

export interface SettleOptions {
  rule?: TieBreakRule;
  /** Needed for a reputation tie-break. Lowest goes. */
  players?: { id: string; reputation: number }[];
  /** Needed for a draw. Replayable. */
  seed?: number;
}

function separateTie(
  tiedIds: string[],
  slots: number,
  options: SettleOptions,
): { picked: string[]; tieBreak: TieBreak } {
  const reputations = new Map((options.players ?? []).map((p) => [p.id, p.reputation]));
  const byReputation = [...tiedIds].sort(
    (a, b) => (reputations.get(a) ?? 0) - (reputations.get(b) ?? 0) || a.localeCompare(b),
  );

  // Is the ladder actually separating them at the boundary?
  const boundary = reputations.get(byReputation[slots - 1]);
  const nextOne = byReputation[slots];
  const ladderIsFlat =
    nextOne !== undefined && reputations.get(nextOne) === boundary;
  const nobodyHasAScore = tiedIds.every((id) => !reputations.has(id));

  if (ladderIsFlat || nobodyHasAScore) {
    return { picked: shuffle(tiedIds, options.seed ?? 7).slice(0, slots), tieBreak: "draw" };
  }
  return { picked: byReputation.slice(0, slots), tieBreak: "reputation" };
}

function describe(outIds: string[], lines: TallyLine[], tieBreak?: TieBreak): string {
  if (outIds.length === 0) return "The count did not separate them. Nobody is out yet.";
  const counts = lines.filter((l) => l.votes > 0).map((l) => l.votes);
  const spread = counts.length > 1 ? `${counts[0]} votes to ${counts[1]}. ` : "";
  const who = outIds.length === 1 ? "One torch goes out" : `${outIds.length} torches go out`;
  const how =
    tieBreak === "reputation"
      ? " The count was level, so the ladder settled it."
      : tieBreak === "draw"
        ? " The count was level and so was the ladder, so it went to a draw."
        : tieBreak === "dice"
          ? " The count was level twice, so it went to the dice."
          : tieBreak === "revote"
            ? " Settled on the second vote."
          : "";
  return `${spread}${who}.${how}`;
}

/**
 * Who goes. Reads the current round's ballots, applies the tie-break rule, and
 * says plainly when a revote has to happen before anybody leaves.
 */
export function settleCouncil(council: Council, options: SettleOptions = {}): CouncilOutcome {
  const rule = options.rule ?? DEFAULT_TIE_BREAK;
  const round = council.revoteRound;
  const isRevote = round > 0;
  const pool = isRevote ? (council.revoteCandidateIds ?? []) : standingCandidates(council);
  const slots = isRevote ? (council.revoteSlots ?? 1) : council.eliminations;
  // A revote fills the places the first count could not. Whoever it already
  // sent out is still going out, so every outcome carries them.
  const alreadyOut = isRevote ? (council.settledOutIds ?? []) : [];

  const voters = isRevote
    ? council.voterIds.filter((id) => !pool.includes(id))
    : council.voterIds;
  const cast = ballotsForRound(council, round);
  const abstainedIds = voters.filter((v) => !cast.some((b) => b.voterId === v));
  const lines = tally(cast, pool);

  const base: CouncilOutcome = {
    councilId: council.id,
    outIds: alreadyOut,
    tally: lines,
    tiedIds: [],
    needsRevote: false,
    abstainedIds,
    summary: "",
  };

  // Nobody voted. There is nothing to read, so it is a tie among everybody.
  if (cast.length === 0) {
    const wantsRevote = rule !== "reputation" && !isRevote;
    if (wantsRevote) {
      return {
        ...base,
        tiedIds: pool,
        tieBreak: "revote",
        needsRevote: true,
        summary: "No ballots were cast. The vote runs again.",
      };
    }
    if (rule === "revote-then-dice") {
      const { picked, throws } = throwDice(pool, slots, options.seed ?? 7);
      const outIds = [...alreadyOut, ...picked];
      return { ...base, outIds, tiedIds: pool, tieBreak: "dice", dice: throws, summary: describe(outIds, lines, "dice") };
    }
    const { picked, tieBreak } = separateTie(pool, slots, options);
    const outIds = [...alreadyOut, ...picked];
    return { ...base, outIds, tiedIds: pool, tieBreak, summary: describe(outIds, lines, tieBreak) };
  }

  const above = lines.filter((l) => l.votes > (lines[slots - 1]?.votes ?? 0));
  const boundaryVotes = lines[slots - 1]?.votes ?? 0;
  const atBoundary = lines.filter((l) => l.votes === boundaryVotes).map((l) => l.candidateId);
  const slotsLeft = slots - above.length;

  // Clean count: the boundary falls exactly on a gap.
  if (atBoundary.length === slotsLeft) {
    const outIds = [...alreadyOut, ...above.map((l) => l.candidateId), ...atBoundary];
    return {
      ...base,
      outIds,
      summary: describe(outIds, lines, isRevote ? "revote" : undefined),
    };
  }

  // Tied at the boundary. Anybody above it is already out and stays out: the
  // revote is only for the places the count could not fill.
  const settled = above.map((l) => l.candidateId);
  const wantsRevote = rule !== "reputation" && !isRevote;
  if (wantsRevote) {
    return {
      ...base,
      outIds: [...alreadyOut, ...settled],
      tiedIds: atBoundary,
      tieBreak: "revote",
      needsRevote: true,
      summary:
        settled.length > 0
          ? "One torch is settled. The count is level on the last place, so everybody not tied votes again."
          : "The count is level. Everybody not tied votes again.",
    };
  }

  if (rule === "revote-then-dice") {
    const { picked, throws } = throwDice(atBoundary, slotsLeft, options.seed ?? 7);
    const outIds = [...alreadyOut, ...settled, ...picked];
    return {
      ...base,
      outIds,
      tiedIds: atBoundary,
      tieBreak: "dice",
      dice: throws,
      summary: describe(outIds, lines, "dice"),
    };
  }

  const settleBy: TieBreak = rule === "revote-then-draw" ? "draw" : "reputation";
  const { picked, tieBreak } =
    settleBy === "draw"
      ? { picked: shuffle(atBoundary, options.seed ?? 7).slice(0, slotsLeft), tieBreak: "draw" as TieBreak }
      : separateTie(atBoundary, slotsLeft, options);

  const outIds = [...alreadyOut, ...settled, ...picked];
  return {
    ...base,
    outIds,
    tiedIds: atBoundary,
    tieBreak,
    summary: describe(outIds, lines, tieBreak),
  };
}

/** Open the revote the outcome asked for: the untied vote, the tied sit still. */
export function openRevote(council: Council, outcome: CouncilOutcome): Council {
  const settledOutIds = outcome.outIds;
  const slots = council.eliminations - settledOutIds.length;
  return {
    ...council,
    status: "revote",
    revoteRound: council.revoteRound + 1,
    revoteCandidateIds: outcome.tiedIds,
    revoteSlots: Math.max(1, slots),
    settledOutIds,
  };
}

/** Lock it. Nothing more can be cast and the outcome is final. */
export function closeCouncil(council: Council): Council {
  return { ...council, status: "settled" };
}
