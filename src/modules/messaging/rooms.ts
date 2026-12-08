/**
 * The rooms a season has, who is in them, and what they may do there.
 *
 * Twelve kinds of room, one model. Mapped out in docs/messaging-areas.md.
 *
 * ## The rule this file exists to hold
 *
 * **No player who is out shares a writable room with a player still in.**
 * Les's call, 7 December 2026. Private chats go read-only when a torch goes
 * out, an alliance group carries on without them, and a juror cannot be lobbied
 * in a direct message. The out-group has exactly one way into the main game: a
 * single anonymous message a period, delivered by the host.
 *
 * The rule is not spread across twelve read checks where it would rot. Every
 * kind declares a `RoomSide`, and the five sides make the rule hold by
 * construction: `in-play` and `out` rooms hold one side only, `one-player`
 * rooms hold a single player plus somebody who is not playing, `broadcast` is
 * written by nobody who plays, and `staff` holds no players. `findLeaks` then
 * checks it over the whole room list, so the assertion catches a back channel
 * however it got reintroduced.
 *
 * ## Pure
 *
 * Nothing here reads the clock, does I/O or rolls dice. The period comes in as
 * a number and the season state comes in as a value, the same way `planSeason`
 * works, so every open question in the design document becomes a test case
 * rather than a paragraph somebody has to remember.
 */
import type { Player } from "@/modules/game-core";
import type {
  ChatRoom,
  ExileMessageCheck,
  MessagingSeasonState,
  PlayerSide,
  PlayerMadeRoom,
  RoomAccess,
  RoomCreationCheck,
  RoomKind,
  RoomKindSpec,
  RoomLeak,
  RoomMembership,
  RoomPlan,
  RoomStatus,
} from "./types";
import { ROOM_KIND_IDS } from "./types";

/** The out-group gets one a period, between the lot of them. */
export const EXILE_MESSAGES_PER_PERIOD = 1;

/** The twelve, with the read rule and the label hanging off the kind. */
export const ROOM_KINDS: Record<RoomKind, RoomKindSpec> = {
  tribe: {
    kind: "tribe",
    readableBy: "Your tribe",
    side: "in-play",
    oneWay: false,
    playerMade: false,
    inJuniorSeasons: true,
    lifecycle: "Two at the split, one from the merge",
  },
  private: {
    kind: "private",
    readableBy: "The two of you",
    side: "in-play",
    oneWay: false,
    playerMade: true,
    inJuniorSeasons: false,
    lifecycle: "On demand, read-only once either torch goes out",
  },
  alliance: {
    kind: "alliance",
    readableBy: "The group",
    side: "in-play",
    oneWay: false,
    playerMade: true,
    inJuniorSeasons: false,
    lifecycle: "On demand, and it carries on without whoever goes out",
  },
  exile: {
    kind: "exile",
    readableBy: "Everybody on Exile Island",
    side: "out",
    oneWay: false,
    playerMade: false,
    inJuniorSeasons: true,
    lifecycle: "From the first torch out",
  },
  "exile-tribe": {
    kind: "exile-tribe",
    readableBy: "Your Exile tribe",
    side: "out",
    oneWay: false,
    playerMade: false,
    inJuniorSeasons: true,
    lifecycle: "Two of them, from the merge",
  },
  jury: {
    kind: "jury",
    readableBy: "The jury",
    side: "out",
    oneWay: false,
    playerMade: false,
    inJuniorSeasons: true,
    lifecycle: "From when Exile closes to new arrivals",
  },
  "bunker-case": {
    kind: "bunker-case",
    readableBy: "The panel: everybody who is out",
    side: "out",
    oneWay: false,
    playerMade: false,
    inJuniorSeasons: true,
    lifecycle: "One per dispute, read-only once the verdict is announced",
  },
  "host-channel": {
    kind: "host-channel",
    readableBy: "Everybody",
    side: "broadcast",
    oneWay: true,
    playerMade: false,
    inJuniorSeasons: true,
    lifecycle: "The whole season",
  },
  "host-direct": {
    kind: "host-direct",
    readableBy: "Only you",
    side: "one-player",
    oneWay: true,
    playerMade: false,
    inJuniorSeasons: true,
    lifecycle: "The whole season, one per player",
  },
  "organiser-player": {
    kind: "organiser-player",
    readableBy: "You and whoever runs the season",
    side: "one-player",
    oneWay: false,
    playerMade: false,
    inJuniorSeasons: true,
    lifecycle: "The whole season, one per player",
  },
  "back-room": {
    kind: "back-room",
    readableBy: "Whoever runs the season",
    side: "staff",
    oneWay: false,
    playerMade: false,
    inJuniorSeasons: true,
    lifecycle: "The whole season",
  },
  support: {
    kind: "support",
    readableBy: "You and the TeamIsland team",
    side: "one-player",
    oneWay: false,
    playerMade: false,
    inJuniorSeasons: true,
    lifecycle: "When a case needs it",
  },
};

