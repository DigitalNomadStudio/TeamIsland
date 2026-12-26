/**
 * Challenge engine — the types the rest of the module builds on.
 * Owns: Challenge, Pack, Entry, Dispute. See README.md for the module interface.
 *
 * Three things get confused with each other, so they get three names, which is
 * the shape [the engine proposal](../../../docs/challenges/engine-proposal.md)
 * argues for:
 *
 * - `Challenge` is the template. Reference data, written from the back office,
 *   drawn by a netball club in Bendigo and an accounting firm in Perth alike.
 * - `ChallengeInstance` is this challenge, this season, this period. It carries
 *   the twist and the seed, which must not exist in readable form before it
 *   opens or the anti-cheat story collapses.
 * - `Entry` is one player's go at an instance.
 */
import type { ChallengeKind, PeriodUnit } from "@/modules/game-core";
import type { Level } from "./levels";
import type { ChallengeType } from "./packs";

/** What a challenge is worth. Only immunity changes who can be voted out. */
export type ChallengeStake = "immunity" | "reputation" | "idol-clue" | "exile-ladder";

/**
 * How a pile of entries becomes an order. Twelve modes cover the 82 keepers in
 * the catalogue; any more is a mode per challenge, any fewer squeezes something
 * into the wrong shape.
 */
export type ScoringMode =
  /** Lowest time wins. Puzzles, mazes, anagrams. */
  | "fastest"
  /** Highest score wins. Word games, counts, hunts. */
  | "highest"
  /** Longest duration wins. The holds. */
  | "longest"
  /** Correct answers, then time taken. Every quiz. */
  | "mostCorrect"
  /** Fewest hints asked for, then time taken. Break the Code. */
  | "fewest"
  /** Smallest distance from a hidden target. Guess-the-number. */
  | "closest"
  /** Required elements present, then time. Photo briefs and lists. */
  | "checklist"
  /** Stops or rounds reached, then time. Rally and escape chains. */
  | "progress"
  /** Bracket position. */
  | "headToHead"
  /** The round you were knocked out in. */
  | "survival"
  /** Points from other players' rankings. Creative, filmed, caption. */
  | "peerVote"
  /** The organiser's score against a rubric. Builds, live nights. */
  | "judged"
  /** No ranking at all: it hands out items. The auction. */
  | "bid";

/**
 * Applied on top of the mode. This is how the PRD's fairness rule is kept:
 * physical challenges are scored on improvement, not on raw strength, so build,
 * age and fitness do not decide a season.
 */
export type Normalise =
  /** The number is the number. */
  | "raw"
  /** How far the player beat their own previous mark on this family, as a proportion. */
  | "personal-best";

/** How individual results roll up into a tribe result before the merge. */
export type Aggregate = "mean-of-best-n" | "sum-of-best-n" | "mean" | "sum" | "best";

/** What somebody with no entry is worth to their tribe. */
export type MissedCounts =
  /** The worst anybody in the game managed. The usual one. */
  | "worst"
  /** Nothing at all. For a total, where another player's worst would be a gift. */
  | "zero";

/** Whether a dead heat can be left standing. */
export type TiePolicy = "share" | "break";

/** What separated a dead heat, in the order the cascade tries them. */
export type TieBreaker =
  /** The mode's own secondary value: fewer wrong moves, time taken. */
  | "secondary"
  /** Whoever did it when it dropped. */
  | "earlier-submission"
  /** The island has been keeping score. */
  | "reputation"
  /** Seeded from the instance and the tied ids. Replayable, and announced as a draw. */
  | "draw";

export type ChallengeFormat =
  | "sequence-memory" | "pairs" | "grid-recall" | "quiz" | "peer-quiz"
  | "word-grid" | "anagram" | "slide-puzzle" | "jigsaw" | "shape-fit"
  | "ordering" | "logic-grid" | "cipher" | "count-and-code" | "maze"
  | "escape-chain" | "spot-the-one" | "spot-the-difference" | "hold"
  | "tilt-balance" | "reaction" | "guided-maze" | "allocation" | "auction"
  | "sabotage" | "turn-based-board" | "fire-paths" | "rope-tangle" | "island-bridges" | "eel-pool" | "crab-beach" | "treasure-dig" | "shell-dig" | "letter-hunt" | "guess-number" | "group-guess" | "rare-pick" | "pattern"
  | "photo-brief" | "photo-list" | "video-brief" | "caption" | "far-photo"
  | "rally-chain" | "organiser-entered";

