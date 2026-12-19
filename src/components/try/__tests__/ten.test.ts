import { describe, expect, it } from "vitest";
import { getChallenge } from "@/modules/challenge-engine";
import { HOW_TO } from "../howto";
import { IN_PLAY, TEN, isAside, marksMessage, nextToPlay, spokenTime } from "../ten";

describe("the ten to try", () => {
  it("is eleven different challenges from the catalogue", () => {
    expect(new Set(TEN.map((t) => t.id)).size).toBe(11);
    for (const t of TEN) expect(getChallenge(t.id), t.id).toBeDefined();
  });

  it("explains every one that can be played", () => {
    for (const t of TEN.filter((x) => x.ready)) expect(HOW_TO[t.id]?.steps.length, t.id).toBeGreaterThan(2);
  });

  it("goes on to the next ready one not marked, and stops when there are none", () => {
    expect(nextToPlay({}, "A01")?.id).toBe("A63");
    expect(nextToPlay({ A63: { suits: "Both" } }, "A01")?.id).toBe("A37");
    const last = TEN.filter((t) => t.ready).at(-1)!;
    expect(nextToPlay({}, last.id)?.id).toBe(TEN.find((t) => t.ready)!.id);
    const all = Object.fromEntries(TEN.map((t) => [t.id, { suits: "Both" as const }]));
    expect(nextToPlay(all, "A01")).toBeUndefined();
  });

  it("keeps the one put aside in the list, and leaves it out of the count", () => {
    expect(TEN.filter(isAside).map((t) => t.id)).toEqual(["A81"]);
    expect(IN_PLAY).toHaveLength(10);
  });

  it("writes the marks as a message to paste", () => {
    const text = marksMessage({ A01: { suits: "Junior", seconds: 130, note: " Too easy " }, A63: {} }, (id) => `Name ${id}`);
    expect(text).toBe("My challenge marks\nName A01 (A01): Junior, 2 minutes. Too easy");
    expect(spokenTime(20)).toBe("under a minute");
    expect(spokenTime(62)).toBe("1 minute");
  });
});