/**
 * The fixed membership id the mentoring app proved: one lookup to answer
 * "does this person belong here", and one query to answer "which rooms am I in".
 */
export function membershipId(roomId: string, playerId: string): string {
  return `${roomId}_${playerId}`;
}

/** Room ids are worked out, not handed out, so the same state names the same room. */
export function roomId(seasonId: string, kind: RoomKind, key?: string): string {
  return key ? `${seasonId}:${kind}:${key}` : `${seasonId}:${kind}`;
}

const IN_PLAY_STATUSES = ["in", "finalist", "winner"];
const OUT_STATUSES = ["exile", "jury", "voted-out", "evacuated"];

/**
 * Which side of the game somebody is on.
 *
 * Whoever runs the season is not playing it, whatever their player record says.
 * Game core keeps role on one axis with the organiser and their offsiders at
 * one end, and the PRD has a person run one season and play another rather than
 * both at once. Taking them off both sides is what makes the invariant provable:
 * a room that holds one player plus the organiser holds one side only.
 */
export function playerSide(player: Player): PlayerSide {
  if (player.role !== "player") return "not-playing";
  if (IN_PLAY_STATUSES.includes(player.status)) return "in-play";
  if (OUT_STATUSES.includes(player.status)) return "out";
  return "not-playing";
}

/** Runs the season rather than playing it. */
function isStaff(player: Player): boolean {
  return player.role === "organiser" || player.role === "offsider";
}

/** Has a seat in the season: joined, and not withdrawn before it started. */
function hasJoined(player: Player): boolean {
  return player.status !== "invited" && player.status !== "withdrawn";
}

/** Players with a seat and a part to play, in a stable order. */
function seatedPlayers(state: MessagingSeasonState): Player[] {
  return state.players.filter((p) => p.role === "player" && hasJoined(p));
}

function byId(state: MessagingSeasonState, playerId: string): Player | undefined {
  return state.players.find((p) => p.id === playerId);
}

/** They won the return duel and are back in the main game. */
function hasReturned(state: MessagingSeasonState, playerId: string): boolean {
  return state.returnedPlayerIds.includes(playerId);
}

function makeRoom(
  state: MessagingSeasonState,
  kind: RoomKind,
  partial: Partial<ChatRoom> & { id: string },
): ChatRoom {
  const spec = ROOM_KINDS[kind];
  return {
    seasonId: state.seasonId,
    kind,
    status: "open",
    readableBy: spec.readableBy,
    side: spec.side,
    oneWay: spec.oneWay,
    playerIds: [],
    openedAtPeriod: 0,
    ...partial,
  };
}

/**
 * What a player is entitled to in a room, before the room's own status is
 * taken into account. Split out so a room's status can be worked out from who
 * could write in it without the two definitions chasing each other.
 */
