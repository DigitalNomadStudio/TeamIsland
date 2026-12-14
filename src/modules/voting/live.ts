/**
 * A council running live across everybody's phones.
 *
 * The rest of this module is a council on one table: ballots in, reveal out.
 * Live, the ballots sit on the server where no phone can read them, and the
 * council moves forward on the clock: voting closes at a set time, one vote is
 * released every few seconds, and the count settles a beat after the last one.
 *
 * Still pure. The caller passes `nowMs` in and gets the next state back, so the
 * same function runs on the server and in a test, and calling it twice at the
 * same moment changes nothing. That is what lets any phone that is watching ask
 * the server to "move it along" without anybody being in charge of the clock.
 *
 * What is safe to show is decided here, not by the screen. `LiveCouncil` is the
 * readable document; it never holds a ballot, never says who voted for whom,
 * and never holds a vote that has not been read out yet.
 */
import {
  castBallot,
  checkBallot,
  openRevote,
  revealSteps,
  settleCouncil,
  type SettleOptions,
} from "./council";
import type {
  Ballot,
  BallotCheck,
  Council,
  CouncilOutcome,
  RevealStep,
  TallyLine,
} from "./types";

export interface LiveTiming {
  /** How long the first vote stays open after council opens. */
  votingMs: number;
  /** How long a revote stays open. Shorter: everybody is already there. */
  revoteMs: number;
  /** The gap between one vote being read and the next. */
  revealEveryMs: number;
}

/**
 * Nothing in the PRD sets these, so they are a guess at what reads well on a
 * phone in a lounge room. Les's call to change.
 */
export const DEFAULT_LIVE_TIMING: LiveTiming = {
  votingMs: 15 * 60_000,
  revoteMs: 5 * 60_000,
  revealEveryMs: 6_000,
};

/** One vote as it is read out. The candidate, never the voter. */
export interface ReadVote {
  index: number;
  candidateId: string;
  runningTally: TallyLine[];
  decisive: boolean;
}

/** The count, safe to show. Who did not vote is a number, not a list. */
export interface ReadOutcome {
  outIds: string[];
  tally: TallyLine[];
  tiedIds: string[];
  tieBreak?: CouncilOutcome["tieBreak"];
  needsRevote: boolean;
  abstained: number;
  summary: string;
}

export interface LiveReveal {
  round: number;
  startedAt: string;
  /** How many votes there are to read. Known once voting closes, not before. */
  total: number;
  revealed: ReadVote[];
}

/** The council document every player can read. No ballots in it, ever. */
export interface LiveCouncil {
  council: Omit<Council, "ballots">;
  closesAt: string;
  timing: LiveTiming;
  /** Fixes the reveal order, so a reveal can be replayed and audited. */
  seed: number;
  /** Set while votes are being read. */
  reveal?: LiveReveal;
  /** Rounds already read: the first count, when it went to a revote. */
  rounds: { round: number; revealed: ReadVote[]; outcome: ReadOutcome }[];
  /** Set once the count is settled. */
  outcome?: ReadOutcome;
  /**
   * When voting opened, the first reading began, and the count settled. The
   * host speaks on these, so they are the council's own clock, not whenever a
   * phone asked. Optional because older documents were written without them.
   */
  openedAt?: string;
  readingAt?: string;
  settledAt?: string;
}

export interface OpenLiveArgs {
  council: Council;
  openedAtMs: number;
  seed: number;
  timing?: LiveTiming;
}

export function openLive({ council, openedAtMs, seed, timing = DEFAULT_LIVE_TIMING }: OpenLiveArgs): LiveCouncil {
  const { ballots: _ballots, ...rest } = council;
  void _ballots;
  return {
    council: rest,
    closesAt: new Date(openedAtMs + timing.votingMs).toISOString(),
    timing,
    seed,
    rounds: [],
    openedAt: new Date(openedAtMs).toISOString(),
  };
}

function withBallots(live: LiveCouncil, ballots: Ballot[]): Council {
  return { ...live.council, ballots };
}

