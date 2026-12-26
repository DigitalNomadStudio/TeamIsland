import { describe, expect, it } from "vitest";
import { CATALOGUE, allJoined, crabHint, eelInTheWay, getChallenge, ropesCaught, torchesLit, turnPiece } from "@/modules/challenge-engine";
import { HOW_TO } from "../howto";
import { FIRE_FRAMES, FIRE_SHOW_BOARD } from "@/components/challenge/show/FireShow";
import { BRIDGE_FRAMES, BRIDGE_SHOW_BOARD } from "@/components/challenge/show/BridgeShow";
import { ROPE_FRAMES, ROPE_SHOW_BOARD } from "@/components/challenge/show/RopeShow";
import { EEL_FRAMES, EEL_SHOW_POOL } from "@/components/challenge/show/EelShow";
import { HIDDEN_FRAMES, HIDDEN_SHOW_BEACH } from "@/components/challenge/show/HiddenShow";
import { hasHint } from "@/components/challenge/show/ShowMe";
import { IN_PLAY, TEN, isAside, isBig } from "../ten";

describe("the ten to try", () => {
  it("is twenty-nine different challenges from the catalogue", () => {
    expect(new Set(TEN.map((t) => t.id)).size).toBe(29);
    for (const t of TEN) expect(getChallenge(t.id), t.id).toBeDefined();
  });

  it("explains every one that can be played", () => {
    // Faraway Friends opens on a picture instead. Les's call, 19 December 2026.
    for (const t of TEN.filter((x) => x.ready && x.id !== "A104")) expect(HOW_TO[t.id]?.steps.length, t.id).toBeGreaterThan(2);
  });

  it("has a hint to watch on every one being played, bar the ones added on 23 December 2026", () => {
    const without = IN_PLAY.filter((t) => !hasHint(t.id)).map((t) => t.id);
    expect(without).toEqual(["A83", "A85", "A87", "A02", "A15", "A08", "A64", "A82"]);
  });

  it("lists everything a season can deal", () => {
    const listed = new Set(TEN.map((t) => t.id));
    expect(CATALOGUE.filter((c) => !listed.has(c.id)).map((c) => c.id)).toEqual([]);
  });

  it("keeps the big ones out of the small list", () => {
    expect(IN_PLAY.filter(isBig).map((t) => t.id)).toEqual(["A104", "A107", "A108", "A111"]);
  });

  it("keeps the ones put aside in the list, and leaves it out of the count", () => {
    expect(TEN.filter(isAside).map((t) => t.id)).toEqual(["A81", "A106"]);
    expect(IN_PLAY).toHaveLength(27);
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

  it("only lets eels out of the Show me for Free the Eels when they have a clear way", () => {
    EEL_FRAMES.forEach((f, i) => {
      const before = new Set(EEL_FRAMES[Math.max(0, i - 1)].gone);
      for (const e of f.gone.filter((g) => !before.has(g))) expect(eelInTheWay(EEL_SHOW_POOL, before, e)).toBeNull();
      if (f.stuck) expect(eelInTheWay(EEL_SHOW_POOL, before, f.stuck.eel)).toBe(f.stuck.by);
    });
    expect(EEL_FRAMES.at(-1)!.gone).toHaveLength(EEL_SHOW_POOL.eels.length);
  });

  it("finds the crabs in the Show me for Hidden Crabs in an order anybody could work out", () => {
    const { crabs } = HIDDEN_SHOW_BEACH;
    crabs.forEach((c, i) => expect(crabHint(HIDDEN_SHOW_BEACH, crabs.slice(0, i))).toBe(c));
    expect(HIDDEN_FRAMES.at(-1)!.found).toEqual(crabs);
  });
});