function entitlement(
  room: ChatRoom,
  player: Player,
  state: MessagingSeasonState,
): { access: RoomAccess; reason: string } {
  const none = { access: "none" as RoomAccess, reason: "Not your room." };
  if (!hasJoined(player)) return none;

  const side = playerSide(player);
  const staff = isStaff(player);
  const member = room.playerIds.includes(player.id);
  /**
   * A one-player room holds one player and nobody playing on the other side of
   * it: the host, whoever runs the season, or us. That is what keeps the settled
   * rule true of these three kinds, so it is checked here rather than assumed.
   * A room of this kind that somehow held two players would be a back channel,
   * and refusing everybody is the safe way to be wrong.
   */
  const soleMember = room.playerIds.length === 1 && room.playerIds[0] === player.id;
  const returned = hasReturned(state, player.id);
  /** Open question 2: a returned player's old rooms. Either answer, no default. */
  const oldRoomsWritable = state.returnedPlayerHistory === "reopen-old-rooms";

  switch (room.kind) {
    case "tribe":
      if (side === "in-play" && member) {
        return { access: "write", reason: "Your tribe, while you are in the game." };
      }
      if (staff && state.oversight === "organiser") {
        return {
          access: "read",
          reason: "A chaperoned season: whoever runs it reads the tribe chats.",
        };
      }
      // A torch going out takes the live tribe chat with it: reading one would be
      // a day-by-day feed out of the main game. A tribe chat that has stopped —
      // the two from before the merge — nobody is adding to, so it stays readable.
      if (side === "out" && member && room.status === "read-only") {
        return { access: "read", reason: "Your old tribe. Nobody is adding to it." };
      }
      return none;

    case "private":
    case "alliance":
      if (!member) return none;
      if (side === "out") {
        // The two pull against each other here and the rule wins. Where the room
        // has stopped — a private chat whose other half is still in — nobody is
        // adding to it, so they keep what was said. Where it carries on without
        // them — an alliance with two players still in — they lose it, because a
        // group holding both out and in players is the leak wearing a different
        // hat, in the design document's own words.
        if (room.status === "read-only") {
          return {
            access: "read",
            reason: "Your torch went out. You keep what was said; you cannot add to it.",
          };
        }
        return { access: "none", reason: "It carries on without you." };
      }
      if (side === "in-play" && returned && !oldRoomsWritable) {
        return {
          access: "read",
          reason: "You are back in the game, but this one stays as it was.",
        };
      }
      if (side === "in-play") {
        return { access: "write", reason: "Yours, while you are in the game." };
      }
      return none;

    case "exile":
      // They stop reading Exile the moment they leave it, by the same rule.
      if (returned) {
        return { access: "none", reason: "You are back in the main game, so Exile is not yours." };
      }
      if (player.status === "exile") {
        return { access: "write", reason: "You are on Exile Island." };
      }
      return none;

    case "exile-tribe":
      if (returned) {
        return { access: "none", reason: "You are back in the main game, so Exile is not yours." };
      }
      if (player.status === "exile" && member) {
        return { access: "write", reason: "Your Exile tribe." };
      }
      return none;

    case "jury":
      if (player.status === "jury") {
        return { access: "write", reason: "You are on the jury." };
      }
      return none;

    case "bunker-case":
      if (returned) {
        return { access: "none", reason: "You are back in the game, so you are off the panel." };
      }
      // The panel is everybody who is out, Exile Island and jury alike. An
      // evacuated player has no Exile place and no jury seat, so no panel seat.
      if (player.status === "exile" || player.status === "jury") {
        return { access: "write", reason: "You are on the panel." };
      }
      // The verdict reaches both sides through the host, never through the thread.
      return none;

    case "host-channel":
      if (staff) return { access: "read", reason: "Everybody reads the host channel." };
      if (side === "in-play" || side === "out") {
        return { access: "read", reason: "Everybody reads the host channel." };
      }
      return none;

    case "host-direct":
      if (soleMember) {
        return { access: "read", reason: "The host talking to you. It does not answer." };
      }
      return none;

    case "organiser-player":
      if (soleMember) return { access: "write", reason: "You and whoever runs the season." };
      if (staff) return { access: "write", reason: "You run this season." };
      return none;

    case "back-room":
      if (staff) return { access: "write", reason: "You run this season." };
      return none;

    case "support":
      if (soleMember) return { access: "write", reason: "You and the TeamIsland team." };
      return none;
  }
}

/** How many of a room's players could write in it, ignoring its status. */
function writerCount(room: ChatRoom, state: MessagingSeasonState): number {
  return state.players.filter((p) => entitlement(room, p, state).access === "write").length;
}

/**
 * A room players made is open only while two of them can write. That is what
 * closes a private chat the moment one torch goes out, and what leaves an
 * alliance group open while two of its members are still in the game.
 */
function playerMadeStatus(room: ChatRoom, state: MessagingSeasonState): RoomStatus {
  return writerCount(room, state) >= 2 ? "open" : "read-only";
}

function playerMadeRoom(made: PlayerMadeRoom, state: MessagingSeasonState): ChatRoom {
  const room = makeRoom(state, made.kind, {
    id: made.id,
    playerIds: [...made.playerIds],
    openedAtPeriod: made.openedAtPeriod,
  });
  return { ...room, status: playerMadeStatus(room, state) };
}

