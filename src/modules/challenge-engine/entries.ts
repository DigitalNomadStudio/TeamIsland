/**
 * Entries: opening an instance, the stamp, the window and the proof rules.
 *
 * The anti-cheat lives here and it is deliberately boring. In-app camera only,
 * every entry stamped, a twist drawn when the instance opens so nothing can be
 * pre-made, and a deadline that does not move.
 *
 * Nothing reads a clock: the caller passes the moment in, the same rule the
 * planner follows. The twist is drawn by `openInstance` and not before, because
 * a twist readable in advance is a twist somebody has already filmed for.
 */
import { digTimes } from "./dig";
import { levelFor, type LevelChoice } from "./levels";
import { PROOF_RULES } from "./packs";
import type {
  Challenge,
  ChallengeFormat,
  ChallengeInstance,
  Entry,
  EntryCheck,
  EntryRefusal,
  EntrySource,
  EntryStamp,
  Twist,
} from "./types";

const REFUSAL_MESSAGES: Record<EntryRefusal, string> = {
  "past-deadline": "The deadline has gone. This one did not make it.",
  "not-yet-open": "This challenge has not opened yet.",
  "not-in-app-camera": "Entries have to be taken in the app. A photo from your gallery will not count.",
  "twist-not-met": "The twist is not in your entry. Have another go.",
  "no-stamp": "Something went wrong stamping this entry. Try again.",
  "wrong-challenge": "That entry belongs to a different challenge.",
  "wrong-player": "That entry was stamped for somebody else.",
  "not-eligible": "You are not in this challenge.",
};

/**
 * The fallback twist pool, used by a challenge that carries none of its own.
 * Nothing in it assumes a sport, a body or a place.
 */
export const TWISTS: Twist[] = [
  { id: "t-fingers", kind: "media", text: "Hold up three fingers somewhere in the shot", check: "three raised fingers" },
  { id: "t-blue", kind: "media", text: "Include something blue", check: "a blue object" },
  { id: "t-tribe", kind: "rule", text: "Say the name of your tribe out loud" },
  { id: "t-date", kind: "media", text: "Have today's date written down and visible", check: "today's date, written" },
  { id: "t-second", kind: "media", text: "Include a second person, even just a hand", check: "a second person" },
  { id: "t-sitting", kind: "rule", text: "Start the entry sitting down" },
  { id: "t-arms", kind: "rule", text: "Finish the entry with both arms up" },
  { id: "t-round", kind: "media", text: "Include something round", check: "a round object" },
  { id: "t-day", kind: "rule", text: "Say what day it is before you start" },
  { id: "t-colour", kind: "media", text: "Have your bandana or tribe colour in shot", check: "the tribe colour" },
  { id: "t-bin", kind: "media", text: "Include something you would normally throw away", check: "a discarded item" },
  { id: "t-count", kind: "rule", text: "Count to three out loud at the start" },
];

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return Math.abs(h);
}

/**
 * Draw the twist for an instance. Seeded, so every player in the season is
 * given the same one and it can be replayed afterwards.
 */
export function drawTwist(challenge: Challenge, seed: string, tribes = false): Twist {
  const own = challenge.twists.filter((t) => tribes || !t.tribesOnly);
  const pool = own.length > 0 ? own : TWISTS;
  return pool[hash(`${challenge.id}:${seed}`) % pool.length];
}

export interface OpenInstanceArgs extends LevelChoice {
  id: string;
  seasonId: string;
  challenge: Challenge;
  periodIndex: number;
  kind: ChallengeInstance["kind"];
  awardsImmunity: boolean;
  opensAt: string;
  deadlineAt: string;
  scope: "per-tribe" | "whole-game";
  tribeIds?: string[];
  tribeOf?: Record<string, string>;
  /** Who could have entered. Frozen here, so a mid-period departure cannot shift it. */
  eligiblePlayerIds: string[];
  /** Exile Island, on its own ladder. */
  exilePlayerIds?: string[];
  /** Stable per instance. The season id plus the slot is the usual choice. */
  seed: string;
  /** Are there tribes yet? A twist about your own tribe is only drawn when there are. */
  tribes?: boolean;
}

/** Open it: draw the twist, freeze the field, and let entries in. */
export function openInstance(args: OpenInstanceArgs): ChallengeInstance {
  const twist = args.challenge.noTwist ? null : drawTwist(args.challenge, args.seed, args.tribes);
  const level = levelFor(args.challenge, args);
  return {
    id: args.id,
    seasonId: args.seasonId,
    challengeId: args.challenge.id,
    periodIndex: args.periodIndex,
    kind: args.kind,
    awardsImmunity: args.awardsImmunity,
    opensAt: args.opensAt,
    deadlineAt: args.deadlineAt,
    ...(twist ? { twistId: twist.id, twist: twist.text } : {}),
    seed: args.seed,
    ...(level ? { level } : {}),
    scope: args.scope,
    tribeIds: args.tribeIds,
    status: "open",
    eligiblePlayerIds: [...new Set(args.eligiblePlayerIds)],
    ...(args.tribeOf ? { tribeOf: args.tribeOf } : {}),
    ...(args.exilePlayerIds?.length ? { exilePlayerIds: [...new Set(args.exilePlayerIds)] } : {}),
    ...(TWO_PARTS.includes(args.challenge.format) ? { partTwoAt: halfway(args.opensAt, args.deadlineAt) } : {}),
    ...(args.challenge.format === "treasure-dig" ? { digsAt: digTimes(args.opensAt, args.deadlineAt) } : {}),
  };
}

