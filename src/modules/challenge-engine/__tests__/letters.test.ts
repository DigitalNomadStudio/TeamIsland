import { describe, expect, it } from "vitest";
import {
  FEWEST_LETTERS, MOST_LETTERS, PHRASE_PAIRS, SCARCE_LETTERS,
  freeLetters, letterMark, letterWinner, lettersFor, lettersOf, phraseCracked, phrasesFor, shownSpots,
  type LetterFound,
} from "@/modules/challenge-engine";

const HOUR = 3_600_000;
const all = (n: number, ...swap: LetterFound[]): LetterFound[] => [...swap, ...Array<LetterFound>(n - swap.length).fill("own")];

describe("the phrases", () => {
  it("come in pairs the same length, with no letter that's hard to find", () => {
    for (const [a, b] of PHRASE_PAIRS) {
      expect(lettersOf(a.text), `${a.text} and ${b.text}`).toHaveLength(lettersOf(b.text).length);
      for (const p of [a, b]) {
        expect(lettersOf(p.text).filter((l) => SCARCE_LETTERS.includes(l)), p.text).toEqual([]);
        expect(p.clue).not.toBe("");
      }
    }
  });

  it("are never used twice, and the clue doesn't give a word away", () => {
    const every = PHRASE_PAIRS.flat();
    expect(new Set(every.map((p) => p.text)).size).toBe(every.length);
    for (const p of every)
      for (const word of p.text.split(" ").filter((w) => w.length > 3))
        expect(p.clue.toUpperCase().split(/[^A-Z]+/), `${p.text}: ${p.clue}`).not.toContain(word);
  });

  it("has a pair for every size of tribe", () => {
    for (let n = FEWEST_LETTERS; n <= MOST_LETTERS; n++)
      expect(PHRASE_PAIRS.some(([a]) => lettersOf(a.text).length === n), `${n} letters`).toBe(true);
  });

  it("gives a letter to each player, never fewer than five", () => {
    expect([3, 5, 7, 10, 20].map(lettersFor)).toEqual([5, 5, 7, 10, 12]);
  });

  it("never gives both tribes the same phrase, and gives the same ones every time", () => {
    for (const sizes of [[7, 7], [7, 5], [3, 5], [10, 4], [20, 20]] as const)
      for (let s = 0; s < 30; s++) {
        const [us, them] = phrasesFor(`s${s}`, sizes);
        expect(us.text).not.toBe(them.text);
        expect(lettersOf(us.text)).toHaveLength(lettersFor(sizes[0]));
        expect(lettersOf(them.text)).toHaveLength(lettersFor(sizes[1]));
        expect(phrasesFor(`s${s}`, sizes)).toEqual([us, them]);
      }
  });

  it("takes a guess however it's typed", () => {
    const phrase = { text: "LOW TIDE", clue: "" };
    for (const typed of ["low tide", "Low Tide!", " LOWTIDE "]) expect(phraseCracked(phrase, typed), typed).toBe(true);
    for (const typed of ["", "high tide", "low tides"]) expect(phraseCracked(phrase, typed), typed).toBe(false);
  });
});

describe("a tribe that's stuck", () => {
  it("gets a letter after two hours and one more every hour", () => {
    expect([0, 1.9, 2, 2.9, 3, 5].map((h) => freeLetters(h * HOUR))).toEqual([0, 0, 1, 1, 2, 4]);
  });

  it("keeps the letters it already had", () => {
    const phrase = { text: "LOW TIDE", clue: "" };
    const three = shownSpots(phrase, 3, "a");
    expect(shownSpots(phrase, 2, "a")).toEqual(three.slice(0, 2));
    expect(new Set(shownSpots(phrase, 99, "a")).size).toBe(7);
  });
});

describe("the marks", () => {
  it("gives the same mark for the same job in any size of tribe", () => {
    for (const n of [5, 7, 10]) expect(letterMark(all(n), false)).toBe(100);
  });

  it("takes some off for a letter somebody else found, and more for one missing", () => {
    expect(letterMark(all(7, "helped"), false)).toBe(93);
    expect(letterMark(all(7, "missing"), false)).toBe(79);
    expect(letterMark(all(7, "missing"), true)).toBe(82);
  });

  it("stays between nothing and a hundred", () => {
    expect(letterMark(Array<LetterFound>(7).fill("missing"), false)).toBe(0);
    expect(letterMark(all(7), true)).toBe(100);
    expect(letterMark([], true)).toBe(0);
  });

  it("never lets being first beat finding every letter yourselves", () => {
    for (let n = FEWEST_LETTERS; n <= MOST_LETTERS; n++) expect(letterMark(all(n, "helped"), true), `${n}`).toBeLessThan(100);
  });

  it("gives level marks to whoever handed in first", () => {
    expect(letterWinner({ mark: 80, first: true }, { mark: 80 })).toBe("us");
    expect(letterWinner({ mark: 80, first: false }, { mark: 80 })).toBe("them");
    expect(letterWinner({ mark: 90, first: false }, { mark: 80 })).toBe("us");
  });
});
