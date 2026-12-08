import { describe, expect, it } from "vitest";
import { newPlayer, type Player, type PlayerStatus, type SeasonRole, type Tribe } from "@/modules/game-core";
import {
  EXILE_MESSAGES_PER_PERIOD,
  ROOM_KINDS,
  allRoomKinds,
  createRoomCheck,
  exileMessageCheck,
  findLeaks,
  findRoom,
  membershipId,
  outGroupIsSealed,
  planRoomChanges,
  playerSide,
  roomAccess,
  roomId,
  roomLeaks,
  roomMembers,
  seasonRooms,
  visibleRooms,
  writableRooms,
} from "../rooms";
import { ROOM_KIND_IDS, type ChatRoom, type MessagingSeasonState, type RoomKind } from "../types";

const SEASON = "season-1";

function who(id: string, status: PlayerStatus, role: SeasonRole = "player"): Player {
  return newPlayer(SEASON, id, { id, status, role });
}

function tribe(id: string, memberIds: string[], merged = false): Tribe {
  return { id, seasonId: SEASON, name: id, colour: "#000000", memberIds, merged };
}

/**
 * One season state with all twelve kinds of room live at once: a merged main
 * game, two superseded tribe chats, Exile Island split in two, a jury, a
 * dispute under way and one settled, a support case, and rooms the players made.
 */
function season(partial: Partial<MessagingSeasonState> = {}): MessagingSeasonState {
  return {
    seasonId: SEASON,
    period: 6,
    players: [
      who("org", "in", "organiser"),
      who("off", "in", "offsider"),
      who("a1", "in"),
      who("a2", "in"),
      who("a3", "in"),
      who("ret", "in"),
      who("j1", "jury"),
      who("e1", "exile"),
      who("e2", "exile"),
      who("ev", "evacuated"),
      who("inv", "invited"),
      who("gone", "withdrawn"),
    ],
    tribes: [
      tribe("t1", ["a1", "a2", "j1", "e1"]),
      tribe("t2", ["a3", "ret", "ev", "e2"]),
      tribe("merged", ["a1", "a2", "a3", "ret"], true),
    ],
    exileTribes: [tribe("x1", ["e1", "ret"]), tribe("x2", ["e2"])],
    exileClosed: true,
    junior: false,
    oversight: "organiser",
    openDisputeIds: ["d1"],
    settledDisputeIds: ["d2"],
    playerMadeRooms: [
      { id: "p-a1-a2", kind: "private", playerIds: ["a1", "a2"], openedAtPeriod: 1 },
      { id: "p-a1-j1", kind: "private", playerIds: ["a1", "j1"], openedAtPeriod: 1 },
      { id: "p-ret-a3", kind: "private", playerIds: ["ret", "a3"], openedAtPeriod: 2 },
      { id: "al-three", kind: "alliance", playerIds: ["a1", "a2", "a3"], openedAtPeriod: 2 },
      { id: "al-leaky", kind: "alliance", playerIds: ["a1", "a2", "e1"], openedAtPeriod: 2 },
    ],
    supportPlayerIds: ["a1"],
    returnedPlayerIds: ["ret"],
    returnedPlayerHistory: "reopen-old-rooms",
    ...partial,
  };
}

function player(state: MessagingSeasonState, id: string): Player {
  const found = state.players.find((p) => p.id === id);
  if (!found) throw new Error(`no player ${id}`);
  return found;
}

function access(state: MessagingSeasonState, roomKey: string, playerId: string) {
  const room = findRoom(state, roomKey);
  if (!room) throw new Error(`no room ${roomKey}`);
  return roomAccess(room, player(state, playerId), state);
}

function kinds(rooms: ChatRoom[]): RoomKind[] {
  return [...new Set(rooms.map((r) => r.kind))].sort();
}

// ---------------------------------------------------------------------------

