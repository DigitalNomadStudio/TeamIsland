import { describe, expect, it } from "vitest";
import {
  INVITE_CODE_LENGTH,
  MAX_OFFSIDERS,
  canAddOffsider,
  canChangeRole,
  offsiders,
  createInvite,
  doorState,
  inviteLink,
  isValidCodeShape,
  joinCheck,
  makeInviteCode,
  normaliseCode,
  remainingSeats,
  renameCheck,
  MAX_NAME_LENGTH,
  rosterFromPlayers,
  takenSeats,
  type Invite,
} from "../invites";
import { defaultSetup, newPlayer } from "../lifecycle";
import type { SeasonRole, Player, PlayerStatus } from "../types";

const NOW = new Date("2026-12-06T09:00:00Z");

const invite = (over: Partial<Invite> = {}): Invite => ({
  ...createInvite("g1", defaultSetup({ name: "Olympic pre-season", playerCount: 4 }), "org1", {
    code: "ABC234",
    now: NOW,
  }),
  closed: false,
  opensAt: NOW.toISOString(),
  ...over,
});

const player = (name: string, status: PlayerStatus = "invited", role: SeasonRole = "player"): Player =>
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
  it("copies the season name, seats and payment mode, and starts shut", () => {
    const i = createInvite("g1", defaultSetup({ name: " Olympic ", playerCount: 20, inviteTime: "2h" }), "org1", {
      code: "ABC234",
      now: NOW,
    });
    expect(i.seasonName).toBe("Olympic");
    expect(i.capacity).toBe(20);
    expect(i.paymentMode).toBe("pay-as-you-play");
    expect(i.role).toBe("player");
    expect(i.seatsTaken).toBe(0);
    expect(i.inviteTime).toBe("2h");
    expect(i.expiresAt).toBeUndefined();
    expect(doorState(i, NOW.getTime())).toBe("not-open");
  });

  it("never carries the names of who is in", () => {
    expect(Object.keys(invite())).not.toContain("takenNames");
  });
});

describe("doorState", () => {
  const at = NOW.getTime();
  const later = "2026-12-07T09:00:00Z";

  it("tells not open yet from shut again", () => {
    expect(doorState(invite({ closed: true, opensAt: undefined }), at)).toBe("not-open");
    expect(doorState(invite({ closed: true }), at)).toBe("closed");
  });

  it("opens by itself at the time the organiser set", () => {
    expect(doorState(invite({ opensAt: later }), at)).toBe("opens-later");
    expect(doorState(invite({ opensAt: later }), Date.parse(later))).toBe("open");
  });

  it("runs out, and shuts for good at the first council whatever else it says", () => {
    expect(doorState(invite({ expiresAt: later }), Date.parse(later))).toBe("expired");
    expect(doorState(invite({ joinBy: later }), Date.parse(later))).toBe("under-way");
  });

  it("still reads a link from before there was an opening", () => {
    const old = invite({ opensAt: undefined, inviteTime: undefined, expiresAt: later });
    expect(doorState(old, at)).toBe("open");
    expect(doorState({ ...old, closed: true }, at)).toBe("closed");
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

});

describe("joinCheck", () => {
  it("lets a new player in and leaves them unpaid under pay as you play", () => {
    const result = joinCheck(invite(), empty, "Ada", { now: NOW });
    expect(result).toEqual({ ok: true, status: "invited", paid: false, role: "player" });
  });

  it("lands them paid when the organiser covers the season in one payment", () => {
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
    const result = joinCheck(invite({ expiresAt: "2027-01-05T09:00:00Z" }), empty, "Ada", { now: new Date("2027-02-01T09:00:00Z") });
    expect(result).toMatchObject({ ok: false, reason: "expired" });
  });

  it("refuses a season that has filled up, and says how many spots there were", () => {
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
  const season = { organiserId: "uid-boss" };
  const boss = newPlayer("g1", "Boss", { id: "uid-boss", role: "organiser" });

  it("hands the arriving player whatever the link grants", () => {
    const result = joinCheck(invite({ role: "offsider" }), empty, "Ada", { now: NOW });
    expect(result).toMatchObject({ ok: true, role: "offsider" });
  });

  it("lets a season take two offsiders and no more", () => {
    const two = [player("Ada", "in", "offsider"), player("Bo", "in", "offsider")];
    expect(offsiders(two)).toHaveLength(MAX_OFFSIDERS);
    expect(canAddOffsider(two)).toBe(false);
    expect(canAddOffsider(two.slice(0, 1))).toBe(true);
  });

  it("does not count the organiser against the offsider limit", () => {
    const squad = [boss, player("Ada", "in", "offsider")];
    expect(canAddOffsider(squad)).toBe(true);
  });

  it("only lets the organiser change roles", () => {
    const ada = player("Ada", "in");
    expect(canChangeRole("uid-Ada", season, ada, "offsider", [ada])).toMatchObject({ ok: false });
    expect(canChangeRole("uid-boss", season, ada, "offsider", [ada])).toEqual({ ok: true });
  });

  it("refuses a third offsider and says why", () => {
    const squad = [
      player("Ada", "in", "offsider"),
      player("Bo", "in", "offsider"),
      player("Cy", "in"),
    ];
    const result = canChangeRole("uid-boss", season, squad[2], "offsider", squad);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain(String(MAX_OFFSIDERS));
  });

  it("will not let the organiser strip their own controls or clone the job", () => {
    const ada = player("Ada", "in");
    expect(canChangeRole("uid-boss", season, boss, "player", [boss])).toMatchObject({ ok: false });
    expect(canChangeRole("uid-boss", season, ada, "organiser", [ada])).toMatchObject({ ok: false });
  });

  it("does not bother changing a role that is already set", () => {
    const ada = player("Ada", "in", "offsider");
    expect(canChangeRole("uid-boss", season, ada, "offsider", [ada])).toMatchObject({ ok: false });
  });

  it("steps a offsider back down", () => {
    const ada = player("Ada", "in", "offsider");
    expect(canChangeRole("uid-boss", season, ada, "player", [ada])).toEqual({ ok: true });
  });
});

describe("changing your name after you have joined", () => {
  it("takes a new name that nobody else is using", () => {
    const squad = [player("Newcastle Olympic"), player("Bo")];
    expect(renameCheck(squad, "uid-NewcastleOlympic", "  Leso  ")).toEqual({
      ok: true,
      name: "Leso",
    });
  });

  it("lets you keep your own name, so a save with no change is not an error", () => {
    const squad = [player("Ada")];
    expect(renameCheck(squad, "uid-Ada", "ada")).toMatchObject({ ok: true });
  });

  it("will not let two people in a season answer to the same name", () => {
    const squad = [player("Ada"), player("Bo")];
    const result = renameCheck(squad, "uid-Bo", "ADA");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain("already called");
  });

  it("wants something that reads as a name", () => {
    expect(renameCheck([], "uid-Ada", " A ")).toMatchObject({ ok: false });
    expect(renameCheck([], "uid-Ada", "x".repeat(MAX_NAME_LENGTH + 1))).toMatchObject({
      ok: false,
    });
  });
});
