/**
 * Rooms and membership. The shape every one of the twelve rooms is an instance of.
 *
 * Mapped out in docs/messaging-areas.md. Two things from that document drive
 * every type here:
 *
 * 1. **Nothing is stable.** A player's set of rooms changes at least four times
 *    in eight weeks and never once because somebody tapped a button. So a room
 *    is derived from season state, not stored and patched.
 * 2. **One rule, not twelve.** No player who is out shares a writable room with
 *    a player still in. Les's call, 7 December 2026. The rule is what `RoomSide`
 *    exists for, and it is checked over the whole room list rather than trusted
 *    to each kind.
 *
 * Owns: ChatRoom, RoomMembership, RoomKind, RoomSide, RoomAccess.
 */
import type { Player, Tribe } from "@/modules/game-core";
import type { ChatOversight } from "./screening";

/**
 * The twelve. A proper discriminator from the start, because the read rule and
 * the "who can read this" label hang off the kind rather than off each room.
 */
export type RoomKind =
  /** One tribe. Two at the split, one from the merge. */
  | "tribe"
  /** Any two players still in, on demand. */
  | "private"
  /** A player-made group, on demand. */
  | "alliance"
  /** Everybody on Exile Island, from the first torch out. */
  | "exile"
  /** One Exile tribe. Two of them, from the merge. */
  | "exile-tribe"
  /** The late exits, from when Exile closes. */
  | "jury"
  /** The panel for one dispute: everybody who is out. One thread per dispute. */
  | "bunker-case"
  /** Everybody reads it, the host talks. Whole season. */
  | "host-channel"
  /** The host and one player. Whole season, one per player. */
  | "host-direct"
  /** Whoever runs the season, and one player. Whole season, one per player. */
  | "organiser-player"
  /** The organiser and their offsiders. Whole season. */
  | "back-room"
  /** Us and one player, when a case needs it. */
  | "support";

export const ROOM_KIND_IDS: RoomKind[] = [
  "tribe",
  "private",
  "alliance",
  "exile",
  "exile-tribe",
  "jury",
  "bunker-case",
  "host-channel",
  "host-direct",
  "organiser-player",
  "back-room",
  "support",
];

/**
 * Which side of the game a room belongs to. This is the type that carries the
 * settled rule, and it is why the rule needs no exceptions:
 *
 * - `in-play` and `out` rooms can hold two players at once, but only ever from
 *   one side, so nothing crosses.
 * - `one-player` rooms hold exactly one player. The other party is the host,
 *   the organiser or us, none of whom are playing.
 * - `broadcast` is read by everybody and written by nobody who plays.
 * - `staff` holds no players at all.
 *
 * Every kind falls into one of the five, so the whole room list is covered.
 */
export type RoomSide = "in-play" | "out" | "one-player" | "broadcast" | "staff";

/** What somebody may do in a room. `write` carries `read` with it. */
export type RoomAccess = "none" | "read" | "write";

/**
 * Closing a room makes it read-only, never deleted. Both people can still read
 * what was said and neither can add to it: enough to stop information flowing,
 * and it does not take anybody's history off them. The retention rule clears it
 * with everything else after the season.
 */
export type RoomStatus = "open" | "read-only";

/**
 * What a room is. Derived from season state, so an id is worked out rather than
 * handed out: the same state always names the same room.
 */
export interface ChatRoom {
  id: string;
  seasonId: string;
  kind: RoomKind;
  status: RoomStatus;
  /** Shown on every chat screen. The 6 December decision requires it. */
  readableBy: string;
  /** Which side of the game the room belongs to. Comes from the kind. */
  side: RoomSide;
  /** Nobody who plays may write: a broadcast, not a conversation. */
  oneWay: boolean;
  /** Set on tribe and Exile tribe rooms. */
  tribeId?: string;
  /** The players the room is about. Empty on the season-wide ones. */
  playerIds: string[];
  /** Set on a bunker case thread: one thread per dispute, and the audit trail. */
  disputeId?: string;
  /**
   * The period it opened in. 0 for the ones that run the whole season, and for
   * a derived room until `planRoomChanges` stamps it: that is the only place
   * that knows a room is new.
   */
  openedAtPeriod: number;
}

/**
 * Membership as its own document, on the pattern the mentoring app already
 * proved: a fixed id of `<roomId>_<playerId>`, so the rules can check whether
 * somebody belongs with a single lookup, and "which rooms am I in" is one query.
 *
 * Written by game events, never by players.
 */
export interface RoomMembership {
  /** `${roomId}_${playerId}`. Fixed, so membership is one lookup. */
  id: string;
  roomId: string;
  seasonId: string;
  playerId: string;
  kind: RoomKind;
  access: RoomAccess;
  /** Why they have this access, for the chat screen and the audit trail. */
  reason: string;
}