describe("the settled rule", () => {
  it("holds across a season with all twelve kinds of room live", () => {
    expect(findLeaks(season())).toEqual([]);
    expect(outGroupIsSealed(season())).toBe(true);
  });

  it("holds whichever way the undecided returning-player question is set", () => {
    expect(findLeaks(season({ returnedPlayerHistory: "reopen-old-rooms" }))).toEqual([]);
    expect(findLeaks(season({ returnedPlayerHistory: "start-again" }))).toEqual([]);
  });

  it("holds in an unchaperoned season and in a junior one", () => {
    expect(findLeaks(season({ oversight: "nobody" }))).toEqual([]);
    expect(findLeaks(season({ junior: true }))).toEqual([]);
  });

  /**
   * The walk. Every kind of room, holding every player at once, in both
   * statuses and both settings of the open question: no room may let a player
   * who is out write where a player still in reads it, or the other way about.
   * This is the test that would fail if a future change opened a back channel.
   */
  it("walks every kind of room and every in-and-out pair", () => {
    const base = season();
    const everybody = base.players.map((p) => p.id);
    const inPlay = base.players.filter((p) => playerSide(p) === "in-play").map((p) => p.id);
    const out = base.players.filter((p) => playerSide(p) === "out").map((p) => p.id);

    expect(inPlay.length).toBeGreaterThan(1);
    expect(out.length).toBeGreaterThan(1);

    for (const kind of ROOM_KIND_IDS) {
      for (const status of ["open", "read-only"] as const) {
        for (const history of ["reopen-old-rooms", "start-again"] as const) {
          for (const oversight of ["organiser", "nobody"] as const) {
            const state = season({ returnedPlayerHistory: history, oversight });
            const spec = ROOM_KINDS[kind];
            // Everybody in the room, which is the worst case the rules have to survive.
            const room: ChatRoom = {
              id: roomId(SEASON, kind, "walk"),
              seasonId: SEASON,
              kind,
              status,
              readableBy: spec.readableBy,
              side: spec.side,
              oneWay: spec.oneWay,
              playerIds: everybody,
              tribeId: "walk",
              disputeId: "walk",
              openedAtPeriod: 1,
            };
            const leaks = roomLeaks(room, state);
            expect(leaks, `${kind}/${status}/${history}/${oversight}`).toEqual([]);

            for (const a of inPlay) {
              for (const b of out) {
                const pair = leaks.filter(
                  (l) =>
                    (l.writerId === a && l.readerId === b) || (l.writerId === b && l.readerId === a),
                );
                expect(pair, `${kind} ${a} and ${b}`).toEqual([]);
              }
            }
          }
        }
      }
    }
  });

  /**
   * The structural version of the same claim, and the one that makes the walk
   * above more than a fixture: whatever a room of a given kind holds, the
   * players who can write in it are all on one side of the game. That is the
   * property the five `RoomSide` values exist to give, and it is why the rule
   * needs no exceptions.
   */
  it("never lets one kind of room hand write access to both sides at once", () => {
    for (const kind of ROOM_KIND_IDS) {
      for (const status of ["open", "read-only"] as const) {
        for (const history of ["reopen-old-rooms", "start-again"] as const) {
          const state = season({ returnedPlayerHistory: history });
          const spec = ROOM_KINDS[kind];
          const room: ChatRoom = {
            id: roomId(SEASON, kind, "shape"),
            seasonId: SEASON,
            kind,
            status,
            readableBy: spec.readableBy,
            side: spec.side,
            oneWay: spec.oneWay,
            playerIds: state.players.map((p) => p.id),
            tribeId: "shape",
            disputeId: "shape",
            openedAtPeriod: 1,
          };
          const writingSides = new Set(
            state.players
              .filter((p) => roomAccess(room, p, state) === "write")
              .map((p) => playerSide(p))
              .filter((side) => side !== "not-playing"),
          );
          expect([...writingSides], `${kind}/${status}/${history}`).not.toEqual(
            expect.arrayContaining(["in-play", "out"]),
          );
          expect(writingSides.size, `${kind}/${status}/${history}`).toBeLessThan(2);
        }
      }
    }
  });

  /**
   * Found by the walk above while it was being written: the three one-player
   * kinds gave write access to any member, so a room of one of them that held
   * two players would have been a back channel. They hold one player by
   * definition, and now the rules say so rather than assuming it.
   */
  it("hands out nothing at all in a one-player room that holds two", () => {
    const state = season();
    for (const kind of ["host-direct", "organiser-player", "support"] as const) {
      const spec = ROOM_KINDS[kind];
      expect(spec.side).toBe("one-player");
      const malformed: ChatRoom = {
        id: roomId(SEASON, kind, "malformed"),
        seasonId: SEASON,
        kind,
        status: "open",
        readableBy: spec.readableBy,
        side: spec.side,
        oneWay: spec.oneWay,
        playerIds: ["a1", "j1"],
        openedAtPeriod: 1,
      };
      expect(roomAccess(malformed, player(state, "a1"), state), kind).toBe("none");
      expect(roomAccess(malformed, player(state, "j1"), state), kind).toBe("none");
      expect(roomLeaks(malformed, state), kind).toEqual([]);
    }
  });
});

