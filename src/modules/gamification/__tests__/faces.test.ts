import { describe, expect, it } from "vitest";
import { newPlayer, type Player } from "@/modules/game-core";
import { MAX_SELFIE_CHARS, asksForSelfie, facesToShow, facesVersion, selfieProblem } from "..";

const player = (id: string, over: Partial<Player> = {}): Player => ({ ...newPlayer("s", id, { id }), photoConsent: true, ...over });
const JPEG = "data:image/jpeg;base64,/9j/4AAQ==";

describe("a selfie", () => {
  it("is only asked of somebody who agreed to photos", () => {
    expect(asksForSelfie(player("a"))).toBe(true);
    expect(asksForSelfie(player("a", { photoConsent: false }))).toBe(false);
    expect(asksForSelfie(player("a", { status: "withdrawn" }))).toBe(false);
    expect(asksForSelfie(null)).toBe(false);
  });

  it("is refused without consent, whatever the phone sends", () => {
    expect(selfieProblem(player("a"), JPEG)).toBeNull();
    expect(selfieProblem(player("a", { photoConsent: false }), JPEG)).toContain("initial");
    expect(selfieProblem(undefined, JPEG)).toContain("not in this season");
  });

  it("has to be a small photo and nothing else", () => {
    for (const bad of [
      undefined,
      "",
      "https://example.com/a.jpg",
      "data:image/svg+xml;base64,AAAA",
      `${JPEG}" onload="x`,
      `data:image/jpeg;base64,${"A".repeat(MAX_SELFIE_CHARS)}`,
    ]) {
      expect(selfieProblem(player("a"), bad), String(bad).slice(0, 40)).toContain("Take it again");
    }
  });
});

describe("the faces on a screen", () => {
  it("leave out anybody who hasn't agreed, or who has changed their mind", () => {
    const players = [player("a"), player("b", { photoConsent: false }), player("c")];
    expect(facesToShow(players, { a: JPEG, b: JPEG, stranger: JPEG })).toEqual({ a: JPEG });
  });

  it("are asked for again on a new selfie or a change of mind, and not otherwise", () => {
    const before = facesVersion([player("a"), player("b")]);
    expect(facesVersion([player("b"), player("a", { reputation: 9 })])).toBe(before);
    expect(facesVersion([player("a", { selfieAt: "2026-12-23T00:00:00.000Z" }), player("b")])).not.toBe(before);
    expect(facesVersion([player("a", { photoConsent: false }), player("b")])).not.toBe(before);
  });
});
