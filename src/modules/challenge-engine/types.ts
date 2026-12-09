/**
 * Challenge engine — the types the rest of the module builds on.
 * Owns: Challenge, Pack, Entry, Dispute. See README.md for the module interface.
 */
import type { ChallengeType } from "./packs";

/** What a challenge is worth. Only immunity changes who can be voted out. */
export type ChallengeStake = "immunity" | "reputation" | "idol-clue" | "exile-ladder";

export interface Challenge {
  id: string;
  seasonId: string;
  packId: string;
  type: ChallengeType;
  name: string;
  /** What the player is asked to do, in plain words. */
  brief: string;
  stakes: ChallengeStake[];
  opensAt: string; // ISO
  deadlineAt: string; // ISO
  /** The twist drawn for the day. Empty until the challenge opens. */
  twist?: string;
  /** Pre-merge a challenge runs per tribe; after the merge there is one. */
  perTribe: boolean;
}

/**
 * Stamped onto every entry at the moment it is taken, inside the app.
 *
 * Decision (5 Dec 2026): in-app camera only, no gallery uploads. The stamp is
 * the anti-cheat, so it is part of the entry rather than metadata hanging off a
 * photo somewhere.
 */
export interface EntryStamp {
  seasonId: string;
  challengeId: string;
  playerId: string;
  /** Split date from time because both get shown, and on different screens. */
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  takenAt: string; // ISO, the authoritative one
  gps?: { lat: number; lng: number };
  /** The twist as the player was shown it, so the bunker can check they met it. */
  twist?: string;
}

/** Where the media came from. Anything but the in-app camera is refused. */
export type EntrySource = "in-app-camera" | "gallery" | "unknown";

export type EntryStatus =
  /** Taken and submitted, waiting on the host to score it. */
  | "submitted"
  /** Scored and standing. */
  | "scored"
  /** Sent to the bunker and not yet ruled on. */
  | "disputed"
  /** The bunker struck it, or it broke a proof rule. */
  | "struck"
  /** Nothing came in before the deadline. */
  | "missed";

export interface Entry {
  id: string;
  seasonId: string;
  challengeId: string;
  playerId: string;
  tribeId?: string;
  source: EntrySource;
  stamp: EntryStamp;
  status: EntryStatus;
  /** Set by the host or a judged vote. Null until it is scored. */
  score: number | null;
  /** True when the player got something in but did not finish the task. */
  partial: boolean;
  submittedAt: string; // ISO
}

export type EntryRefusal =
  | "past-deadline"
  | "not-yet-open"
  | "not-in-app-camera"
  | "twist-not-met"
  | "no-stamp"
  | "wrong-challenge"
  | "wrong-player";

export interface EntryCheck {
  ok: boolean;
  reason?: EntryRefusal;
  /** Safe to show the player who tried. */
  message?: string;
}

export interface ScoredEntry {
  entry: Entry;
  score: number;
  /** 1-based, shared on a dead heat. */
  rank: number;
}

/**
 * What to do when nobody finished the task. Open in the PRD: immunity
 * unawarded, or to the best partial attempt.
 */
export type NoCompletionRule = "unawarded" | "best-partial";

/** What to do when the top score is a dead heat. */
export type ImmunityTieRule = "share" | "nobody";

export interface ImmunityResult {
  challengeId: string;
  /** Who cannot be voted out. More than one pre-merge, or on a shared dead heat. */
  immuneIds: string[];
  /** The ladder behind the result, best first. */
  standings: ScoredEntry[];
  /** True when nobody finished and the rule left it unawarded. */
  unawarded: boolean;
  /** Plain English for the host's immunity-result duty. */
  summary: string;
}

/**
 * A bunker request. Never one player's: somebody raises it and somebody else
 * backs it. Decision, 6 December 2026.
 */
export type BunkerStatus =
  /** Raised and seconded, waiting on the host's first call. */
  | "open"
  /** The host could not settle it, so the panel is voting. */
  | "with-panel"
  /** Ruled on. */
  | "settled"
  /** Withdrawn, or the entry was struck for another reason first. */
  | "closed";

/** The host checks the stamp, the GPS and the twist, and nothing else. */
export type HostCall = "stands" | "struck" | "unclear";

/** What the bunker decided. A tie leaves the entry standing: the burden is on the team that raised it. */
export type BunkerVerdict = "stands" | "struck";

export interface BunkerVote {
  requestId: string;
  /** A panel member: anybody out of the season, Exile Island or jury. */
  voterId: string;
  verdict: BunkerVerdict;
  castAt: string;
}

export interface BunkerRequest {
  id: string;
  seasonId: string;
  entryId: string;
  /** The period it was raised in. */
  period: number;
  raisedById: string;
  secondedById: string;
  /** The tribe raising it, or undefined after the merge. */
  tribeId?: string;
  /** What the team says is wrong, in their words. */
  grounds: string;
  status: BunkerStatus;
  hostCall?: HostCall;
  votes: BunkerVote[];
  verdict?: BunkerVerdict;
  /** True when the request was upheld, which returns it to the team. */
  upheld?: boolean;
  raisedAt: string;
}

export type BunkerRefusal =
  | "no-seconder"
  | "seconder-is-raiser"
  | "not-the-same-team"
  | "raiser-not-in-play"
  | "seconder-not-in-play"
  | "own-entry"
  | "none-left"
  | "already-raised"
  | "entry-not-scorable"
  | "own-tribe-entry";

export interface BunkerCheck {
  ok: boolean;
  reason?: BunkerRefusal;
  message?: string;
}

export interface BunkerAllowance {
  /** How many a team starts a season with. */
  total: number;
  /** Raised and not upheld. An upheld request comes back. */
  spent: number;
  left: number;
}
