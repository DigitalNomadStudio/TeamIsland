import { describe, expect, it } from "vitest";
import { defaultSetup, planSeason } from "@/modules/game-core";
import { CATALOGUE, CORE_PACK_ID } from "../catalogue";
import { FAMILY_COOLDOWN, REMATCH_GAP, pickChallenges, type PickArgs } from "../pick";
import type { Challenge } from "../types";

const PLAN = planSeason(defaultSetup({ playerCount: 20, startDate: "2027-02-01", finalistCount: 3 }));

const args = (over: Partial<PickArgs> = {}): PickArgs => ({
  plan: PLAN,
  packIds: ["club-ground"],
  playerCount: 20,
  unit: "week",
  photoConsentComplete: true,
  pairsPossible: true,
  seed: "game-1",
  ...over,
});

const byId = (id: string) => CATALOGUE.find((c) => c.id === id) as Challenge;

describe("the catalogue", () => {
  it("covers nine of the thirteen scoring modes, and says which four it does not", () => {
    const covered = new Set(CATALOGUE.map((c) => c.scoring));
    expect([...covered].sort()).toEqual([
      "closest",
      "fastest",
      "fewest",
      "highest",
      "longest",
      "mostCorrect",
      "peerVote",
      "progress",
      "survival",
    ]);
    // Three belong to the bracket shapes, the organiser's judging queue and the
    // auction, none of which is built. Nobody ticks off their own photo any more, so
    // the checklist has nothing using it either.
    for (const mode of ["checklist", "headToHead", "judged", "bid"]) {
      expect(covered.has(mode as never), mode).toBe(false);
    }
  });

  /**
   * The draw's cooldown runs on the family, so what fills an immunity slot
   * without repeating is the number of immunity-capable *families*, not the
   * number of challenges. Five of them against seven slots is what had an
   * eight-week season playing the same challenge twice.
   */
  it("has more immunity families than an eight-week season has immunity slots", () => {
    const families = new Set(
      CATALOGUE.filter((c) => c.kinds.includes("immunity")).map((c) => c.familyId),
    );
    expect(families.size).toBeGreaterThan(7);
  });

  it("keeps every immunity challenge auto-judged, so nobody has to mark seven weeks of them", () => {
    for (const c of CATALOGUE.filter((x) => x.kinds.includes("immunity"))) {
      expect(["auto", "peer-vote"], c.id).toContain(c.judging);
    }
  });

  it("gives every challenge a distinct id and a family", () => {
    expect(new Set(CATALOGUE.map((c) => c.id)).size).toBe(CATALOGUE.length);
    for (const c of CATALOGUE) expect(c.familyId, c.id).toBeTruthy();
  });

  it("writes every piece of copy a screen needs", () => {
    for (const c of CATALOGUE) {
      for (const key of ["drop", "brief", "proof", "recap"] as const) {
        expect(c.copy[key], `${c.id} ${key}`).toBeTruthy();
      }
    }
  });

  it("keeps the island's language: no vendor names, no sport, and never the show's name", () => {
    const banned = /survivor|tribe has spoken|stripe|firebase|gemini|elevenlabs|squad|grade|ground|fitness/i;
    for (const c of CATALOGUE) {
      const text = [c.name, ...Object.values(c.copy), c.safetyNote ?? ""].join(" ");
      expect(text, c.id).not.toMatch(banned);
    }
  });

  it("gives a safety note to the two that need one", () => {
    expect(byId("A42").safetyNote).toBeTruthy();
    expect(byId("A37").safetyNote).toBeTruthy();
  });

  it("scores the crab chase on improvement, so the quickest hand does not win every week", () => {
    expect(byId("A42").normalise).toBe("personal-best");
  });

  it("gives at least two twists to draw from unless it says it has none or always the same one, and a check on every media one", () => {
    for (const c of CATALOGUE) {
      if (c.noTwist) expect(c.twists, c.id).toEqual([]);
      else if (c.sameTwist) expect(c.twists, c.id).toHaveLength(1);
      else expect(c.twists.length, c.id).toBeGreaterThanOrEqual(2);
      for (const t of c.twists) {
        if (t.kind === "media") expect(t.check, t.id).toBeTruthy();
      }
    }
  });

  it("keeps the camera out of core, so a core-only season needs no consent or storage", () => {
    const core = CATALOGUE.filter((c) => c.packIds.includes(CORE_PACK_ID));
    expect(core.length).toBeGreaterThan(0);
    for (const c of core) expect(c.media, c.id).toBe("none");
  });
});