/** What a phone sends up. Drives the submit screen and the stamp. */
export type ResultKind =
  | "score" | "duration" | "time" | "answers" | "progress"
  | "text" | "number" | "allocation" | "bid" | "media" | "ranking";

export interface Twist {
  id: string;
  /** "media" is checkable in the photo; "rule" changes how the game plays. */
  kind: "media" | "rule";
  text: string;
  /** For media twists: what the vision check looks for. */
  check?: string;
  /** Only makes sense while there are tribes, so never drawn after the merge. */
  tribesOnly?: boolean;
}

/**
 * The template. Reference data, not a season's copy of one.
 */
export interface Challenge {
  id: string;
  /** More than one, because a challenge can suit more than one audience. */
  packIds: string[];
  /** Grouping for repeat avoidance: two memory-sequence challenges share a family. */
  familyId: string;
  name: string;
  type: ChallengeType;
  /** Which planned slots it can fill. None, for one that runs on council day and makes nobody immune. */
  kinds: ChallengeKind[];
  format: ChallengeFormat;
  scoring: ScoringMode;
  normalise: Normalise;
  judging: "auto" | "peer-vote" | "organiser";
  result: ResultKind;
  media: "none" | "photo" | "video";
  /** True only for rally and sponsor stops. */
  needsLocation: boolean;
  scope: "individual" | "pairs" | "tribe";
  /** One go, or keep your best. */
  attempts: "one" | "best-of-three" | "best-of-many";
  /** The levels it can be played at. Left off, it has only the one and nothing changes it. */
  levels?: Level[];
  /** The level it is played at when nobody says otherwise. Defaults to medium. */
  level?: Level;
  /** Defaults to "break" where the slot awards immunity, "share" otherwise. */
  tiePolicy?: TiePolicy;
  aggregate?: Aggregate;
  /** Defaults to "worst". */
  missed?: MissedCounts;
  /**
   * Open for this many hours from when it opens, instead of the slot's own deadline.
   * The draw leaves out any slot too short to hold it.
   */
  openForHours?: number;
  /**
   * Who it was written for. Left off, it suits anybody. "adults" never reaches a junior
   * season. "juniors" reaches nobody at all until JUNIOR_APPROVED is switched on.
   */
  audience?: "adults" | "juniors";
  minutes: { typical: number; cap?: number };
  players: { min: number; max?: number };
  /** Night formats cannot run a booked time or a multi-day bracket. */
  units: PeriodUnit[];
  /** Pool. One is drawn when the instance opens, never before. */
  twists: Twist[];
  /** The same game every time it is dealt, with no twist drawn for it. */
  noTwist?: boolean;
  /** One twist, on every time, because it is part of the game rather than a surprise. */
  sameTwist?: boolean;
  /** Never dealt twice in a season, even when the pool runs dry. */
  oncePerSeason?: boolean;
  /** What the gold box is headed, when "The twist" isn't what it is. */
  twistName?: string;
  /**
   * What the photo or the entry has to show, for `checklist` scoring. The
   * score is how many of these are met.
   */
  checklist?: string[];
  copy: {
    drop: string;
    brief: string;
    proof: string;
    recap: string;
  };
  safetyNote?: string;
  /** Kept as a possible, and never given to a season. The picker skips it. */
  setAside?: boolean;
  /** Still being tried out on the Try it page. The picker skips it until it can run in a real season. */
  trial?: boolean;
  /** Comes before everything else and sorts the tribes. Nobody wins it and nobody is safe. */
  opensSeason?: boolean;
  /** Live-night only. Never reached by the picker. */
  inPersonOnly?: boolean;
  /**
   * Feeds off what has already happened this season, so it is worthless in
   * week one and among the best in the game by week six. The picker pushes
   * these past the merge.
   */
  seasonAware?: boolean;
}

export type InstanceStatus =
  | "scheduled"
  | "open"
  | "closed"
  | "voting"
  | "judging"
  | "settled"
  | "void";

/**
 * This challenge, this season, this period.
 *
 * `twistId` and `seed` are absent until it opens, which is the point: a twist
 * readable in advance is a twist somebody pre-made their entry for.
 */
