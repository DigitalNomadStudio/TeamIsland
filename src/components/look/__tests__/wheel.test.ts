import { describe, expect, it } from "vitest";
import { pushes } from "../wheel";

/** How many cards a run of wheel events moves, if each card takes 500ms to arrive. */
function cards(events: [at: number, delta: number][]) {
  const isPush = pushes();
  let busyUntil = -1;
  let moved = 0;
  for (const [at, delta] of events) {
    if (!isPush(delta, at, at < busyUntil)) continue;
    moved += Math.sign(delta);
    busyUntil = at + 500;
  }
  return moved;
}

describe("one push, one card", () => {
  it("moves one card for one click of a wheel", () => {
    expect(cards([[0, 100]])).toBe(1);
  });

  it("moves one card for a quick spin", () => {
    expect(cards([0, 40, 80, 120].map((at) => [at, 100]))).toBe(1);
  });

  it("keeps walking while the wheel keeps turning", () => {
    expect(cards(Array.from({ length: 16 }, (_, i) => [i * 100, 100]))).toBe(4);
  });

  it("moves one card for a trackpad swipe, however long it coasts", () => {
    const coast = Array.from({ length: 100 }, (_, i): [number, number] => [i * 16, 120 * 0.95 ** i]);
    expect(cards(coast)).toBe(1);
  });

  it("feels a second swipe through the end of the first", () => {
    const swipe = (from: number) => Array.from({ length: 40 }, (_, i): [number, number] => [from + i * 16, 120 * 0.92 ** i]);
    expect(cards([...swipe(0), ...swipe(640)])).toBe(2);
  });

  it("turns round straight away", () => {
    expect(cards([[0, 100], [600, -100]])).toBe(0);
  });
});
