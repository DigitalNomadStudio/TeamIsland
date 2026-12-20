/**
 * The challenges that wait for everybody: what an answer has to be, and what a
 * pile of them is worth.
 */
import { describe, expect, it } from "vitest";
import { CATALOGUE, getChallenge } from "../catalogue";
import { rankEntries, settleChallenge } from "../score";
import { takeEntry } from "../season";
import {
  ABOUT_QUESTIONS,
  CAPTION_SCENES,
  ROOM_SIZE,
  aboutQuestions,
  asksFor,
  captionProblem,
  captionScene,
  captionStage,
  captionsShutAt,
  crowdMark,
  everybodyIn,
  groupOrder,
  numberProblem,
  placesOut,
  rankingProblem,
  readAnswer,
  revealTogether,
  roomList,
  roomQuestion,
  scoreTogether,
  scoredTogether,
  shotRules,
  targetsFor,
} from "../together";
import type { Answer, Challenge, ChallengeInstance, Entry } from "../types";
import { DEADLINE, OPENS, TAKEN, anEntry, anInstance } from "./fixtures";

const IN = ["ana", "bo", "cas", "dev"];
const OUT = ["xi", "yan"];
const NAMES = Object.fromEntries([...IN, ...OUT].map((id) => [id, id[0].toUpperCase() + id.slice(1)]));
const SEED = "seed-1";

const challenge = (id: string) => getChallenge(id) as Challenge;
const live = (id: string, twistId = "none", over: Partial<ChallengeInstance> = {}) =>
  anInstance({ challengeId: id, twistId, seed: SEED, ...over }, challenge(id));
const put = (playerId: string, answer: Answer, over: Partial<Entry> = {}) => anEntry(playerId, null, { answer, ...over });
const read = (id: string, instance: ChallengeInstance, playerId: string, raw: unknown, at = OPENS) =>
  readAnswer({ challenge: challenge(id), instance, playerId, raw, names: NAMES, at, newId: "new" });
const scoresOf = (entries: Entry[]) => Object.fromEntries(entries.map((e) => [e.playerId, e.score]));

describe("which ones wait for everybody", () => {
  it("is the five that are about the other players", () => {
    expect(CATALOGUE.filter((c) => scoredTogether(c.format)).map((c) => c.id)).toEqual(["A09", "A71", "A59", "A82", "A87"]);
  });

  it("never scores one when it is taken, and keeps the answer", () => {
    const { entry } = takeEntry({
      instance: live("A82"),
      challenge: challenge("A82"),
      playerId: "ana",
      takenAt: TAKEN,
      answer: { kind: "number", value: 30 },
    });
    expect(entry).toMatchObject({ status: "submitted", score: null, answer: { kind: "number", value: 30 } });
  });

  it("leaves every other challenge, and an entry with no answer, as it found it", () => {
    const entries = [anEntry("ana", 4)];
    expect(scoreTogether(entries, challenge("A01"), live("A01"))).toBe(entries);
    expect(scoreTogether(entries, challenge("A82"), live("A82"))).toEqual(entries);
  });

  it("refuses the wrong kind of answer, or none at all", () => {
    for (const raw of [undefined, null, 7, "x", {}, { kind: "number", value: 5 }, { kind: "shots", at: "ana" }]) {
      expect(read("A59", live("A59"), "ana", raw), JSON.stringify(raw)).toHaveProperty("message");
    }
  });
});

