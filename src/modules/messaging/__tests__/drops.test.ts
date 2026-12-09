import { describe, expect, it } from "vitest";
import { newPlayer, type Player, type PlayerStatus, type Tribe } from "@/modules/game-core";
import {
  checkClaim,
  claimDrop,
  dropSummary,
  heldBy,
  isClaimed,
  isExpired,
  isLive,
  liveDrops,
  minutesLeft,
  scheduleDrop,
  spendDrop,
  type Drop,
} from "../drops";
import { roomAccess, seasonRooms } from "../rooms";
import type { ChatRoom, MessagingSeasonState } from "../types";

const SEASON = "season-1";
const FROM = "2027-02-10T19:00:00.000Z";

const who = (id: string, status: PlayerStatus): Player => newPlayer(SEASON, id, { id, status });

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

function reachableRoom(state: MessagingSeasonState, player: Player): ChatRoom {
  const room = seasonRooms(state).find((r) => roomAccess(r, player, state) === "write");
  if (!room) throw new Error("the fixture has no reachable room, so the test is wrong");
  return room;
}

const drop = (overrides: Partial<Drop> = {}): Drop => ({
  id: "drop-1",
  seasonId: SEASON,
  kind: "idol",
  roomId: "room-1",
  label: "A hidden idol",
  availableFrom: FROM,
  expiresAt: "2027-02-10T19:30:00.000Z",
  ...overrides,
});

const claimArgs = (state: MessagingSeasonState, player: Player, now: string, over: Partial<Drop> = {}) => {
  const room = reachableRoom(state, player);
  return { drop: drop({ roomId: room.id, ...over }), player, room, state, now };
};

describe("scheduleDrop", () => {
  it("opens a window of the length it is given", () => {
    const d = scheduleDrop({
      id: "drop-1",
      seasonId: SEASON,
      kind: "idol",
      roomId: "room-1",
      label: "A hidden idol",
      availableFrom: FROM,
      windowMinutes: 45,
    });
    expect(d.availableFrom).toBe(FROM);
    expect(d.expiresAt).toBe("2027-02-10T19:45:00.000Z");
    expect(d.claimedById).toBeUndefined();
  });

  it("never opens a window of nothing", () => {
    const base = {
      id: "d",
      seasonId: SEASON,
      kind: "idol" as const,
      roomId: "r",
      label: "l",
      availableFrom: FROM,
    };
    expect(scheduleDrop({ ...base, windowMinutes: 0 }).expiresAt).toBe("2027-02-10T19:01:00.000Z");
    expect(scheduleDrop({ ...base, windowMinutes: -9 }).expiresAt).toBe("2027-02-10T19:01:00.000Z");
  });
});

describe("the window", () => {
  it("is live inside it and not before or after", () => {
    expect(isLive(drop(), "2027-02-10T18:59:00.000Z")).toBe(false);
    expect(isLive(drop(), "2027-02-10T19:15:00.000Z")).toBe(true);
    expect(isLive(drop(), "2027-02-10T19:31:00.000Z")).toBe(false);
  });

  it("counts the first and last moment as live", () => {
    expect(isLive(drop(), FROM)).toBe(true);
    expect(isLive(drop(), "2027-02-10T19:30:00.000Z")).toBe(true);
  });

  it("expires only if nobody took it", () => {
    const after = "2027-02-10T20:00:00.000Z";
    expect(isExpired(drop(), after)).toBe(true);
    expect(isExpired(drop({ claimedById: "a1" }), after)).toBe(false);
  });

  it("stops being live the moment somebody takes it", () => {
    expect(isLive(drop({ claimedById: "a1" }), "2027-02-10T19:15:00.000Z")).toBe(false);
    expect(isClaimed(drop({ claimedById: "a1" }))).toBe(true);
  });

  it("counts down in whole minutes and goes negative after", () => {
    expect(minutesLeft(drop(), "2027-02-10T19:20:00.000Z")).toBe(10);
    expect(minutesLeft(drop(), "2027-02-10T19:40:00.000Z")).toBe(-10);
  });

  it("lists only what is there right now", () => {
    const drops = [
      drop({ id: "live" }),
      drop({ id: "taken", claimedById: "a1" }),
      drop({ id: "later", availableFrom: "2027-02-11T19:00:00.000Z", expiresAt: "2027-02-11T19:30:00.000Z" }),
    ];
    expect(liveDrops(drops, "2027-02-10T19:15:00.000Z").map((d) => d.id)).toEqual(["live"]);
  });
});

