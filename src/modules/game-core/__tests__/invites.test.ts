import { describe, expect, it } from "vitest";
import {
  INVITE_CODE_LENGTH,
  MAX_CO_ORGANISERS,
  canAddCoOrganiser,
  canChangeRole,
  coOrganisers,
  createInvite,
  inviteLink,
  isValidCodeShape,
  joinCheck,
  makeInviteCode,
  normaliseCode,
  remainingSeats,
  rosterFromInvite,
  rosterFromPlayers,
  takenSeats,
  type Invite,
} from "../invites";
import { defaultSetup, newPlayer } from "../game";
import type { GameRole, Player, PlayerStatus } from "../types";

const NOW = new Date("2026-12-06T09:00:00Z");

const invite = (over: Partial<Invite> = {}): Invite => ({
  ...createInvite("g1", defaultSetup({ name: "Olympic pre-season", playerCount: 4 }), "org1", {
    code: "ABC234",
    now: NOW,
  }),
  ...over,
});

const player = (name: string, status: PlayerStatus = "invited", role: GameRole = "player"): Player =>
  newPlayer("g1", name, { status, role, id: `uid-${name.replace(/\s/g, "")}` });

/** Most checks read the same whichever side the counts came from. */
const roster = (players: Player[] = []) => rosterFromPlayers(players);
const empty = roster();

describe("invite codes", () => {
  it("are six characters with no ambiguous letters", () => {
    for (let i = 0; i < 200; i++) {
      const code = makeInviteCode();
      expect(code).toHaveLength(INVITE_CODE_LENGTH);
      expect(code).not.toMatch(/[ILO01]/);
      expect(isValidCodeShape(code)).toBe(true);
    }
  });

  it("take a code typed back in with spaces and the wrong case", () => {
    expect(normaliseCode(" abc-234 ")).toBe("ABC234");
    expect(isValidCodeShape("abc 234")).toBe(true);
  });

  it("reject the wrong shape", () => {
    expect(isValidCodeShape("ABC23")).toBe(false);
    expect(isValidCodeShape("ABC2345")).toBe(false);
    expect(isValidCodeShape("ABC01I")).toBe(false);
  });

  it("build a link without doubling the slash", () => {
    expect(inviteLink("https://teamisland.com.au/", "abc234")).toBe(
      "https://teamisland.com.au/join/ABC234",
    );
  });
});

describe("createInvite", () => {
  it("copies the game name, seats and payment mode, and expires 30 days out", () => {
    const i = createInvite("g1", defaultSetup({ name: " Olympic ", playerCount: 20 }), "org1", {
      code: "ABC234",
      now: NOW,
    });
    expect(i.gameName).toBe("Olympic");
    expect(i.capacity).toBe(20);
    expect(i.paymentMode).toBe("pay-as-you-play");
    expect(i.role).toBe("player");
    expect(i.closed).toBe(false);
    expect(i.seatsTaken).toBe(0);
    expect(i.takenNames).toEqual([]);
    expect(i.expiresAt).toBe(new Date("2027-01-05T09:00:00Z").toISOString());
  });
});

describe("seats", () => {
  it("counts anyone holding a spot, including those already voted out", () => {
    const players = [
      player("Ada", "in"),
      player("Bo", "invited"),
      player("Cy", "voted-out"),
      player("Di", "evacuated"),
      player("Ez", "withdrawn"),
    ];
    expect(takenSeats(players)).toBe(3);
    expect(remainingSeats(invite(), roster(players))).toBe(1);
  });

  it("never goes below zero", () => {
    const players = Array.from({ length: 9 }, (_, i) => player(`P${i}`, "in"));
    expect(remainingSeats(invite(), roster(players))).toBe(0);
  });

  it("reads the same off the invite's own counters as off the roster", () => {
    const players = [player("Ada", "in"), player("Bo", "paid")];
    const fromRoster = rosterFromPlayers(players);
    const fromInvite = rosterFromInvite(
      invite({ seatsTaken: fromRoster.taken, takenNames: fromRoster.names }),
    );
    expect(fromInvite.taken).toBe(fromRoster.taken);
    expect(fromInvite.names).toEqual(fromRoster.names);
  });
});