function readVote(step: RevealStep): ReadVote {
  return {
    index: step.index,
    candidateId: step.ballot.candidateId,
    runningTally: step.runningTally,
    decisive: step.decisive,
  };
}

function readOutcome(outcome: CouncilOutcome): ReadOutcome {
  return {
    outIds: outcome.outIds,
    tally: outcome.tally,
    tiedIds: outcome.tiedIds,
    tieBreak: outcome.tieBreak,
    needsRevote: outcome.needsRevote,
    abstained: outcome.abstainedIds.length,
    summary: outcome.summary,
  };
}

/** Voting is open: not past the close, and the reading has not begun. */
export function votingOpen(live: LiveCouncil, nowMs: number): boolean {
  const status = live.council.status;
  return (
    (status === "open" || status === "revote") &&
    !live.reveal &&
    nowMs < Date.parse(live.closesAt)
  );
}

/**
 * Can this player name this candidate right now? The clock first, then the
 * same check a council on one phone uses.
 */
export function checkLiveBallot(
  live: LiveCouncil,
  voterId: string,
  candidateId: string,
  nowMs: number,
): BallotCheck {
  if (!votingOpen(live, nowMs)) {
    return { ok: false, reason: "council-closed", message: "Council has closed. Your vote did not go through." };
  }
  return checkBallot(withBallots(live, []), voterId, candidateId);
}

/**
 * Record a vote. Hands back the ballot to store; a voter who votes again in
 * the same round replaces their own, so the caller keys it by round and voter.
 */
export function castLiveBallot(
  live: LiveCouncil,
  voterId: string,
  candidateId: string,
  nowMs: number,
): { ballot?: Ballot; check: BallotCheck } {
  const check = checkLiveBallot(live, voterId, candidateId, nowMs);
  if (!check.ok) return { check };
  const castAt = new Date(nowMs).toISOString();
  const { council } = castBallot(withBallots(live, []), voterId, candidateId, castAt);
  return { ballot: council.ballots[0], check };
}

/** The document key for a ballot, so a changed vote overwrites the old one. */
export function ballotKey(ballot: Pick<Ballot, "round" | "voterId">): string {
  return `${ballot.round}-${ballot.voterId}`;
}

/** How many votes should be showing at this moment. The first waits one beat. */
export function votesDue(reveal: LiveReveal, everyMs: number, nowMs: number): number {
  const elapsed = nowMs - Date.parse(reveal.startedAt);
  return Math.max(0, Math.min(reveal.total, Math.floor(elapsed / everyMs)));
}

/**
 * Would `advanceLive` change anything at this moment? Cheap, and reads no
 * ballot, so the server can skip fetching them on the many ticks between
 * beats.
 */
export function needsAdvance(live: LiveCouncil, nowMs: number): boolean {
  const status = live.council.status;
  if (status !== "open" && status !== "revote") return false;
  if (!live.reveal) return nowMs >= Date.parse(live.closesAt);
  const every = live.timing.revealEveryMs;
  if (votesDue(live.reveal, every, nowMs) > live.reveal.revealed.length) return true;
  return nowMs >= Date.parse(live.reveal.startedAt) + (live.reveal.total + 1) * every;
}

export interface AdvanceResult {
  live: LiveCouncil;
  /** True when anything changed and the document should be written. */
  changed: boolean;
  /** Set on the tick the council settles: whose torches go out. */
  settledOutIds?: string[];
}

/**
 * Move the council along to where the clock says it should be.
 *
 * Open → (voting closes) → reading, one vote per beat → (a beat after the last
 * vote) → settled, or back to open for a revote. Idempotent: the same `nowMs`
 * twice gives the same answer, so it does not matter which phone asks or how
 * often.
 */