describe("pickChallenges", () => {
  /**
   * The point of the five extra immunity challenges. Before them the pool was
   * five families against seven slots, and a full-size season played the same
   * immunity twice. Checked across several seeds because one seed getting
   * lucky proves nothing.
   */
  it("gets through a full-size season without repeating an immunity challenge", () => {
    for (const seed of ["game-1", "game-2", "game-3", "game-4", "game-5"]) {
      const picks = pickChallenges(args({ seed })).picks.filter((p) => p.kind === "immunity");
      const ids = picks.map((p) => p.challengeId);
      expect(new Set(ids).size, `${seed}: ${ids.join(",")}`).toBe(ids.length);
    }
  });

  it("fills every slot the plan asks for", () => {
    const result = pickChallenges(args());
    const wanted = PLAN.periods.reduce((n, p) => n + p.challenges.length, 0);
    expect(result.picks).toHaveLength(wanted);
    expect(result.unfilled).toBe(0);
  });

  it("never deals a season one that has been put aside, however short the pool is", () => {
    const aside = CATALOGUE.filter((c) => c.setAside).map((c) => c.id);
    expect(aside).toContain("A81");
    for (const seed of ["game-1", "game-2", "game-3", "game-4", "game-5"]) {
      for (const p of pickChallenges(args({ seed })).picks) expect(aside).not.toContain(p.challengeId);
    }
    expect(pickChallenges(args({ catalogue: [byId("A81")] })).picks).toHaveLength(0);
  });

  it("draws the same season twice for one game", () => {
    const first = pickChallenges(args()).picks.map((p) => p.challengeId);
    expect(pickChallenges(args()).picks.map((p) => p.challengeId)).toEqual(first);
  });

  it("draws a different season for a different game", () => {
    const a = pickChallenges(args({ seed: "game-1" })).picks.map((p) => p.challengeId);
    const b = pickChallenges(args({ seed: "game-99" })).picks.map((p) => p.challengeId);
    expect(b).not.toEqual(a);
  });

  it("carries the plan's own times and stakes through rather than working them out again", () => {
    const result = pickChallenges(args());
    const first = result.picks[0];
    const planned = PLAN.periods[0].challenges[0];
    expect(first.opensAt).toBe(planned.opensAt);
    expect(first.deadlineAt).toBe(planned.deadlineAt);
    expect(first.awardsImmunity).toBe(planned.awardsImmunity);
    expect(first.kind).toBe(planned.kind);
  });

  it("plays everything in the pool once before it repeats anything", () => {
    const result = pickChallenges(args());
    const beforeFirstRematch = result.picks.slice(
      0,
      result.picks.findIndex((p) => p.rematch),
    );
    const ids = beforeFirstRematch.map((p) => p.challengeId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps two challenges of a family apart, which is what stops four memory games in a row", () => {
    const result = pickChallenges(args());
    const familyOf = (id: string) => byId(id).familyId;
    const seen = new Map<string, number>();
    let breaches = 0;
    for (const pick of result.picks) {
      if (pick.rematch) continue;
      const family = familyOf(pick.challengeId);
      const last = seen.get(family);
      if (last !== undefined && pick.periodIndex - last < FAMILY_COOLDOWN) breaches += 1;
      seen.set(family, pick.periodIndex);
    }
    // Only a dry pool is allowed to breach it, and then it says so.
    if (breaches > 0) expect(result.warnings.join(" ")).toContain("Tick another pack");
  });

  it("never puts a judged challenge or a long one in a quick-fire", () => {
    const result = pickChallenges(args());
    for (const pick of result.picks.filter((p) => p.kind === "quick-fire")) {
      const c = byId(pick.challengeId);
      expect(c.judging, c.id).toBe("auto");
      expect(c.minutes.typical, c.id).toBeLessThanOrEqual(10);
    }
  });

  it("drops the camera challenges when somebody has withheld consent, and says what it cost", () => {
    const result = pickChallenges(args({ packIds: ["around-town"], photoConsentComplete: false }));
    for (const pick of result.picks) expect(byId(pick.challengeId).media).toBe("none");
    expect(result.warnings.join(" ")).toContain("photo");
  });

  it("will draw a camera challenge once everybody has agreed", () => {
    const result = pickChallenges(args({ packIds: ["around-town"], photoConsentComplete: true }));
    expect(result.picks.some((p) => byId(p.challengeId).media !== "none")).toBe(true);
  });

  it("leaves out a challenge the season's format cannot run", () => {
    const nightPlan = planSeason(
      defaultSetup({ formatId: "blitz", playerCount: 20, startDate: "2027-02-01" }),
    );
    const result = pickChallenges(args({ plan: nightPlan, unit: "night" }));
    // Who's the Target needs a whole evening clear before council, which a night has no room for.
    expect(result.picks.some((p) => p.challengeId === "A59")).toBe(false);
  });

  it("checks a group challenge against a tribe, not the whole game", () => {
    const result = pickChallenges(args());
    for (const pick of result.picks) {
      const c = byId(pick.challengeId);
      if (c.players.min <= 1) continue;
      const atStart =
        PLAN.periods.filter((p) => p.index < pick.periodIndex).slice(-1)[0]?.playersRemaining ?? 20;
      // Before the merge the challenge runs once per tribe, so eight players
      // means eight on a side.
      const taking =
        pick.periodIndex < PLAN.mergeAtPeriod ? Math.floor(atStart / 2) : atStart;
      expect(taking, `${c.id} in week ${pick.periodIndex}`).toBeGreaterThanOrEqual(c.players.min);
    }
  });

  it("pushes the season-aware ones past the merge, where they are worth something", () => {
    const result = pickChallenges(args());
    const early = result.picks.filter(
      (p) => p.periodIndex < PLAN.mergeAtPeriod && byId(p.challengeId).seasonAware,
    );
    const late = result.picks.filter(
      (p) => p.periodIndex >= PLAN.mergeAtPeriod && byId(p.challengeId).seasonAware,
    );
    expect(late.length).toBeGreaterThan(early.length);
  });

  it("prefers a ticked pack over core, so ticking a pack actually shows up", () => {
    const ticked: Challenge = {
      ...byId("A71"),
      id: "X01",
      name: "A ticked-pack challenge",
      packIds: ["around-town"],
      familyId: "ticked-only",
    };
    const result = pickChallenges(
      args({ packIds: ["around-town"], catalogue: [...CATALOGUE, ticked] }),
    );
    expect(result.picks.some((p) => p.challengeId === "X01")).toBe(true);
  });

  it("keeps a rematch away from the challenge it is a rematch of", () => {
    // Only the last resort, where a slot would otherwise sit empty, is allowed
    // to put the same challenge in consecutive periods.
    const result = pickChallenges(args());
    const lastSeen = new Map<string, number>();
    const tooSoon: string[] = [];
    for (const pick of result.picks) {
      const last = lastSeen.get(pick.challengeId);
      if (last !== undefined && pick.periodIndex - last < REMATCH_GAP) {
        tooSoon.push(`${pick.challengeId} in week ${pick.periodIndex}`);
      }
      lastSeen.set(pick.challengeId, pick.periodIndex);
    }
    // The seed pool has only two challenges that can fill a quick-fire, so the
    // last resort does get reached late on. Anything it allows is a quick-fire.
    for (const breach of tooSoon) {
      const pick = result.picks.find((p) => breach.startsWith(p.challengeId));
      expect(pick?.kind, breach).toBe("quick-fire");
    }
  });

  /**
   * The gap the draw found and these six closed. Pinned so nobody narrows the
   * quick-fire pool again without noticing: an eight-week season has seven
   * quick-fire slots, so anything under that number means guaranteed repeats.
   */
  it("has enough in the pool to fill every quick-fire in a season without repeating", () => {
    const quickFireable = CATALOGUE.filter(
      (c) =>
        c.kinds.includes("quick-fire") &&
        c.judging === "auto" &&
        c.minutes.typical <= 10 &&
        c.players.min <= 6 &&
        c.packIds.includes(CORE_PACK_ID),
    );
    const slots = PLAN.periods.reduce(
      (n, p) => n + p.challenges.filter((c) => c.kind === "quick-fire").length,
      0,
    );
    expect(quickFireable.length).toBeGreaterThanOrEqual(slots);
  });

  it("falls back to a rematch rather than leaving a slot empty, and warns at setup", () => {
    const result = pickChallenges(args({ catalogue: [byId("A01"), byId("A02"), byId("A42"), byId("A71")] }));
    expect(result.unfilled).toBe(0);
    expect(result.rematches).toBeGreaterThan(0);
    expect(result.warnings.join(" ")).toMatch(/cover \d+ of the \d+ challenges/);
  });

  it("never deals a once-a-season challenge twice, even with nothing else to deal", () => {
    expect(pickChallenges(args({ catalogue: [byId("A103")] })).picks).toHaveLength(1);
    expect(pickChallenges(args({ catalogue: [byId("A105")] })).picks).toHaveLength(1);
    for (const seed of ["a", "b", "c", "d", "e", "f"]) {
      const ids = pickChallenges(args({ seed })).picks.map((p) => p.challengeId);
      for (const once of ["A103", "A105"]) expect(ids.filter((id) => id === once).length).toBeLessThanOrEqual(1);
    }
  });

  it("names the slot it could not fill rather than failing quietly", () => {
    const result = pickChallenges(args({ catalogue: [byId("A84")] }));
    // A84 is immunity only, so every quick-fire goes unfilled.
    expect(result.unfilled).toBeGreaterThan(0);
    expect(result.warnings.join(" ")).toContain("quick-fire");
  });

  it("says nothing in amber when the pool is deep enough", () => {
    const deep = Array.from({ length: 40 }, (_, i) => ({
      ...byId("A01"),
      id: `D${i}`,
      familyId: `family-${i}`,
      kinds: ["immunity", "quick-fire", "return-duel"] as Challenge["kinds"],
      players: { min: 1 },
    }));
    expect(pickChallenges(args({ catalogue: deep })).warnings).toEqual([]);
  });

  it("always has a challenge ready for the return duel, in every format", () => {
    for (const formatId of ["classic", "traditional", "blitz", "mini"] as const) {
      const plan = planSeason(defaultSetup({ formatId, playerCount: 20, startDate: "2027-02-01" }));
      for (const seed of ["a", "b", "c", "d", "e", "f"]) {
        const { picks } = pickChallenges(args({ plan, unit: plan.unit, seed }));
        const duels = picks.filter((p) => p.kind === "return-duel");
        expect(duels.map((p) => p.periodIndex), `${formatId} ${seed}`).toEqual(plan.exileReturnPeriods);
        // One go each and no camera, so nobody waits on a person to mark it.
        for (const d of duels) expect(byId(d.challengeId).judging).toBe("auto");
      }
    }
  });
});
