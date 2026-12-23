/**
 * From what the database holds to what the room rules need.
 *
 * The room rules take a `MessagingSeasonState` and nothing else. This file
 * builds one out of the season, its players and tribes, and the rooms players
 * made, so the server and the tests build it the same way. Pure: the moment
 * comes in as a number.
 */
import type { Player, Season, Tribe } from "@/modules/game-core";
import type { ChatOversight } from "./screening";
import type { ChatRoom, MessagingSeasonState, PlayerMadeRoom, RoomKind, RoomMembership, RoomStatus } from "./types";
import { roomId } from "./rooms";

/** A tribe as stored. Exile Island's two tribes, from the merge, carry `exile`. */
export type StoredTribe = Tribe;

/**
 * Which period the season is in at this moment: the first one with anything
 * still to come, or the last one once it is all over. The opening period
 * before anything has happened.
 */
export function periodAt(plan: Season["plan"] | undefined, nowMs: number): number {
  const periods = plan?.periods ?? [];
  if (periods.length === 0) return 1;
  for (const p of periods) {
    const times = [
      ...(p.council ? [p.council.at] : []),
      ...p.challenges.map((c) => c.deadlineAt),
    ].map((t) => Date.parse(t));
    if (times.some((t) => t >= nowMs)) return p.index;
  }
  return periods[periods.length - 1].index;
}

/**
 * Exile closes to new arrivals from the period of the last return duel, the
 * same line council draws when it sends a torch to Exile or to the jury. A
 * season with no return duel sends its exits straight to the jury.
 */
export function exileClosedAt(plan: Season["plan"] | undefined, period: number): boolean {
  return !(plan?.exileReturnPeriods ?? []).some((r) => r > period);
}

export interface ChatStateInput {
  season: Season;
  players: Player[];
  tribes: StoredTribe[];
  playerMadeRooms: PlayerMadeRoom[];
  /** Players we have a support room with. Admin works this out from its cases. */
  supportPlayerIds: string[];
  nowMs: number;
}

/** The organiser's settings for the chats, with the safe reading where setup has not asked yet. */
export function chatSettings(season: Season): { oversight: ChatOversight; junior: boolean } {
  const setup = season.setup as Partial<Season["setup"]> | undefined;
  // Nobody reads the chats unless the organiser chose otherwise. The stricter
  // reading is the safe one to be wrong in: it sends safety cases to us rather
  // than putting a stranger's private messages in front of the organiser.
  return { oversight: setup?.chatOversight ?? "nobody", junior: setup?.junior ?? false };
}

export function chatStateFrom(input: ChatStateInput): MessagingSeasonState {
  const { season } = input;
  const period = periodAt(season.plan, input.nowMs);
  const players = [...input.players];
  // Whoever runs the season usually has no player record: running a season and
  // playing in one are different things. The rooms still need them, for the
  // back room, the organiser-and-player rooms and, in a chaperoned season, the
  // tribe chats.
  if (!players.some((p) => p.id === season.organiserId)) {
    players.push({
      id: season.organiserId,
      seasonId: season.id,
      displayName: "Organiser",
      role: "organiser",
      status: "in",
      reputation: 0,
      flagsLeft: 0,
      photoConsent: false,
      paid: true,
      isTestAccount: false,
    });
  }
  const { oversight, junior } = chatSettings(season);
  return {
    seasonId: season.id,
    period,
    players,
    tribes: input.tribes.filter((t) => !t.exile),
    exileTribes: input.tribes.filter((t) => t.exile),
    exileClosed: exileClosedAt(season.plan, period),
    junior,
    oversight,
    // Nothing files a dispute yet, so there are no bunker threads to open.
    openDisputeIds: [],
    settledDisputeIds: [],
    playerMadeRooms: input.playerMadeRooms,
    supportPlayerIds: input.supportPlayerIds,
    // Back from Exile Island. Their old private chats stay readable and closed
    // until the open question about them is answered the other way.
    returnedPlayerIds: players.filter((p) => p.returnedAtPeriod !== undefined).map((p) => p.id),
    returnedPlayerHistory: "start-again",
  };
}

/**
 * A player-made room's id. A private chat between the same two people is
 * always the same room, so starting one twice opens the first. An alliance
 * group is new every time: the same five people can be in two of them.
 */
