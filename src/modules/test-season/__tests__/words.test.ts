import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fitsGrid, letterGrid, wordSet } from "@/modules/challenge-engine";
import { COMPUTER_WORDS, computerWord, pretendPhoto } from "..";

describe("what a computer player puts on the ladder", () => {
  it("is a real word made of the letters on the grid, whatever the grid", () => {
    const list = wordSet(readFileSync("public/words/english.txt", "utf8"));
    expect(COMPUTER_WORDS.filter((w) => !list.has(w))).toEqual([]);
    for (let n = 0; n < 300; n++) {
      const word = computerWord(`s${n}`, 5, "c1");
      expect(word.length, `grid ${n}`).toBeGreaterThanOrEqual(5);
      expect(fitsGrid(word, letterGrid(`s${n}`))).toBe(true);
    }
  });

  it("is a picture in the colour that was asked for, unless it is a wrong one", () => {
    const pink = { name: "pink", swatch: "#f27ab5" };
    const draw = (wrong: boolean) => decodeURIComponent(pretendPhoto({ seed: "s", me: "c1", name: "Pip", colour: pink, wrong }));
    expect(draw(false)).toContain(pink.swatch);
    expect(draw(true)).not.toContain(pink.swatch);
  });
});