/**
 * Every room this season has, derived from its state.
 *
 * About fifty exist before a single player creates one: the host channel, the
 * back room, and one host direct and one organiser-and-player room per player.
 * The rest come and go on game events, which is the whole design problem.
 */
export function seasonRooms(state: MessagingSeasonState): ChatRoom[] {
  const rooms: ChatRoom[] = [
    makeRoom(state, "host-channel", { id: roomId(state.seasonId, "host-channel") }),
    makeRoom(state, "back-room", { id: roomId(state.seasonId, "back-room") }),
  ];

  for (const player of seatedPlayers(state)) {
    rooms.push(
      makeRoom(state, "host-direct", {
        id: roomId(state.seasonId, "host-direct", player.id),
        playerIds: [player.id],
      }),
    );
    rooms.push(
      makeRoom(state, "organiser-player", {
        id: roomId(state.seasonId, "organiser-player", player.id),
        playerIds: [player.id],
      }),
    );
  }

  // Two tribe chats at the split, one from the merge. The two that were
  // superseded stay as history rather than being taken off anybody.
  const merged = state.tribes.some((t) => t.merged);
  for (const tribe of state.tribes) {
    rooms.push(
      makeRoom(state, "tribe", {
        id: roomId(state.seasonId, "tribe", tribe.id),
        tribeId: tribe.id,
        playerIds: [...tribe.memberIds],
        status: merged && !tribe.merged ? "read-only" : "open",
      }),
    );
  }

  // Exile chat, from the first torch out.
  if (state.players.some((p) => p.status === "exile")) {
    rooms.push(makeRoom(state, "exile", { id: roomId(state.seasonId, "exile") }));
  }

  // Two Exile tribes, six each, from the merge.
  for (const tribe of state.exileTribes) {
    rooms.push(
      makeRoom(state, "exile-tribe", {
        id: roomId(state.seasonId, "exile-tribe", tribe.id),
        tribeId: tribe.id,
        playerIds: [...tribe.memberIds],
      }),
    );
  }

  // The jury room, from when Exile closes to new arrivals.
  if (state.exileClosed) {
    rooms.push(makeRoom(state, "jury", { id: roomId(state.seasonId, "jury") }));
  }

  // One thread per dispute, so two cases in a period cannot get muddled
  // together, and so the thread is the audit trail afterwards.
  for (const disputeId of state.openDisputeIds) {
    // A verdict has landed on this one, so the settled pass below has it.
    if (state.settledDisputeIds.includes(disputeId)) continue;
    rooms.push(
      makeRoom(state, "bunker-case", {
        id: roomId(state.seasonId, "bunker-case", disputeId),
        disputeId,
      }),
    );
  }
  for (const disputeId of state.settledDisputeIds) {
    rooms.push(
      makeRoom(state, "bunker-case", {
        id: roomId(state.seasonId, "bunker-case", disputeId),
        disputeId,
        status: "read-only",
      }),
    );
  }

  for (const playerId of state.supportPlayerIds) {
    rooms.push(
      makeRoom(state, "support", {
        id: roomId(state.seasonId, "support", playerId),
        playerIds: [playerId],
      }),
    );
  }

  // Junior seasons have no private player-to-player chats, so two of the twelve
  // kinds do not exist in one. The room list is a function of the season.
  for (const made of state.playerMadeRooms) {
    if (!ROOM_KINDS[made.kind].inJuniorSeasons && state.junior) continue;
    rooms.push(playerMadeRoom(made, state));
  }

  return rooms;
}

/** One room by its id, or undefined. */
export function findRoom(state: MessagingSeasonState, id: string): ChatRoom | undefined {
  return seasonRooms(state).find((r) => r.id === id);
}

/**
 * What this player may do in this room. A read-only room gives nobody write,
 * which is what "closed" means: the history stays, the conversation stops.
 */
export function roomAccess(
  room: ChatRoom,
  player: Player,
  state: MessagingSeasonState,
): RoomAccess {
  const { access } = entitlement(room, player, state);
  if (access === "write" && room.status === "read-only") return "read";
  return access;
}