export function playerMadeRoomId(
  seasonId: string,
  kind: "private" | "alliance",
  playerIds: string[],
  fresh: string,
): string {
  return kind === "private"
    ? roomId(seasonId, "private", [...new Set(playerIds)].sort().join("+"))
    : roomId(seasonId, "alliance", fresh);
}

/** The order rooms are listed in on the chat screen. */
export const ROOM_ORDER: RoomKind[] = [
  "host-channel",
  "tribe",
  "alliance",
  "private",
  "exile",
  "exile-tribe",
  "jury",
  "bunker-case",
  "host-direct",
  "organiser-player",
  "support",
  "back-room",
];

/** A person's rooms, sorted into the places the chat screen puts them. */
export interface ChatSections<M> {
  /** The one button for the whole of their own tribe. Missing when their torch is out. */
  tribe?: M;
  /** Everything else they talk in: groups, private chats, Exile Island, the jury, a chaperone's tribes. */
  yours: M[];
  /** Both of the host's: what everybody hears, and what only they do. */
  host: M[];
  /** Them and whoever runs the season. */
  organiser?: M;
  /** Read back, not added to. */
  closed: M[];
}

/**
 * Where each room goes on the chat screen (Les, 23 December 2026). Every room lands in
 * exactly one place, so none can go missing because nobody made a button for it.
 */
export function chatSections<M extends Pick<RoomMembership, "kind" | "access"> & { status: RoomStatus; roomPlayerIds: string[] }>(
  members: M[],
  viewerId: string,
): ChatSections<M> {
  const out: ChatSections<M> = { yours: [], host: [], closed: [] };
  for (const m of members) {
    if (m.kind === "host-channel" || m.kind === "host-direct") out.host.push(m);
    else if (m.status !== "open") out.closed.push(m);
    else if (m.kind === "tribe" && m.access === "write" && !out.tribe) out.tribe = m;
    else if (m.kind === "organiser-player" && m.roomPlayerIds.includes(viewerId)) out.organiser = m;
    else out.yours.push(m);
  }
  return out;
}

function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/**
 * What a room is called on this person's chat list. Names the people in a
 * private chat or an alliance, never anybody who is not in it.
 */
export function roomTitle(
  room: Pick<ChatRoom, "kind" | "playerIds" | "tribeId">,
  viewerId: string,
  look: { nameOf: (playerId: string) => string; tribeName?: (tribeId: string) => string | undefined; hostName?: string },
): string {
  const others = room.playerIds.filter((id) => id !== viewerId).map(look.nameOf);
  const tribe = room.tribeId ? look.tribeName?.(room.tribeId) : undefined;
  const viewerIsIn = room.playerIds.includes(viewerId);
  switch (room.kind) {
    case "tribe":
      return tribe ?? "Your tribe";
    case "private":
      return others[0] ?? "A private chat";
    case "alliance":
      return others.length ? `You, ${listNames(others)}` : "An alliance";
    case "exile":
      return "Exile Island";
    case "exile-tribe":
      return tribe ? `${tribe}, on Exile Island` : "Your Exile tribe";
    case "jury":
      return "The jury";
    case "bunker-case":
      return "The bunker";
    case "host-channel":
      return look.hostName ? `${look.hostName}, to everybody` : "The host channel";
    case "host-direct":
      return look.hostName ? `${look.hostName}, to you` : "The host, to you";
    case "organiser-player":
      return viewerIsIn ? "Whoever runs the season" : others[0] ?? "A player";
    case "back-room":
      return "The back room";
    case "support":
      return viewerIsIn ? "The TeamIsland team" : others[0] ?? "A player";
  }
}

/**
 * The "who can read this" line every chat screen carries (6 December 2026).
 * In a chaperoned season the tribe chats are read by whoever runs the season
 * too, so the line says so rather than leaving it to the small print.
 */
export function whoCanRead(room: Pick<ChatRoom, "kind" | "readableBy">, oversight: ChatOversight): string {
  if (room.kind === "tribe" && oversight === "organiser") return `${room.readableBy}, and whoever runs the season`;
  return room.readableBy;
}

/**
 * The one exception to "nobody reads the chats", which has to be named on the
 * chat screen for the rest of that sentence to be true (7 December 2026).
 */
export function safetyLine(oversight: ChatOversight): string {
  return oversight === "organiser"
    ? "Whoever runs this season can read the tribe chats. A message that trips the safety list or gets reported goes to them."
    : "Nobody who runs this season reads the chats. A message that trips the safety list or gets reported is read by the TeamIsland team, and nobody else.";
}
