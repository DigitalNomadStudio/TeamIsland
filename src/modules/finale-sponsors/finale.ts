/**
 * The finale: the last two or three standing, a word each to the jury, the jury
 * vote, and the winner.
 *
 * Nothing in here keeps time. The finale has no date in the plan, and a trial game
 * runs one thing after the next, so the organiser moves it on: open the finale, open
 * the jury vote, and, if a juror has gone quiet, read the votes now. The vote also
 * closes by itself the moment every juror is in. The reading itself is the live
 * council's clock, the same one tribal council uses, so every phone sees the same
 * vote at the same moment.
 *
 * Remote is the base system. In person is the same flow on one device on the big
 * screen, so nothing here changes with `finaleMode`.
 *
 * Pure. The caller passes the time in.
 */
import { activePlayers, type Player, type Season } from "@/modules/game-core";
import {
  jurySeats,
  juryWarning,
  openJuryCouncil,
  openLive,
  votingOpen,
  type JurySeat,
  type LiveCouncil,
  type LiveTiming,
} from "@/modules/voting";

/** The jury council's id. One finale a season, so one name. */
export const FINALE_COUNCIL_ID = "finale";

/** The finale document's id, under seasons/{id}/finale. */
export const FINALE_DOC_ID = "state";

/** Long on purpose: the organiser, or the last juror's vote, closes it. */
export const FINALE_TIMING: LiveTiming = {
  votingMs: 24 * 60 * 60_000,
  revoteMs: 24 * 60 * 60_000,
  revealEveryMs: 8_000,
};

/** How long a finalist's word to the jury can be. About a text message and a half. */
export const WORDS_MAX = 400;

/** The last two or three. Anything else is not a finale yet. */
const MOST_FINALISTS = 3;
const FEWEST_FINALISTS = 2;

export interface FinaleWord {
  playerId: string;
  body: string;
  at: string;
}

/** The finale document every player can read. It never holds a vote. */
export interface Finale {
  seasonId: string;
  openedAt: string;
  openedBy: string;
  finalistIds: string[];
  /** In the order their torches went out, the Exile champion last. */
  jury: JurySeat[];
  /** Shown to whoever runs the season before they open the vote. */
  warning?: string;
  words: FinaleWord[];
  /** Set when the jury vote opens. */
  councilId?: string;
  voteOpenedAt?: string;
  /** How many jurors have voted this round. A count, never who. */
  votesIn: number;
  winnerId?: string;
  crownedAt?: string;
  /** What the host has already said, so a line is never posted twice. */
  said: { open?: boolean; vote?: boolean; winner?: boolean };
}

export type FinaleStage =
  /** Torches still to go out, or a council still running. */
  | "not-yet"
  /** The last ones are standing. Waiting on whoever runs the season. */
  | "ready"
  /** The finalists are having their say to the jury. */
  | "words"
  /** The jury is voting, or voting again. */
  | "voting"
  /** The votes are being read. */
  | "reading"
  | "crowned";

export interface Readiness {
  ready: boolean;
  /** Why not, in words for the screen. */
  reason?: string;
  finalistIds: string[];
  jury: JurySeat[];
  warning?: string;
}

export interface ReadinessArgs {
  season: Season;
  players: Player[];
  /** Every council the season has had. Only whether one is still running matters. */
  councils: Pick<LiveCouncil, "council">[];
}

/**
 * Can the finale open? Once the last council has settled and two or three are left.
 *
 * Goes on who is actually left, not on the plan's count, because a trial game runs
 * without the calendar and an evacuation can change the arithmetic. A count that is
 * not the one the season was set for is a warning, not a stop.
 */
export function finaleReadiness({ season, players, councils }: ReadinessArgs): Readiness {
  const finalistIds = activePlayers(players).map((p) => p.id);
  const jury = jurySeats({ players, exileChampionId: season.exileChampionId });
  const no = (reason: string): Readiness => ({ ready: false, reason, finalistIds, jury });

  if (season.status !== "running" && season.status !== "final") {
    return no(season.status === "complete" ? "This season is over." : "The season has not started.");
  }
  const running = councils.some(
    (c) => c.council.kind === "tribal" && (c.council.status === "open" || c.council.status === "revote"),
  );
  if (running) return no("A tribal council is still running. The finale opens once it has settled.");
  if (finalistIds.length > MOST_FINALISTS) {
    return no(`${finalistIds.length} players are still in. The finale is for the last ${season.setup.finalistCount}.`);
  }
  if (finalistIds.length < FEWEST_FINALISTS) {
    return no("There have to be at least two players left for a finale.");
  }
  const jurors = jury.filter((s) => !finalistIds.includes(s.playerId));
  if (jurors.length === 0) return no("There is nobody on the jury yet.");

  const warnings: string[] = [];
  if (finalistIds.length !== season.setup.finalistCount) {
    warnings.push(
      `The season was set for a final ${season.setup.finalistCount}, and ${finalistIds.length} are left. The finale runs with ${finalistIds.length}.`,
    );
  }
  const seatWarning = juryWarning(jurors, finalistIds.length);
  if (seatWarning) warnings.push(`${seatWarning} If it does, the jurors vote again between the tied.`);
  return { ready: true, finalistIds, jury: jurors, warning: warnings.join(" ") || undefined };
}

