/**
 * Admin. Owns Case: one message somebody needs to look at, and what was done
 * about it.
 *
 * A case is the "Flag and case" line of the PRD's core data: the message, the
 * tier, where it came from (the word list or a report), who was told, and the
 * outcome. A person decides every one. Les's call, 7 December 2026.
 */
import type { FlagDestination, FlagSource, RoomKind, SafetyTier } from "@/modules/messaging";

export type CaseStatus =
  /** Waiting for a person. */
  | "open"
  /** A word-list note: counted, nobody alerted, never in the queue. */
  | "noted"
  /** A person has dealt with it. */
  | "closed";

/** The four buttons on a case. */
export type CaseOutcome =
  /** A private word with the player who wrote it. The message stands. */
  | "warned"
  /** The message comes down, and the player who wrote it is told privately. */
  | "removed"
  /** The player leaves the island: no Exile place, no jury seat. The message comes down too. */
  | "evacuated"
  /** Nothing wrong with it. A message that was held is sent after all. */
  | "no-action";

/** Who is looking at the queue. Worked out on the server, never sent by a phone. */
export interface Reviewer {
  uid: string;
  /** Runs this season. */
  organiser: boolean;
  /** On the TeamIsland team. */
  platform: boolean;
}

export interface CaseReport {
  by: string;
  at: string; // ISO
}

export interface ChatCase {
  /** `msg-<messageId>`: one case per message, however many people report it. */
  id: string;
  seasonId: string;
  messageId: string;
  roomId: string;
  roomKind: RoomKind;
  authorId: string;
  authorName: string;
  /** The words, kept here so the case can be judged after the room copy comes down. */
  body: string;
  sentAt: string; // ISO
  /** The worst tier anything about this message has reached. */
  tier: SafetyTier;
  /** The word list, a report, or both. */
  sources: FlagSource[];
  /** Who has been told. Grows, never shrinks: a report can bring in somebody new. */
  notify: FlagDestination[];
  /** The message never reached the room, or was taken out of it pending this case. */
  held: boolean;
  /** Why it was routed the way it was, from the safety rules. */
  reason: string;
  /** Who reported it. Never shown to the player who wrote it. */
  reports: CaseReport[];
  status: CaseStatus;
  outcome?: CaseOutcome;
  /** Where the player who wrote it was told, when they were. */
  toldVia?: "organiser-player" | "support";
  closedBy?: string;
  closedAt?: string;
  createdAt: string;
  updatedAt: string;
}

/** What a closed case does to the season. The server carries these out. */
export interface CaseEffects {
  /** Take the message out of the room. */
  removeMessage: boolean;
  /** Put a held message into the room after all. */
  releaseMessage: boolean;
  /** A private word to the player who wrote it, in this room kind, with these words. */
  tellAuthor: { roomKind: "organiser-player" | "support"; text: string } | null;
  /** The player leaves the island. */
  evacuate: boolean;
}

export type CaseRefusal = "not-yours" | "already-closed" | "nothing-to-release";

export interface CaseDecision {
  ok: boolean;
  refusal?: CaseRefusal;
  /** Safe to show the reviewer. */
  message?: string;
  case?: ChatCase;
  effects?: CaseEffects;
}