describe("the twelve kinds", () => {
  it("names all twelve, each with a who-can-read-this label", () => {
    expect(ROOM_KIND_IDS).toHaveLength(12);
    expect(new Set(ROOM_KIND_IDS).size).toBe(12);
    for (const spec of allRoomKinds()) {
      expect(spec.readableBy.length, spec.kind).toBeGreaterThan(0);
      expect(spec.lifecycle.length, spec.kind).toBeGreaterThan(0);
    }
  });

  it("has every one of them live in a season that has reached the jury", () => {
    expect(kinds(seasonRooms(season()))).toEqual([...ROOM_KIND_IDS].sort());
  });

  it("drops the two player-made kinds in a junior season", () => {
    const junior = kinds(seasonRooms(season({ junior: true })));
    expect(junior).not.toContain("private");
    expect(junior).not.toContain("alliance");
    expect(junior).toContain("tribe");
  });
});

describe("tribe chats", () => {
  it("has two at the split and one from the merge", () => {
    const split = season({
      tribes: [tribe("t1", ["a1", "a2"]), tribe("t2", ["a3", "ret"])],
      exileTribes: [],
      exileClosed: false,
    });
    expect(seasonRooms(split).filter((r) => r.kind === "tribe")).toHaveLength(2);

    const live = seasonRooms(season()).filter((r) => r.kind === "tribe" && r.status === "open");
    expect(live).toHaveLength(1);
    expect(live[0].tribeId).toBe("merged");
  });

  it("leaves the superseded tribe chats readable and nobody writing in them", () => {
    const state = season();
    const old = roomId(SEASON, "tribe", "t1");
    expect(access(state, old, "a1")).toBe("read");
    expect(access(state, old, "e1")).toBe("read");
    expect(findRoom(state, old)?.status).toBe("read-only");
  });

  it("takes the live tribe chat off a player whose torch has gone out", () => {
    const state = season();
    expect(access(state, roomId(SEASON, "tribe", "merged"), "a1")).toBe("write");
    expect(access(state, roomId(SEASON, "tribe", "merged"), "j1")).toBe("none");
    expect(access(state, roomId(SEASON, "tribe", "merged"), "e1")).toBe("none");
  });

  it("puts whoever runs the season in the tribe chats only in a chaperoned one", () => {
    const merged = roomId(SEASON, "tribe", "merged");
    expect(access(season(), merged, "org")).toBe("read");
    expect(access(season({ oversight: "nobody" }), merged, "org")).toBe("none");
  });
});

