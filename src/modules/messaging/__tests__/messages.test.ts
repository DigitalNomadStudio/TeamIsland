import { describe, expect, it } from "vitest";
import { newPlayer, type Player, type PlayerStatus, type Tribe } from "@/modules/game-core";
import {
  MAX_MESSAGE_LENGTH,
  checkMessage,
  deliverExileMessage,
  removeMessage,
  sendMessage,
  visibleMessages,
  type Message,
} from "../messages";
import { roomAccess, seasonRooms } from "../rooms";
import type { ChatRoom, MessagingSeasonState } from "../types";

const SEASON = "season-1";
const SENT = "2027-02-10T20:05:00.000Z";

const who = (id: string, status: PlayerStatus): Player =>
  newPlayer(SEASON, id, { id, status });

const tribe = (id: string, memberIds: string[], merged = false): Tribe => ({
  id,
  seasonId: SEASON,
  name: id,
  colour: "#000000",
  memberIds,
  merged,
});

function season(partial: Partial<MessagingSeasonState> = {}): MessagingSeasonState {
  return {
    seasonId: SEASON,
    period: 6,
    players: [who("a1", "in"), who("a2", "in"), who("j1", "jury"), who("e1", "exile")],
    tribes: [tribe("merged", ["a1", "a2"], true)],
    exileTribes: [tribe("x1", ["e1"])],
    exileClosed: true,
    junior: false,
    oversight: "nobody",
    openDisputeIds: [],
    settledDisputeIds: [],
    playerMadeRooms: [
      { id: "al-two", kind: "alliance", playerIds: ["a1", "a2"], openedAtPeriod: 2 },
    ],
    supportPlayerIds: [],
    returnedPlayerIds: [],
    returnedPlayerHistory: "reopen-old-rooms",
    ...partial,
  };
}

/** A room this player may actually write in, found by the rules rather than guessed. */
function writableRoom(state: MessagingSeasonState, player: Player): ChatRoom {
  const room = seasonRooms(state).find((r) => roomAccess(r, player, state) === "write");
  if (!room) throw new Error("the fixture has no writable room, so the test is wrong");
  return room;
}

const args = (state: MessagingSeasonState, player: Player, body: string, room?: ChatRoom) => ({
  id: "msg-1",
  room: room ?? writableRoom(state, player),
  author: player,
  state,
  body,
  sentAt: SENT,
});

describe("checkMessage", () => {
  it("lets a player post in a room they can write in", () => {
    const state = season();
    expect(checkMessage(args(state, who("a1", "in"), "Photo is in"))).toEqual({ ok: true });
  });

  it("refuses an empty message, whitespace included", () => {
    const state = season();
    expect(checkMessage(args(state, who("a1", "in"), "")).reason).toBe("empty");
    expect(checkMessage(args(state, who("a1", "in"), "   \n  ")).reason).toBe("empty");
  });

  it("refuses an essay", () => {
    const state = season();
    const long = "a".repeat(MAX_MESSAGE_LENGTH + 1);
    expect(checkMessage(args(state, who("a1", "in"), long)).reason).toBe("too-long");
    expect(checkMessage(args(state, who("a1", "in"), "a".repeat(MAX_MESSAGE_LENGTH))).ok).toBe(true);
  });

  it("refuses a room from another season", () => {
    const state = season();
    const room = { ...writableRoom(state, who("a1", "in")), seasonId: "season-9" };
    expect(checkMessage(args(state, who("a1", "in"), "hello", room)).reason).toBe("wrong-season");
  });

  it("tells a closed room apart from one you were never in", () => {
    const state = season();
    const player = who("a1", "in");
    const closed = { ...writableRoom(state, player), status: "read-only" as const };
    expect(checkMessage(args(state, player, "hello", closed)).reason).toBe("room-read-only");

    const hostChannel = seasonRooms(state).find((r) => r.kind === "host-channel") as ChatRoom;
    expect(checkMessage(args(state, player, "hello", hostChannel)).reason).toBe("no-write-access");
  });

  it("refuses a player who is out of a room still in play", () => {
    const state = season();
    const room = writableRoom(state, who("a1", "in"));
    expect(checkMessage(args(state, who("j1", "jury"), "hello", room)).ok).toBe(false);
  });

  it("carries a message a player can read", () => {
    const state = season();
    const closed = { ...writableRoom(state, who("a1", "in")), status: "read-only" as const };
    expect(checkMessage(args(state, who("a1", "in"), "hi", closed)).message).toContain(
      "read it back",
    );
  });
});