export interface ChallengeInstance {
  id: string;
  seasonId: string;
  challengeId: string;
  periodIndex: number;
  /** Copied from PlannedChallenge, not re-derived, so a replan cannot move a live one. */
  kind: ChallengeKind;
  awardsImmunity: boolean;
  opensAt: string;
  deadlineAt: string;
  twistId?: string;
  /** Seeds the generated content, and any draw the result needs. */
  seed?: string;
  /** How hard it is, fixed when it is made so everybody gets the same. Read it with `levelOf`. */
  level?: Level;
  /** Pre-merge a tribe challenge runs once per tribe; after it, once for everyone. */
  scope: "per-tribe" | "whole-game";
  tribeIds?: string[];
  /** Tribe against tribe: who was in which tribe when it opened, so an old result still adds up. */
  tribeOf?: Record<string, string>;
  status: InstanceStatus;
  /** Who could have entered. Frozen at open, so a mid-period departure cannot shift it. */
  eligiblePlayerIds: string[];
  /**
   * Exile Island, doing the same challenge on a ladder of its own. Frozen at
   * open like the main field, and never ranked against it. A return duel has
   * Exile Island in `eligiblePlayerIds` instead: it is their challenge alone.
   */
  exilePlayerIds?: string[];
  /** The twist as the players were shown it, kept for the bunker. */
  twist?: string;
  /**
   * For a challenge in two parts, when the second part opens. Best Caption: when
   * the captions shut and the votes start. Who Said What: when the answers are all
   * in and everybody says who said what. Halfway to the deadline when it opens,
   * and moved with everything else by "Run it now".
   */
  partTwoAt?: string;
  /** Buried Treasure: when each round of digs lands. Moved with everything else by "Run it now". */
  digsAt?: string[];
  result?: ChallengeResult;
}

/**
 * Stamped onto every entry at the moment it is taken, inside the app.
 *
 * In-app camera only, no gallery uploads. The stamp is the anti-cheat, so it is
 * part of the entry rather than metadata hanging off a photo somewhere.
 */
export interface EntryStamp {
  seasonId: string;
  instanceId: string;
  playerId: string;
  /** Split date from time because both get shown, and on different screens. */
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  takenAt: string; // ISO, the authoritative one
  gps?: { lat: number; lng: number; accuracy?: number };
  /** The twist as the player was shown it, so the bunker can check they met it. */
  twist?: string;
}

/** Where the media came from. Anything but the in-app camera is refused. */
export type EntrySource = "in-app-camera" | "gallery" | "unknown";

export type EntryStatus =
  | "submitted"
  | "scored"
  | "disputed"
  | "struck"
  | "missed";

export interface Entry {
  id: string;
  seasonId: string;
  instanceId: string;
  playerId: string;
  tribeId?: string;
  source: EntrySource;
  stamp: EntryStamp;
  status: EntryStatus;
  /** The mode's raw comparable number. Null until it is scored. */
  score: number | null;
  /** The mode's secondary, used before the cascade reaches submission time. */
  secondary?: number | null;
  /** After normalising. Equals `score` where normalise is "raw". */
  normalisedScore?: number | null;
  /** Something came in but the task was not finished. */
  partial: boolean;
  /** Which go this was. */
  attempt?: number;
  /** What the server decided on its own. The first thing the bunker reads. */
  autoChecks?: AutoCheck[];
  /**
   * For a challenge scored on what everybody did, what this player put in. The
   * score stays null until the deadline, when it is worked out from all of them.
   * See `together.ts`.
   */
  answer?: GroupAnswer;
  /** The Long Word: the word itself, so everybody can see it on the ladder and argue about it. */
  word?: string;
  submittedAt: string; // ISO
}

/**
 * What a player put into a challenge nobody can score alone. Best Caption and
 * Who Said What come in two parts, so either half can be missing.
 */
export type GroupAnswer =
  /** Read the Room. Player ids, most likely first. */
  | { kind: "order"; order: string[] }
  /** Split the Difference. */
  | { kind: "number"; value: number }
  /** Best Caption. `id` is made up when it is written, so it says nothing about whose it is. `picks` are writers' player ids, favourite first. */
  | { kind: "caption"; id?: string; text?: string; picks?: string[] }
  /** Am I Unique: one answer a question, null where the clock ran out. */
  | { kind: "unique"; picks: (string | null)[] }
  /** Who Said What. Part one is `said`; part two is `guesses`, a player id for each question asked, and how long that took. */
  | { kind: "said"; said?: { questionId: string; said: string }[]; guesses?: string[]; ms?: number }
  /** Buried Treasure: how many digs they have used. The bags they found are the score. */
  | { kind: "digs"; used: number };

