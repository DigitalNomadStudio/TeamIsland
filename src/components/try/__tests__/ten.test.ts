import { describe, expect, it } from "vitest";
import { allJoined, getChallenge, ropesCaught, torchesLit, turnPiece } from "@/modules/challenge-engine";
import { HOW_TO } from "../howto";
import { FIRE_FRAMES, FIRE_SHOW_BOARD } from "@/components/challenge/show/FireShow";
import { BRIDGE_FRAMES, BRIDGE_SHOW_BOARD } from "@/components/challenge/show/BridgeShow";
import { ROPE_FRAMES, ROPE_SHOW_BOARD } from "@/components/challenge/show/RopeShow";
import { IN_PLAY, TEN, isAside, marksMessage, nextToPlay, spokenTime } from "../ten";

describe("the ten to try", () => {
  it("is seventeen different challenges from the catalogue", () => {
    expect(new Set(TEN.map((t) => t.id)).size).toBe(17);
    for (const t of TEN) expect(getChallenge(t.id), t.id).toBeDefined();
  });

  it("explains every one that can be played", () => {
    // Faraway Friends opens on a picture instead. Les's call, 19 December 2026.
    for (const t of TEN.filter((x) => x.ready && x.id !== "A104")) expect(HOW_TO[t.id]?.steps.length, t.id).toBeGreaterThan(2);
  });

  it("goes on to the next ready one not marked, and stops when there are none", () => {
    expect(nextToPlay({}, "A01")?.id).toBe("A63");
    expect(nextToPlay({ A63: { suits: "Both" } }, "A01")?.id).toBe("A37");
    const last = TEN.filter((t) => t.ready).at(-1)!;
    expect(nextToPlay({}, last.id)?.id).toBe(TEN.find((t) => t.ready)!.id);
    const all = Object.fromEntries(TEN.map((t) => [t.id, { suits: "Both" as const }]));
    expect(nextToPlay(all, "A01")).toBeUndefined();
  });

  it("keeps the ones put aside in the list, and leaves it out of the count", () => {
    expect(TEN.filter(isAside).map((t) => t.id)).toEqual(["A81", "A106"]);
    expect(IN_PLAY).toHaveLength(15);
  });

  it("lights every torch in the Show me for Carry the Fire", () => {
    const lit = (turns: number[]) =>
      torchesLit(FIRE_SHOW_BOARD, FIRE_SHOW_BOARD.pieces.map((p, i) => turnPiece(p, turns[i])));
    expect(lit(FIRE_FRAMES[0].turns)).toBe(0);
    expect(lit(FIRE_FRAMES.at(-1)!.turns)).toBe(FIRE_SHOW_BOARD.torches.length);
  });

  it("clears every rope in the Show me for Untangle the Ropes", () => {
    expect(ropesCaught(ROPE_SHOW_BOARD, ROPE_FRAMES[0].spots).size).toBeGreaterThan(2);
    expect(ropesCaught(ROPE_SHOW_BOARD, ROPE_FRAMES.at(-1)!.spots).size).toBe(0);
  });

  it("joins every island in the Show me for Build the Bridges, and not before the last tap", () => {
    const joined = BRIDGE_FRAMES.map((f) => allJoined(BRIDGE_SHOW_BOARD, f.bridges));
    expect(joined.at(-1)).toBe(true);
    expect(joined.filter(Boolean)).toHaveLength(3);
  });

  it("writes the marks as a message to paste", () => {
    const text = marksMessage({ A01: { suits: "Junior", seconds: 130, note: " Too easy " }, A63: {} }, (id) => `Name ${id}`);
    expect(text).toBe("My challenge marks\nName A01 (A01): Junior, 2 minutes. Too easy");
    expect(spokenTime(20)).toBe("under a minute");
    expect(spokenTime(62)).toBe("1 minute");
  });
});
