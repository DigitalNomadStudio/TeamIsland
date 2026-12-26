import { describe, expect, it } from "vitest";
import { createSeason, defaultSetup, newPlayer, startSeason } from "@/modules/game-core";
import { CATALOGUE, answerProblem, captionProblem, openInstance, scoredTogether, type Challenge } from "@/modules/challenge-engine";
import type { LiveCouncil } from "@/modules/voting";
import { ANSWERS, CAPTIONS } from "../people";
import { COMPUTER_PLAYERS, FINAL_WORDS, SAFE_COUNCILS, TEST_SEASON_SIZE, councilVote, isComputer, juryVote, keepApart, nextComputers, soloGo, testSeasonSize } from "..";

const ids = COMPUTER_PLAYERS.map((p) => p.id);
const people = ["Zq3human", "Yw8human"];

const open = (challenge: Challenge, seed: string) =>
  openInstance({
    id: `i-${seed}`, seasonId: "s", challenge, periodIndex: 3, kind: "immunity", awardsImmunity: true,
    opensAt: "2027-01-01T00:00:00.000Z", deadlineAt: "2027-01-02T00:00:00.000Z",
    scope: "whole-game", eligiblePlayerIds: ids, seed,
  });

const council = (over: Partial<LiveCouncil["council"]> = {}) => ({
  council: {
    id: "p3", seasonId: "s", period: 3, kind: "tribal", at: "", status: "open", voterIds: [...ids, ...people],
    candidateIds: [...ids, ...people], immuneIds: [], eliminations: 2, revoteRound: 0, ...over,
  } as LiveCouncil["council"],
});

describe("the computer players", () => {
  it("are enough for the biggest test season, each with a name of its own", () => {
    expect(COMPUTER_PLAYERS.length).toBeGreaterThanOrEqual(TEST_SEASON_SIZE.most);
    expect(new Set(COMPUTER_PLAYERS.map((p) => p.displayName)).size).toBe(COMPUTER_PLAYERS.length);
    expect(ids.every(isComputer)).toBe(true);
    expect(people.some(isComputer)).toBe(false);
  });

  it("have a go at every challenge a season can deal that one player scores alone", () => {
    const dealt = CATALOGUE.filter((c) => !c.setAside && c.kinds.length > 0 && !scoredTogether(c.format) && !["treasure-dig", "shell-dig", "letter-hunt"].includes(c.format));
    for (const c of dealt) {
      const goes = ids.map((id) => soloGo(c, open(c, "a"), id));
      expect(goes.some((g) => g && g.score >= 0), c.name).toBe(true);
      expect(goes).toEqual(ids.map((id) => soloGo(c, open(c, "a"), id)));
    }
  });

  it("only ever write something the rules let in", () => {
    for (const text of CAPTIONS) for (const twist of ["A71-t1", "A71-t2"]) expect(captionProblem(text, twist, COMPUTER_PLAYERS.map((p) => p.displayName)), text).toBeNull();
    for (const said of ANSWERS) expect(answerProblem(said), said).toBeNull();
    for (const w of FINAL_WORDS) expect(w.length).toBeLessThanOrEqual(400);
    expect(CAPTIONS.length).toBeGreaterThanOrEqual(ids.length);
  });
});

describe("how many play", () => {
  it("is what was picked, kept inside what works, with a spot for whoever sets it up", () => {
    expect(testSeasonSize(16, 10)).toEqual({ players: 16, computers: 10 });
    expect(testSeasonSize(3, 12)).toEqual({ players: 8, computers: 7 });
    expect(testSeasonSize(99, -4)).toEqual({ players: 20, computers: 0 });
    expect(testSeasonSize(undefined, Number.NaN)).toEqual({ players: 14, computers: 12 });
  });

  it("passes over a computer player already in, and one with a person's name", () => {
    const next = nextComputers([{ id: "u1", displayName: " mia " }, { id: "computer-2", displayName: "Jonno" }], 2);
    expect(next.map((p) => p.displayName)).toEqual(["Priya", "Tane"]);
    expect(nextComputers([], -1)).toEqual([]);
  });
});