/** Every membership a room has. Written by game events, never by players. */
export function roomMembers(room: ChatRoom, state: MessagingSeasonState): RoomMembership[] {
  const members: RoomMembership[] = [];
  for (const player of state.players) {
    const { access, reason } = entitlement(room, player, state);
    if (access === "none") continue;
    const settled = access === "write" && room.status === "read-only" ? "read" : access;
    members.push({
      id: membershipId(room.id, player.id),
      roomId: room.id,
      seasonId: state.seasonId,
      playerId: player.id,
      kind: room.kind,
      access: settled,
      reason:
        settled === access ? reason : "This room is closed. You can read it; nobody can add to it.",
    });
  }
  return members;
}

/** Every membership in the season. */
export function seasonMemberships(state: MessagingSeasonState): RoomMembership[] {
  return seasonRooms(state).flatMap((room) => roomMembers(room, state));
}

/** The rooms this player can see. */
export function visibleRooms(state: MessagingSeasonState, playerId: string): ChatRoom[] {
  const player = byId(state, playerId);
  if (!player) return [];
  return seasonRooms(state).filter((room) => roomAccess(room, player, state) !== "none");
}

/** The rooms this player can write in. */
export function writableRooms(state: MessagingSeasonState, playerId: string): ChatRoom[] {
  const player = byId(state, playerId);
  if (!player) return [];
  return seasonRooms(state).filter((room) => roomAccess(room, player, state) === "write");
}

/**
 * The settled rule, as one pass over the whole room list.
 *
 * A back channel is any room where one of them can write and the other can
 * read, with one of the two out and the other still in. Both directions count:
 * out to in is Exile leaking into the main game, and in to out is a juror being
 * lobbied where nobody can see it.
 *
 * An empty list is the point. The host channel survives this check without an
 * exception because no player writes in it, and the one anonymous message a
 * period is not a write into a room at all: the host delivers it.
 */
export function findLeaks(state: MessagingSeasonState): RoomLeak[] {
  return seasonRooms(state).flatMap((room) => roomLeaks(room, state));
}

/** The same check on one room, so a test can walk kinds the season has not reached. */
export function roomLeaks(room: ChatRoom, state: MessagingSeasonState): RoomLeak[] {
  const leaks: RoomLeak[] = [];
  const sides = new Map<string, PlayerSide>();
  const writers: string[] = [];
  const readers: string[] = [];
  for (const player of state.players) {
    const access = roomAccess(room, player, state);
    if (access === "none") continue;
    sides.set(player.id, playerSide(player));
    readers.push(player.id);
    if (access === "write") writers.push(player.id);
  }
  for (const writerId of writers) {
    for (const readerId of readers) {
      if (writerId === readerId) continue;
      const from = sides.get(writerId);
      const to = sides.get(readerId);
      if (from === "in-play" && to === "out") {
        leaks.push({
          roomId: room.id,
          kind: room.kind,
          writerId,
          readerId,
          direction: "in-to-out",
          reason: "A player still in can write where a player who is out reads it.",
        });
      } else if (from === "out" && to === "in-play") {
        leaks.push({
          roomId: room.id,
          kind: room.kind,
          writerId,
          readerId,
          direction: "out-to-in",
          reason: "A player who is out can write where a player still in reads it.",
        });
      }
    }
  }
  return leaks;
}

/** True when the out-group has no way into the main game but the weekly message. */
export function outGroupIsSealed(state: MessagingSeasonState): boolean {
  return findLeaks(state).length === 0;
}

/**
 * Can these players make this room? The two player-made kinds only.
 *
 * Out players are refused. Whether they should get private chats with each
 * other is open question 1 in the design document and is not decided, so this
 * refuses rather than guesses; widening it later is a change to this one check.
 */
export function createRoomCheck(
  kind: "private" | "alliance",
  playerIds: string[],
  state: MessagingSeasonState,
): RoomCreationCheck {
  if (state.junior) {
    return {
      allowed: false,
      reason: "junior-season",
      note: "A junior season has no private player-to-player chats.",
    };
  }
  const unique = [...new Set(playerIds)];
  if (unique.length < 2) {
    return {
      allowed: false,
      reason: "needs-two-players",
      note: "A room needs two people in it.",
    };
  }
  const players = unique.map((id) => byId(state, id));
  if (players.some((p) => p === undefined || !hasJoined(p))) {
    return {
      allowed: false,
      reason: "not-in-this-season",
      note: "Somebody in that list is not in this season.",
    };
  }
  if ((players as Player[]).some((p) => playerSide(p) !== "in-play")) {
    return {
      allowed: false,
      reason: "player-is-out",
      note:
        kind === "private"
          ? "Private chats are for players still in the game."
          : "An alliance group is for players still in the game.",
    };
  }
  return { allowed: true, reason: null, note: ROOM_KINDS[kind].readableBy };
}

