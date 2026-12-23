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
import { juryTieOptions, jurySummary } from "./jury";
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
  /** Every throw, when the dice settled it. Shown, because everybody wants to see it. */
  dice?: CouncilOutcome["dice"];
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
  /**
   * Hidden idols that were played, and how many votes each one cancelled. Only here
   * once voting has closed: until then nobody is told one has been played.
   */
  idols?: { playerId: string; votes: number }[];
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
    ...(outcome.dice ? { dice: outcome.dice } : {}),
    needsRevote: outcome.needsRevote,
    abstained: outcome.abstainedIds.length,
    summary: outcome.summary,
  };
}

/**
 * Why somebody cannot play a hidden idol right now, or null when they can. Whether they
 * have one is the caller's to know. `playedIds` are the ones already in tonight.
 *
 * An idol takes its owner off the list of who can go, so one that would leave fewer
 * people than there are torches to put out is refused.
 */
export function idolRefusal(live: LiveCouncil, playerId: string, playedIds: string[], nowMs: number): string | null {
  const { council } = live;
  if (council.kind !== "tribal" || !council.voterIds.includes(playerId)) return "You're not at this council, so keep it for one you are at.";
  if (!votingOpen(live, nowMs) || council.revoteRound > 0) return "It's too late to play it tonight. You still have it.";
  if (council.immuneIds.includes(playerId)) return "You're already safe tonight. Keep it for another council.";
  if (playedIds.includes(playerId)) return "It's already played. You're safe tonight.";
  const safe = new Set([...council.immuneIds, ...playedIds, playerId]);
  const left = council.candidateIds.filter((id) => !safe.has(id)).length;
  return left < council.eliminations ? "There aren't enough people here tonight for an idol to work. You still have it." : null;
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
  /** Who has played a hidden idol tonight. It counts from the moment voting closes. */
  idolIds: string[] = [],
): AdvanceResult {
  const status = live.council.status;
  if (status !== "open" && status !== "revote") return { live, changed: false };

  let next = live;
  const round = live.council.revoteRound;
  if (!live.reveal && round === 0 && idolIds.length > 0 && nowMs >= Date.parse(live.closesAt)) {
    next = {
      ...live,
      council: { ...live.council, immuneIds: [...new Set([...live.council.immuneIds, ...idolIds])] },
      idols: idolIds.map((playerId) => ({
        playerId,
        votes: ballots.filter((b) => b.round === 0 && b.candidateId === playerId).length,
      })),
    };
  }
  // A vote against somebody who played an idol was never cast, as far as the count goes.
  const cancelled = new Set((next.idols ?? []).map((i) => i.playerId));
  const council = withBallots(
    next,
    ballots.filter((b) => !cancelled.has(b.candidateId)),
  );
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

  // The jury crowns somebody, so a tie goes the other way up. See juryTieOptions.
  const isJury = council.kind === "jury";
  const settleWith = isJury ? juryTieOptions(options) : options;
  const outcome = settleCouncil(council, { ...settleWith, seed: options.seed ?? live.seed });
  const read = withIdols(next, outcome, isJury ? { ...readOutcome(outcome), summary: jurySummary(outcome) } : readOutcome(outcome));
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

/** The count, put right for votes an idol cancelled: those people did vote. */
function withIdols(live: LiveCouncil, outcome: CouncilOutcome, read: ReadOutcome): ReadOutcome {
  const votes = (live.idols ?? []).reduce((sum, i) => sum + i.votes, 0);
  if (votes === 0 || live.council.revoteRound > 0) return read;
  const nothingLeft = outcome.needsRevote && outcome.tally.every((l) => l.votes === 0);
  return {
    ...read,
    abstained: Math.max(0, read.abstained - votes),
    ...(nothingLeft ? { summary: "The idol cancelled every vote. The vote runs again." } : {}),
  };
}

export interface TonightArgs {
  seasonId: string;
  period: number;
  /** When council opens, from the season plan. */
  at: string;
  /** How many torches go out tonight. */
  eliminations: number;
  /** Before the merge, the tribe that lost the week's big challenge. Only they vote. */
  losingTribeId?: string;
  /** Everybody still playing. Players out of the game are left off by the caller. */
  players: { id: string; tribeId?: string }[];
  /** Holds immunity tonight. */
  immuneIds?: string[];
}

/** Fewer than this left standing after the torches go out and a tribe cannot vote alone. */
const LEFT_IN_A_TRIBE = 2;

/**
 * The council a period opens: the losing tribe's before the merge, everybody's after
 * it. A tribe that evacuations have left too small to vote alone is joined by the
 * other one, so a council is never two people pointing at each other.
 */
export function councilsTonight(args: TonightArgs): Council[] {
  const losers = args.losingTribeId ? args.players.filter((p) => p.tribeId === args.losingTribeId) : [];
  const alone = losers.length >= args.eliminations + LEFT_IN_A_TRIBE;
  const voterIds = (alone ? losers : args.players).map((p) => p.id);
  return [
    {
      id: alone ? `p${args.period}-${args.losingTribeId}` : `p${args.period}`,
      seasonId: args.seasonId,
      period: args.period,
      kind: "tribal",
      at: args.at,
      status: "open",
      voterIds,
      candidateIds: voterIds,
      immuneIds: (args.immuneIds ?? []).filter((id) => voterIds.includes(id)),
      eliminations: Math.max(1, args.eliminations),
      ballots: [],
      revoteRound: 0,
      tribeId: alone ? args.losingTribeId : undefined,
    },
  ];
}