describe("a computer player's vote", () => {
  it("never names itself or somebody safe", () => {
    for (let n = 0; n < 20; n++) {
      const live = council({ id: `c${n}`, immuneIds: [ids[0], people[0]] });
      for (const id of ids) expect([id, ids[0], people[0]]).not.toContain(councilVote(live, id));
    }
  });

  it("leaves people alone at first, and not for ever", () => {
    const named = (period: number) => Array.from({ length: 20 }, (_, n) => ids.map((id) => councilVote(council({ id: `c${n}`, period }), id)!)).flat();
    expect(named(SAFE_COUNCILS).every(isComputer)).toBe(true);
    expect(named(SAFE_COUNCILS + 1).some((id) => !isComputer(id))).toBe(true);
  });

  it("sits out a revote it is tied in, and otherwise votes for one of the tied", () => {
    const live = council({ status: "revote", revoteRound: 1, revoteCandidateIds: [ids[0], people[0]] });
    expect(councilVote(live, ids[0])).toBeNull();
    for (const id of ids.slice(1)) expect([ids[0], people[0]]).toContain(councilVote(live, id));
    expect(juryVote(live, ids[0])).toBeNull();
    expect([ids[0], people[0]]).toContain(juryVote(live, ids[3]));
  });
});

describe("sharing out more than two people", () => {
  it("does the same with the bandanas in Shell Dig, where the computer players have already dug", () => {
    for (let s = 0; s < 20; s++) {
      const season = { ...createSeason(defaultSetup({ playerCount: 14, tribeSplit: "shell-dig" }), "o", { id: `d${s}` }), status: "inviting" as const };
      const players = ["one", "two", "three", ...ids.slice(0, 11)].map((id) => newPlayer(season.id, id, { id, paid: true, status: "paid" }));
      const got = keepApart(startSeason({ season, players, tribes: [] }, "2027-01-01T00:00:00.000Z"));
      if (!got.ok || !got.deal) throw new Error("No deal.");
      const red = Object.keys(got.deal).filter((id) => got.deal![id] === "tribe-1");
      expect(red).toHaveLength(7);
      expect([1, 2]).toContain(red.filter((id) => !isComputer(id)).length);
      expect(got.season.split?.dugIds).toHaveLength(11);
    }
  });

  it.each([0, 1, 3, 5, 8])("is as even as it goes with %i", (n) => {
    for (let s = 0; s < 20; s++) {
      const season = { ...createSeason(defaultSetup({ playerCount: 14, tribeSplit: "random" }), "o", { id: `n${s}` }), status: "inviting" as const };
      const all = [...Array.from({ length: n }, (_, i) => `person${i}`), ...ids].slice(0, 14);
      const players = all.map((id) => newPlayer(season.id, `Name ${id}`, { id, paid: true, status: "paid" }));
      const got = keepApart(startSeason({ season, players, tribes: [] }, "2027-01-01T00:00:00.000Z"));
      if (!got.ok) throw new Error(got.message);
      const counts = got.tribes.map((t) => t.memberIds.filter((id) => !isComputer(id)).length);
      expect(Math.abs(counts[0] - counts[1])).toBeLessThanOrEqual(1);
      expect(got.tribes.map((t) => t.memberIds.length)).toEqual([7, 7]);
    }
  });
});

describe("keeping the two people apart", () => {
  it("puts one in each tribe, whatever the draw, and keeps the tribes even", () => {
    for (let n = 0; n < 30; n++) {
      const season = { ...createSeason(defaultSetup({ playerCount: 14, tribeSplit: "random" }), "o", { id: `s${n}` }), status: "inviting" as const };
      const players = [...ids.slice(0, 12), ...people].map((id) => newPlayer(season.id, `Name ${id}`, { id, paid: true, status: "paid" }));
      const got = keepApart(startSeason({ season, players, tribes: [] }, "2027-01-01T00:00:00.000Z"));
      if (!got.ok) throw new Error(got.message);
      for (const t of got.tribes) {
        expect(t.memberIds).toHaveLength(7);
        expect(t.memberIds.filter((id) => !isComputer(id))).toHaveLength(1);
        for (const id of t.memberIds) expect(got.players.find((p) => p.id === id)?.tribeId).toBe(t.id);
      }
    }
  });
});