/**
 * The one designed channel out of the out-group: a single anonymous message a
 * period, delivered by the host in the host channel and never attributed.
 *
 * It is deliberately not a write into a room. Letting Exile write into a tribe
 * chat would hand the out-group a channel into the main game that leaks far
 * more than one message and is harder to screen, which is why this sits beside
 * the room rules rather than inside them.
 *
 * `sentThisPeriod` is the count for the whole out-group, not for one player:
 * they get one between them.
 */
export function exileMessageCheck(
  state: MessagingSeasonState,
  fromPlayerId: string,
  sentThisPeriod: number,
): ExileMessageCheck {
  const base = { deliverToKind: "host-channel" as RoomKind, attributed: false as const };
  const player = byId(state, fromPlayerId);
  if (!player || player.status !== "exile") {
    return {
      ...base,
      allowed: false,
      refusal: "not-on-exile-island",
      reason: "Only Exile Island sends it. The jury has the finale instead.",
    };
  }
  if (sentThisPeriod >= EXILE_MESSAGES_PER_PERIOD) {
    return {
      ...base,
      allowed: false,
      refusal: "already-sent-this-period",
      reason: "One a period, between the lot of you. That is what gives it teeth.",
    };
  }
  return {
    ...base,
    allowed: true,
    refusal: null,
    reason: "The host reads it out to everybody and never says who sent it.",
  };
}

/**
 * What a change of season state does to the rooms.
 *
 * It takes two states rather than a game event on purpose. Every event the
 * design document lists — tribes split, merge, a torch out, Exile splits, Exile
 * closes to new arrivals, the return duel won, an evacuation — is a change to
 * season state, and the transitions themselves belong to Game core, which
 * already owns `voteOut` and `evacuate`. So the caller applies the event there
 * and hands both states here. Nothing is duplicated and the diff covers events
 * nobody has thought of yet.
 */
export function planRoomChanges(
  before: MessagingSeasonState,
  after: MessagingSeasonState,
): RoomPlan {
  const was = new Map(seasonRooms(before).map((r) => [r.id, r]));
  const now = seasonRooms(after);
  const plan: RoomPlan = { open: [], close: [], addMembers: [], removeMembers: [], notes: [] };

  for (const room of now) {
    const old = was.get(room.id);
    if (room.status === "open" && (!old || old.status === "read-only")) {
      // The period a room opened in is recorded here, because this is the only
      // place that knows a room is new. Season-long rooms keep 0.
      plan.open.push(room.openedAtPeriod ? room : { ...room, openedAtPeriod: after.period });
      plan.notes.push(`${ROOM_KINDS[room.kind].readableBy}: opened.`);
    } else if (room.status === "read-only" && old?.status === "open") {
      plan.close.push(room.id);
      plan.notes.push(`${ROOM_KINDS[room.kind].readableBy}: read-only from now on.`);
    }
  }

  const liveIds = new Set(now.map((r) => r.id));
  for (const [id, room] of was) {
    // A room that has gone from the list is closed, never deleted: the history
    // belongs to the people who were in it until the retention rule clears it.
    if (!liveIds.has(id) && room.status === "open") {
      plan.close.push(id);
      plan.notes.push(`${ROOM_KINDS[room.kind].readableBy}: read-only from now on.`);
    }
  }

  const oldMembers = new Map(seasonMemberships(before).map((m) => [m.id, m]));
  const newMembers = seasonMemberships(after);
  for (const member of newMembers) {
    const old = oldMembers.get(member.id);
    if (!old || old.access !== member.access) plan.addMembers.push(member);
  }
  const newIds = new Set(newMembers.map((m) => m.id));
  for (const id of oldMembers.keys()) {
    if (!newIds.has(id)) plan.removeMembers.push(id);
  }

  return plan;
}

/** Every kind, for a screen or a test that has to walk the lot. */
export function allRoomKinds(): RoomKindSpec[] {
  return ROOM_KIND_IDS.map((kind) => ROOM_KINDS[kind]);
}
