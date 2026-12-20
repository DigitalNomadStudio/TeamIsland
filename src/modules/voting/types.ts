/**
 * Voting — tribal council and the jury vote at the finale.
 * Owns: Ballot, Council, Vote. See README.md for the module interface.
 *
 * Two councils, one model. A tribal council votes somebody out; the jury council
 * votes a winner in. They differ in who may vote, who may be named and what the
 * result means, and all three of those are fields rather than code paths.
 */

/** A tribal council sends a torch out. A jury council crowns the season. */
export type CouncilKind = "tribal" | "jury";

export type CouncilStatus =
  /** Ballots are being cast. Nobody, the organiser included, may read them yet. */
  | "open"
  /** The first count could not separate the candidates. The untied vote again. */
  | "revote"
  /** The count is settled and the outcome is readable. */
  | "settled"
  /** Called off: an evacuation emptied it, or the organiser pulled it. */
  | "abandoned";

export interface Ballot {
  councilId: string;
  voterId: string;
  candidateId: string;
  castAt: string; // ISO timestamp
  /** 0 for the first count, 1 for the first revote, and so on. */
  round: number;
}

/**
 * Why a ballot was refused. Each one has a plain-English message a player can be
 * shown; none of them says who else has voted or how.
 */
export type BallotRefusal =
  | "council-closed"
  | "not-a-voter"
  | "not-a-candidate"
  | "candidate-immune"
  | "self-vote"
  | "sitting-out-revote";

export interface BallotCheck {
  ok: boolean;
  reason?: BallotRefusal;
  /** Safe to show the player who tried. Never names another player's vote. */
  message?: string;
}

/**
 * One council, open or settled. Who may vote, who may be named and how many
 * torches go out are all fields: a tribal council pre-merge, a tribal council
 * after it and the jury vote at the finale are the same object with different
 * lists in it.
 *
 * Ballots live here but nothing on this object reads them. Use `tally` or
 * `revealSteps`, both of which take a round, so there is no way to read the
 * count early by accident.
 */
export interface Council {
  id: string;
  seasonId: string;
  kind: CouncilKind;
  period: number;
  /** The tribe voting. Left off after the merge, when there is one council. */
  tribeId?: string;
  at: string; // ISO timestamp
  status: CouncilStatus;
  /** Who may cast a ballot. */
  voterIds: string[];
  /** Who may be named. */
  candidateIds: string[];
  /** Holds immunity, so cannot be named tonight. */
  immuneIds: string[];
  /** How many torches go out here. Per tribe, pre-merge. */
  eliminations: number;
  ballots: Ballot[];
  /** 0 until a tie forces a second vote. */
  revoteRound: number;
  /** Set when a revote opens: the only players who can be named in it. */
  revoteCandidateIds?: string[];
  /** How many of the tied go out on the revote. */
  revoteSlots?: number;
  /**
   * Who the earlier count already sent out. Set by `openRevote`, so a revote
   * outcome still names every torch going out tonight rather than only the ones
   * the second vote settled.
   */
  settledOutIds?: string[];
}

export interface TallyLine {
  candidateId: string;
  votes: number;
}

/**
 * One ballot in the reveal, with the count as it stands after it is read.
 *
 * The one-at-a-time reveal is the drama of the whole product, so the running
 * count is built here rather than left to a screen to accumulate: the host duty
 * `vote-reveal` is handed these in order and must never run ahead of them.
 */
export interface RevealStep {
  index: number; // 1-based, the order it is read in
  ballot: Ballot;
  /** The count after this ballot, highest first. */
  runningTally: TallyLine[];
  /** No ballot still unread can change who goes. The room knows before the host says it. */
  decisive: boolean;
}

/**
 * How a tie was separated. In order of use, and the order matters: a revote is
 * the drama, reputation is the fallback that still feels earned, and the draw is
 * there so a season can never jam.
 */
export type TieBreak =
  /** Everybody not tied votes again, and only the tied players can be named. */
  | "revote"
  /** The island has been keeping score. Lowest reputation goes. */
  | "reputation"
  /** A seeded draw, replayable and auditable. Last resort only. */
  | "draw"
  /** The tied throw a dice, highest number taken, thrown again until one is ahead. */
  | "dice";

/** One throw of the dice: everybody still level throws once. */
export interface DiceThrow {
  rolls: { playerId: string; roll: number }[];
}

/**
 * What a tie-break does, as a season setting rather than a hard rule.
 *
 * Nothing in the PRD settles this, so the default is the one that reads best:
 * one revote, then the ladder. Les's call to change.
 */
export type TieBreakRule =
  | "revote-then-reputation"
  /** Skip the revote. Useful for a Blitz season where a council is minutes long. */
  | "reputation"
  | "revote-then-draw"
  /**
   * The jury's rule, Les's call of 21 December 2026: one revote between the tied,
   * and if that is level too they throw a dice, the larger number wins, and they
   * keep throwing until somebody is ahead.
   */
  | "revote-then-dice";

export interface CouncilOutcome {
  councilId: string;
  /** Who goes. Ordered by the count, heaviest first. */
  outIds: string[];
  tally: TallyLine[];
  /** Candidates the count could not separate. Empty when it was clean. */
  tiedIds: string[];
  tieBreak?: TieBreak;
  /** Every throw, in order, when the dice settled it. */
  dice?: DiceThrow[];
  /** True when a revote has to run before anybody is out. */
  needsRevote: boolean;
  /** Voters who cast nothing. A no-show is not a vote. */
  abstainedIds: string[];
  /** Plain English for the host and the big screen. Never the show's words. */
  summary: string;
}

/**
 * A seat on the jury. Late exits judge; the Exile Island champion gets the seat
 * that makes the jury odd, so it cannot tie.
 * Decision, 7 December 2026. See docs/exile-island.md.
 */
export interface JurySeat {
  playerId: string;
  /** The period their torch went out. Undefined for the Exile champion. */
  leftAtPeriod?: number;
  /** The seventh vote in a Classic season, and the reason the jury is odd. */
  isExileChampion: boolean;
}

export interface JuryOutcome {
  councilId: string;
  /** Undefined only when the jury somehow tied, which takes an evacuation. */
  winnerId?: string;
  tally: TallyLine[];
  /**
   * Should always be empty: the jury is built odd on purpose. An evacuated juror
   * can still make it even, so this is checked rather than assumed.
   */
  tiedIds: string[];
  abstainedIds: string[];
  summary: string;
}
