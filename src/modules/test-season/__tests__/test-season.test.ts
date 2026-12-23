import { describe, expect, it } from "vitest";
import { createSeason, defaultSetup, newPlayer, startSeason } from "@/modules/game-core";
import { CATALOGUE, answerProblem, captionProblem, openInstance, scoredTogether, type Challenge } from "@/modules/challenge-engine";
import type { LiveCouncil } from "@/modules/voting";
import { ANSWERS, CAPTIONS } from "../people";
import { COMPUTER_PLAYERS, FINAL_WORDS, SAFE_COUNCILS, TEST_SEASON_PLAYERS, councilVote, isComputer, juryVote, keepApart, soloGo } from "..";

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
  it("are twelve, with two spots left for people", () => {
    expect(COMPUTER_PLAYERS).toHaveLength(TEST_SEASON_PLAYERS - 2);
    expect(ids.every(isComputer)).toBe(true);
    expect(people.some(isComputer)).toBe(false);
  });

  it("have a go at every challenge a season can deal that one player scores alone", () => {
    const dealt = CATALOGUE.filter((c) => !c.setAside && c.kinds.length > 0 && !scoredTogether(c.format) && !["treasure-dig", "shell-dig"].includes(c.format));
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

describe("keeping the two people apart", () => {
  it("puts one in each tribe, whatever the draw, and keeps the tribes even", () => {
    for (let n = 0; n < 30; n++) {
      const season = { ...createSeason(defaultSetup({ playerCount: 14, tribeSplit: "random" }), "o", { id: `s${n}` }), status: "inviting" as const };
      const players = [...ids, ...people].map((id) => newPlayer(season.id, `Name ${id}`, { id, paid: true, status: "paid" }));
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
