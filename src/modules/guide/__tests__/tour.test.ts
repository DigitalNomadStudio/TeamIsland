import { describe, expect, it } from "vitest";
import { checkHostLine } from "@/modules/host";
import { TOUR_STOPS, headsUpMessage } from "..";

const everyWord = TOUR_STOPS.flatMap((s) => [s.name, s.when, s.headline, ...s.body]);

describe("the look around", () => {
  it("has the ten stops in the order a season runs", () => {
    expect(TOUR_STOPS.map((s) => s.id)).toEqual([
      "setup",
      "invites",
      "host",
      "tribes",
      "challenges",
      "chats",
      "bunker",
      "council",
      "exile",
      "finale",
    ]);
  });

  it("keeps every panel short enough to read on a phone", () => {
    for (const s of TOUR_STOPS) {
      const words = [s.headline, ...s.body].join(" ").split(/\s+/).length;
      expect(words, s.id).toBeLessThanOrEqual(80);
    }
  });

  it("holds to the house rules: no vendors, no borrowed catchphrases, nothing that assumes a sport", () => {
    for (const line of [...everyWord, headsUpMessage("https://example.com")]) {
      expect(checkHostLine(line).hits, line).toEqual([]);
    }
  });
});

describe("the heads-up", () => {
  it("carries the link and promises nothing that has not been settled", () => {
    const words = headsUpMessage("https://example.com");
    expect(words).toContain("https://example.com");
    expect(words).not.toMatch(/\$|prize|cash/i);
  });
});
