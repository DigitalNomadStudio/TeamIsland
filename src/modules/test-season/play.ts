/**
 * What a computer player does: a go at a challenge, a vote at council, a vote on
 * the jury. The answers go through the same checks as a person's, so nothing here
 * can do what a phone couldn't.
 *
 * Seeded, so asking twice gives the same answer and two phones asking at once
 * cannot make a player change their mind. No clock and no dice.
 */
import {
  CROWD_MAX,
  QUESTION_BANK,
  captionsFor,
  everybodyIn,
  numberProblem,
  picksNeeded,
  pretendPicks,
  pretendScores,
  quizFor,
  roomList,
  seededOrder,
  shortestWord,
  takenQuestions,
  type Challenge,
  type ChallengeInstance,
  type Entry,
} from "@/modules/challenge-engine";
import type { LiveCouncil } from "@/modules/voting";
import { ANSWERS, CAPTIONS, isComputer } from "./people";
import { WRONG_COLOUR_PERCENT } from "./pictures";
import { computerWord } from "./words";

/** A whole number between two ends, always the same one for the same seed. */
const between = (seed: string, low: number, high: number) => pretendScores(seed, ["n"], low, high).n;

export interface ComputerGo {
  score: number;
  secondary?: number;
  answer?: unknown;
  word?: string;
}

/** Whether a computer player beats the secret puzzle when it wins the go at it. */
export const beatsThePuzzle = (seasonId: string, period: number, me: string) =>
  between(`${seasonId}:idol:${period}:${me}`, 1, 100) <= 55;

/** Whether one with a hidden idol plays it tonight. */
export const playsItsIdol = (seasonId: string, councilId: string, me: string) =>
  between(`${seasonId}:play:${councilId}:${me}`, 1, 100) <= 50;

/** Whether its photo is the wrong colour, for somebody to notice. */
export const wrongColour = (instance: Pick<ChallengeInstance, "id" | "seed">, me: string) =>
  between(`${instance.id}:${instance.seed ?? ""}:${me}:wrong`, 1, 100) <= WRONG_COLOUR_PERCENT;

/** Computer players who come back with no photo in Faraway Friends: it needs a real friend, and not everybody finds one. */
const NO_FRIEND_PERCENT = 30;

/**
 * One go at a challenge one player can score alone. The sizes are what people get:
 * times in milliseconds, rounds out of what there are, letters in a word.
 */
export function soloGo(challenge: Pick<Challenge, "format" | "scoring">, instance: ChallengeInstance, me: string): ComputerGo | null {
  const seed = `${instance.id}:${instance.seed ?? ""}:${me}`;
  const n = (what: string, low: number, high: number) => between(`${seed}:${what}`, low, high);
  switch (challenge.format) {
    case "sequence-memory": {
      const rounds = n("score", 2, 7);
      return { score: rounds, secondary: rounds * n("pace", 5_000, 9_000) };
    }
    case "quiz": {
      const right = n("score", 3, 11);
      return { score: right, secondary: right * n("pace", 3_000, 9_000) };
    }
    case "spot-the-one": {
      const rounds = n("score", 5, 13);
      // Kept the way the game keeps it: more time left is better.
      return { score: rounds, secondary: 30 * 60_000 - rounds * n("pace", 3_000, 9_000) };
    }
    case "pairs":
      return { score: n("score", 45_000, 120_000), secondary: n("misses", 4, 18) };
    case "fire-paths":
    case "rope-tangle":
    case "island-bridges":
    case "eel-pool":
    case "crab-beach":
      return { score: n("score", 70_000, 260_000), secondary: n("moves", 20, 70) };
    case "reaction":
      return challenge.scoring === "fastest"
        ? { score: n("score", 290, 620), secondary: n("total", 1_400, 2_600) }
        : { score: n("score", 25, 80) };
    case "hold":
      return { score: n("score", 14_000, 48_000) };
    case "tilt-balance":
      return { score: n("score", 14_000, 70_000) };
    case "cipher":
      return { score: n("score", 1, 7), secondary: n("time", 60_000, 300_000) };
    case "word-grid": {
      const word = computerWord(instance.seed ?? instance.id, shortestWord(instance.twistId), me);
      return word ? { score: word.length, word } : null;
    }
    case "photo-brief":
      return { score: n("score", 60_000, 540_000), secondary: 0 };
    case "pattern":
      return { score: n("score", 8, 17), secondary: n("time", 240_000, 540_000) };
    case "guess-number":
      return { score: n("score", 1, 40) };
    case "far-photo":
      return n("friend", 1, 100) <= NO_FRIEND_PERCENT ? null : { score: n("km", 1, 100) > 75 ? n("far", 2_000, 14_000) : n("near", 5, 900) };
    default:
      return null;
  }
}