describe("checkClaim", () => {
  const NOW = "2027-02-10T19:15:00.000Z";

  it("lets a player still in the game take one from a room they can reach", () => {
    const state = season();
    expect(checkClaim(claimArgs(state, who("a1", "in"), NOW))).toEqual({ ok: true });
  });

  it("refuses before the window opens and after it closes", () => {
    const state = season();
    const player = who("a1", "in");
    expect(checkClaim(claimArgs(state, player, "2027-02-10T18:00:00.000Z")).reason).toBe("not-yet-live");
    expect(checkClaim(claimArgs(state, player, "2027-02-10T20:00:00.000Z")).reason).toBe("expired");
  });

  it("refuses one somebody already took", () => {
    const state = season();
    const args = claimArgs(state, who("a1", "in"), NOW, { claimedById: "a2" });
    expect(checkClaim(args).reason).toBe("already-claimed");
    expect(checkClaim(args).message).toBe("Somebody got there first.");
  });

  it("refuses a player whose torch is out, so Exile gets no lever on the main game", () => {
    const state = season();
    const room = reachableRoom(state, who("a1", "in"));
    for (const status of ["jury", "exile", "evacuated", "invited"] as PlayerStatus[]) {
      const player = who("out", status);
      const check = checkClaim({ drop: drop({ roomId: room.id }), player, room, state, now: NOW });
      expect(check.reason, status).toBe("not-in-play");
    }
  });

  it("lets a finalist take one", () => {
    const state = season();
    const room = reachableRoom(state, who("a1", "in"));
    const player = who("a1", "finalist");
    const check = checkClaim({ drop: drop({ roomId: room.id }), player, room, state, now: NOW });
    expect(check.ok).toBe(true);
  });

  it("refuses a drop that is not in this room", () => {
    const state = season();
    const player = who("a1", "in");
    const room = reachableRoom(state, player);
    const elsewhere = drop({ roomId: "some-other-room" });
    expect(checkClaim({ drop: elsewhere, player, room, state, now: NOW }).reason).toBe("no-access");
  });

  it("refuses a drop from another season", () => {
    const state = season();
    expect(checkClaim(claimArgs(state, who("a1", "in"), NOW, { seasonId: "season-9" })).reason).toBe(
      "wrong-season",
    );
  });
});

describe("claimDrop", () => {
  const NOW = "2027-02-10T19:15:00.000Z";

  it("puts the player's name on it", () => {
    const state = season();
    const { drop: taken, check } = claimDrop(claimArgs(state, who("a1", "in"), NOW));
    expect(check.ok).toBe(true);
    expect(taken.claimedById).toBe("a1");
    expect(taken.claimedAt).toBe(NOW);
  });

  it("gives it to whoever got there first and nobody else", () => {
    const state = season();
    const player = who("a1", "in");
    const room = reachableRoom(state, player);
    const first = claimDrop({ drop: drop({ roomId: room.id }), player, room, state, now: NOW });
    const second = claimDrop({
      drop: first.drop,
      player: who("a2", "in"),
      room,
      state,
      now: "2027-02-10T19:16:00.000Z",
    });
    expect(second.check.reason).toBe("already-claimed");
    expect(second.drop.claimedById).toBe("a1");
  });

  it("leaves the drop exactly as it was when the claim is refused", () => {
    const state = season();
    const args = claimArgs(state, who("a1", "in"), "2027-02-10T18:00:00.000Z");
    expect(claimDrop(args).drop).toBe(args.drop);
  });
});

describe("spendDrop and heldBy", () => {
  const NOW = "2027-02-10T19:15:00.000Z";
  const COUNCIL = "2027-02-10T20:00:00.000Z";

  it("spends an idol once and never twice", () => {
    const taken = drop({ claimedById: "a1", claimedAt: NOW });
    const played = spendDrop(taken, "a1", COUNCIL);
    expect(played.ok).toBe(true);
    expect(played.drop.spentAt).toBe(COUNCIL);
    expect(spendDrop(played.drop, "a1", COUNCIL).ok).toBe(false);
  });

  it("will not let somebody play an idol that is not theirs", () => {
    const taken = drop({ claimedById: "a1", claimedAt: NOW });
    expect(spendDrop(taken, "a2", COUNCIL).ok).toBe(false);
  });

  it("will not let anybody play one nobody claimed", () => {
    expect(spendDrop(drop(), "a1", COUNCIL).ok).toBe(false);
  });

  it("lists what a player holds and has not played", () => {
    const drops = [
      drop({ id: "held", claimedById: "a1" }),
      drop({ id: "spent", claimedById: "a1", spentAt: COUNCIL }),
      drop({ id: "theirs", claimedById: "a2" }),
      drop({ id: "loose" }),
    ];
    expect(heldBy(drops, "a1").map((d) => d.id)).toEqual(["held"]);
  });
});

describe("dropSummary", () => {
  it("says what and where, and never who is holding it", () => {
    expect(dropSummary(drop(), "2027-02-10T19:15:00.000Z")).toBe(
      "A hidden idol is there for the next 15 minutes.",
    );
  });

  it("warns when it is about to go", () => {
    expect(dropSummary(drop(), "2027-02-10T19:30:00.000Z")).toBe(
      "A hidden idol is there now, and about to go.",
    );
  });

  it("says it has not surfaced yet", () => {
    expect(dropSummary(drop(), "2027-02-10T18:00:00.000Z")).toBe(
      "A hidden idol has not surfaced yet.",
    );
  });

  it("says it was taken, without saying by whom", () => {
    const summary = dropSummary(drop({ claimedById: "a1" }), "2027-02-10T19:40:00.000Z");
    expect(summary).toBe("A hidden idol has been taken.");
    expect(summary).not.toContain("a1");
  });

  it("says it went unclaimed", () => {
    expect(dropSummary(drop(), "2027-02-10T20:00:00.000Z")).toBe("A hidden idol went unclaimed.");
  });
});
