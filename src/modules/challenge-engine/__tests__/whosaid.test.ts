import { describe, expect, it } from "vitest";
import {
  ANSWER_LENGTH,
  QUESTIONS_EACH,
  QUESTION_BANK,
  QUESTION_TOPICS,
  answerProblem,
  peerQuiz,
  pickProblem,
  type SaidAnswer,
} from "../index";

const SEEDS = Array.from({ length: 40 }, (_, i) => `seed-${i}`);

/** A full game of twenty, three answers each, and no question used twice. */
const ANSWERS: SaidAnswer[] = Array.from({ length: 20 * QUESTIONS_EACH }, (_, i) => ({
  playerId: `p${Math.floor(i / QUESTIONS_EACH)}`,
  questionId: QUESTION_BANK[i].id,
  said: `answer ${i}`,
}));

describe("the hundred questions", () => {
  it("is a hundred different ones, ten to a topic", () => {
    expect(QUESTION_BANK).toHaveLength(100);
    expect(new Set(QUESTION_BANK.map((q) => q.asks)).size).toBe(100);
    expect(new Set(QUESTION_BANK.map((q) => q.id)).size).toBe(100);
    for (const t of QUESTION_TOPICS) expect(QUESTION_BANK.filter((q) => q.topic === t), t).toHaveLength(10);
  });

  it("is all questions", () => {
    for (const q of QUESTION_BANK) expect(q.asks).toMatch(/^[A-Z].*\?$/);
  });
});

describe("part one, picking and answering", () => {
  const taken: SaidAnswer[] = [{ playerId: "mia", questionId: "food-1", said: "Crocodile" }];

  it("gives a question to one player only, and never says who has it", () => {
    const refusal = pickProblem(taken, "dek", "food-1");
    expect(refusal).toContain("already has that one");
    expect(refusal?.toLowerCase()).not.toContain("mia");
    expect(pickProblem(taken, "dek", "food-2")).toBeNull();
  });

  it("stops at three, and doesn't ask the same one twice", () => {
    expect(pickProblem(taken, "mia", "food-1")).toContain("answered that one");
    const three = ["food-1", "food-2", "food-3"].map((questionId) => ({ playerId: "mia", questionId, said: "x" }));
    expect(pickProblem(three, "mia", "food-4")).toContain("your three");
    expect(pickProblem(three, "dek", "food-4")).toBeNull();
  });

  it("wants an answer, and a short one", () => {
    expect(answerProblem("   ")).toBe("Write something first.");
    expect(answerProblem("Crocodile")).toBeNull();
    expect(answerProblem("x".repeat(ANSWER_LENGTH))).toBeNull();
    expect(answerProblem("x".repeat(ANSWER_LENGTH + 4))).toContain("4 too many");
  });
});

describe("part two, the quiz", () => {
  it("offers four different people with the right one among them, and never yourself", () => {
    for (const seed of SEEDS) {
      const quiz = peerQuiz(seed, ANSWERS, "p4");
      expect(quiz).toHaveLength(8);
      for (const q of quiz) {
        expect(new Set(q.optionIds).size).toBe(4);
        expect(q.optionIds).toContain(q.answerId);
        expect(q.optionIds).not.toContain("p4");
        expect(ANSWERS.find((a) => a.questionId === q.questionId)?.playerId).toBe(q.answerId);
      }
    }
  });

  it("gets to everybody once before anybody comes up twice", () => {
    for (const seed of SEEDS) {
      expect(new Set(peerQuiz(seed, ANSWERS, "p4").map((q) => q.answerId)).size).toBe(8);
      expect(new Set(peerQuiz(seed, ANSWERS, "p4", 19).map((q) => q.answerId)).size).toBe(19);
    }
  });

  it("asks everybody the same things, apart from their own", () => {
    for (const seed of SEEDS) {
      const asked = (id: string) => peerQuiz(seed, ANSWERS, id).map((q) => q.questionId);
      const a = asked("p1");
      expect(asked("p2").filter((q) => a.includes(q)).length).toBeGreaterThanOrEqual(6);
      expect(asked("p1")).toEqual(a);
    }
  });

  it("doesn't always put the right one in the same place", () => {
    const places = SEEDS.flatMap((s) => peerQuiz(s, ANSWERS, "p0").map((q) => q.optionIds.indexOf(q.answerId)));
    expect(new Set(places).size).toBe(4);
  });

  it("copes when hardly anybody answered", () => {
    const quiz = peerQuiz("s", ANSWERS.slice(0, 6), "p9");
    expect(quiz).toHaveLength(6);
    for (const q of quiz) expect(q.optionIds).toHaveLength(2);
  });
});
