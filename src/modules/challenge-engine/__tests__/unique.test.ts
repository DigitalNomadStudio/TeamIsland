import { describe, expect, it } from "vitest";
import {
  getChallenge,
  openInstance,
  pickAllowed,
  pretendPicks,
  revealTogether,
  scoreTogether,
  takeAnswer,
  UNIQUE_COUNT,
  UNIQUE_QUESTIONS,
  uniquePoints,
  uniqueQuestions,
  uniqueScores,
  uniqueSeconds,
  type ChallengeInstance,
  type Entry,
} from "@/modules/challenge-engine";

const challenge = getChallenge("A109")!;

function instance(twistId?: string): ChallengeInstance {
  const opened = openInstance({
    id: "i1",
    seasonId: "s1",
    challenge,
    periodIndex: 0,
    kind: "immunity",
    awardsImmunity: true,
    opensAt: "2026-12-21T00:00:00.000Z",
    deadlineAt: "2026-12-22T00:00:00.000Z",
    scope: "whole-game",
    eligiblePlayerIds: ["ana", "ben", "cal", "dee"],
    seed: "seed-1",
  });
  return { ...opened, twistId };
}

function entry(playerId: string, picks: (string | null)[], tribeId?: string): Entry {
  return {
    id: `i1_${playerId}`,
    instanceId: "i1",
    playerId,
    tribeId,
    status: "submitted",
    score: null,
    answer: { kind: "unique", picks },
  } as unknown as Entry;
}

describe("Am I Unique questions", () => {
  it("are in the catalogue as a group challenge with three twists", () => {
    expect(challenge.name).toBe("Am I Unique");
    expect(challenge.format).toBe("rare-pick");
    expect(challenge.twists.map((t) => t.id)).toEqual(["A109-t1", "A109-t2", "A109-t3"]);
  });

  it("deal the same seven to everybody, every list with no doubles", () => {
    const qs = uniqueQuestions("seed-1");
    expect(qs).toHaveLength(UNIQUE_COUNT);
    expect(uniqueQuestions("seed-1")).toEqual(qs);
    expect(new Set(qs.map((q) => q.id)).size).toBe(UNIQUE_COUNT);
    for (const q of UNIQUE_QUESTIONS) {
      expect(new Set(q.answers).size).toBe(q.answers.length);
      expect(q.answers.length).toBeGreaterThanOrEqual(18);
    }
  });

  it("give fifteen seconds with the twist, twenty-five without", () => {
    expect(uniqueSeconds(undefined)).toBe(25);
    expect(uniqueSeconds("A109-t2")).toBe(15);
  });
});

describe("scoring", () => {
  it("pays 100, 50, 25 and 10 by how many others chose it", () => {
    expect([0, 1, 2, 3, 7].map(uniquePoints)).toEqual([100, 50, 25, 10, 10]);
  });

  it("scores each question on its own and nothing for a blank", () => {
    const scores = uniqueScores(
      { ana: ["Tuvalu", "Shark"], ben: ["Bali", "Shark"], cal: ["Bali", null] },
      {},
      undefined,
    );
    expect(scores).toEqual({ ana: [100, 50], ben: [50, 50], cal: [50, 0] });
  });

  it("with the tribe twist, matching your own tribe scores nothing, the other tribe as usual", () => {
    const picks = { ana: ["Bali"], ben: ["Bali"], cal: ["Bali"], dee: ["Fiji"] };
    const tribes = { ana: "red", ben: "red", cal: "blue", dee: "blue" };
    expect(uniqueScores(picks, tribes, "A109-t3")).toEqual({ ana: [0], ben: [0], cal: [25], dee: [100] });
    expect(uniqueScores(picks, tribes, undefined).ana).toEqual([25]);
  });

  it("adds up a whole entry at the deadline, and reads out who picked what", () => {
    const qs = uniqueQuestions("seed-1");
    const common = qs.map((q) => q.answers[0]);
    const rare = qs.map((q, i) => (i === 0 ? q.answers[1] : q.answers[0]));
    const scored = scoreTogether(
      [entry("ana", rare), entry("ben", common), entry("cal", common)],
      challenge,
      instance(),
    );
    // Ana's first is hers alone; the other six are shared three ways.
    expect(scored.find((e) => e.playerId === "ana")!.score).toBe(100 + 6 * 25);
    expect(scored.find((e) => e.playerId === "ben")!.score).toBe(50 + 6 * 25);
    const reveal = revealTogether(scored, challenge, instance(), (id) => id.toUpperCase(), "ana")!;
    expect(reveal.lines).toHaveLength(UNIQUE_COUNT);
    expect(reveal.lines[0].text).toContain(`${qs[0].answers[1]}: only ANA`);
    expect(reveal.lines[0].mine).toBe(true);
  });
});