describe("Who Said What", () => {
  const all0 = Array<0>(ABOUT_QUESTIONS).fill(0);
  const all1 = Array<1>(ABOUT_QUESTIONS).fill(1);
  const instance = live("A09");

  it("asks everybody the same about themselves, and never asks you about you", () => {
    expect(aboutQuestions(SEED)).toEqual(aboutQuestions(SEED));
    expect(new Set(aboutQuestions(SEED).map((q) => q.id)).size).toBe(ABOUT_QUESTIONS);
    for (const me of IN) {
      const asks = asksFor(SEED, IN, me);
      expect(asks).toHaveLength(ABOUT_QUESTIONS);
      expect(asks.some((a) => a.playerId === me)).toBe(false);
      expect(asks.map((a) => a.question.id)).toEqual(aboutQuestions(SEED).map((q) => q.id));
    }
  });

  it("has nobody to ask about when you are on your own", () => {
    expect(asksFor(SEED, ["ana"], "ana")).toEqual([]);
    expect(asksFor(SEED, [], "ana")).toEqual([]);
  });

  it("scores a guess against what that player said, and a blank as wrong", () => {
    const guesses = [...all0] as (0 | 1 | null)[];
    guesses[0] = null;
    const scored = scoreTogether(
      [
        put("ana", { kind: "about", mine: all1, guesses, ms: 900 }),
        put("bo", { kind: "about", mine: all0, guesses: all0, ms: 500 }),
        put("cas", { kind: "about", mine: all0, guesses: all1, ms: 500 }),
        put("dev", { kind: "about", mine: all0, guesses: all1, ms: 500 }),
      ],
      challenge("A09"),
      instance,
    );
    expect(scoresOf(scored).ana).toBe(ABOUT_QUESTIONS - 1);
    expect(scored[0].secondary).toBe(900);
    const aboutAna = asksFor(SEED, IN, "cas").filter((a) => a.playerId === "ana").length;
    expect(scoresOf(scored).cas).toBe(aboutAna);
  });

  it("cannot be right about somebody who never answered", () => {
    const scored = scoreTogether([put("ana", { kind: "about", mine: all0, guesses: all0, ms: 1 })], challenge("A09"), instance);
    expect(scored[0].score).toBe(0);
  });

  it("lets you skip, unless the twist is that a blank is wrong", () => {
    const raw = { kind: "about", mine: all0, guesses: [null, ...all0.slice(1)], ms: 10 };
    expect(read("A09", instance, "ana", raw)).toHaveProperty("answer");
    expect(read("A09", live("A09", "A09-t2"), "ana", raw)).toEqual({ message: "Every question needs an answer." });
    expect(read("A09", instance, "ana", { ...raw, mine: all0.slice(1) })).toHaveProperty("message");
    expect(read("A09", instance, "ana", { ...raw, guesses: [2, ...all0.slice(1)] })).toHaveProperty("message");
  });
});

describe("Best Caption", () => {
  const instance = live("A71");
  const shut = captionsShutAt(instance);
  const caption = (id: string, ranking?: string[]): Answer => ({ kind: "caption", id, text: `line ${id}`, ranking });

  it("shuts captions halfway and ranks until the deadline", () => {
    expect(Date.parse(shut) - Date.parse(OPENS)).toBe(Date.parse(DEADLINE) - Date.parse(shut));
    expect(captionStage(instance, OPENS)).toBe("writing");
    expect(captionStage(instance, shut)).toBe("ranking");
    expect(captionStage(instance, DEADLINE)).toBe("ranking");
    expect(captionStage(instance, "2027-03-01T00:00:00.000Z")).toBe("over");
  });

  it("takes a caption before they shut and not after, under a name that is not the player's", () => {
    const raw = { kind: "caption", text: "  Act natural.  ", id: "ana", ranking: ["x"] };
    expect(read("A71", instance, "ana", raw)).toEqual({ answer: { kind: "caption", id: "new", text: "Act natural." } });
    expect(read("A71", instance, "ana", raw, shut)).toEqual({ message: "Captions have shut. The ranking is under way." });
  });

  it("holds a caption to its twist", () => {
    expect(captionProblem("one two three four five six", "A71-t1", [])).toBeNull();
    expect(captionProblem("one two three four five six seven", "A71-t1", [])).toMatch(/Six words/);
    expect(captionProblem("one two three four five six seven", "A71-t2", [])).toBeNull();
    expect(captionProblem("That is so Bo's idea", "A71-t2", ["Bo Reid"])).toMatch(/names Bo Reid/);
    expect(captionProblem("A bold idea", "A71-t2", ["Bo Reid"])).toBeNull();
    expect(captionProblem("That is so Bo", "A71-t1", ["Bo Reid"])).toBeNull();
    expect(captionProblem(" ... ", undefined, [])).toMatch(/Write something/);
  });

  it("wants three in order, or all of them when there are fewer", () => {
    expect(rankingProblem(["a", "b"], ["a", "b", "c", "d"])).toMatch(/at least 3/);
    expect(rankingProblem(["a", "b", "c"], ["a", "b", "c", "d"])).toBeNull();
    expect(rankingProblem(["a"], ["a"])).toBeNull();
    expect(rankingProblem(["a", "a", "b"], ["a", "b", "c", "d"])).toMatch(/did not come through/);
    expect(rankingProblem(["a", "b", "mine"], ["a", "b", "c"])).toMatch(/did not come through/);
  });

  it("pays more the higher it is put, nothing for being left off, and nothing for your own", () => {
    const scored = scoreTogether(
      [
        put("ana", caption("a", ["b", "c", "d"])),
        put("bo", caption("b", ["c", "a", "d"])),
        put("cas", caption("c", ["b", "a", "d"])),
        put("dev", caption("d", ["b", "d"])),
      ],
      challenge("A71"),
      instance,
    );
    expect(scoresOf(scored)).toEqual({ ana: 4, bo: 9, cas: 5, dev: 3 });
    expect(scored.find((e) => e.playerId === "bo")!.secondary).toBe(3);
  });

  it("puts a caption with no ranking below everybody who did both, however good it was", () => {
    const scored = scoreTogether(
      [put("ana", caption("a")), put("bo", caption("b", ["a", "c"])), put("cas", caption("c", ["a", "b"]))],
      challenge("A71"),
      instance,
    );
    expect(scored[0]).toMatchObject({ partial: true, score: 4 });
    const { standings } = rankEntries(scored, { mode: "peerVote" });
    expect(standings.map((s) => s.playerId)).toEqual(["bo", "cas", "ana"]);
  });

  it("separates level captions on who was put first more often", () => {
    const entries = [anEntry("ana", 5, { secondary: 0 }), anEntry("bo", 5, { secondary: 2 })];
    expect(rankEntries(entries, { mode: "peerVote" }).standings[0].playerId).toBe("bo");
  });

  it("draws one scene for a season, and every scene can be read out", () => {
    expect(captionScene(SEED)).toBe(captionScene(SEED));
    for (const alt of Object.values(CAPTION_SCENES)) expect(alt.length).toBeGreaterThan(20);
  });
});