describe("private chats and alliance groups", () => {
  it("stays open while both are in the game", () => {
    const state = season();
    expect(findRoom(state, "p-a1-a2")?.status).toBe("open");
    expect(access(state, "p-a1-a2", "a1")).toBe("write");
    expect(access(state, "p-a1-a2", "a2")).toBe("write");
  });

  it("goes read-only when a torch goes out, and takes nobody's history off them", () => {
    const state = season();
    expect(findRoom(state, "p-a1-j1")?.status).toBe("read-only");
    expect(access(state, "p-a1-j1", "a1")).toBe("read");
    expect(access(state, "p-a1-j1", "j1")).toBe("read");
  });

  it("carries the alliance group on without them", () => {
    const state = season();
    expect(findRoom(state, "al-leaky")?.status).toBe("open");
    expect(access(state, "al-leaky", "a1")).toBe("write");
    expect(access(state, "al-leaky", "a2")).toBe("write");
    // It carries on, so they cannot read it either: a group holding both sides
    // is the leak wearing a different hat.
    expect(access(state, "al-leaky", "e1")).toBe("none");
  });

  it("closes an alliance group that has only one player left in the game", () => {
    const state = season({
      playerMadeRooms: [
        { id: "al-thin", kind: "alliance", playerIds: ["a1", "e1", "j1"], openedAtPeriod: 2 },
      ],
    });
    expect(findRoom(state, "al-thin")?.status).toBe("read-only");
    expect(access(state, "al-thin", "a1")).toBe("read");
    expect(access(state, "al-thin", "e1")).toBe("read");
  });

  it("refuses a new one to a player who is out, and to a junior season", () => {
    const state = season();
    expect(createRoomCheck("private", ["a1", "a2"], state).allowed).toBe(true);
    expect(createRoomCheck("private", ["a1", "j1"], state).reason).toBe("player-is-out");
    expect(createRoomCheck("alliance", ["a1", "e1", "a2"], state).reason).toBe("player-is-out");
    expect(createRoomCheck("private", ["a1"], state).reason).toBe("needs-two-players");
    expect(createRoomCheck("private", ["a1", "nobody"], state).reason).toBe("not-in-this-season");
    expect(createRoomCheck("private", ["a1", "a2"], season({ junior: true })).reason).toBe(
      "junior-season",
    );
  });
});

