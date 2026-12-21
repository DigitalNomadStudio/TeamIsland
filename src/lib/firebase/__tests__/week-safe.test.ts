import { describe, expect, it } from "vitest";
import type { Player, SeasonPeriod } from "@/modules/game-core";
import type { WeekResult } from "@/modules/challenge-engine";
import { safeFrom } from "../week-server";

const at = (day: number) => `2026-12-${20 + day}T09:00:00.000Z`;
const players = [
  { id: "ana", tribeId: "red" },
  { id: "ben", tribeId: "red" },
  { id: "cal", tribeId: "blue" },
] as unknown as Player[];

const period = (tribal: boolean, quickFire: boolean) =>
  ({
    index: 0,
    council: { at: at(5), losingTribeOnly: tribal },
    challenges: [
      { kind: "immunity", opensAt: at(0), deadlineAt: at(1) },
      ...(quickFire ? [{ kind: "quick-fire", opensAt: at(2), deadlineAt: at(3) }] : []),
    ],
  }) as unknown as SeasonPeriod;

const red: WeekResult = { losingTribeId: "red", winningTribeId: "blue", immuneIds: ["ana"], clueIds: [] };
const merged: WeekResult = { immuneIds: ["ana"], clueIds: [] };
const on = (day: number) => Date.parse(at(day)) + 1;

describe("whether winning a challenge keeps you out of the vote", () => {
  it("is safe on your own score once the tribes have merged, and nobody else is", () => {
    const args = { kind: "immunity" as const, period: period(false, false), week: merged, players, nowMs: on(1) };
    expect(safeFrom(args, "ana")).toBe("self");
    expect(safeFrom(args, "ben")).toBeNull();
  });

  it("does not promise the losing tribe anything off the big one while a quick-fire decides it", () => {
    for (const day of [1, 3]) {
      const args = { kind: "immunity" as const, period: period(true, true), week: red, players, nowMs: on(day) };
      expect(safeFrom(args, "ana")).toBeNull();
      expect(safeFrom(args, "cal")).toBe("tribe");
    }
  });

  it("makes the losing tribe's quick-fire winner safe", () => {
    const args = { kind: "quick-fire" as const, period: period(true, true), week: red, players, nowMs: on(3) };
    expect(safeFrom(args, "ana")).toBe("self");
    expect(safeFrom(args, "ben")).toBeNull();
  });

  it("goes off the big one when the week has no quick-fire", () => {
    const args = { kind: "immunity" as const, period: period(true, false), week: red, players, nowMs: on(1) };
    expect(safeFrom(args, "ana")).toBe("self");
  });
});
