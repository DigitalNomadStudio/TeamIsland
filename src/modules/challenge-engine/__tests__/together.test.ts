import { describe, expect, it } from "vitest";
import {
  QUESTION_BANK,
  captionsFor,
  crowdMark,
  getChallenge,
  groupOrder,
  groupStage,
  groupTodo,
  numberProblem,
  openInstance,
  placesOut,
  quizFor,
  rankEntries,
  revealTogether,
  roomList,
  scoreTogether,
  takeAnswer,
  takenQuestions,
  type Challenge,
  type ChallengeInstance,
  type Entry,
  type GroupAnswer,
} from "../index";

const PLAYERS = ["ana", "ben", "cal", "dee", "eve", "fin", "gus", "hal"];
const NAMES = { ana: "Ana", ben: "Ben", cal: "Cal", dee: "Dee", eve: "Eve", fin: "Fin", gus: "Gus", hal: "Hal" };
const OPENS = "2027-02-05T09:00:00.000Z";
const DEADLINE = "2027-02-07T09:00:00.000Z";
const PART_ONE = "2027-02-05T12:00:00.000Z";
const PART_TWO = "2027-02-06T12:00:00.000Z";
const AFTER = "2027-02-07T10:00:00.000Z";

function setUp(id: string, twistId?: string) {
  const challenge = getChallenge(id) as Challenge;
  let instance = openInstance({
    id: `i-${id}`,
    seasonId: "s",
    challenge,
    periodIndex: 2,
    kind: "immunity",
    awardsImmunity: true,
    opensAt: OPENS,
    deadlineAt: DEADLINE,
    scope: "whole-game",
    eligiblePlayerIds: PLAYERS,
    seed: `seed-${id}`,
  });
  if (twistId !== undefined) instance = { ...instance, twistId: twistId || undefined };
  return { challenge, instance };
}

/** A tiny server: one entry per player, answers joined on as they come in. */
function field(challenge: Challenge, instance: ChallengeInstance) {
  const entries: Entry[] = [];
  let n = 0;
  return {
    entries,
    send(playerId: string, raw: unknown, now: string) {
      const had = entries.find((e) => e.playerId === playerId);
      const got = takeAnswer({
        challenge,
        instance,
        playerId,
        mine: had?.answer,
        entries,
        raw,
        names: NAMES,
        now,
        newId: `c${++n}`,
      });
      if ("message" in got) return got.message;
      const entry: Entry = {
        ...(had ?? {
          id: `e-${playerId}`,
          seasonId: "s",
          instanceId: instance.id,
          playerId,
          source: "in-app-camera",
          stamp: { seasonId: "s", instanceId: instance.id, playerId, date: "", time: "", takenAt: now },
          status: "submitted",
          score: null,
          partial: false,
          submittedAt: now,
        }),
        answer: got.answer as GroupAnswer,
      };
      if (had) entries[entries.indexOf(had)] = entry;
      else entries.push(entry);
      return got.note ?? null;
    },
  };
}

describe("the two parts", () => {
  it("only Best Caption and Who Said What have a second part, halfway to the deadline", () => {
    expect(setUp("A71").instance.partTwoAt).toBe("2027-02-06T09:00:00.000Z");
    expect(setUp("A09").instance.partTwoAt).toBe("2027-02-06T09:00:00.000Z");
    expect(setUp("A87").instance.partTwoAt).toBeUndefined();
    expect(setUp("A82").instance.partTwoAt).toBeUndefined();
  });

  it("goes one, two, over", () => {
    const { instance } = setUp("A71");
    expect(groupStage(instance, PART_ONE)).toBe("one");
    expect(groupStage(instance, PART_TWO)).toBe("two");
    expect(groupStage(instance, AFTER)).toBe("over");
    expect(groupStage(setUp("A87").instance, PART_TWO)).toBe("one");
  });
});

