import { describe, expect, it } from "vitest";
import { defaultSetup, planSeason, type Player, type Season, type Tribe } from "@/modules/game-core";
import {
  HERE_FOR_MS,
  bigNews,
  campCards,
  campNews,
  campNext,
  campSide,
  campStage,
  campTribes,
  councilNews,
  homeRoom,
  isHere,
  maySee,
  type CampChallenge,
  type CampCouncil,
} from "@/modules/camp";

const NOW = Date.parse("2027-01-06T00:00:00.000Z");
const HOUR = 3_600_000;
const iso = (hours: number) => new Date(NOW + hours * HOUR).toISOString();

const challenge = (over: Partial<CampChallenge> = {}): CampChallenge => ({
  id: "p1-0",
  name: "The Long Word",
  kind: "immunity",
  perTribe: true,
  exile: false,
  opensAt: iso(-1),
  closesAt: iso(24),
  yourTurn: true,
  partTwo: false,
  partOne: false,
  field: { done: 2, of: 14 },
  ...over,
});
const council = (over: Partial<CampCouncil> = {}): CampCouncil => ({
  tribe: "Ember",
  stage: "voting",
  revote: false,
  closesAt: iso(0.25),
  canVote: true,
  voted: false,
  ...over,
});
const cards = (over: Partial<Parameters<typeof campCards>[0]> = {}) =>
  campCards({ stage: "running", side: "in", challenges: [], councils: [], puzzle: false, finaleReady: false, nowMs: NOW, ...over });

describe("what is on at Camp", () => {
  it("announces a challenge as new, then says it is still waiting", () => {
    expect(cards({ challenges: [challenge()] })[0]).toMatchObject({ kicker: "New challenge", yourTurn: true, path: "/challenges/p1-0" });
    expect(cards({ challenges: [challenge({ opensAt: iso(-20) })] })[0].kicker).toBe("Still waiting for you");
  });

  it("goes quiet about one you have done, and says how many have played", () => {
    const [card] = cards({ challenges: [challenge({ yourTurn: false })] });
    expect(card.yourTurn).toBe(false);
    expect(card.body).toContain("2 of 14 have had a go.");
  });

  it("puts what is waiting on you first, then what closes soonest", () => {
    const got = cards({
      challenges: [challenge({ id: "done", yourTurn: false, closesAt: iso(1) }), challenge({ id: "late", closesAt: iso(48) })],
      councils: [council()],
    });
    expect(got.map((c) => c.id)).toEqual(["council", "late", "done"]);
  });

  it("asks for a vote only from somebody who has one to cast", () => {
    expect(cards({ councils: [council()] })[0].title).toBe("Cast your vote");
    expect(cards({ councils: [council({ voted: true })] })[0]).toMatchObject({ title: "Your vote is in", yourTurn: false });
    expect(cards({ councils: [council({ canVote: false })] })[0]).toMatchObject({ title: "Ember is at council", yourTurn: false });
  });

  it("has the secret puzzle only when it is told this player has it", () => {
    expect(cards({ puzzle: true })[0].id).toBe("puzzle");
    expect(cards()).toEqual([]);
  });

  it("points somewhere useful before the season and after it", () => {
    expect(cards({ stage: "lounge" })[0].path).toBe("/departure-lounge");
    expect(cards({ stage: "tribes" })[0].path).toBe("/tribes");
    expect(cards({ stage: "over", winner: "Kai" })[0].title).toBe("Kai won the season");
    expect(cards({ finaleReady: true })[0].path).toBe("/finale");
  });
});

describe("what is next", () => {
  const plan = planSeason(defaultSetup({ startDate: "2027-01-04", playerCount: 14 }));
  const season = { plan, merged: false };

  it("lists the next three things that start, soonest first", () => {
    const next = campNext({ season, side: "in", nowMs: Date.parse(plan.periods[0].challenges[0].opensAt) - HOUR });
    expect(next).toHaveLength(3);
    expect(next[0].badge).toEqual({ kind: "immunity", perTribe: true });
    expect(next.map((n) => n.at)).toEqual([...next.map((n) => n.at)].sort());
  });

  it("never lets on that a return duel is coming, except to Exile Island", () => {
    const period = plan.periods.find((p) => p.challenges.some((c) => c.kind === "return-duel"))!;
    const duel = period.challenges.find((c) => c.kind === "return-duel")!;
    const nowMs = Date.parse(duel.opensAt) - 60_000;
    expect(campNext({ season, side: "exile", nowMs })[0].words).toContain("return duel");
    for (const side of ["in", "jury", "watching"] as const) {
      expect(JSON.stringify(campNext({ season, side, nowMs }))).not.toContain("duel");
      expect(maySee("return-duel", side)).toBe(false);
    }
  });

  it("ends on the finale", () => {
    const last = plan.periods.filter((p) => p.council).at(-1)!.council!;
    expect(campNext({ season, side: "in", nowMs: Date.parse(last.at) + HOUR })[0].words).toBe("The finale");
  });
});