describe("the same-letter twist", () => {
  const q = { id: "x", asks: "?", answers: ["Banana", "Mango", "Breadfruit"] };
  it("holds every answer to the first one's letter", () => {
    expect(pickAllowed(q, "Mango", ["Bali"], "A109-t1")).toBe(false);
    expect(pickAllowed(q, "Breadfruit", ["Bali"], "A109-t1")).toBe(true);
    expect(pickAllowed(q, "Mango", ["Bali"], undefined)).toBe(true);
  });
  it("lets anything through when the list has nothing with that letter", () => {
    expect(pickAllowed(q, "Mango", ["Zanzibar"], "A109-t1")).toBe(true);
  });
  it("skips over a question the clock ran out on", () => {
    expect(pickAllowed(q, "Mango", [null, "Bali"], "A109-t1")).toBe(false);
  });
});

describe("taking an answer", () => {
  const base = {
    challenge,
    playerId: "ana",
    entries: [] as Entry[],
    names: {},
    now: "2026-12-21T06:00:00.000Z",
    newId: "x",
  };
  it("keeps the seven, and turns anything not on the list into a blank", () => {
    const qs = uniqueQuestions("seed-1");
    const sent = qs.map((q) => q.answers[2]);
    sent[3] = "Something made up";
    const got = takeAnswer({ ...base, instance: instance(), raw: { kind: "unique", picks: sent } });
    expect("answer" in got && got.answer.kind === "unique" && got.answer.picks[3]).toBe(null);
    expect("answer" in got && got.answer.kind === "unique" && got.answer.picks[0]).toBe(qs[0].answers[2]);
  });
  it("gives one go only", () => {
    const got = takeAnswer({
      ...base,
      instance: instance(),
      mine: { kind: "unique", picks: [] },
      raw: { kind: "unique", picks: Array(UNIQUE_COUNT).fill(null) },
    });
    expect(got).toEqual({ message: "You have had your go at this one." });
  });
});

describe("the tribe twist", () => {
  it("is never drawn once there are no tribes", () => {
    for (let i = 0; i < 40; i++) {
      const open = openInstance({
        id: `i${i}`, seasonId: "s", challenge, periodIndex: 0, kind: "immunity", awardsImmunity: true,
        opensAt: "2026-12-21T00:00:00.000Z", deadlineAt: "2026-12-22T00:00:00.000Z",
        scope: "whole-game", eligiblePlayerIds: ["a"], seed: `seed-${i}`,
      });
      expect(open.twistId).not.toBe("A109-t3");
    }
  });
});

describe("pretend players", () => {
  it("mostly land on the obvious answers, so a rare one stands out", () => {
    const names = Array.from({ length: 20 }, (_, i) => `p${i}`);
    const picks = pretendPicks("seed-1", names);
    const firstQ = uniqueQuestions("seed-1")[0];
    const obvious = UNIQUE_QUESTIONS.find((q) => q.id === firstQ.id)!.answers.slice(0, 4);
    const onObvious = names.filter((n) => obvious.includes(picks[n][0]!)).length;
    expect(onObvious).toBeGreaterThan(10);
  });
});
