import { describe, expect, it } from "vitest";
import { checkHostLine, safetyNews, tribeNews } from "..";

describe("the week's news", () => {
  it("says which tribe is going, and that one of them can still be safe", () => {
    const news = tribeNews({ loser: "Ember", winner: "Tide", safetyOpens: "Tuesday 12:00 pm" })!;
    expect(news.headline).toBe("Ember goes to council");
    expect(news.body).toContain("nobody in Tide can be voted out");
    expect(news.body).toContain("Win the quick-fire on Tuesday 12:00 pm");
  });

  it("names who is safe at the same time when there is no quick-fire to wait for", () => {
    expect(tribeNews({ loser: "Ember", winner: "Tide", safe: ["Mia"] })!.body).toContain("Mia had the best score in Ember");
  });

  it("has no tribe to name after the merge", () => {
    expect(tribeNews({ safe: ["Mia"] })).toBeNull();
    expect(safetyNews({ safe: ["Mia"] })).toEqual({ headline: "Mia is safe", body: "Mia had the best score and can't be voted out this week." });
    expect(safetyNews({ safe: ["Mia", "Ned"] }).headline).toBe("Mia and Ned are safe");
    expect(safetyNews({ loser: "Ember", safe: [] }).body).toContain("anybody in Ember can be voted out");
  });

  it("keeps to the host's own rules", () => {
    for (const n of [tribeNews({ loser: "Ember", winner: "Tide" })!, safetyNews({ safe: [] }), safetyNews({ loser: "Ember", safe: ["Mia"] })]) {
      expect(checkHostLine(n.body).hits).toEqual([]);
      expect(checkHostLine(n.headline).hits).toEqual([]);
    }
  });
});
