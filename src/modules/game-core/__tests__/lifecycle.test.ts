import { describe, expect, it } from "vitest";
import {
  activePlayers,
  createSeason,
  defaultSetup,
  evacuate,
  exilePlayers,
  isInactive,
  juryPlayers,
  newPlayer,
  nextMondayISO,
  todayISO,
  formatDollars,
  playerShareCents,
  SEASON_PRICE_CENTS,
  tribeImbalance,
  VAR_FLAGS_PER_SEASON,
  voteOut,
} from "../lifecycle";
import { splitTribes, type SplitCandidate } from "../tribes";

const squad = (n: number): SplitCandidate[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    displayName: `Player ${i + 1}`,
    skill: (i % 10) + 1,
    group: i % 2 === 0 ? "m" : "f",
  }));

describe("createSeason", () => {
  it("starts as a draft with a plan attached", () => {
    const season = createSeason(defaultSetup({ name: "Olympic pre-season" }), "org1", { id: "g1" });
    expect(season.status).toBe("draft");
    expect(season.plan.periods.length).toBeGreaterThan(0);
    expect(season.merged).toBe(false);
  });
});

describe("pricing", () => {
  it("splits a flat $100 over the spots", () => {
    expect(formatDollars(SEASON_PRICE_CENTS)).toBe("$100");
    expect(formatDollars(playerShareCents(20))).toBe("$5");
    expect(formatDollars(playerShareCents(14))).toBe("$7.50");
    expect(formatDollars(playerShareCents(12))).toBe("$8.50");
    expect(formatDollars(playerShareCents(18))).toBe("$6");
    expect(formatDollars(playerShareCents(8))).toBe("$12.50");
  });

  it("rounds up to the next 50 cents, so it never comes up short", () => {
    for (let players = 1; players <= 60; players++) {
      const share = playerShareCents(players);
      expect(share % 50).toBe(0);
      expect(share * players).toBeGreaterThanOrEqual(SEASON_PRICE_CENTS);
      expect((share - 50) * players).toBeLessThan(SEASON_PRICE_CENTS);
    }
  });

  it("copes with the players box being empty", () => {
    expect(playerShareCents(0)).toBe(SEASON_PRICE_CENTS);
    expect(playerShareCents(NaN)).toBe(SEASON_PRICE_CENTS);
  });
});

describe("players", () => {
  it("starts with two VAR flags", () => {
    expect(newPlayer("g1", "Les").flagsLeft).toBe(VAR_FLAGS_PER_SEASON);
  });

  it("sends a voted-out player to Exile while the duel is live, then to the jury", () => {
    const p = newPlayer("g1", "Les", { status: "in" });
    expect(voteOut(p, 2, true).status).toBe("exile");
    expect(voteOut(p, 6, false).status).toBe("jury");
    expect(voteOut(p, 2, true).leftAtPeriod).toBe(2);
  });

  it("does not vote out someone who already left", () => {
    const gone = newPlayer("g1", "Les", { status: "jury" });
    expect(voteOut(gone, 5, false)).toBe(gone);
  });

  it("evacuates a dropout with no Exile place and no jury seat", () => {
    const p = newPlayer("g1", "Les", { status: "in", tribeId: "tribe-1" });
    const out = evacuate(p, 3);
    expect(out.status).toBe("evacuated");
    expect(out.tribeId).toBeUndefined();
    expect(out.leftAtPeriod).toBe(3);
    expect(exilePlayers([out])).toHaveLength(0);
    expect(juryPlayers([out])).toHaveLength(0);
  });

  it("flags a player who missed two in a row with no chat", () => {
    const p = newPlayer("g1", "Les", { status: "in" });
    expect(isInactive(p, [{ submitted: false, chatted: false }])).toBe(false);
    expect(
      isInactive(p, [
        { submitted: true, chatted: true },
        { submitted: false, chatted: false },
        { submitted: false, chatted: false },
      ]),
    ).toBe(true);
    expect(
      isInactive(p, [
        { submitted: false, chatted: false },
        { submitted: false, chatted: true },
      ]),
    ).toBe(false);
  });

  it("counts only players still in the season as active", () => {
    const players = [
      newPlayer("g1", "A", { status: "in" }),
      newPlayer("g1", "B", { status: "exile" }),
      newPlayer("g1", "C", { status: "evacuated" }),
      newPlayer("g1", "D", { status: "finalist" }),
    ];
    expect(activePlayers(players).map((p) => p.displayName)).toEqual(["A", "D"]);
  });
});

