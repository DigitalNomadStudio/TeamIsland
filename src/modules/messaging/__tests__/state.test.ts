import { describe, expect, it } from "vitest";
import { createSeason, defaultSetup, newPlayer, type Player, type Season } from "@/modules/game-core";
import {
  chatSections,
  chatSettings,
  chatStateFrom,
  exileClosedAt,
  periodAt,
  playerMadeRoomId,
  roomTitle,
  safetyLine,
  whoCanRead,
  type StoredTribe,
} from "../state";
import type { RoomKind, RoomStatus } from "../types";
import { findLeaks, roomAccess, seasonRooms, visibleRooms } from "../rooms";

function season(partial: Partial<Season["setup"]> = {}): Season {
  return createSeason(defaultSetup({ name: "Test", startDate: "2027-02-01", ...partial }), "org", { id: "s1" });
}

const player = (id: string, partial: Partial<Player> = {}): Player =>
  newPlayer("s1", id, { id, status: "in", ...partial });

const tribe = (id: string, memberIds: string[], extra: Partial<StoredTribe> = {}): StoredTribe => ({
  id,
  seasonId: "s1",
  name: id === "t1" ? "Coral" : "Basalt",
  colour: "#000",
  memberIds,
  merged: false,
  ...extra,
});

describe("building the chat state from the stored season", () => {
  it("reads the period off the plan by the clock", () => {
    const s = season();
    const first = s.plan.periods[0];
    expect(periodAt(s.plan, Date.parse("2027-01-01T00:00:00Z"))).toBe(1);
    const afterFirst = Date.parse(first.council?.at ?? first.challenges[0].deadlineAt) + 1;
    expect(periodAt(s.plan, afterFirst)).toBeGreaterThanOrEqual(2);
    expect(periodAt(s.plan, Date.parse("2030-01-01T00:00:00Z"))).toBe(s.plan.periods.length);
    expect(periodAt(undefined, 0)).toBe(1);
  });

  it("closes Exile to new arrivals on the line council draws", () => {
    const plan = { ...season().plan, exileReturnPeriods: [5] };
    expect(exileClosedAt(plan, 4)).toBe(false);
    expect(exileClosedAt(plan, 5)).toBe(true);
    expect(exileClosedAt({ ...plan, exileReturnPeriods: [] }, 1)).toBe(true);
  });

  it("reads a season without chat settings as nobody reading, and not junior", () => {
    expect(chatSettings(season())).toEqual({ oversight: "nobody", junior: false });
    expect(chatSettings(season({ chatOversight: "organiser", junior: true }))).toEqual({
      oversight: "organiser",
      junior: true,
    });
  });

  it("puts whoever runs the season in the rooms even with no player record", () => {
    const state = chatStateFrom({
      season: season(),
      players: [player("ana", { tribeId: "t1" }), player("ben", { tribeId: "t1" })],
      tribes: [tribe("t1", ["ana", "ben"])],
      playerMadeRooms: [],
      supportPlayerIds: [],
      nowMs: 0,
    });
    const org = state.players.find((p) => p.id === "org");
    expect(org?.role).toBe("organiser");
    const backRoom = seasonRooms(state).find((r) => r.kind === "back-room");
    expect(backRoom && org && roomAccess(backRoom, org, state)).toBe("write");
    // Nobody reads the chats in this season, so the organiser holds no tribe chat.
    expect(visibleRooms(state, "org").some((r) => r.kind === "tribe")).toBe(false);
  });

  it("gives a chaperoned organiser the tribe chats to read, and nothing to write there", () => {
    const state = chatStateFrom({
      season: season({ chatOversight: "organiser" }),
      players: [player("ana"), player("ben")],
      tribes: [tribe("t1", ["ana", "ben"])],
      playerMadeRooms: [],
      supportPlayerIds: [],
      nowMs: 0,
    });
    const room = seasonRooms(state).find((r) => r.kind === "tribe");
    const org = state.players.find((p) => p.id === "org") as Player;
    expect(room && roomAccess(room, org, state)).toBe("read");
  });

  it("splits Exile Island's tribes from the main game's, and stays sealed", () => {
    const state = chatStateFrom({
      season: season(),
      players: [player("ana"), player("ben"), player("eve", { status: "exile" })],
      tribes: [tribe("t1", ["ana", "ben"], { merged: true }), tribe("x1", ["eve"], { exile: true })],
      playerMadeRooms: [{ id: "s1:alliance:a", kind: "alliance", playerIds: ["ana", "ben"], openedAtPeriod: 1 }],
      supportPlayerIds: [],
      nowMs: 0,
    });
    expect(state.tribes.map((t) => t.id)).toEqual(["t1"]);
    expect(state.exileTribes.map((t) => t.id)).toEqual(["x1"]);
    expect(findLeaks(state)).toEqual([]);
  });
});

