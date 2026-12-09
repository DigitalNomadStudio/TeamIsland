/**
 * Entries: the stamp, the window and the proof rules.
 *
 * The anti-cheat lives here and it is deliberately boring. In-app camera only,
 * every entry stamped, a twist drawn on the day so nothing can be pre-made, and
 * a deadline that does not move. None of it reads a clock: the caller passes the
 * moment in, the same rule the planner follows.
 */
import { PROOF_RULES } from "./packs";
import type {
  Challenge,
  Entry,
  EntryCheck,
  EntryRefusal,
  EntrySource,
  EntryStamp,
} from "./types";

const REFUSAL_MESSAGES: Record<EntryRefusal, string> = {
  "past-deadline": "The deadline has gone. This one did not make it.",
  "not-yet-open": "This challenge has not opened yet.",
  "not-in-app-camera": "Entries have to be taken in the app. A photo from your gallery will not count.",
  "twist-not-met": "The twist is not in your entry. Have another go.",
  "no-stamp": "Something went wrong stamping this entry. Try again.",
  "wrong-challenge": "That entry belongs to a different challenge.",
  "wrong-player": "That entry was stamped for somebody else.",
};

/**
 * A twist is drawn on the day so an entry cannot be filmed in advance.
 * Deliberately plain and nothing that assumes a sport, a body or a place.
 */
export const TWISTS: string[] = [
  "Hold up three fingers somewhere in the shot",
  "Include something blue",
  "Say the name of your tribe out loud",
  "Have today's date written down and visible",
  "Include a second person, even just a hand",
  "Start the entry sitting down",
  "Finish the entry with both arms up",
  "Include something round",
  "Say what day it is before you start",
  "Have your bandana or tribe colour in shot",
  "Include something you would normally throw away",
  "Count to three out loud at the start",
];

/**
 * The twist for one challenge. Seeded on the challenge, so every player in the
 * season is given the same twist and it can be replayed afterwards.
 */
export function twistFor(challengeId: string, seed = 0): string {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < challengeId.length; i++) {
    h = Math.imul(h ^ challengeId.charCodeAt(i), 16777619);
  }
  return TWISTS[Math.abs(h) % TWISTS.length];
}

const at = (iso: string) => Date.parse(iso);

export function isOpen(challenge: Challenge, now: string): boolean {
  return at(now) >= at(challenge.opensAt) && at(now) <= at(challenge.deadlineAt);
}

export function isPastDeadline(challenge: Challenge, now: string): boolean {
  return at(now) > at(challenge.deadlineAt);
}

/** How long is left, in whole minutes. Negative once the deadline has gone. */
export function minutesLeft(challenge: Challenge, now: string): number {
  return Math.floor((at(challenge.deadlineAt) - at(now)) / 60000);
}

export interface StampArgs {
  seasonId: string;
  challengeId: string;
  playerId: string;
  takenAt: string; // ISO
  gps?: { lat: number; lng: number };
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
    challengeId: args.challengeId,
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
  challenge: Challenge;
  playerId: string;
  tribeId?: string;
  source: EntrySource;
  stamp: EntryStamp;
  submittedAt: string; // ISO
  /** The player says they met the twist. The bunker is what checks it properly. */
  twistMet?: boolean;
  /** Something came in but the task was not finished. */
  partial?: boolean;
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

  const { challenge, stamp } = args;
  if (!stamp || !stamp.takenAt) return refuse("no-stamp");
  if (stamp.challengeId !== challenge.id) return refuse("wrong-challenge");
  if (stamp.playerId !== args.playerId) return refuse("wrong-player");

  if (PROOF_RULES.inAppCameraOnly && args.source !== "in-app-camera") {
    return refuse("not-in-app-camera");
  }

  if (at(stamp.takenAt) < at(challenge.opensAt)) return refuse("not-yet-open");
  // The stamp is what counts, not when the upload finished: a player on a bad
  // signal should not lose an entry they took in time.
  if (at(stamp.takenAt) > at(challenge.deadlineAt)) return refuse("past-deadline");

  if (challenge.twist && args.twistMet === false) return refuse("twist-not-met");

  return { ok: true };
}

export function submitEntry(args: SubmitArgs): { entry?: Entry; check: EntryCheck } {
  const check = checkEntry(args);
  if (!check.ok) return { check };
  return {
    check,
    entry: {
      id: args.id,
      seasonId: args.challenge.seasonId,
      challengeId: args.challenge.id,
      playerId: args.playerId,
      tribeId: args.tribeId,
      source: args.source,
      stamp: args.stamp,
      status: "submitted",
      score: null,
      partial: args.partial ?? false,
      submittedAt: args.submittedAt,
    },
  };
}

/**
 * Who did not get anything in. Called once the deadline has gone, so the host
 * can recap it and the organiser can see an inactive player coming.
 */
export function missedBy(
  challenge: Challenge,
  expectedPlayerIds: string[],
  entries: Entry[],
): string[] {
  const got = new Set(
    entries.filter((e) => e.challengeId === challenge.id).map((e) => e.playerId),
  );
  return expectedPlayerIds.filter((id) => !got.has(id));
}

/** Mark an entry struck. Used by the bunker and by a proof-rule failure. */
export function strikeEntry(entry: Entry): Entry {
  return { ...entry, status: "struck", score: null };
}
