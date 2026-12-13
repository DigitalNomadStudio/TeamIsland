/**
 * When a new chat message buzzes a phone.
 *
 * Not every message. A tribe chat on a scramble night can run to a few hundred
 * messages, and a phone that buzzes for each one gets its notifications turned
 * off, which loses the council and challenge notices along with them. So:
 *
 * - **One buzz per room until you look.** After a room has buzzed you, it stays
 *   quiet until you have opened it again.
 * - **And never more than one per room every half hour,** even if you keep
 *   dipping in and out.
 * - **Not while you are in it.** If you had the room open in the last two
 *   minutes, the screen is already showing you the message.
 * - **Never for your own message.**
 * - **Only rooms that are for you.** Rooms you can write in, plus the host's
 *   two, which nobody writes in but which are addressed to you. Not a room you
 *   only read for oversight, and not one that has closed.
 *
 * What it says is just the room. Never the words and never who wrote them: a
 * lock screen is read over shoulders, and "Ben, in your alliance" tells the
 * person beside you who your alliance is. The same reason a council notice
 * never names who is going.
 *
 * Pure. The server reads the times and records `alertedAt` when it sends.
 */
import type { RoomAccess, RoomKind } from "@/modules/messaging";

/** Never more than one per room in this long. */
export const CHAT_ALERT_GAP_MS = 30 * 60_000;

/** Looked at the room this recently: they are reading it, so no buzz. */
export const CHAT_WATCHING_MS = 2 * 60_000;

/** Rooms nobody writes in that are still addressed to the player. */
const ADDRESSED_TO_YOU: RoomKind[] = ["host-channel", "host-direct"];

export interface ChatAlertMember {
  playerId: string;
  kind: RoomKind;
  access: RoomAccess;
  /** When they last had the room open. */
  seenAtMs?: number;
  /** When this room last buzzed them. */
  alertedAtMs?: number;
}

/** Does this message buzz this member's phone? */
export function chatAlertDue(input: {
  nowMs: number;
  authorId: string;
  member: ChatAlertMember;
}): boolean {
  const { member, nowMs } = input;
  if (member.playerId === input.authorId) return false;
  const forYou = member.access === "write" || (member.access === "read" && ADDRESSED_TO_YOU.includes(member.kind));
  if (!forYou) return false;

  const seen = member.seenAtMs ?? 0;
  const alerted = member.alertedAtMs ?? 0;
  if (nowMs - seen < CHAT_WATCHING_MS) return false;
  // Buzzed since they last looked: one is enough until they come back.
  if (alerted > seen) return false;
  if (nowMs - alerted < CHAT_ALERT_GAP_MS) return false;
  return true;
}

/** What a room is called on a lock screen. Says which room, never who is in it. */
export const ROOM_ALERT_NAMES: Record<RoomKind, string> = {
  tribe: "your tribe chat",
  private: "a private chat",
  alliance: "an alliance group",
  exile: "the Exile Island chat",
  "exile-tribe": "your Exile tribe chat",
  jury: "the jury room",
  "bunker-case": "the bunker",
  "host-channel": "the host channel",
  "host-direct": "a message from the host",
  "organiser-player": "a message from whoever runs the season",
  "back-room": "the back room",
  support: "a message from the TeamIsland team",
};

/** The notification itself. `key` makes a second buzz from the same room replace the first. */
export function chatAlert(input: {
  seasonId: string;
  seasonName: string;
  roomId: string;
  kind: RoomKind;
}): { key: string; title: string; body: string; url: string } {
  const where = ROOM_ALERT_NAMES[input.kind];
  const body =
    input.kind === "host-direct" || input.kind === "organiser-player" || input.kind === "support"
      ? `There is ${where}.`
      : `New messages in ${where}.`;
  return {
    key: `chat-${input.roomId}`,
    title: input.seasonName.trim() || "TeamIsland",
    body: body.charAt(0).toUpperCase() + body.slice(1),
    url: `/season/${input.seasonId}/chats/${encodeURIComponent(input.roomId)}`,
  };
}