export type EntryRefusal =
  | "past-deadline"
  | "not-yet-open"
  | "not-in-app-camera"
  | "twist-not-met"
  | "no-stamp"
  | "wrong-challenge"
  | "wrong-player"
  | "not-eligible";

/**
 * What the server can decide about an entry on its own, before any person
 * looks at it. The bunker reads these first.
 */
export type AutoCheckName =
  | "stamp"
  | "in-app-camera"
  | "inside-deadline"
  | "location"
  | "twist";

/**
 * `pending` is a real answer and not a missing one: the twist check needs a
 * vision model on the server, so an entry can be accepted and ranked with that
 * one still outstanding.
 */
export type AutoCheckVerdict = "pass" | "fail" | "pending" | "not-applicable";

export interface AutoCheck {
  name: AutoCheckName;
  verdict: AutoCheckVerdict;
  /** Plain words. Shown to the player, and to the panel if it gets that far. */
  note: string;
}

export interface EntryCheck {
  ok: boolean;
  reason?: EntryRefusal;
  /** Safe to show the player who tried. */
  message?: string;
}

/**
 * One line of the ladder.
 *
 * A player who never submitted is a `state`, not a number. Scoring them zero
 * would sometimes put them above a negative score, and a player who tried and
 * did badly is always above a player who did not try.
 */
export interface Standing {
  playerId: string;
  rank: number;
  /** The comparable number after normalising. Null for a non-submitter. */
  value: number | null;
  state: "scored" | "did-not-submit" | "voided";
}

export interface ChallengeResult {
  instanceId: string;
  settledAt: string;
  /** Best first. Non-submitters are in here, last, in a block. */
  standings: Standing[];
  immunePlayerIds: string[];
  tribeStandings?: { tribeId: string; value: number; rank: number }[];
  /** Set when a dead heat had to be separated, and how. Auditable on purpose. */
  tieBreaks?: { playerIds: string[]; brokenBy: TieBreaker }[];
  /** Set when immunity went unawarded, with the reason in plain words. */
  immunityUnawarded?: string;
  /** Plain English for the host's immunity-result duty. */
  summary: string;
}

/**
 * A bunker request. Never one player's: somebody raises it and somebody else
 * backs it. Decision, 6 December 2026.
 */
export type BunkerStatus = "awaiting-backer" | "open" | "with-panel" | "settled" | "closed";

/**
 * Which rule the entry is said to break. A short list rather than free text, so
 * the host knows what to check and both sides can read the rule as written.
 * The team's own words go in `grounds` beside it.
 */
export type BunkerGround = "stamp" | "window" | "location" | "twist" | "brief" | "colour" | "question" | "word";

/** The host checks the stamp, the GPS and the twist, and nothing else. */
export type HostCall = "stands" | "struck" | "unclear";

/** A tie leaves the entry standing: the burden is on the team that raised it. */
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
  period: number;
  raisedById: string;
  /** Absent while it waits for somebody to back it. */
  secondedById?: string;
  /** The tribe raising it, or undefined after the merge. */
  tribeId?: string;
  /** The rule it is said to break. Absent on requests from before the list existed. */
  ground?: BunkerGround;
  grounds: string;
  status: BunkerStatus;
  hostCall?: HostCall;
  votes: BunkerVote[];
  verdict?: BunkerVerdict;
  /** True when the request was upheld, which returns it to the team. */
  upheld?: boolean;
  raisedAt: string;
  /** When somebody backed it, which is when the host looked at it. */
  backedAt?: string;
  /** When the host's call sent it to the panel. The panel's day runs from here. */
  sentToPanelAt?: string;
  /** True when it needed the panel and there was no panel yet. */
  noPanel?: boolean;
  settledAt?: string;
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
  | "own-tribe-entry"
  | "other-tribe-entry"
  | "too-late"
  | "not-waiting";

export interface BunkerCheck {
  ok: boolean;
  reason?: BunkerRefusal;
  message?: string;
}

export interface BunkerAllowance {
  total: number;
  spent: number;
  left: number;
}
