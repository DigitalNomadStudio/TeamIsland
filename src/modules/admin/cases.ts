/**
 * The chat-safety case queue: flagged and reported messages, one case at a
 * time, with warn, remove and evacuate as the outcomes.
 *
 * Detection is Messaging's (the word list and the report button). This file is
 * where somebody decides, and it decides nothing itself: it says what a case is,
 * who may look at it, and what each button does. The server carries the effects
 * out. Pure, so every rule here is a test case.
 *
 * See docs/chat-safety.md. Les's call, 7 December 2026.
 */
import type { FlagOutcome, FlagSource, RoomKind, SafetyTier } from "@/modules/messaging";
import type {
  CaseDecision,
  CaseEffects,
  CaseOutcome,
  CaseRefusal,
  ChatCase,
  Reviewer,
} from "./types";

const TIER_RANK: Record<SafetyTier, number> = { note: 0, review: 1, hold: 2 };

/** One case per message, however many people report it. */
export function caseId(messageId: string): string {
  return `msg-${messageId}`;
}

/** The message a case is about, as the server read it. */
export interface CaseMessage {
  id: string;
  seasonId: string;
  roomId: string;
  authorId: string;
  body: string;
  sentAt: string;
}

export interface FlagArgs {
  message: CaseMessage;
  roomKind: RoomKind;
  authorName: string;
  flag: FlagOutcome;
  at: string;
  /** Set when a player pressed report. */
  reportedBy?: string;
}

function union<T>(a: T[], b: T[]): T[] {
  return [...a, ...b.filter((x) => !a.includes(x))];
}

/**
 * A new case from the word list or a first report. A word-list note goes
 * straight to "noted": logged and counted, nobody alerted, never in the queue.
 */
export function openCase(args: FlagArgs): ChatCase {
  const { message, flag } = args;
  const quietNote = flag.tier === "note" && flag.source === "word-list" && flag.notify.length === 0;
  return {
    id: caseId(message.id),
    seasonId: message.seasonId,
    messageId: message.id,
    roomId: message.roomId,
    roomKind: args.roomKind,
    authorId: message.authorId,
    authorName: args.authorName,
    body: message.body,
    sentAt: message.sentAt,
    tier: flag.tier,
    sources: [flag.source],
    notify: [...flag.notify],
    held: flag.holdMessage,
    reason: flag.reason,
    reports: args.reportedBy ? [{ by: args.reportedBy, at: args.at }] : [],
    status: quietNote ? "noted" : "open",
    createdAt: args.at,
    updatedAt: args.at,
  };
}

/**
 * Somebody pressed report. On a message nobody has looked at yet it opens a
 * case; on one that already has a case it joins it, so a message reported by
 * five people is one case with five reports, not five cases.
 *
 * A report on a note brings it into the queue, and a report on a closed case
 * opens it again: the outcome stood until somebody else thought otherwise. A
 * message that was taken down cannot be reported, which the server checks
 * before it gets here.
 */
export function addReport(existing: ChatCase | null, args: FlagArgs & { reportedBy: string }): ChatCase {
  if (!existing) return openCase(args);
  const { flag } = args;
  const already = existing.reports.some((r) => r.by === args.reportedBy);
  const worse = TIER_RANK[flag.tier] > TIER_RANK[existing.tier];
  return {
    ...existing,
    tier: worse ? flag.tier : existing.tier,
    reason: worse ? flag.reason : existing.reason,
    sources: union<FlagSource>(existing.sources, [flag.source]),
    notify: union(existing.notify, flag.notify),
    held: existing.held || flag.holdMessage,
    reports: already ? existing.reports : [...existing.reports, { by: args.reportedBy, at: args.at }],
    status: "open",
    outcome: undefined,
    closedBy: undefined,
    closedAt: undefined,
    updatedAt: args.at,
  };
}

/**
 * Whether this person may see and act on this case. It follows who was told,
 * which follows the chat-oversight setting: the organiser where they already
 * read the chats, us where nobody may. Nobody else, and not us in a season the
 * organiser looks after: a case is somebody's private message.
 */
export function mayHandle(c: ChatCase, reviewer: Reviewer): boolean {
  return (
    (reviewer.organiser && c.notify.includes("organiser")) ||
    (reviewer.platform && c.notify.includes("platform"))
  );
}

/**
 * What this reviewer has to get through: open cases they may handle, holds
 * first because somebody may need checking on, then the oldest first.
 */