describe("sendMessage", () => {
  it("posts a clean message, attributed, with no flag", () => {
    const state = season();
    const { message, flag } = sendMessage(args(state, who("a1", "in"), "Photo is in, deadline beaten"));
    expect(message?.status).toBe("sent");
    expect(message?.attributed).toBe(true);
    expect(message?.authorId).toBe("a1");
    expect(flag).toBeUndefined();
  });

  it("trims what it stores", () => {
    const state = season();
    const { message } = sendMessage(args(state, who("a1", "in"), "  hello  "));
    expect(message?.body).toBe("hello");
  });

  it("gives nothing back when the message is refused", () => {
    const state = season();
    const { message, check } = sendMessage(args(state, who("a1", "in"), ""));
    expect(message).toBeUndefined();
    expect(check.ok).toBe(false);
  });

  it("posts a note-tier message but keeps the flag on it", () => {
    const state = season();
    const { message, flag } = sendMessage(
      args(state, who("a1", "in"), "that challenge was bloody hard"),
    );
    expect(message?.status).toBe("sent");
    expect(flag?.tier).toBe("note");
    expect(flag?.notify).toEqual([]);
    expect(message?.flag?.logged).toBe(true);
  });

  it("withholds a hold-tier message before the room ever sees it", () => {
    const state = season();
    const { message, flag } = sendMessage(args(state, who("a1", "in"), "go kill yourself"));
    expect(flag?.tier).toBe("hold");
    expect(flag?.holdMessage).toBe(true);
    expect(message?.status).toBe("held");
  });

  it("pre-moderates a junior season, holding anything past a note", () => {
    const state = season({ junior: true });
    const { message } = sendMessage(args(state, who("a1", "in"), "you are useless"));
    expect(message?.status).toBe("held");
  });

  it("routes to us when nobody who runs the season may read the chats", () => {
    const state = season({ oversight: "nobody" });
    const { flag } = sendMessage(args(state, who("a1", "in"), "you are useless"));
    expect(flag?.notify).toEqual(["platform"]);
  });

  it("routes to the organiser when they already read the chats", () => {
    const state = season({ oversight: "organiser" });
    const { flag } = sendMessage(args(state, who("a1", "in"), "you are useless"));
    expect(flag?.notify).toEqual(["organiser"]);
  });
});

describe("deliverExileMessage", () => {
  const delivery = (body: string, junior = false) => {
    const state = season();
    const hostChannel = seasonRooms(state).find((r) => r.kind === "host-channel") as ChatRoom;
    return deliverExileMessage({
      id: "msg-x",
      room: hostChannel,
      seasonId: SEASON,
      body,
      sentAt: SENT,
      oversight: state.oversight,
      junior,
      fromPlayerId: "e1",
    });
  };

  it("lands unattributed, said by the host, in the host channel", () => {
    const { message } = delivery("Watch the one who never posts");
    expect(message.attributed).toBe(false);
    expect(message.authorId).toBe("host");
    expect(message.roomId).toContain("host-channel");
  });

  it("goes through the same word list as anything else", () => {
    const { message, flag } = delivery("go kill yourself");
    expect(flag?.tier).toBe("hold");
    expect(message.status).toBe("held");
  });

  it("waits for a person where a chat message would have landed, because the whole season hears it", () => {
    expect(delivery("Nobody likes you, Ana").message.status).toBe("held");
    expect(delivery("Bloody hell, it is cold out here").message.status).toBe("sent");
  });

  it("does not put the sender on the message", () => {
    const { message } = delivery("Watch the one who never posts");
    expect(JSON.stringify(message)).not.toContain("e1");
  });
});

describe("removeMessage and visibleMessages", () => {
  const msg = (id: string, status: Message["status"]): Message => ({
    id,
    seasonId: SEASON,
    roomId: "room-1",
    authorId: "a1",
    body: "hello",
    sentAt: SENT,
    status,
    attributed: true,
  });

  it("takes a message down after the fact", () => {
    expect(removeMessage(msg("m1", "sent")).status).toBe("removed");
  });

  it("shows only what is actually in the room", () => {
    const all = [msg("m1", "sent"), msg("m2", "held"), msg("m3", "removed")];
    expect(visibleMessages(all).map((m) => m.id)).toEqual(["m1"]);
  });
});