describe("news and people", () => {
  it("says who lost the big one and never who is safe", () => {
    const news = bigNews({ challenge: "The Long Word", winner: "Tide", loser: "Ember" });
    expect(news.headline).toBe("Tide won The Long Word");
    expect(news.body).toContain("Ember is going to council");
    expect(news.body).not.toMatch(/safe|score/);
  });

  it("puts the newest first and keeps three", () => {
    const at = [1, 4, 2, 3].map((n) => ({ id: `${n}`, at: iso(n), headline: "", path: "" }));
    expect(campNews(at).map((n) => n.id)).toEqual(["4", "3", "2"]);
    expect(councilNews(["Kai"])).toBe("Kai's torch is out");
    expect(councilNews(["Kai", "Iris"])).toBe("Kai and Iris's torches are out");
  });

  const player = (id: string, status: Player["status"]) => ({ id, displayName: id, status }) as Player;
  const tribe = (id: string, memberIds: string[], over: Partial<Tribe> = {}) =>
    ({ id, name: id, colour: "#fff", memberIds, merged: false, ...over }) as Tribe;
  const players = [player("me", "in"), player("kai", "exile"), player("gone", "evacuated"), player("iris", "in")];

  it("puts your own tribe first, and leaves off somebody who had to leave", () => {
    const got = campTribes([tribe("a", ["iris"]), tribe("b", ["me", "kai", "gone"])], players, "me", false);
    expect(got.map((t) => t.id)).toEqual(["b", "a"]);
    expect(got[0].in.map((p) => p.id)).toEqual(["me"]);
    expect(got[0].out.map((p) => p.id)).toEqual(["kai"]);
  });

  it("shows the one tribe after the merge, and never Exile Island's", () => {
    const all = [tribe("a", ["me"]), tribe("one", ["me", "iris"], { merged: true }), tribe("x", ["kai"], { exile: true })];
    expect(campTribes(all, players, "me", true).map((t) => t.id)).toEqual(["one"]);
  });

  it("knows where somebody stands and where the season is", () => {
    expect(campSide(undefined)).toBe("watching");
    expect(campSide({ status: "jury" })).toBe("jury");
    const at = (status: Season["status"], stage?: "picking" | "revealed") =>
      campStage({ status, split: stage && { mode: "random", stage, startedAt: "", picks: [] } }, false);
    expect([at("inviting"), at("running", "picking"), at("running", "revealed"), at("final"), at("complete")]).toEqual([
      "lounge",
      "tribes",
      "running",
      "finale",
      "over",
    ]);
  });
});

describe("the fire", () => {
  const room = (kind: "tribe" | "exile" | "exile-tribe" | "jury" | "private", access: "read" | "write" = "write", status: "open" | "read-only" = "open") => ({
    kind,
    access,
    status,
  });

  it("is your tribe's own room, and never a private chat", () => {
    expect(homeRoom([room("private"), room("tribe")])?.kind).toBe("tribe");
    expect(homeRoom([room("private")])).toBeUndefined();
  });

  it("moves with you when your torch goes out", () => {
    expect(homeRoom([room("tribe", "read", "read-only"), room("exile")])?.kind).toBe("exile");
    expect(homeRoom([room("exile"), room("exile-tribe")])?.kind).toBe("exile-tribe");
  });

  it("isn't a room somebody running the season can only read", () => {
    expect(homeRoom([room("tribe", "read")])).toBeUndefined();
  });

  it("counts somebody as there for a minute after their phone last asked", () => {
    const at = "2026-12-23T05:00:00.000Z";
    expect(isHere(at, Date.parse(at) + HERE_FOR_MS - 1)).toBe(true);
    expect(isHere(at, Date.parse(at) + HERE_FOR_MS)).toBe(false);
    expect(isHere(undefined, Date.parse(at))).toBe(false);
  });
});