describe("Exile Island, the jury and the bunker", () => {
  it("opens the Exile chat at the first torch out and not before", () => {
    const fresh = season({
      players: [who("a1", "in"), who("a2", "in")],
      tribes: [tribe("t1", ["a1", "a2"])],
      exileTribes: [],
      exileClosed: false,
      openDisputeIds: [],
      settledDisputeIds: [],
      playerMadeRooms: [],
      supportPlayerIds: [],
      returnedPlayerIds: [],
    });
    expect(kinds(seasonRooms(fresh))).not.toContain("exile");
    expect(kinds(seasonRooms(season()))).toContain("exile");
  });

  it("gives the Exile chat to Exile Island and nobody else", () => {
    const state = season();
    const exile = roomId(SEASON, "exile");
    expect(access(state, exile, "e1")).toBe("write");
    expect(access(state, exile, "e2")).toBe("write");
    expect(access(state, exile, "j1")).toBe("none");
    expect(access(state, exile, "a1")).toBe("none");
    expect(access(state, exile, "ev")).toBe("none");
  });

  it("splits Exile into two tribes, six each, and keeps them apart", () => {
    const state = season();
    expect(seasonRooms(state).filter((r) => r.kind === "exile-tribe")).toHaveLength(2);
    expect(access(state, roomId(SEASON, "exile-tribe", "x1"), "e1")).toBe("write");
    expect(access(state, roomId(SEASON, "exile-tribe", "x1"), "e2")).toBe("none");
  });

  it("opens the jury room when Exile closes to new arrivals", () => {
    const stillOpen = season({ exileClosed: false, players: season().players.filter((p) => p.id !== "j1") });
    expect(kinds(seasonRooms(stillOpen))).not.toContain("jury");

    const state = season();
    expect(access(state, roomId(SEASON, "jury"), "j1")).toBe("write");
    expect(access(state, roomId(SEASON, "jury"), "a1")).toBe("none");
    expect(access(state, roomId(SEASON, "jury"), "e1")).toBe("none");
  });

  it("gives a juror no writable room with anybody still in the game", () => {
    const state = season();
    for (const room of writableRooms(state, "j1")) {
      const others = roomMembers(room, state).filter((m) => m.playerId !== "j1");
      for (const member of others) {
        expect(playerSide(player(state, member.playerId)), `${room.kind}`).not.toBe("in-play");
      }
    }
  });

  it("seats the panel from everybody who is out, and one thread per dispute", () => {
    const state = season();
    const thread = roomId(SEASON, "bunker-case", "d1");
    expect(access(state, thread, "e1")).toBe("write");
    expect(access(state, thread, "j1")).toBe("write");
    // The verdict reaches both sides through the host, never through the thread.
    expect(access(state, thread, "a1")).toBe("none");
    // No Exile place and no jury seat, so no panel seat either.
    expect(access(state, thread, "ev")).toBe("none");
    expect(findRoom(state, thread)?.disputeId).toBe("d1");
  });

  it("has one thread per dispute even once a verdict has landed on it", () => {
    const state = season({ openDisputeIds: ["d1", "d2"], settledDisputeIds: ["d2"] });
    const threads = seasonRooms(state).filter((r) => r.kind === "bunker-case");
    expect(threads).toHaveLength(2);
    expect(threads.filter((r) => r.disputeId === "d2")).toHaveLength(1);
    expect(findRoom(state, roomId(SEASON, "bunker-case", "d2"))?.status).toBe("read-only");
  });

  it("leaves a settled thread as the audit trail", () => {
    const state = season();
    const settled = roomId(SEASON, "bunker-case", "d2");
    expect(findRoom(state, settled)?.status).toBe("read-only");
    expect(access(state, settled, "e1")).toBe("read");
  });
});

describe("the host never converses", () => {
  it("lets everybody read the host channel and nobody who plays write in it", () => {
    const state = season();
    const channel = roomId(SEASON, "host-channel");
    expect(ROOM_KINDS["host-channel"].oneWay).toBe(true);
    for (const id of ["a1", "j1", "e1", "ev", "org"]) {
      expect(access(state, channel, id), id).toBe("read");
    }
    expect(roomMembers(findRoom(state, channel)!, state).every((m) => m.access === "read")).toBe(
      true,
    );
  });

  it("gives every player a host direct room they can only read", () => {
    const state = season();
    const direct = seasonRooms(state).filter((r) => r.kind === "host-direct");
    expect(direct).toHaveLength(state.players.filter((p) => playerSide(p) !== "not-playing").length);
    expect(access(state, roomId(SEASON, "host-direct", "a1"), "a1")).toBe("read");
    expect(access(state, roomId(SEASON, "host-direct", "a1"), "a2")).toBe("none");
  });
});