describe("Read the Room", () => {
  it("deals six others, starting in an order of your own", () => {
    const list = roomList("x", PLAYERS, "ana", false);
    expect(list).toHaveLength(6);
    expect(list).not.toContain("ana");
    expect(roomList("x", PLAYERS, "ana", true)).toContain("ana");
  });

  it("puts everybody on the same number of lists", () => {
    const count: Record<string, number> = {};
    for (const p of PLAYERS) for (const id of roomList("x", PLAYERS, p, false)) count[id] = (count[id] ?? 0) + 1;
    expect(Object.values(count)).toEqual(PLAYERS.map(() => 6));
  });

  it("averages everybody's order into the group's, and scores how far out you were", () => {
    expect(groupOrder([["a", "b", "c"], ["a", "c", "b"], ["b", "a", "c"]])).toEqual(["a", "b", "c"]);
    expect(placesOut(["a", "b", "c"], ["a", "b", "c"])).toBe(0);
    expect(placesOut(["c", "b", "a"], ["a", "b", "c"])).toBe(4);
  });

  it("takes an order once, refuses one that is not your list, and ranks lowest first", () => {
    const { challenge, instance } = setUp("A87", "");
    const f = field(challenge, instance);
    for (const p of PLAYERS) {
      const list = roomList(instance.seed!, PLAYERS, p, false);
      expect(f.send(p, { kind: "order", order: [...list].reverse() }, PART_ONE)).toBeNull();
    }
    expect(f.send("ana", { kind: "order", order: roomList(instance.seed!, PLAYERS, "ana", false) }, PART_ONE)).toMatch(/had your go/);
    expect(f.send("ben", { kind: "order", order: ["ben"] }, PART_ONE)).not.toBeNull();
    const scored = scoreTogether(f.entries, challenge, instance);
    expect(scored.every((e) => e.status === "scored" && typeof e.score === "number")).toBe(true);
    const ladder = rankEntries(scored, { mode: challenge.scoring, normalise: "raw", seed: "s", tiePolicy: "break" });
    expect(ladder.standings[0].value).toBeLessThanOrEqual(ladder.standings.at(-1)!.value!);
    expect(revealTogether(scored, challenge, instance, (id) => id)?.lines).toHaveLength(PLAYERS.length);
  });
});

describe("Split the Difference", () => {
  it("knows its numbers", () => {
    expect(numberProblem(101, undefined)).not.toBeNull();
    expect(numberProblem(2.5, undefined)).not.toBeNull();
    expect(numberProblem(30, "A82-t2")).toMatch(/round/);
    expect(numberProblem(30, undefined)).toBeNull();
    expect(crowdMark([30, 60], undefined)).toBe(30);
    expect(crowdMark([30, 60], "A82-t1")).toBe(22.5);
  });

  it("scores each number on how far it was from two thirds of the average", () => {
    const { challenge, instance } = setUp("A82", "");
    const f = field(challenge, instance);
    [10, 20, 30, 40].forEach((value, i) => f.send(PLAYERS[i], { kind: "number", value }, PART_ONE));
    // Average 25, two thirds is 16.7.
    const scored = scoreTogether(f.entries, challenge, instance);
    expect(scored.map((e) => e.score)).toEqual([6.7, 3.3, 13.3, 23.3]);
    expect(revealTogether(scored, challenge, instance, (id) => id)?.heading).toMatch(/16.7/);
  });
});

describe("Best Caption", () => {
  it("writes in part one, votes blind in part two, and scores three, two, one", () => {
    const { challenge, instance } = setUp("A71", "");
    const f = field(challenge, instance);
    const four = PLAYERS.slice(0, 4);
    for (const p of four) expect(f.send(p, { kind: "caption", text: `${p} says hello` }, PART_ONE)).toBeNull();
    expect(f.send("ana", { kind: "caption", text: "again" }, PART_ONE)).toMatch(/had your go/);
    expect(f.send("ana", { kind: "caption", picks: [] }, PART_ONE)).not.toBeNull();
    expect(groupTodo("caption", instance, f.entries, "ana", PART_ONE)).toBeNull();
    expect(groupTodo("caption", instance, f.entries, "ana", PART_TWO)).toBe("two");

    // Nobody sees their own, and nobody sees a name.
    const seen = captionsFor(f.entries, instance.seed!, "ana");
    expect(seen).toHaveLength(3);
    expect(seen.some((c) => c.text.startsWith("ana"))).toBe(false);
    expect(JSON.stringify(seen)).not.toMatch(/"(ben|cal|dee)"/);
    expect(f.send("eve", { kind: "caption", text: "too late" }, PART_TWO)).toMatch(/shut/);

    // Everybody puts Ben first, Cal second and Dee third, where they can.
    const order = ["ben", "cal", "dee", "ana"];
    for (const p of four) {
      const shown = captionsFor(f.entries, instance.seed!, p);
      const idOf = (w: string) => shown.find((c) => c.text.startsWith(w))?.id;
      const picks = order.filter((w) => w !== p).slice(0, 3).map(idOf);
      expect(f.send(p, { kind: "caption", picks: picks.slice(0, 2) }, PART_TWO)).toMatch(/Pick 3/);
      expect(f.send(p, { kind: "caption", picks }, PART_TWO)).toBeNull();
    }
    const scored = scoreTogether(f.entries, challenge, instance);
    const points = Object.fromEntries(scored.map((e) => [e.playerId, e.score]));
    expect(points).toEqual({ ana: 1 + 1 + 1, ben: 3 + 3 + 3, cal: 2 + 3 + 2, dee: 1 + 2 + 2 });
    expect(scored.every((e) => !e.partial)).toBe(true);
  });

  it("ranks a caption with no vote below everybody who did both", () => {
    const { challenge, instance } = setUp("A71", "");
    const f = field(challenge, instance);
    for (const p of ["ana", "ben", "cal"]) f.send(p, { kind: "caption", text: `${p} line` }, PART_ONE);
    const scored = scoreTogether(f.entries, challenge, instance);
    expect(scored.every((e) => e.partial)).toBe(true);
  });

  it("holds the twist that bans naming another player", () => {
    const { challenge, instance } = setUp("A71", "A71-t2");
    const f = field(challenge, instance);
    expect(f.send("ana", { kind: "caption", text: "Ben did it" }, PART_ONE)).toMatch(/Ben/);
  });
});