/** The challenges that come in two parts. See `partTwoAt`. */
const TWO_PARTS: ChallengeFormat[] = ["caption", "peer-quiz"];

function halfway(from: string, to: string): string {
  const [a, b] = [Date.parse(from), Date.parse(to)];
  return new Date(a + Math.floor((b - a) / 2)).toISOString();
}

/** Which ladder of a challenge somebody is on, or null when they are on neither. */
export function ladderFor(
  instance: Pick<ChallengeInstance, "kind" | "eligiblePlayerIds" | "exilePlayerIds">,
  playerId: string,
): "main" | "exile" | null {
  if (instance.exilePlayerIds?.includes(playerId)) return "exile";
  if (!instance.eligiblePlayerIds.includes(playerId)) return null;
  return instance.kind === "return-duel" ? "exile" : "main";
}

const at = (iso: string) => Date.parse(iso);

export function isOpen(instance: ChallengeInstance, now: string): boolean {
  return at(now) >= at(instance.opensAt) && at(now) <= at(instance.deadlineAt);
}

export function isPastDeadline(instance: ChallengeInstance, now: string): boolean {
  return at(now) > at(instance.deadlineAt);
}

/** How long is left, in whole minutes. Negative once the deadline has gone. */
export function minutesLeft(instance: ChallengeInstance, now: string): number {
  return Math.floor((at(instance.deadlineAt) - at(now)) / 60000);
}

/** Lock it. Entries are in and nothing more can be taken. */
export function closeInstance(instance: ChallengeInstance): ChallengeInstance {
  return { ...instance, status: "closed" };
}

export interface StampArgs {
  seasonId: string;
  instanceId: string;
  playerId: string;
  takenAt: string; // ISO
  gps?: { lat: number; lng: number; accuracy?: number };
  twist?: string;
  /**
   * The phone's own local date and time. Passed in rather than worked out here,
   * because the only device that knows the player's timezone is the player's.
   * Falls back to the ISO string's own fields.
   */
  localDate?: string;
  localTime?: string;
}

export function stampEntry(args: StampArgs): EntryStamp {
  return {
    seasonId: args.seasonId,
    instanceId: args.instanceId,
    playerId: args.playerId,
    date: args.localDate ?? args.takenAt.slice(0, 10),
    time: args.localTime ?? args.takenAt.slice(11, 16),
    takenAt: args.takenAt,
    gps: args.gps,
    twist: args.twist,
  };
}

export interface SubmitArgs {
  id: string;
  instance: ChallengeInstance;
  playerId: string;
  tribeId?: string;
  source: EntrySource;
  stamp: EntryStamp;
  submittedAt: string; // ISO
  /** The player says they met the twist. The bunker is what checks it properly. */
  twistMet?: boolean;
  /** Something came in but the task was not finished. */
  partial?: boolean;
  attempt?: number;
}

/**
 * Can this entry be accepted? Pure, so a screen can tell a player before they
 * waste a take.
 */
export function checkEntry(args: SubmitArgs): EntryCheck {
  const refuse = (reason: EntryRefusal): EntryCheck => ({
    ok: false,
    reason,
    message: REFUSAL_MESSAGES[reason],
  });

  const { instance, stamp } = args;
  if (!stamp || !stamp.takenAt) return refuse("no-stamp");
  if (stamp.instanceId !== instance.id) return refuse("wrong-challenge");
  if (stamp.playerId !== args.playerId) return refuse("wrong-player");
  if (ladderFor(instance, args.playerId) === null) return refuse("not-eligible");

  if (PROOF_RULES.inAppCameraOnly && args.source !== "in-app-camera") {
    return refuse("not-in-app-camera");
  }

  if (at(stamp.takenAt) < at(instance.opensAt)) return refuse("not-yet-open");
  // The stamp is what counts, not when the upload finished: a player on a bad
  // signal should not lose an entry they took in time.
  if (at(stamp.takenAt) > at(instance.deadlineAt)) return refuse("past-deadline");

  if (instance.twist && args.twistMet === false) return refuse("twist-not-met");

  return { ok: true };
}

export function submitEntry(args: SubmitArgs): { entry?: Entry; check: EntryCheck } {
  const check = checkEntry(args);
  if (!check.ok) return { check };
  return {
    check,
    entry: {
      id: args.id,
      seasonId: args.instance.seasonId,
      instanceId: args.instance.id,
      playerId: args.playerId,
      tribeId: args.tribeId,
      source: args.source,
      stamp: args.stamp,
      status: "submitted",
      score: null,
      secondary: null,
      partial: args.partial ?? false,
      attempt: args.attempt ?? 1,
      submittedAt: args.submittedAt,
    },
  };
}

/**
 * Who did not get anything in. The field was frozen when the instance opened,
 * so this is the list the host recaps and the organiser sees an inactive player
 * coming from.
 */
export function missedBy(instance: ChallengeInstance, entries: Entry[]): string[] {
  const got = new Set(
    entries.filter((e) => e.instanceId === instance.id).map((e) => e.playerId),
  );
  return instance.eligiblePlayerIds.filter((id) => !got.has(id));
}

/** Mark an entry struck. Used by the bunker and by a proof-rule failure. */
export function strikeEntry(entry: Entry): Entry {
  return { ...entry, status: "struck", score: null, normalisedScore: null };
}