describe("the rooms that are nobody's game", () => {
  it("gives each player a room with whoever runs the season", () => {
    const state = season();
    const room = roomId(SEASON, "organiser-player", "j1");
    expect(access(state, room, "j1")).toBe("write");
    expect(access(state, room, "org")).toBe("write");
    expect(access(state, room, "off")).toBe("write");
    expect(access(state, room, "a1")).toBe("none");
  });

  it("keeps the back room to the organiser and their offsiders", () => {
    const state = season();
    const back = roomId(SEASON, "back-room");
    expect(access(state, back, "org")).toBe("write");
    expect(access(state, back, "off")).toBe("write");
    expect(access(state, back, "a1")).toBe("none");
  });

  it("keeps support between us and the one player", () => {
    const state = season();
    const support = roomId(SEASON, "support", "a1");
    expect(access(state, support, "a1")).toBe("write");
    expect(access(state, support, "org")).toBe("none");
    expect(access(state, support, "a2")).toBe("none");
  });

  it("puts whoever runs a season on neither side of it", () => {
    expect(playerSide(who("org", "in", "organiser"))).toBe("not-playing");
    expect(playerSide(who("off", "exile", "offsider"))).toBe("not-playing");
    expect(playerSide(who("a1", "in"))).toBe("in-play");
    expect(playerSide(who("a1", "finalist"))).toBe("in-play");
    expect(playerSide(who("j1", "jury"))).toBe("out");
    expect(playerSide(who("ev", "evacuated"))).toBe("out");
    expect(playerSide(who("inv", "invited"))).toBe("not-playing");
  });
});

describe("a player who wins their way back", () => {
  it("stops reading Exile the moment they leave it, either way", () => {
    for (const history of ["reopen-old-rooms", "start-again"] as const) {
      const state = season({ returnedPlayerHistory: history });
      expect(access(state, roomId(SEASON, "exile"), "ret")).toBe("none");
      expect(access(state, roomId(SEASON, "exile-tribe", "x1"), "ret")).toBe("none");
      expect(access(state, roomId(SEASON, "bunker-case", "d1"), "ret")).toBe("none");
    }
  });

  it("reopens their old rooms when the season is set that way", () => {
    const state = season({ returnedPlayerHistory: "reopen-old-rooms" });
    expect(findRoom(state, "p-ret-a3")?.status).toBe("open");
    expect(access(state, "p-ret-a3", "ret")).toBe("write");
    expect(access(state, "p-ret-a3", "a3")).toBe("write");
  });

  it("leaves them read-only when it is set the other way", () => {
    const state = season({ returnedPlayerHistory: "start-again" });
    expect(findRoom(state, "p-ret-a3")?.status).toBe("read-only");
    expect(access(state, "p-ret-a3", "ret")).toBe("read");
    expect(access(state, "p-ret-a3", "a3")).toBe("read");
  });

  it("puts them back in the tribe chat whichever way it is set", () => {
    for (const history of ["reopen-old-rooms", "start-again"] as const) {
      const state = season({ returnedPlayerHistory: history });
      expect(access(state, roomId(SEASON, "tribe", "merged"), "ret")).toBe("write");
    }
  });
});

describe("the one anonymous message a period", () => {
  it("lands in the host channel, unattributed", () => {
    const check = exileMessageCheck(season(), "e1", 0);
    expect(check.allowed).toBe(true);
    expect(check.deliverToKind).toBe("host-channel");
    expect(check.attributed).toBe(false);
  });

  it("is one between the lot of them", () => {
    expect(EXILE_MESSAGES_PER_PERIOD).toBe(1);
    expect(exileMessageCheck(season(), "e2", 1).refusal).toBe("already-sent-this-period");
  });

  it("comes from Exile Island and nowhere else", () => {
    expect(exileMessageCheck(season(), "a1", 0).refusal).toBe("not-on-exile-island");
    expect(exileMessageCheck(season(), "j1", 0).refusal).toBe("not-on-exile-island");
    expect(exileMessageCheck(season(), "ret", 0).refusal).toBe("not-on-exile-island");
  });

  it("is not a writable room, so the rule needs no exception for it", () => {
    const state = season();
    const channel = findRoom(state, roomId(SEASON, "host-channel"))!;
    expect(roomMembers(channel, state).some((m) => m.access === "write")).toBe(false);
    expect(roomLeaks(channel, state)).toEqual([]);
  });
});