export function advanceLive(
  live: LiveCouncil,
  ballots: Ballot[],
  nowMs: number,
  options: SettleOptions = {},
): AdvanceResult {
  const status = live.council.status;
  if (status !== "open" && status !== "revote") return { live, changed: false };

  let next = live;
  const council = withBallots(live, ballots);
  const round = council.revoteRound;
  const seed = live.seed + round;

  if (!next.reveal) {
    if (nowMs < Date.parse(live.closesAt)) return { live, changed: false };
    const total = revealSteps(council, seed, round).length;
    // Reading starts from the close, not from whenever somebody asked, so a
    // phone that wakes up late still sees the council where it should be.
    next = {
      ...next,
      reveal: { round, startedAt: live.closesAt, total, revealed: [] },
      readingAt: next.readingAt ?? live.closesAt,
    };
  }

  const reveal = next.reveal as LiveReveal;
  const every = live.timing.revealEveryMs;
  const due = votesDue(reveal, every, nowMs);
  if (due > reveal.revealed.length) {
    const steps = revealSteps(council, seed, round);
    next = { ...next, reveal: { ...reveal, revealed: steps.slice(0, due).map(readVote) } };
  }

  // A beat after the last vote, the count is read.
  const settleAt = Date.parse(reveal.startedAt) + (reveal.total + 1) * every;
  if (due < reveal.total || nowMs < settleAt) {
    return { live: next, changed: next !== live };
  }

  const outcome = settleCouncil(council, { ...options, seed: options.seed ?? live.seed });
  const read = readOutcome(outcome);
  const rounds = [...next.rounds, { round, revealed: next.reveal?.revealed ?? [], outcome: read }];

  if (outcome.needsRevote) {
    const revote = openRevote(council, outcome);
    const { ballots: _b, ...rest } = revote;
    void _b;
    return {
      live: {
        ...next,
        council: rest,
        reveal: undefined,
        rounds,
        closesAt: new Date(nowMs + live.timing.revoteMs).toISOString(),
      },
      changed: true,
    };
  }

  return {
    live: {
      ...next,
      council: { ...next.council, status: "settled" },
      reveal: undefined,
      rounds,
      outcome: read,
      settledAt: new Date(settleAt).toISOString(),
    },
    changed: true,
    settledOutIds: outcome.outIds,
  };
}

export interface TonightArgs {
  seasonId: string;
  period: number;
  /** When council opens, from the season plan. */
  at: string;
  /** How many torches go out tonight across the whole season. */
  eliminations: number;
  /** Pre-merge with more than one going out: each tribe votes on its own. */
  perTribe: boolean;
  /** Everybody still playing. Players out of the game are left off by the caller. */
  players: { id: string; tribeId?: string }[];
  /** Holds immunity tonight. */
  immuneIds?: string[];
}

/**
 * The councils a period opens: one for the whole season, or one per tribe.
 *
 * Which tribe loses the extra torch when the count does not split evenly is
 * open in the PRD. Until it is settled the larger tribe takes it, since it can
 * best afford to, and the smaller tribe wins any tie on size by name order.
 * That is a stand-in, flagged in the README, not a decision.
 */
export function councilsTonight(args: TonightArgs): Council[] {
  const base = {
    seasonId: args.seasonId,
    period: args.period,
    at: args.at,
    immuneIds: args.immuneIds ?? [],
  };
  const make = (id: string, voterIds: string[], eliminations: number, tribeId?: string): Council => ({
    id,
    kind: "tribal",
    status: "open",
    voterIds,
    candidateIds: voterIds,
    eliminations: Math.max(1, eliminations),
    ballots: [],
    revoteRound: 0,
    tribeId,
    ...base,
  });

  if (!args.perTribe) {
    return [make(`p${args.period}`, args.players.map((p) => p.id), args.eliminations)];
  }

  const tribes = new Map<string, string[]>();
  for (const p of args.players) {
    if (!p.tribeId) continue;
    tribes.set(p.tribeId, [...(tribes.get(p.tribeId) ?? []), p.id]);
  }
  const bySize = [...tribes.entries()].sort(
    (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]),
  );
  const each = Math.floor(args.eliminations / Math.max(1, bySize.length));
  let extra = args.eliminations - each * bySize.length;
  return bySize.map(([tribeId, ids]) => {
    const count = each + (extra > 0 ? 1 : 0);
    extra -= 1;
    return make(`p${args.period}-${tribeId}`, ids, count, tribeId);
  });
}
