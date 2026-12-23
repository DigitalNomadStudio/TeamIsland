import { describe, expect, it } from "vitest";
import checklist from "../../../docs/build-progress.json";
import { SPOTS } from "@/components/progress/spots";
import { buildOverall, buildParts, type BuildPiece } from "../build-progress";

const piece = (component: string, done: boolean, mvp = true): BuildPiece => ({
  component,
  name: component,
  about: "",
  mvp,
  milestone: "a piece",
  done,
});

describe("build progress", () => {
  it("counts each part, and leaves later parts out of the headline", () => {
    const parts = buildParts([piece("a", true), piece("a", false), piece("b", true), piece("c", false), piece("d", false, false)]);
    expect(parts.map((p) => [p.id, p.pct])).toEqual([["a", 50], ["b", 100], ["c", 0], ["d", 0]]);
    expect(buildOverall(parts)).toEqual({ pct: 50, done: 2, total: 4, finished: 1, underway: 1, notStarted: 1 });
  });

  it("never says 100 percent with a piece missing", () => {
    const parts = buildParts([...Array.from({ length: 299 }, () => piece("a", true)), piece("a", false)]);
    expect(parts[0].pct).toBe(99);
  });

  it("has a place on the map for every part of the real checklist", () => {
    for (const part of buildParts(checklist)) expect(SPOTS[part.id], part.id).toBeDefined();
  });
});