describe("Secret Allocation", () => {
  const instance = live("A59", "none", { exilePlayerIds: OUT });
  const shots = (...at: string[]): Answer => ({ kind: "shots", at });

  it("only lets you shoot at your own ladder, and never at yourself", () => {
    expect(targetsFor(instance, "ana")).toEqual(["bo", "cas", "dev"]);
    expect(targetsFor(instance, "xi")).toEqual(["yan"]);
    expect(read("A59", instance, "ana", shots("xi", "bo", "bo"))).toHaveProperty("message");
    expect(read("A59", instance, "ana", shots("ana", "bo", "bo"))).toHaveProperty("message");
    expect(read("A59", instance, "ana", shots("bo", "bo", "bo"))).toHaveProperty("answer");
  });

  it("counts the shots, with each twist", () => {
    expect(read("A59", instance, "ana", shots("bo", "bo"))).toEqual({ message: "You have to spend 3." });
    const spread = live("A59", "A59-t1");
    expect(read("A59", spread, "ana", shots("bo", "bo", "bo"))).toEqual({ message: "No more than 2 at one player." });
    expect(read("A59", spread, "ana", shots("bo", "bo", "cas"))).toHaveProperty("answer");
    const held = live("A59", "A59-t2");
    expect(read("A59", held, "ana", shots("bo", "bo", "cas"))).toEqual({ message: "You have to spend 2." });
    expect(read("A59", held, "ana", shots("bo", "bo"))).toHaveProperty("answer");
  });

  it("can still be done with one other person, or nobody", () => {
    expect(shotRules("A59-t1", 1)).toEqual({ each: 2, spend: 2 });
    expect(shotRules(undefined, 0).spend).toBe(0);
    expect(read("A59", live("A59", "none", { exilePlayerIds: ["xi"] }), "xi", shots())).toHaveProperty("answer");
  });

  it("scores the plates you have left, and never less than none", () => {
    const scored = scoreTogether(
      [put("ana", shots("bo", "bo", "cas")), put("bo", shots("cas", "cas", "cas")), put("cas", shots("bo", "dev", "bo")), put("dev", shots("cas", "bo", "bo"))],
      challenge("A59"),
      instance,
    );
    expect(scoresOf(scored)).toEqual({ ana: 3, bo: 0, cas: 0, dev: 2 });
  });
});

describe("Split the Difference", () => {
  it("is two thirds of the average, or half with the twist", () => {
    expect(crowdMark([30, 60, 90], undefined)).toBe(40);
    expect(crowdMark([30, 60, 90], "A82-t1")).toBe(30);
    expect(crowdMark([], undefined)).toBe(0);
  });

  it("refuses round numbers only when that is the twist", () => {
    expect(numberProblem(40, undefined)).toBeNull();
    expect(numberProblem(40, "A82-t2")).toMatch(/round/);
    expect(numberProblem(0, "A82-t2")).toMatch(/round/);
    expect(numberProblem(41, "A82-t2")).toBeNull();
    for (const bad of [-1, 101, 4.5, NaN, Infinity]) expect(numberProblem(bad, undefined), String(bad)).toBeTruthy();
  });

  it("gives it to the closest, with Exile Island in the average and on its own ladder", () => {
    const instance = live("A82", "none", { exilePlayerIds: OUT });
    const number = (value: number): Answer => ({ kind: "number", value });
    const entries = [put("ana", number(30)), put("bo", number(40)), put("cas", number(50)), put("xi", number(60))];
    // The average of all four is 45, so the number to hit is 30.
    const result = settleChallenge({ instance, challenge: challenge("A82"), entries, settledAt: DEADLINE });
    expect(result.standings[0]).toMatchObject({ playerId: "ana", value: 0 });
    expect(result.immunePlayerIds).toEqual(["ana"]);
  });

  it("does not move the mark when the bunker strikes somebody", () => {
    const instance = live("A82");
    const number = (value: number): Answer => ({ kind: "number", value });
    const entries = [put("ana", number(30)), put("bo", number(90), { status: "struck" })];
    const scored = scoreTogether(entries, challenge("A82"), instance);
    expect(scored[0].score).toBe(10);
    expect(scored[1]).toMatchObject({ status: "struck", score: null });
  });
});

