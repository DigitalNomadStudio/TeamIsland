/**
 * How the chats are laid out in the database. Shared by the phone and the
 * server, so it holds types and paths and nothing that runs.
 *
 *   seasons/{s}/chats/{roomId}                  one room, as the room rules derive it
 *   seasons/{s}/chats/{roomId}/messages/{id}    what was said in it
 *   seasons/{s}/chatMembers/{roomId}_{uid}      who may read it: one lookup, for the rules
 *   seasons/{s}/cases/{caseId}                  chat-safety cases. The server's alone
 *   staff/{uid}                                 the TeamIsland team, for cases nobody in a season may read
 *
 * Every room and membership is written by the server from season state. A
 * phone writes nothing here: a message goes through the server so the word
 * list cannot be stepped around.
 */
import type { ChatRoom, RoomMembership, RoomStatus } from "@/modules/messaging";
import { paths } from "./collections";

export interface RoomDoc extends ChatRoom {
  /** A private chat or alliance group a player started. The rest are derived. */
  playerMade?: boolean;
  createdBy?: string;
  createdAt?: string;
  /** When the last message landed, for the unread dot. */
  lastMessageAt?: string;
}

/**
 * A membership, carrying enough of the room to list it without reading the
 * room, which a phone could not do in one query.
 */
export interface MemberDoc extends RoomMembership {
  status: RoomStatus;
  readableBy: string;
  oneWay: boolean;
  tribeId?: string;
  roomPlayerIds: string[];
  /** When they last had the room open. Written by the server when the phone says so. */
  seenAt?: string;
  /** When they were last at Camp with this as their tribe's room. Only the server reads it. */
  atCampAt?: string;
  /** When this room last buzzed their phone. */
  alertedAt?: string;
}

export type LineStatus = "sent" | "removed" | "held";

/** One message as a room holds it. Flags never go here: they live on the case. */
export interface LineDoc {
  id: string;
  seasonId: string;
  roomId: string;
  authorId: string;
  authorName: string;
  /** Empty once removed or held: the words stay on the case, not in the room. */
  body: string;
  sentAt: string;
  status: LineStatus;
  attributed: boolean;
  /** Who a host announcement is about, such as who has left the island. */
  subject?: string;
  /** The news itself, above what the host says about it. */
  headline?: string;
  /** The one anonymous message from Exile Island. It can be reported, and nobody is told whose it was. */
  exile?: boolean;
  /** Said from the map in Buried Treasure: the hole it was counting from. */
  hole?: { instanceId: string; square: number };
}

export const chatPaths = {
  rooms: (seasonId: string) => `${paths.season(seasonId)}/chats`,
  room: (seasonId: string, roomId: string) => `${paths.season(seasonId)}/chats/${roomId}`,
  lines: (seasonId: string, roomId: string) => `${paths.season(seasonId)}/chats/${roomId}/messages`,
  members: (seasonId: string) => `${paths.season(seasonId)}/chatMembers`,
  member: (seasonId: string, membershipId: string) => `${paths.season(seasonId)}/chatMembers/${membershipId}`,
  cases: (seasonId: string) => `${paths.season(seasonId)}/cases`,
  case: (seasonId: string, caseId: string) => `${paths.season(seasonId)}/cases/${caseId}`,
  sync: (seasonId: string) => `${paths.season(seasonId)}/chatSync/rooms`,
  alerts: (seasonId: string) => `${paths.season(seasonId)}/chatAlerts`,
  staff: (uid: string) => `staff/${uid}`,
} as const;
