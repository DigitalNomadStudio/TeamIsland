/**
 * The messages themselves.
 *
 * This file does almost nothing on its own, on purpose. A message is allowed by
 * `roomAccess` and judged by `screenMessage`, both of which already exist; what
 * is added here is the one place those two meet, so there is no way to post into
 * a room without passing both.
 *
 * Nothing reads a clock. The caller passes the moment in.
 */
import type { Player } from "@/modules/game-core";
import { roomAccess } from "./rooms";
import { screenMessage, type ChatOversight, type FlagOutcome } from "./screening";
import type { ChatRoom, MessagingSeasonState } from "./types";

/** Long enough for a real scramble, short enough that nobody writes an essay. */
export const MAX_MESSAGE_LENGTH = 2000;

/** The one message from Exile Island is read out, so it has to be something a host could say. */
export const MAX_EXILE_MESSAGE_LENGTH = 280;

export type MessageStatus =
  /** In the room. */
  | "sent"
  /** Withheld by screening before it ever landed. A person looks at it next. */
  | "held"
  /** Taken down after the fact, by whoever handles the case. */
  | "removed";

export interface Message {
  id: string;
  seasonId: string;
  roomId: string;
  authorId: string;
  body: string;
  sentAt: string; // ISO
  status: MessageStatus;
  /** Set when the word list caught something. Even a note is kept. */
  flag?: FlagOutcome;
  /**
   * False only for the single anonymous message a period from the out-group,
   * which the host delivers. Everything a player writes is attributed.
   */
  attributed: boolean;
}

export type MessageRefusal =
  | "no-write-access"
  | "room-read-only"
  | "empty"
  | "too-long"
  | "wrong-season";

export interface MessageCheck {
  ok: boolean;
  reason?: MessageRefusal;
  /** Safe to show the player who tried. */
  message?: string;
}

const REFUSAL_MESSAGES: Record<MessageRefusal, string> = {
  "no-write-access": "You cannot post in this room.",
  "room-read-only": "This room is closed. You can read it back, but not add to it.",
  empty: "There is nothing to send.",
  "too-long": `Keep it under ${MAX_MESSAGE_LENGTH} characters.`,
  "wrong-season": "That room belongs to another season.",
};

export interface SendArgs {
  id: string;
  room: ChatRoom;
  author: Player;
  state: MessagingSeasonState;
  body: string;
  sentAt: string; // ISO
}

/**
 * Can this player post here? Pure, so a screen can disable the box with the same
 * rule that will reject the send.
 *
 * `roomAccess` already downgrades write to read on a closed room, so the two
 * refusals are told apart by the room's own status rather than by a second rule.
 */
export function checkMessage(args: SendArgs): MessageCheck {
  const refuse = (reason: MessageRefusal): MessageCheck => ({
    ok: false,
    reason,
    message: REFUSAL_MESSAGES[reason],
  });

  const body = args.body.trim();
  if (args.room.seasonId !== args.state.seasonId) return refuse("wrong-season");
  if (body.length === 0) return refuse("empty");
  if (body.length > MAX_MESSAGE_LENGTH) return refuse("too-long");

  if (roomAccess(args.room, args.author, args.state) !== "write") {
    return refuse(args.room.status === "read-only" ? "room-read-only" : "no-write-access");
  }
  return { ok: true };
}

/**
 * Post a message. Screening runs on write, which is the decision of
 * 7 December 2026: a word list on the way in, never a model reading every
 * message. A held message is returned with the flag on it so the case queue has
 * everything it needs and the room never sees it.
 */
export function sendMessage(args: SendArgs): {
  message?: Message;
  check: MessageCheck;
  flag?: FlagOutcome;
} {
  const check = checkMessage(args);
  if (!check.ok) return { check };

  const body = args.body.trim();
  const context = { oversight: args.state.oversight, junior: args.state.junior };
  const flag = screenMessage(body, context) ?? undefined;

  return {
    check,
    flag,
    message: {
      id: args.id,
      seasonId: args.state.seasonId,
      roomId: args.room.id,
      authorId: args.author.id,
      body,
      sentAt: args.sentAt,
      status: flag?.holdMessage ? "held" : "sent",
      flag,
      attributed: true,
    },
  };
}

export interface ExileDeliveryArgs {
  id: string;
  /** The host channel. `exileMessageCheck` is what says it may be delivered. */
  room: ChatRoom;
  seasonId: string;
  body: string;
  sentAt: string;
  oversight: ChatOversight;
  junior: boolean;
  /** Whose words they are. Kept off the message, held for the audit trail. */
  fromPlayerId: string;
}

/**
 * The one channel the out-group has into the main game: a single anonymous
 * message a period, delivered by the host.
 *
 * It is built here rather than through `sendMessage` because it is not a write
 * by the player — the host says it, in the host channel, unattributed. That is
 * why the room rules need no special case for it. Call `exileMessageCheck`
 * first; this does the delivering, not the allowing.
 *
 * Held more readily than a chat message. In a chat a flagged line lands and a
 * person looks at it after; this one the host reads to the whole season, so
 * anything past a note waits for a person first.
 */
export function deliverExileMessage(args: ExileDeliveryArgs): {
  message: Message;
  flag?: FlagOutcome;
} {
  const body = args.body.trim();
  const screened = screenMessage(body, { oversight: args.oversight, junior: args.junior });
  const flag = screened
    ? { ...screened, holdMessage: screened.holdMessage || screened.tier !== "note" }
    : undefined;
  return {
    flag,
    message: {
      id: args.id,
      seasonId: args.seasonId,
      roomId: args.room.id,
      authorId: "host",
      body,
      sentAt: args.sentAt,
      status: flag?.holdMessage ? "held" : "sent",
      flag,
      attributed: false,
    },
  };
}

/** Taken down after the fact. The outcome of a case, never a player's own doing. */
export function removeMessage(message: Message): Message {
  return { ...message, status: "removed" };
}

/** What a room shows. A held or removed message is not in the room. */
export function visibleMessages(messages: Message[]): Message[] {
  return messages.filter((m) => m.status === "sent");
}