describe("splitTribes", () => {
  it("waits when the split needs a challenge or the convener", () => {
    for (const mode of ["by-challenge", "convener"] as const) {
      const result = splitTribes(squad(20), mode);
      expect(result.pending, mode).toBe(true);
      expect(result.tribes.every((t) => t.memberIds.length === 0)).toBe(true);
      expect(result.note.length).toBeGreaterThan(0);
    }
  });

  it("splits 20 players into two tribes of 10", () => {
    for (const mode of ["random", "ai-balanced"] as const) {
      const result = splitTribes(squad(20), mode);
      expect(result.pending).toBe(false);
      expect(result.tribes).toHaveLength(2);
      expect(result.tribes.map((t) => t.memberIds.length)).toEqual([10, 10]);
      const all = result.tribes.flatMap((t) => t.memberIds);
      expect(new Set(all).size).toBe(20);
    }
  });

  it("is deterministic for a given seed", () => {
    const a = splitTribes(squad(20), "random", { seed: 42 });
    const b = splitTribes(squad(20), "random", { seed: 42 });
    const c = splitTribes(squad(20), "random", { seed: 43 });
    expect(a.tribes[0].memberIds).toEqual(b.tribes[0].memberIds);
    expect(a.tribes[0].memberIds).not.toEqual(c.tribes[0].memberIds);
  });

  it("keeps skill and groups even when balancing", () => {
    const result = splitTribes(squad(20), "ai-balanced");
    const skillOf = (id: string) => Number(id.slice(1)) % 10 || 10;
    const totals = result.tribes.map((t) => t.memberIds.reduce((sum, id) => sum + skillOf(id), 0));
    expect(Math.abs(totals[0] - totals[1])).toBeLessThanOrEqual(6);
    const groupOf = (id: string) => (Number(id.slice(1)) % 2 === 1 ? "m" : "f");
    for (const tribe of result.tribes) {
      const men = tribe.memberIds.filter((id) => groupOf(id) === "m").length;
      expect(Math.abs(men - tribe.memberIds.length / 2)).toBeLessThanOrEqual(2);
    }
  });

  it("handles an odd squad without losing anyone", () => {
    const result = splitTribes(squad(19), "ai-balanced");
    const all = result.tribes.flatMap((t) => t.memberIds);
    expect(all).toHaveLength(19);
  });
});

describe("tribeImbalance", () => {
  it("spots an uneven split after an evacuation", () => {
    expect(tribeImbalance([10, 10])).toBe(0);
    expect(tribeImbalance([10, 9])).toBe(1);
  });
});

describe("date helpers", () => {
  it("formats a local date without slipping a day", () => {
    expect(todayISO(new Date(2026, 11, 5, 23, 30))).toBe("2026-12-05");
    expect(todayISO(new Date(2027, 0, 1, 0, 15))).toBe("2027-01-01");
  });

  it("finds the Monday after today, never today itself", () => {
    expect(nextMondayISO(new Date(2026, 11, 5))).toBe("2026-12-07"); // Saturday -> Monday
    expect(nextMondayISO(new Date(2026, 11, 7))).toBe("2026-12-14"); // Monday -> next Monday
    expect(new Date(nextMondayISO(new Date(2026, 11, 9)) + "T12:00").getDay()).toBe(1);
  });
});
