import { expect, it } from "vitest";
import { SCARCE_LETTERS } from "@/modules/challenge-engine";
import { signWith } from "../signs";

it("has a pretend sign for every letter a phrase can use", () => {
  for (const letter of [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].filter((l) => !SCARCE_LETTERS.includes(l)))
    for (let i = 0; i < 12; i++) expect(signWith(letter, i).street, letter).toContain(letter);
});