/**
 * The part of a group challenge that is on, or null when this player has nothing to
 * do in it. `todo` is the engine's own answer to what is left.
 */
export function groupGo(
  challenge: Pick<Challenge, "format">,
  instance: ChallengeInstance,
  entries: Entry[],
  me: string,
  todo: "one" | "two" | null,
): ComputerGo | null {
  if (!todo) return null;
  const seed = instance.seed ?? instance.id;
  const mine = `${instance.id}:${seed}:${me}`;
  const send = (answer: unknown): ComputerGo => ({ score: 0, answer });
  switch (challenge.format) {
    case "ordering":
      return send({
        kind: "order",
        order: seededOrder(roomList(seed, everybodyIn(instance), me, instance.twistId === "A87-t1"), `${mine}:order`),
      });
    case "group-guess": {
      const value = between(`${mine}:crowd`, 5, 60);
      return send({ kind: "number", value: numberProblem(value, instance.twistId) ? Math.min(CROWD_MAX, value + 1) : value });
    }
    case "rare-pick":
      return send({ kind: "unique", picks: pretendPicks(seed, [me])[me] });
    case "caption": {
      if (todo === "one") {
        // Dealt out like cards, so no two of them hand in the same line.
        const field = everybodyIn(instance).filter(isComputer).sort();
        return send({ kind: "caption", text: seededOrder(CAPTIONS, `captions:${seed}`)[field.indexOf(me) % CAPTIONS.length] });
      }
      const shown = captionsFor(entries, seed, me);
      return send({ kind: "caption", picks: seededOrder(shown.map((c) => c.id), `${mine}:picks`).slice(0, picksNeeded(shown.length)) });
    }
    case "peer-quiz": {
      if (todo === "one") {
        const taken = takenQuestions(entries, me);
        const free = seededOrder(QUESTION_BANK.filter((q) => !taken.includes(q.id)), `${mine}:questions`).slice(0, 3);
        const says = seededOrder(ANSWERS, `${mine}:says`);
        return send({ kind: "said", said: free.map((q, i) => ({ questionId: q.id, said: says[i] })) });
      }
      const quiz = quizFor(entries, seed, me);
      return send({
        kind: "said",
        guesses: quiz.map((q, i) => seededOrder(q.optionIds, `${mine}:guess-${i}`)[0]),
        ms: between(`${mine}:ms`, 30_000, 120_000),
      });
    }
    default:
      return null;
  }
}

/** Councils in which no computer player will name a person, so both of them get to see how it works first. */
export const SAFE_COUNCILS = 2;

/** How often a computer player votes with its friends, out of a hundred. */
const LOYAL_PERCENT = 75;

/**
 * Who a computer player votes for at council, or null when it has no vote this round.
 *
 * Everybody is in one of two loose groups for the whole season, people included, so a
 * person has friends they haven't met. A group picks one name from outside itself and
 * most of it follows, so the votes pile up the way they do in a real game.
 */
export function councilVote(live: Pick<LiveCouncil, "council">, me: string): string | null {
  const { council } = live;
  const revote = council.status === "revote";
  const tied = council.revoteCandidateIds ?? [];
  if (!council.voterIds.includes(me) || (revote && tied.includes(me))) return null;
  const open = (revote ? tied : council.candidateIds).filter((id) => !council.immuneIds.includes(id));
  const allowed = open.filter((id) => id !== me);
  if (allowed.length === 0) return null;
  const computersOnly = allowed.filter(isComputer);
  const field = !revote && council.period <= SAFE_COUNCILS && computersOnly.length > 0 ? computersOnly : allowed;

  const groupOf = (id: string) => between(`${council.seasonId}:group:${id}`, 0, 1);
  const outsiders = field.filter((id) => groupOf(id) !== groupOf(me));
  const round = `${council.seasonId}:${council.id}:${council.revoteRound}`;
  const target = seededOrder([...(outsiders.length > 0 ? outsiders : field)].sort(), `${round}:target:${groupOf(me)}`)[0];
  if (between(`${round}:loyal:${me}`, 1, 100) <= LOYAL_PERCENT) return target;
  return seededOrder([...field].sort(), `${round}:own:${me}`)[0];
}

/** Who a computer juror wants to win. */
export function juryVote(live: Pick<LiveCouncil, "council">, me: string): string | null {
  const { council } = live;
  const revote = council.status === "revote";
  const tied = council.revoteCandidateIds ?? [];
  if (!council.voterIds.includes(me) || (revote && tied.includes(me))) return null;
  const field = (revote ? tied : council.candidateIds).filter((id) => id !== me);
  return seededOrder([...field].sort(), `${council.seasonId}:jury:${council.revoteRound}:${me}`)[0] ?? null;
}