/** What each kind is, in one place. The read rule hangs off here. */
export interface RoomKindSpec {
  kind: RoomKind;
  /** The "who can read this" label the chat screen must show. */
  readableBy: string;
  side: RoomSide;
  /** True where nobody who plays may write. */
  oneWay: boolean;
  /** Players make this one. The game cannot derive it from season state. */
  playerMade: boolean;
  /** Junior seasons have no private player-to-player rooms, so two kinds go. */
  inJuniorSeasons: boolean;
  /** Plain English, from the twelve-room table. */
  lifecycle: string;
}

/**
 * A room players made: a private chat or an alliance group. The game cannot
 * work these out from season state, so they are handed in with their own ids.
 */
export interface PlayerMadeRoom {
  id: string;
  kind: "private" | "alliance";
  playerIds: string[];
  openedAtPeriod: number;
}

/**
 * **Not decided.** Open question 2 in docs/messaging-areas.md: a player who wins
 * the return duel has spent weeks on Exile Island, and the question is their old
 * rooms, not what they know. The model holds both answers and the caller must
 * say which, so nothing is chosen quietly. See the README.
 */
export type ReturnedPlayerHistory =
  /** Their closed private chats and alliance groups open again, history and all. */
  | "reopen-old-rooms"
  /** Those stay read-only. They are back in the game with a clean slate. */
  | "start-again";

/**
 * Everything the room rules need to know about a season. Small on purpose: this
 * module reads season state and never writes it.
 */
export interface MessagingSeasonState {
  seasonId: string;
  /** 1-based. Pass it in; never read the clock in here. */
  period: number;
  players: Player[];
  /** The main game's tribes. Two before the merge, one after it. */
  tribes: Tribe[];
  /** Exile Island splits in two at the merge. Six each. */
  exileTribes: Tribe[];
  /** Exile closes after the return duel, and later exits go to the jury room. */
  exileClosed: boolean;
  /** Junior seasons have no private player-to-player chats. */
  junior: boolean;
  /** A chaperoned season puts whoever runs it in the tribe chats, reading. */
  oversight: ChatOversight;
  /** Disputes with a thread open. One per dispute, closed when the verdict lands. */
  openDisputeIds: string[];
  /** Disputes settled this season. Their threads stay as the audit trail. */
  settledDisputeIds: string[];
  /** Private chats and alliance groups, which players made themselves. */
  playerMadeRooms: PlayerMadeRoom[];
  /** Players whose support case is open. */
  supportPlayerIds: string[];
  /** Players who won the return duel and are back in the main game. */
  returnedPlayerIds: string[];
  /** Which way the undecided question above is set, for this season. */
  returnedPlayerHistory: ReturnedPlayerHistory;
}

/** Which side of the game a player is on. The invariant is stated in these terms. */
export type PlayerSide =
  /** Still in the main game. */
  | "in-play"
  /** Their torch has gone out: Exile Island, the jury, or evacuated. */
  | "out"
  /** Never started, or runs the season rather than playing it. */
  | "not-playing";

/**
 * A back channel. `findLeaks` returns these and an empty list is the whole
 * point: one assertion over the room list catches the leak however it got
 * reintroduced.
 */
export interface RoomLeak {
  roomId: string;
  kind: RoomKind;
  /** The player who can write. */
  writerId: string;
  /** The player on the other side of the game who can read what they wrote. */
  readerId: string;
  direction: "out-to-in" | "in-to-out";
  reason: string;
}

/** Why a player cannot make the room they asked for. */
export type RoomRefusalReason =
  | "junior-season"
  | "player-is-out"
  | "needs-two-players"
  | "not-in-this-season";

export interface RoomCreationCheck {
  allowed: boolean;
  reason: RoomRefusalReason | null;
  /** Plain English, for the screen that has to say no. */
  note: string;
}

/** Why the one anonymous message a week was refused. */
export type ExileMessageRefusal =
  /** The sender is not on Exile Island. The jury has the finale, not this. */
  | "not-on-exile-island"
  /** The out-group gets one a period, between the lot of them. */
  | "already-sent-this-period";

/**
 * The one designed channel out of the out-group. It is delivered by the host in
 * the host channel, which is why it is not a write into a room at all and why
 * the invariant needs no exception.
 */
export interface ExileMessageCheck {
  allowed: boolean;
  refusal: ExileMessageRefusal | null;
  /** Always the host channel, presented by the host. */
  deliverToKind: RoomKind;
  /** Never says who sent it. Not a setting. */
  attributed: false;
  reason: string;
}

/**
 * What a change of season state does to the rooms. The shape `planSeason`
 * has: given before and after, say what opens, what closes and whose
 * membership changes. No I/O, no clock, so every open question in the design
 * document becomes a test case rather than a paragraph somebody has to remember.
 */
export interface RoomPlan {
  open: ChatRoom[];
  /** Room ids going read-only. Never deleted. */
  close: string[];
  addMembers: RoomMembership[];
  /** Membership ids to drop, by their fixed `<roomId>_<playerId>` id. */
  removeMembers: string[];
  /** Plain English, for the organiser's log. */
  notes: string[];
}