describe("Who Said What", () => {
  const qs = (from: number) => QUESTION_BANK.slice(from, from + 3).map((q, i) => ({ questionId: q.id, said: `answer ${from + i}` }));

  it("keeps a question for whoever got there first, and lets the rest in", () => {
    const { challenge, instance } = setUp("A09", "");
    const f = field(challenge, instance);
    expect(f.send("ana", { kind: "said", said: qs(0) }, PART_ONE)).toBeNull();
    expect(takenQuestions(f.entries, "ben")).toEqual(qs(0).map((q) => q.questionId));
    expect(takenQuestions(f.entries, "ana")).toEqual([]);
    expect(f.send("ben", { kind: "said", said: [qs(0)[0], ...qs(3).slice(0, 2)] }, PART_ONE)).toMatch(/one question/);
    expect(f.entries.find((e) => e.playerId === "ben")?.answer).toMatchObject({ said: qs(3).slice(0, 2) });
    expect(f.send("cal", { kind: "said", said: qs(0) }, PART_ONE)).toMatch(/beat you/);
  });

  it("asks part two without saying whose each answer is, and scores how many were right", () => {
    const { challenge, instance } = setUp("A09", "");
    const f = field(challenge, instance);
    PLAYERS.forEach((p, i) => f.send(p, { kind: "said", said: qs(i * 3) }, PART_ONE));
    expect(f.send("ana", { kind: "said", guesses: [] }, PART_ONE)).not.toBeNull();

    const shown = quizFor(f.entries, instance.seed!, "ana");
    expect(shown.length).toBe(8);
    expect(JSON.stringify(shown)).not.toMatch(/answerId/);
    expect(shown.every((q) => q.optionIds.length === 4 && !q.optionIds.includes("ana"))).toBe(true);

    // Ana guesses the first option every time; Ben knows everybody's.
    expect(f.send("ana", { kind: "said", guesses: shown.map((q) => q.optionIds[0]), ms: 40_000 }, PART_TWO)).toBeNull();
    const whose = (said: string) => PLAYERS[Math.floor(Number(said.split(" ")[1]) / 3)];
    const benQuiz = quizFor(f.entries, instance.seed!, "ben");
    expect(f.send("ben", { kind: "said", guesses: benQuiz.map((q) => whose(q.said)), ms: 60_000 }, PART_TWO)).toBeNull();
    expect(f.send("ben", { kind: "said", guesses: benQuiz.map((q) => whose(q.said)) }, PART_TWO)).toMatch(/said who/);

    const scored = scoreTogether(f.entries, challenge, instance);
    const ben = scored.find((e) => e.playerId === "ben")!;
    expect(ben.score).toBe(8);
    expect(ben.partial).toBe(false);
    expect(scored.find((e) => e.playerId === "cal")!.partial).toBe(true);
    const reveal = revealTogether(scored, challenge, instance, (id) => id, "ana");
    expect(reveal?.lines).toHaveLength(24);
  });
});