describe("Read the Room", () => {
  const many = Array.from({ length: 12 }, (_, i) => `p${i}`);

  it("gives everybody six to order, and puts you on it only for the twist", () => {
    for (const me of many) {
      const without = roomList(SEED, many, me, false);
      expect(without).toHaveLength(ROOM_SIZE);
      expect(without).not.toContain(me);
      const withMe = roomList(SEED, many, me, true);
      expect(withMe).toHaveLength(ROOM_SIZE);
      expect(withMe).toContain(me);
    }
    expect(roomList(SEED, IN, "ana", false).sort()).toEqual(["bo", "cas", "dev"]);
  });

  it("asks a question nobody would mind coming last in", () => {
    expect(roomQuestion(SEED)).toMatch(/^Who .*\?$/);
  });

  it("takes the average of where everybody was put", () => {
    expect(groupOrder([["a", "b", "c"], ["a", "c", "b"], ["b", "a", "c"]])).toEqual(["a", "b", "c"]);
  });

  it("counts how many places out you were, over the people on your own list", () => {
    expect(placesOut(["a", "b", "c"], ["a", "b", "c"])).toBe(0);
    expect(placesOut(["c", "b", "a"], ["a", "b", "c"])).toBe(4);
    expect(placesOut(["b", "a"], ["a", "x", "b"])).toBe(2);
  });

  it("only takes the list you were given", () => {
    const instance = live("A87");
    expect(read("A87", instance, "ana", { kind: "order", order: ["dev", "bo", "cas"] })).toHaveProperty("answer");
    expect(read("A87", instance, "ana", { kind: "order", order: ["dev", "bo"] })).toHaveProperty("message");
    expect(read("A87", instance, "ana", { kind: "order", order: ["dev", "bo", "bo"] })).toHaveProperty("message");
    expect(read("A87", instance, "ana", { kind: "order", order: ["dev", "bo", "ana"] })).toHaveProperty("message");
  });
});

describe("the reveal", () => {
  it("has something to say for every one of them, and names names", () => {
    const answers: Record<string, Answer> = {
      A09: { kind: "about", mine: Array<0>(ABOUT_QUESTIONS).fill(0), guesses: [], ms: 0 },
      A71: { kind: "caption", id: "a", text: "Act natural." },
      A59: { kind: "shots", at: ["bo", "bo", "cas"] },
      A82: { kind: "number", value: 30 },
      A87: { kind: "order", order: ["bo", "cas", "dev"] },
    };
    for (const [id, answer] of Object.entries(answers)) {
      const reveal = revealTogether([put("ana", answer)], challenge(id), live(id), (p) => NAMES[p]);
      expect(reveal!.lines.length, id).toBeGreaterThan(0);
      expect(JSON.stringify(reveal), id).toMatch(/Ana|Bo/);
    }
    const shots = revealTogether([put("ana", answers.A59)], challenge("A59"), live("A59"), (p) => NAMES[p]);
    expect(shots!.lines[0]).toEqual({ who: "Ana", text: "two at Bo, one at Cas" });
  });

  it("says nothing when nobody answered, or the challenge has nothing to reveal", () => {
    expect(revealTogether([], challenge("A82"), live("A82"), String)).toBeNull();
    expect(revealTogether([anEntry("ana", 4)], challenge("A01"), live("A01"), String)).toBeNull();
  });
});

describe("somebody who did not finish", () => {
  it("is below everybody who did, whichever way the mode ranks", () => {
    const quick = anEntry("ana", 1_000, { partial: true });
    const slow = anEntry("bo", 90_000);
    expect(rankEntries([quick, slow], { mode: "fastest" }).standings.map((s) => s.playerId)).toEqual(["bo", "ana"]);
    const same = rankEntries([anEntry("ana", 5, { partial: true }), anEntry("bo", 5)], { mode: "closest", tiePolicy: "share" });
    expect(same.standings.map((s) => [s.playerId, s.rank])).toEqual([["bo", 1], ["ana", 2]]);
  });
});

it("counts everybody once, on either ladder", () => {
  expect(everybodyIn({ kind: "immunity", eligiblePlayerIds: IN, exilePlayerIds: OUT })).toEqual([...IN, ...OUT]);
});