export type Refused = { ok: false; message: string };

/** Open the finale. The finalists can have their say from now. */
export function openFinale(
  args: ReadinessArgs & { by: string; nowMs: number; existing?: Finale | null },
): { ok: true; finale: Finale } | Refused {
  if (args.existing) return { ok: false, message: "The finale is already open." };
  const readiness = finaleReadiness(args);
  if (!readiness.ready) return { ok: false, message: readiness.reason ?? "The finale cannot open yet." };
  return {
    ok: true,
    finale: {
      seasonId: args.season.id,
      openedAt: new Date(args.nowMs).toISOString(),
      openedBy: args.by,
      finalistIds: readiness.finalistIds,
      jury: readiness.jury,
      ...(readiness.warning ? { warning: readiness.warning } : {}),
      words: [],
      votesIn: 0,
      said: {},
    },
  };
}

/**
 * A finalist's word to the jury. One each, and saying it again replaces it, until
 * the vote opens. The only thing a player still in can say to the jury, and everybody
 * reads it: the jury is sealed off from the main game all season, and the finale is
 * not where that changes into a private word.
 */
export function sayToJury(
  finale: Finale,
  playerId: string,
  body: string,
  nowMs: number,
): { ok: true; finale: Finale } | Refused {
  if (!finale.finalistIds.includes(playerId)) {
    return { ok: false, message: "Only the finalists speak to the jury." };
  }
  if (finale.councilId) return { ok: false, message: "The jury is already voting. Your words are in." };
  const text = body.trim().replace(/\s+\n/g, "\n");
  if (!text) return { ok: false, message: "Write something first." };
  if (text.length > WORDS_MAX) {
    return { ok: false, message: `Keep it to ${WORDS_MAX} letters. That one is ${text.length}.` };
  }
  const word: FinaleWord = { playerId, body: text, at: new Date(nowMs).toISOString() };
  return {
    ok: true,
    finale: { ...finale, words: [...finale.words.filter((w) => w.playerId !== playerId), word] },
  };
}

/**
 * Open the jury vote. A finalist who has not said anything goes in without words:
 * the organiser decides when the talking is done.
 */
export function openJuryVote(args: {
  finale: Finale;
  season: Season;
  nowMs: number;
  seed: number;
}): { ok: true; finale: Finale; live: LiveCouncil } | Refused {
  const { finale, season, nowMs } = args;
  if (finale.councilId) return { ok: false, message: "The jury vote is already open." };
  const at = new Date(nowMs).toISOString();
  const council = openJuryCouncil({
    id: FINALE_COUNCIL_ID,
    seasonId: season.id,
    period: season.plan.finalePeriod,
    at,
    seats: finale.jury,
    finalistIds: finale.finalistIds,
  });
  if (council.voterIds.length === 0) return { ok: false, message: "There is nobody on the jury to vote." };
  const live = openLive({ council, openedAtMs: nowMs, seed: args.seed, timing: FINALE_TIMING });
  return { ok: true, finale: { ...finale, councilId: council.id, voteOpenedAt: at, votesIn: 0 }, live };
}

/**
 * Close the vote now and start reading. For a juror who has gone quiet: the votes
 * that are in are read, and a juror who did not vote is counted as not voting.
 */
export function readVotesNow(live: LiveCouncil, nowMs: number): LiveCouncil {
  if (!votingOpen(live, nowMs)) return live;
  return { ...live, closesAt: new Date(nowMs).toISOString() };
}

/** Every juror who can vote this round has voted. */
export function everyJurorIn(live: LiveCouncil, votesIn: number): boolean {
  return votesIn >= live.council.voterIds.length;
}

/** Where the finale is. `ready` comes from `finaleReadiness`. */
export function finaleStage(finale: Finale | null, live: LiveCouncil | null, ready: boolean): FinaleStage {
  if (finale?.winnerId) return "crowned";
  if (!finale) return ready ? "ready" : "not-yet";
  if (!finale.councilId || !live) return "words";
  if (live.council.status === "settled") return "crowned";
  return live.reveal ? "reading" : "voting";
}

/**
 * The jury has settled. The winner is the winner, the others are finalists, and
 * the season is complete.
 */
export function crown(
  finale: Finale,
  winnerId: string,
  nowMs: number,
): { finale: Finale; statuses: { playerId: string; status: "winner" | "finalist" }[] } {
  return {
    finale: { ...finale, winnerId, crownedAt: new Date(nowMs).toISOString() },
    statuses: finale.finalistIds.map((playerId) => ({
      playerId,
      status: playerId === winnerId ? "winner" : "finalist",
    })),
  };
}

/** What a finalist wrote, if they did. */
export function wordsOf(finale: Finale, playerId: string): FinaleWord | undefined {
  return finale.words.find((w) => w.playerId === playerId);
}