describe("membership", () => {
  it("uses the fixed id, so belonging is one lookup", () => {
    expect(membershipId("season-1:exile", "e1")).toBe("season-1:exile_e1");
    const state = season();
    const exile = findRoom(state, roomId(SEASON, "exile"))!;
    expect(roomMembers(exile, state).map((m) => m.id)).toContain("season-1:exile_e1");
  });

  it("gives every membership a reason, for the screen and the audit trail", () => {
    const state = season();
    for (const member of seasonRooms(state).flatMap((r) => roomMembers(r, state))) {
      expect(member.reason.length, `${member.kind} ${member.playerId}`).toBeGreaterThan(0);
      expect(member.access).not.toBe("none");
    }
  });

  it("answers which rooms a player can see and which they can write in", () => {
    const state = season();
    const visible = visibleRooms(state, "a1");
    const writable = writableRooms(state, "a1");
    expect(kinds(visible)).toContain("host-channel");
    expect(kinds(writable)).not.toContain("host-channel");
    expect(kinds(writable)).toContain("private");
    expect(visible.length).toBeGreaterThan(writable.length);
    expect(visibleRooms(state, "nobody")).toEqual([]);
  });
});

describe("opening and closing on a change of season state", () => {
  it("closes the private chat and seats them on Exile when a torch goes out", () => {
    const before = season({
      players: [who("a1", "in"), who("a2", "in"), who("a3", "in")],
      tribes: [tribe("t1", ["a1", "a2", "a3"])],
      exileTribes: [],
      exileClosed: false,
      openDisputeIds: [],
      settledDisputeIds: [],
      supportPlayerIds: [],
      returnedPlayerIds: [],
      playerMadeRooms: [
        { id: "p-a1-a2", kind: "private", playerIds: ["a1", "a2"], openedAtPeriod: 1 },
      ],
    });
    const after: MessagingSeasonState = {
      ...before,
      period: 2,
      players: before.players.map((p) => (p.id === "a2" ? { ...p, status: "exile" as const } : p)),
    };

    const plan = planRoomChanges(before, after);
    expect(plan.close).toContain("p-a1-a2");
    expect(plan.open.map((r) => r.kind)).toContain("exile");
    expect(plan.open.find((r) => r.kind === "exile")?.openedAtPeriod).toBe(2);
    expect(plan.addMembers.some((m) => m.kind === "exile" && m.playerId === "a2")).toBe(true);
    expect(plan.notes.length).toBeGreaterThan(0);
    expect(findLeaks(after)).toEqual([]);
  });

  it("opens the merged tribe chat and closes the two it replaced", () => {
    const before = season({
      tribes: [tribe("t1", ["a1", "a2"]), tribe("t2", ["a3", "ret"])],
      exileTribes: [],
      exileClosed: false,
      playerMadeRooms: [],
      returnedPlayerIds: [],
    });
    const after: MessagingSeasonState = {
      ...before,
      tribes: [...before.tribes, tribe("merged", ["a1", "a2", "a3", "ret"], true)],
    };
    const plan = planRoomChanges(before, after);
    expect(plan.open.map((r) => r.tribeId)).toEqual(["merged"]);
    expect(plan.close).toEqual([roomId(SEASON, "tribe", "t1"), roomId(SEASON, "tribe", "t2")]);
  });

  it("drops the Exile membership of a player who wins their way back", () => {
    const base = season();
    const before: MessagingSeasonState = {
      ...base,
      returnedPlayerIds: [],
      players: base.players.map((p) => (p.id === "ret" ? { ...p, status: "exile" as const } : p)),
    };
    const after = season({ returnedPlayerIds: ["ret"] });
    const plan = planRoomChanges(before, after);
    expect(plan.removeMembers).toContain(membershipId(roomId(SEASON, "exile"), "ret"));
    expect(plan.removeMembers).toContain(
      membershipId(roomId(SEASON, "exile-tribe", "x1"), "ret"),
    );
  });

  it("changes nothing when nothing changed", () => {
    const plan = planRoomChanges(season(), season());
    expect(plan).toEqual({ open: [], close: [], addMembers: [], removeMembers: [], notes: [] });
  });
});