export function queueFor(cases: ChatCase[], reviewer: Reviewer): ChatCase[] {
  return cases
    .filter((c) => c.status === "open" && mayHandle(c, reviewer))
    .sort(
      (a, b) =>
        TIER_RANK[b.tier] - TIER_RANK[a.tier] || a.createdAt.localeCompare(b.createdAt),
    );
}

/**
 * How many word-list notes one player has this season. A note alerts nobody on
 * its own; three against one player is itself the signal, so the case screen
 * shows the count beside the name.
 */
export function notesAgainst(cases: ChatCase[], authorId: string): number {
  return cases.filter((c) => c.authorId === authorId && c.tier === "note" && c.sources.includes("word-list"))
    .length;
}

/** A hold is not only a moderation matter: somebody has to check on the player it was aimed at. */
export function needsCheckIn(c: ChatCase): boolean {
  return c.tier === "hold";
}

/**
 * The words the player who wrote it gets. Private, never from the host, never
 * naming who reported it. A public telling-off tells nineteen other people
 * something that is none of their business.
 */
export const AUTHOR_NOTES: Record<Exclude<CaseOutcome, "no-action">, string> = {
  warned:
    "One of your messages was looked at by the people who keep the chats safe. Keep it about the game, not the person. This is between you and them: nobody else has been told.",
  removed:
    "One of your messages has been taken down by the people who keep the chats safe. Keep it about the game, not the person. Nobody else has been told why.",
  evacuated:
    "You have been taken off the island because of something said in the chats. Everybody else has been told only that you have left.",
};

/** What each button says on the case screen, for the reviewer. */
export const OUTCOME_LABELS: Record<CaseOutcome, { button: string; done: string }> = {
  warned: { button: "Warn", done: "Warned privately. The message stands." },
  removed: { button: "Remove", done: "Message taken down. They have been told privately." },
  evacuated: { button: "Evacuate", done: "They have left the island. The host has said so, and not why." },
  "no-action": { button: "Nothing wrong", done: "Closed with no action." },
};

const REFUSALS: Record<CaseRefusal, string> = {
  "not-yours": "This case is not yours to decide.",
  "already-closed": "Somebody has already dealt with this one.",
  "nothing-to-release": "There is nothing to release.",
};

/**
 * Close a case. Says what the outcome does, and the server does it:
 *
 * - **Warn**: a private word with the player who wrote it. The message stands,
 *   or stays held if it was held.
 * - **Remove**: the message comes down, and the player is told privately.
 * - **Evacuate**: the player leaves the island, which the host announces through
 *   the evacuation duty without saying why. The message comes down too.
 * - **Nothing wrong**: closed. A held message is sent after all.
 *
 * The private word goes where the reviewer already talks to that player: the
 * organiser through the organiser-and-player room, us through a support room.
 */
export function closeCase(
  c: ChatCase,
  outcome: CaseOutcome,
  reviewer: Reviewer,
  at: string,
): CaseDecision {
  const refuse = (refusal: CaseRefusal): CaseDecision => ({
    ok: false,
    refusal,
    message: REFUSALS[refusal],
  });
  if (!mayHandle(c, reviewer)) return refuse("not-yours");
  if (c.status === "closed") return refuse("already-closed");

  const asOrganiser = reviewer.organiser && c.notify.includes("organiser");
  const tell = (text: string): CaseEffects["tellAuthor"] => ({
    roomKind: asOrganiser ? "organiser-player" : "support",
    text,
  });

  const effects: CaseEffects = {
    removeMessage: outcome === "removed" || outcome === "evacuated",
    releaseMessage: outcome === "no-action" && c.held,
    tellAuthor: outcome === "no-action" ? null : tell(AUTHOR_NOTES[outcome]),
    evacuate: outcome === "evacuated",
  };

  return {
    ok: true,
    message: OUTCOME_LABELS[outcome].done,
    effects,
    case: {
      ...c,
      status: "closed",
      outcome,
      // A released message is in the room now; a removed one never will be.
      held: effects.releaseMessage ? false : c.held,
      toldVia: effects.tellAuthor?.roomKind,
      closedBy: reviewer.uid,
      closedAt: at,
      updatedAt: at,
    },
  };
}

/**
 * Players who have a support room because we closed a case about them with a
 * word to say. Feeds `supportPlayerIds` in the messaging state, so the room
 * exists for as long as the season does.
 */
export function supportPlayerIds(cases: ChatCase[]): string[] {
  return [...new Set(cases.filter((c) => c.toldVia === "support").map((c) => c.authorId))];
}