describe("room ids and titles", () => {
  it("makes the same private chat for the same two people, whichever of them starts it", () => {
    expect(playerMadeRoomId("s1", "private", ["ben", "ana"], "x")).toBe(
      playerMadeRoomId("s1", "private", ["ana", "ben"], "y"),
    );
    expect(playerMadeRoomId("s1", "alliance", ["ana", "ben"], "x")).not.toBe(
      playerMadeRoomId("s1", "alliance", ["ana", "ben"], "y"),
    );
  });

  const names: Record<string, string> = { ana: "Ana", ben: "Ben", cal: "Cal" };
  const look = { nameOf: (id: string) => names[id], tribeName: () => "Coral", hostName: "Vela" };

  it("names the other people in a private chat or an alliance, never the viewer", () => {
    expect(roomTitle({ kind: "private", playerIds: ["ana", "ben"] }, "ana", look)).toBe("Ben");
    expect(roomTitle({ kind: "alliance", playerIds: ["ana", "ben", "cal"] }, "ana", look)).toBe("You, Ben and Cal");
    expect(roomTitle({ kind: "tribe", playerIds: [], tribeId: "t1" }, "ana", look)).toBe("Coral");
    expect(roomTitle({ kind: "host-channel", playerIds: [] }, "ana", look)).toBe("Vela, to everybody");
  });

  it("titles the organiser-and-player room from whichever side is looking", () => {
    expect(roomTitle({ kind: "organiser-player", playerIds: ["ben"] }, "ben", look)).toBe("Whoever runs the season");
    expect(roomTitle({ kind: "organiser-player", playerIds: ["ben"] }, "org", look)).toBe("Ben");
  });

  it("says who can read a tribe chat in a chaperoned season, and names the one exception otherwise", () => {
    expect(whoCanRead({ kind: "tribe", readableBy: "Your tribe" }, "organiser")).toBe(
      "Your tribe, and whoever runs the season",
    );
    expect(whoCanRead({ kind: "tribe", readableBy: "Your tribe" }, "nobody")).toBe("Your tribe");
    expect(safetyLine("nobody")).toMatch(/TeamIsland team/);
    expect(safetyLine("organiser")).toMatch(/whoever runs this season/i);
  });
});

describe("where each room goes on the chat screen", () => {
  const room = (id: string, kind: RoomKind, more: Partial<{ status: RoomStatus; access: "read" | "write"; roomPlayerIds: string[] }> = {}) => ({
    id,
    kind,
    status: "open" as RoomStatus,
    access: "write" as "read" | "write",
    roomPlayerIds: ["ana"],
    ...more,
  });

  it("gives a player their tribe, the host and the organiser a place each, and lists the rest", () => {
    const got = chatSections(
      [
        room("everybody", "host-channel", { access: "read" }),
        room("coral", "tribe"),
        room("ben", "private"),
        room("group", "alliance"),
        room("to-ana", "host-direct", { access: "read" }),
        room("org", "organiser-player"),
      ],
      "ana",
    );
    expect(got.tribe?.id).toBe("coral");
    expect(got.host.map((m) => m.id)).toEqual(["everybody", "to-ana"]);
    expect(got.organiser?.id).toBe("org");
    expect(got.yours.map((m) => m.id)).toEqual(["ben", "group"]);
    expect(got.closed).toEqual([]);
  });

  it("keeps the old tribe and stopped chats to read back, and the merged tribe on the button", () => {
    const got = chatSections(
      [room("coral", "tribe", { status: "read-only", access: "read" }), room("one", "tribe"), room("ben", "private", { status: "read-only" })],
      "ana",
    );
    expect(got.tribe?.id).toBe("one");
    expect(got.closed.map((m) => m.id)).toEqual(["coral", "ben"]);
  });

  it("puts a torch-out player's own rooms on the list, with no tribe button", () => {
    const got = chatSections([room("island", "exile"), room("camp", "exile-tribe"), room("jury", "jury")], "ana");
    expect(got.tribe).toBeUndefined();
    expect(got.yours.map((m) => m.id)).toEqual(["island", "camp", "jury"]);
  });

  it("lists the tribe chats a chaperone reads and the players who write to them", () => {
    const got = chatSections(
      [room("coral", "tribe", { access: "read" }), room("ben", "organiser-player", { roomPlayerIds: ["ben"] }), room("back", "back-room")],
      "org",
    );
    expect(got.tribe).toBeUndefined();
    expect(got.organiser).toBeUndefined();
    expect(got.yours).toHaveLength(3);
  });
});
