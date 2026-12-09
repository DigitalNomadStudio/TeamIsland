import { describe, expect, it } from "vitest";
import { aggregateTribes, DEFAULT_AGGREGATE, winningTribe } from "../tribes";
import type { Standing } from "../types";

const scored = (playerId: string, value: number): Standing => ({
  playerId,
  rank: 1,
  value,
  state: "scored",
});

const absent = (playerId: string): Standing => ({
  playerId,
  rank: 99,
  value: null,
  state: "did-not-submit",
});

/** One tribe's results. `null` is a player who never submitted. */
function side(prefix: string, values: (number | null)[]): Standing[] {
  return values.map((v, i) => (v === null ? absent(`${prefix}${i}`) : scored(`${prefix}${i}`, v)));
}

function tribeOf(standings: Standing[], tribeId: string): Record<string, string> {
  return Object.fromEntries(standings.map((s) => [s.playerId, tribeId]));
}

function roll(
  a: Standing[],
  b: Standing[],
  over: Partial<Parameters<typeof aggregateTribes>[0]> = {},
) {
  return aggregateTribes({
    standings: [...a, ...b],
    tribeOf: { ...tribeOf(a, "t1"), ...tribeOf(b, "t2") },
    tribeIds: ["t1", "t2"],
    mode: "highest",
    ...over,
  });
}

const valueOf = (rolled: ReturnType<typeof roll>, tribeId: string) =>
  rolled.find((t) => t.tribeId === tribeId)?.value as number;

describe("aggregateTribes", () => {
  it("defaults to the mean of each tribe's best n", () => {
    expect(DEFAULT_AGGREGATE).toBe("mean-of-best-n");
  });

  it("scores both sides on the same number of results, so 10 v 9 hands out no advantage", () => {
    const ten = side("a", [10, 10, 10, 10, 10, 10, 10, 10, 10, 10]);
    const nine = side("b", [10, 10, 10, 10, 10, 10, 10, 10, 10]);
    const rolled = roll(ten, nine);

    expect(rolled.every((t) => t.counted === 9)).toBe(true);
    expect(rolled.map((t) => t.rank)).toEqual([1, 1]);
    expect(winningTribe(rolled)).toBeNull();
  });

  it("lets the deeper tribe drop its worst, which is what being a player up is worth", () => {
    const ten = side("a", [10, 10, 10, 10, 10, 10, 10, 10, 10, 1]);
    const nine = side("b", [10, 10, 10, 10, 10, 10, 10, 10, 1]);
    const rolled = roll(ten, nine);

    // The ten drop their 1 and score a clean ten. The nine have to carry theirs.
    expect(winningTribe(rolled)).toBe("t1");
    expect(valueOf(rolled, "t1")).toBe(10);
    expect(valueOf(rolled, "t2")).toBeLessThan(10);
  });

  /**
   * The rule is only a rule where the tribes are uneven. On even sides the best
   * n is every result, so it is the plain mean — worth pinning, because it is
   * the thing somebody reading the name would not expect.
   */
  it("is the plain mean when the tribes are the same size", () => {
    const a = side("a", [10, 8, 6, 4]);
    const b = side("b", [9, 9, 5, 5]);
    expect(roll(a, b).map((t) => t.value)).toEqual(roll(a, b, { aggregate: "mean" }).map((t) => t.value));
  });

  it("costs a quiet player something without swamping their tribe", () => {
    const quiet = side("a", [10, 10, 10, 10, null]);
    const full = side("b", [8, 8, 8, 8, 1]);
    const rolled = roll(quiet, full);

    // Scored at the worst in the game, not at zero: it costs them, and the
    // tribe still wins on the strength of the other four.
    expect(winningTribe(rolled)).toBe("t1");
    expect(valueOf(rolled, "t1")).toBeLessThan(10);
    expect(valueOf(rolled, "t1")).toBeGreaterThan(valueOf(rolled, "t2"));
  });

  it("makes two quiet players tell, where one did not", () => {
    const one = side("a", [10, 10, 10, 10, null]);
    const two = side("b", [10, 10, 10, null, null]);
    // A third tribe, full strength, sets the floor the absences are scored at.
    const floor = side("c", [1, 1, 1, 1, 1]);
    const rolled = aggregateTribes({
      standings: [...one, ...two, ...floor],
      tribeOf: { ...tribeOf(one, "t1"), ...tribeOf(two, "t2"), ...tribeOf(floor, "t3") },
      tribeIds: ["t1", "t2", "t3"],
      mode: "highest",
    });
    expect(winningTribe(rolled)).toBe("t1");
    expect(valueOf(rolled, "t1")).toBeGreaterThan(valueOf(rolled, "t2"));
  });

  it("scores a tribe that did not show up at all at the worst in the game", () => {
    const nobody = side("a", [null, null, null]);
    const full = side("b", [10, 8, 6]);
    const rolled = roll(nobody, full);

    expect(winningTribe(rolled)).toBe("t2");
    expect(valueOf(rolled, "t1")).toBe(6);
  });

  it("follows the mode's direction, so the quickest tribe wins a timed challenge", () => {
    const quick = side("a", [1000, 1200]);
    const slow = side("b", [9000, 9500]);
    const rolled = roll(quick, slow, { mode: "fastest" });

    expect(winningTribe(rolled)).toBe("t1");
    expect(valueOf(rolled, "t1")).toBe(1100);
  });

  it("keeps a tribe with nobody on it on the board rather than dropping it", () => {
    const a = side("a", [10, 8]);
    const rolled = aggregateTribes({
      standings: a,
      tribeOf: tribeOf(a, "t1"),
      tribeIds: ["t1", "t2"],
      mode: "highest",
    });
    expect(rolled.map((t) => t.tribeId).sort()).toEqual(["t1", "t2"]);
    expect(rolled.find((t) => t.tribeId === "t2")?.counted).toBe(0);
  });

  it("gives every tribe nothing when nobody in the game scored", () => {
    const rolled = roll(side("a", [null, null]), side("b", [null, null]));
    expect(rolled.every((t) => t.value === 0 && t.counted === 0)).toBe(true);
  });

  it("still offers the blunter rules for the odd challenge that wants them", () => {
    const a = side("a", [10, 2]);
    const b = side("b", [7, 6]);

    expect(winningTribe(roll(a, b, { aggregate: "best" }))).toBe("t1");
    expect(winningTribe(roll(a, b, { aggregate: "mean" }))).toBe("t2");
    expect(winningTribe(roll(a, b, { aggregate: "sum" }))).toBe("t2");
  });

  it("shows what sum does to a tribe that is a player down", () => {
    const ten = side("a", Array.from({ length: 10 }, () => 5));
    const nine = side("b", Array.from({ length: 9 }, () => 5));

    // Sum hands the bigger tribe the win for being bigger, which is the whole
    // reason it is not the default.
    expect(winningTribe(roll(ten, nine, { aggregate: "sum" }))).toBe("t1");
    expect(winningTribe(roll(ten, nine))).toBeNull();
  });
});