describe("joinCheck", () => {
  it("lets a new player in and leaves them unpaid under pay as you play", () => {
    const result = joinCheck(invite(), empty, "Ada", { now: NOW });
    expect(result).toEqual({ ok: true, status: "invited", paid: false, role: "player" });
  });

  it("lands them paid when the organiser covers the game in one payment", () => {
    const result = joinCheck(invite({ paymentMode: "one-payment" }), empty, "Ada", { now: NOW });
    expect(result).toEqual({ ok: true, status: "paid", paid: true, role: "player" });
  });

  it("refuses an unknown code", () => {
    const result = joinCheck(null, empty, "Ada", { now: NOW });
    expect(result).toMatchObject({ ok: false, reason: "unknown-code" });
  });

  it("refuses a closed invite", () => {
    const result = joinCheck(invite({ closed: true }), empty, "Ada", { now: NOW });
    expect(result).toMatchObject({ ok: false, reason: "closed" });
  });

  it("refuses an expired invite", () => {
    const result = joinCheck(invite(), empty, "Ada", { now: new Date("2027-02-01T09:00:00Z") });
    expect(result).toMatchObject({ ok: false, reason: "expired" });
  });

  it("refuses a game that has filled up, and says how many spots there were", () => {
    const players = Array.from({ length: 4 }, (_, i) => player(`P${i}`, "in"));
    const result = joinCheck(invite(), roster(players), "Ada", { now: NOW });
    expect(result).toMatchObject({ ok: false, reason: "full" });
    if (!result.ok) expect(result.message).toContain("4 spots");
  });

  it("refuses a duplicate name whatever the case or spacing", () => {
    const result = joinCheck(invite(), roster([player("Ada Lovelace", "in")]), "  ada lovelace ", {
      now: NOW,
    });
    expect(result).toMatchObject({ ok: false, reason: "name-taken" });
  });

  it("lets a name through once its owner has dropped out", () => {
    const result = joinCheck(invite(), roster([player("Ada", "evacuated")]), "Ada", { now: NOW });
    expect(result.ok).toBe(true);
  });

  it("asks for a name worth having", () => {
    expect(joinCheck(invite(), empty, " A ", { now: NOW })).toMatchObject({
      ok: false,
      reason: "name-missing",
    });
  });

  it("does not let the same person take two spots", () => {
    const existing = newPlayer("g1", "Ada", { id: "uid1", status: "in" });
    const result = joinCheck(invite(), roster([existing]), "Ada Second", { now: NOW, userId: "uid1" });
    expect(result).toMatchObject({ ok: false, reason: "already-in" });
  });

  it("checks the door before it checks the name", () => {
    const players = Array.from({ length: 4 }, (_, i) => player(`P${i}`, "in"));
    const result = joinCheck(invite({ closed: true }), roster(players), "", { now: NOW });
    expect(result).toMatchObject({ ok: false, reason: "closed" });
  });
});

describe("roles", () => {
  const game = { organiserId: "uid-boss" };
  const boss = newPlayer("g1", "Boss", { id: "uid-boss", role: "organiser" });

  it("hands the arriving player whatever the link grants", () => {
    const result = joinCheck(invite({ role: "co-organiser" }), empty, "Ada", { now: NOW });
    expect(result).toMatchObject({ ok: true, role: "co-organiser" });
  });

  it("lets a game take two co-organisers and no more", () => {
    const two = [player("Ada", "in", "co-organiser"), player("Bo", "in", "co-organiser")];
    expect(coOrganisers(two)).toHaveLength(MAX_CO_ORGANISERS);
    expect(canAddCoOrganiser(two)).toBe(false);
    expect(canAddCoOrganiser(two.slice(0, 1))).toBe(true);
  });

  it("does not count the organiser against the co-organiser limit", () => {
    const squad = [boss, player("Ada", "in", "co-organiser")];
    expect(canAddCoOrganiser(squad)).toBe(true);
  });

  it("only lets the organiser change roles", () => {
    const ada = player("Ada", "in");
    expect(canChangeRole("uid-Ada", game, ada, "co-organiser", [ada])).toMatchObject({ ok: false });
    expect(canChangeRole("uid-boss", game, ada, "co-organiser", [ada])).toEqual({ ok: true });
  });

  it("refuses a third co-organiser and says why", () => {
    const squad = [
      player("Ada", "in", "co-organiser"),
      player("Bo", "in", "co-organiser"),
      player("Cy", "in"),
    ];
    const result = canChangeRole("uid-boss", game, squad[2], "co-organiser", squad);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain(String(MAX_CO_ORGANISERS));
  });

  it("will not let the organiser strip their own controls or clone the job", () => {
    const ada = player("Ada", "in");
    expect(canChangeRole("uid-boss", game, boss, "player", [boss])).toMatchObject({ ok: false });
    expect(canChangeRole("uid-boss", game, ada, "organiser", [ada])).toMatchObject({ ok: false });
  });

  it("does not bother changing a role that is already set", () => {
    const ada = player("Ada", "in", "co-organiser");
    expect(canChangeRole("uid-boss", game, ada, "co-organiser", [ada])).toMatchObject({ ok: false });
  });

  it("steps a co-organiser back down", () => {
    const ada = player("Ada", "in", "co-organiser");
    expect(canChangeRole("uid-boss", game, ada, "player", [ada])).toEqual({ ok: true });
  });
});
