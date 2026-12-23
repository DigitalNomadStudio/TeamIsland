/**
 * The challenges nobody can score alone: Read the Room, Split the Difference,
 * Best Caption, Who Said What and Am I Unique.
 *
 * Each depends on what everybody else did, so a phone has no number to send. It
 * sends an **answer**, which sits on the entry with no score, and the scores are
 * worked out from all of them once the deadline has gone. Worked out each time
 * they are asked for and never kept, like the Exile ladder: there is no second
 * copy to fall out of step, and nothing has to run at the deadline.
 * `scoreTogether` is the way in, and whatever ranks entries calls it first.
 *
 * Best Caption and Who Said What come in two parts, split at the instance's
 * `partTwoAt`. Part one is writing; part two is judging what everybody wrote,
 * which can only start once the writing has stopped.
 *
 * **One pot.** Exile Island does the same challenge, so their answers count in
 * the group's order, the average and the votes like anybody else's. Each ladder
 * is still ranked on its own.
 *
 * Pure and seeded. No clock reads: the time comes in as an argument.
 */
import { entriesInside, fenceFor, isFenced } from "./fence";
import { getChallenge } from "./catalogue";
import { captionProblem, captionScores, CAPTION_POINTS } from "./group";
import { seededOrder } from "./generate";
import { pickAllowed, uniqueQuestions, uniqueScores, UNIQUE_COUNT } from "./unique";
import { answerProblem, askedQuestion, peerQuiz, pickProblem, type SaidAnswer } from "./whosaid";
import type { Challenge, ChallengeFormat, ChallengeInstance, Entry, GroupAnswer } from "./types";

const KIND_OF = {
  ordering: "order",
  "group-guess": "number",
  caption: "caption",
  "peer-quiz": "said",
  "rare-pick": "unique",
} as const satisfies Partial<Record<ChallengeFormat, GroupAnswer["kind"]>>;

export type GroupFormat = keyof typeof KIND_OF;

/** Does this one wait for everybody before anybody has a score? */
export function scoredTogether(format: ChallengeFormat): format is GroupFormat {
  return format in KIND_OF;
}

type Field = Pick<ChallengeInstance, "eligiblePlayerIds" | "exilePlayerIds">;

/** Everybody doing it, on either ladder. */
export function everybodyIn(instance: Field): string[] {
  return [...new Set([...instance.eligiblePlayerIds, ...(instance.exilePlayerIds ?? [])])];
}

export type GroupStage = "one" | "two" | "over";

/** Where a challenge is up to. One without a part two stays in part one until the deadline. */
export function groupStage(instance: Pick<ChallengeInstance, "partTwoAt" | "deadlineAt">, now: string): GroupStage {
  const at = Date.parse(now);
  if (at > Date.parse(instance.deadlineAt)) return "over";
  return instance.partTwoAt && at >= Date.parse(instance.partTwoAt) ? "two" : "one";
}

const round1 = (n: number) => Math.round(n * 10) / 10;

type AnswerOf<K extends GroupAnswer["kind"]> = Extract<GroupAnswer, { kind: K }>;

function answersOf<K extends GroupAnswer["kind"]>(entries: Entry[], kind: K) {
  return entries.flatMap((e) =>
    e.answer?.kind === kind && e.status !== "missed" ? [{ entry: e, answer: e.answer as AnswerOf<K> }] : [],
  );
}

// ---------------------------------------------------------------------------
// Read the Room
// ---------------------------------------------------------------------------

/** Each one is a nice thing to come top of, and no shame to come last in. Nothing that assumes a sport or a job. */
export const ROOM_QUESTIONS = [
  "Who would last longest on a real island?",
  "Who would have the fire going first?",
  "Who would find the food?",
  "Who could talk their way out of anything?",
  "Who would build the best shelter?",
  "Who would keep everybody laughing?",
  "Who would be first awake every morning?",
  "Who would work out a way home?",
];

export function roomQuestion(seed: string): string {
  return seededOrder(ROOM_QUESTIONS, `room:${seed}`)[0];
}

/** Six is as many as anybody wants to drag about on a phone. */
export const ROOM_SIZE = 6;

/**
 * The players you put in order, in a starting order of your own so that leaving
 * it alone says nothing. You are only on your own list when the twist puts you there.
 *
 * Everybody sits round one circle and you get the ones after you, so with more
 * than six players everybody still turns up on the same number of lists.
 */
export function roomList(seed: string, playerIds: string[], me: string, withMe: boolean): string[] {
  const circle = seededOrder([...new Set(playerIds)].sort(), `list:${seed}`);
  const at = Math.max(0, circle.indexOf(me));
  const after = [...circle.slice(at + 1), ...circle.slice(0, at)].filter((id) => id !== me);
  const list = withMe ? [me, ...after.slice(0, ROOM_SIZE - 1)] : after.slice(0, ROOM_SIZE);
  return seededOrder(list, `start:${seed}:${me}`);
}

/**
 * The order the group put everybody in: each player's average place over every
 * list they were on, top first. Lists can be different lengths, so a place is
 * counted as how far down its list it was.
 */
export function groupOrder(orders: string[][]): string[] {
  const places = new Map<string, number[]>();
  for (const order of orders) {
    order.forEach((id, i) => {
      places.set(id, [...(places.get(id) ?? []), order.length < 2 ? 0 : i / (order.length - 1)]);
    });
  }
  const average = (id: string) => {
    const all = places.get(id) ?? [];
    return all.reduce((n, p) => n + p, 0) / all.length;
  };
  return [...places.keys()].sort((a, b) => average(a) - average(b) || a.localeCompare(b));
}

/** How many places out you were, added up over everybody on your list. */
export function placesOut(mine: string[], group: string[]): number {
  const right = group.filter((id) => mine.includes(id));
  return mine.reduce((n, id, i) => n + Math.abs(i - right.indexOf(id)), 0);
}

// ---------------------------------------------------------------------------
// Split the Difference
// ---------------------------------------------------------------------------

export const CROWD_MAX = 100;

/** Why a number can't go in, or null when it can. */
export function numberProblem(value: number, twistId: string | undefined): string | null {
  if (!Number.isInteger(value) || value < 0 || value > CROWD_MAX) return "Pick a whole number from nought to a hundred.";
  return twistId === "A82-t2" && value % 10 === 0 ? "No round numbers. Anything ending in nought is out." : null;
}

/** Two thirds of the average, or half of it when that is the twist. */
export function crowdMark(values: number[], twistId: string | undefined): number {
  if (values.length === 0) return 0;
  const average = values.reduce((n, v) => n + v, 0) / values.length;
  return round1(average * (twistId === "A82-t1" ? 1 / 2 : 2 / 3));
}

// ---------------------------------------------------------------------------
// Best Caption
// ---------------------------------------------------------------------------

export interface CaptionShown {
  id: string;
  text: string;
}

/** Everybody's caption but yours, in the same mixed-up order for everybody, with no names on. */
export function captionsFor(entries: Entry[], seed: string, me: string): CaptionShown[] {
  const all = answersOf(entries, "caption").filter(({ answer }) => answer.id && answer.text);
  return seededOrder(
    all.filter(({ entry }) => entry.playerId !== me).map(({ answer }) => ({ id: answer.id!, text: answer.text! })),
    `captions:${seed}`,
  );
}

/** How many favourites you pick. Three, or every caption there is when there are fewer. */
export function picksNeeded(others: number): number {
  return Math.min(CAPTION_POINTS.length, others);
}

// ---------------------------------------------------------------------------
// Who Said What
// ---------------------------------------------------------------------------

function saidOf(entries: Entry[]): SaidAnswer[] {
  return answersOf(entries, "said").flatMap(({ entry, answer }) =>
    (answer.said ?? []).map((a) => ({ playerId: entry.playerId, questionId: a.questionId, said: a.said })),
  );
}

/** The questions somebody already has. Never who has them. */
export function takenQuestions(entries: Entry[], me: string): string[] {
  return saidOf(entries)
    .filter((a) => a.playerId !== me)
    .map((a) => a.questionId);
}

export interface QuizShown {
  asks: string;
  said: string;
  optionIds: string[];
}

/** Part two as one player's phone sees it: the answers and four names each, and never whose it is. */
export function quizFor(entries: Entry[], seed: string, me: string): QuizShown[] {
  return peerQuiz(seed, saidOf(entries), me).map((q) => ({ asks: q.asks, said: q.said, optionIds: q.optionIds }));
}

// ---------------------------------------------------------------------------
// Taking an answer
// ---------------------------------------------------------------------------

export interface TakeAnswerArgs {
  challenge: Pick<Challenge, "format">;
  instance: ChallengeInstance;
  playerId: string;
  /** What this player already has in, if anything. */
  mine?: GroupAnswer;
  /** Everybody's entries so far, this player's among them. */
  entries: Entry[];
  /** What the phone sent. Nothing about it is trusted. */
  raw: unknown;
  /** Display names by player, for the twist that bans them. */
  names: Record<string, string>;
  /** When it came in, by the server's clock. */
  now: string;
  /** A name for a caption that gives nothing away about whose it is. */
  newId: string;
}

export type TakenAnswer = { answer: GroupAnswer; note?: string } | { message: string };

const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
const HAD_GO = { message: "You have had your go at this one." };
const LOST = { message: "That did not come through. Try again." };

/**
 * Read an answer off a phone: checked against the rules and joined to whatever
 * this player already has in, or refused in plain words.
 */
export function takeAnswer(args: TakeAnswerArgs): TakenAnswer {
  const { instance, playerId, mine } = args;
  const { format } = args.challenge;
  if (!scoredTogether(format) || !args.raw || typeof args.raw !== "object") return LOST;
  const raw = args.raw as Record<string, unknown>;
  if (raw.kind !== KIND_OF[format]) return LOST;
  const stage = groupStage(instance, args.now);
  if (stage === "over") return { message: "This one has closed." };
  if (!everybodyIn(instance).includes(playerId)) return { message: "You are not in this one." };
  const seed = instance.seed ?? instance.id;
  const { twistId } = instance;
  const others = args.entries.filter((e) => e.playerId !== playerId);

  switch (format) {
    case "ordering": {
      if (mine) return HAD_GO;
      if (!isStrings(raw.order)) return LOST;
      const list = roomList(seed, everybodyIn(instance), playerId, twistId === "A87-t1");
      const same = raw.order.length === list.length && new Set(raw.order).size === list.length;
      if (!same || !raw.order.every((id) => list.includes(id))) return LOST;
      return { answer: { kind: "order", order: raw.order } };
    }
    case "group-guess": {
      if (mine) return HAD_GO;
      if (typeof raw.value !== "number") return LOST;
      const problem = numberProblem(raw.value, twistId);
      return problem ? { message: problem } : { answer: { kind: "number", value: raw.value } };
    }
    case "caption": {
      const had = mine?.kind === "caption" ? mine : undefined;
      if (stage === "one") {
        if (had?.text) return HAD_GO;
        if (typeof raw.text !== "string") return LOST;
        const names = everybodyIn(instance)
          .filter((id) => id !== playerId)
          .flatMap((id) => args.names[id] ?? []);
        const problem = captionProblem(raw.text, twistId, names);
        if (problem) return { message: problem };
        if (raw.text.trim().length > 100) return { message: "Keep it under a hundred letters." };
        return { answer: { kind: "caption", id: args.newId, text: raw.text.trim() } };
      }
      if (had?.picks) return { message: "You have picked your favourites." };
      if (typeof raw.text === "string") return { message: "Captions have shut. The voting is on." };
      if (!isStrings(raw.picks)) return LOST;
      const shown = captionsFor(others, seed, playerId);
      const writerOf = new Map(
        answersOf(others, "caption").flatMap(({ entry, answer }) => (answer.id ? [[answer.id, entry.playerId]] : [])),
      );
      const need = picksNeeded(shown.length);
      const picks = raw.picks.map((id) => writerOf.get(id));
      if (new Set(raw.picks).size !== raw.picks.length || picks.some((w) => w === undefined)) return LOST;
      if (picks.length !== need) return { message: `Pick ${need}, favourite first.` };
      return { answer: { ...(had ?? { kind: "caption" }), picks: picks as string[] } };
    }
    case "rare-pick": {
      if (mine) return HAD_GO;
      const sent = raw.picks;
      if (!Array.isArray(sent) || sent.length !== UNIQUE_COUNT) return LOST;
      // Anything not on the list, or against the letter twist, can only come from a
      // phone that has been tampered with. It counts as the clock running out.
      const picks: (string | null)[] = [];
      uniqueQuestions(seed).forEach((q, i) => {
        const p = sent[i];
        picks.push(typeof p === "string" && pickAllowed(q, p, picks, twistId) ? p : null);
      });
      return { answer: { kind: "unique", picks } };
    }
    case "peer-quiz": {
      const had = mine?.kind === "said" ? mine : undefined;
      if (stage === "one") {
        if (had?.said) return HAD_GO;
        const sent = raw.said;
        if (!Array.isArray(sent) || sent.length === 0) return { message: "Answer at least one question." };
        // Whoever got there first keeps a question. One somebody beat you to is
        // left out rather than throwing away the rest.
        const field = saidOf(others);
        const kept: SaidAnswer[] = [];
        let beaten = 0;
        for (const a of sent as unknown[]) {
          if (!a || typeof a !== "object") return LOST;
          const { questionId, said } = a as Record<string, unknown>;
          if (typeof questionId !== "string" || typeof said !== "string" || !askedQuestion(questionId)) return LOST;
          const why = answerProblem(said);
          if (why) return { message: why };
          if (pickProblem([...field, ...kept], playerId, questionId)) {
            if (field.some((f) => f.questionId === questionId)) beaten += 1;
            else return LOST;
            continue;
          }
          kept.push({ playerId, questionId, said: said.trim() });
        }
        if (kept.length === 0) return { message: "Somebody beat you to those questions. Pick others." };
        return {
          answer: { kind: "said", said: kept.map(({ questionId, said }) => ({ questionId, said })) },
          note: beaten > 0 ? `Somebody beat you to ${beaten === 1 ? "one question" : `${beaten} questions`}, so it went in without ${beaten === 1 ? "it" : "them"}.` : undefined,
        };
      }
      if (had?.guesses) return { message: "You have said who said what." };
      const quiz = peerQuiz(seed, saidOf(args.entries), playerId);
      if (!isStrings(raw.guesses) || raw.guesses.length !== quiz.length) return LOST;
      if (raw.guesses.some((g, i) => !quiz[i].optionIds.includes(g))) return LOST;
      const ms = typeof raw.ms === "number" && Number.isFinite(raw.ms) ? Math.max(0, Math.round(raw.ms)) : 0;
      return { answer: { ...(had ?? { kind: "said" }), guesses: raw.guesses, ms } };
    }
  }
}

/** What this player still has to do, or null when they are done or it is shut. */
export function groupTodo(
  format: GroupFormat,
  instance: ChallengeInstance,
  entries: Entry[],
  me: string,
  now: string,
): "one" | "two" | null {
  const stage = groupStage(instance, now);
  if (stage === "over" || !everybodyIn(instance).includes(me)) return null;
  const mine = entries.find((e) => e.playerId === me)?.answer;
  const seed = instance.seed ?? instance.id;
  switch (format) {
    case "ordering":
    case "group-guess":
    case "rare-pick":
      return mine ? null : "one";
    case "caption":
      if (stage === "one") return mine?.kind === "caption" && mine.text ? null : "one";
      return (mine?.kind === "caption" && mine.picks) || captionsFor(entries, seed, me).length === 0 ? null : "two";
    case "peer-quiz":
      if (stage === "one") return mine?.kind === "said" && mine.said ? null : "one";
      return (mine?.kind === "said" && mine.guesses) || quizFor(entries, seed, me).length === 0 ? null : "two";
  }
}

// ---------------------------------------------------------------------------
// Scoring them all at once
// ---------------------------------------------------------------------------

type Scored = { score: number; secondary?: number | null; partial: boolean };

/**
 * Put the scores on, from everybody's answers. Entries with no answer come back
 * untouched, so this is safe to call on any challenge.
 *
 * Played inside each tribe, each side of the fence is scored on its own answers alone.
 *
 * Only for after the deadline: before it, the scores give the answers away.
 * An answer the bunker struck still counts towards everybody else's score, and
 * its owner still has none, so striking one never moves anybody else.
 */
export function scoreTogether(entries: Entry[], challenge: Pick<Challenge, "format">, instance: ChallengeInstance): Entry[] {
  if (!scoredTogether(challenge.format)) return entries;
  const field = entries.filter((e) => e.instanceId === instance.id);
  const { format } = challenge;
  const sides = new Map<string, (e: Entry) => Scored | null>();
  const score = (e: Entry) => {
    const key = !isFenced(instance) ? "all" : (instance.tribeOf?.[e.playerId] ?? "exile");
    const scorer =
      sides.get(key) ?? scorerFor(format, entriesInside(instance, field, e.playerId), fenceFor(instance, e.playerId));
    sides.set(key, scorer);
    return scorer(e);
  };
  return entries.map((e) => {
    if (e.instanceId !== instance.id || !e.answer || e.status === "struck" || e.status === "missed") return e;
    const got = score(e);
    return got ? { ...e, ...got, normalisedScore: got.score, status: "scored" } : e;
  });
}

/**
 * Every closed group challenge in a pile of entries, scored. For anything that
 * reads a season's entries wholesale, like Exile Island's ladder.
 */
export function scoreClosed(entries: Entry[], instances: ChallengeInstance[], now: string): Entry[] {
  return instances.reduce((all, instance) => {
    const challenge = getChallenge(instance.challengeId);
    if (!challenge || !scoredTogether(challenge.format) || Date.parse(now) <= Date.parse(instance.deadlineAt)) return all;
    return scoreTogether(all, challenge, instance);
  }, entries);
}

function scorerFor(format: GroupFormat, field: Entry[], instance: ChallengeInstance): (e: Entry) => Scored | null {
  const seed = instance.seed ?? instance.id;
  switch (format) {
    case "ordering": {
      const group = groupOrder(answersOf(field, "order").map(({ answer }) => answer.order));
      return (e) => (e.answer?.kind === "order" ? { score: placesOut(e.answer.order, group), partial: false } : null);
    }
    case "group-guess": {
      const mark = crowdMark(answersOf(field, "number").map(({ answer }) => answer.value), instance.twistId);
      return (e) => (e.answer?.kind === "number" ? { score: round1(Math.abs(e.answer.value - mark)), partial: false } : null);
    }
    case "caption": {
      const captions = answersOf(field, "caption");
      const writers = captions.filter(({ answer }) => answer.text).map(({ entry }) => entry.playerId);
      const ballots = Object.fromEntries(captions.map(({ entry, answer }) => [entry.playerId, answer.picks ?? []]));
      const points = captionScores(writers, ballots);
      return (e) => {
        if (e.answer?.kind !== "caption") return null;
        // The proof is your caption and your favourites. One without the other
        // is half a go, and ranks below everybody who did both.
        const others = writers.filter((id) => id !== e.playerId).length;
        const half = !e.answer.text || (others > 0 && !e.answer.picks);
        return { score: points[e.playerId] ?? 0, partial: half };
      };
    }
    case "rare-pick": {
      const answers = answersOf(field, "unique");
      const points = uniqueScores(
        uniqueQuestions(seed),
        Object.fromEntries(answers.map(({ entry, answer }) => [entry.playerId, answer.picks])),
        Object.fromEntries(answers.map(({ entry }) => [entry.playerId, entry.tribeId])),
        instance.twistId,
      );
      return (e) =>
        e.answer?.kind === "unique"
          ? { score: (points[e.playerId] ?? []).reduce((a, b) => a + b, 0), partial: false }
          : null;
    }
    case "peer-quiz": {
      const said = saidOf(field);
      return (e) => {
        if (e.answer?.kind !== "said") return null;
        const quiz = peerQuiz(seed, said, e.playerId);
        const guesses = e.answer.guesses ?? [];
        const right = quiz.filter((q, i) => guesses[i] === q.answerId).length;
        return { score: right, secondary: e.answer.ms ?? null, partial: !e.answer.said || !e.answer.guesses };
      };
    }
  }
}

// ---------------------------------------------------------------------------
// The reveal
// ---------------------------------------------------------------------------

export interface GroupReveal {
  heading: string;
  lines: { who?: string; text: string; mine?: boolean }[];
}

/** What everybody put, read out at once when the deadline has gone. Null when there is nothing to tell. */
export function revealTogether(
  entries: Entry[],
  challenge: Pick<Challenge, "format">,
  instance: ChallengeInstance,
  nameOf: (playerId: string) => string,
  me?: string,
): GroupReveal | null {
  const { format } = challenge;
  if (!scoredTogether(format)) return null;
  const seed = instance.seed ?? instance.id;
  const field = entries.filter((e) => e.instanceId === instance.id && e.answer);
  if (field.length === 0) return null;
  const byName = (a: { who?: string }, b: { who?: string }) => (a.who ?? "").localeCompare(b.who ?? "");

  switch (format) {
    case "ordering":
      return {
        heading: `The group's answer: ${roomQuestion(seed)}`,
        lines: groupOrder(answersOf(field, "order").map(({ answer }) => answer.order)).map((id, i) => ({
          text: `${i + 1}. ${nameOf(id)}`,
          mine: id === me,
        })),
      };
    case "group-guess": {
      const numbers = answersOf(field, "number");
      const mark = crowdMark(numbers.map(({ answer }) => answer.value), instance.twistId);
      return {
        heading: `The number to hit was ${mark}`,
        lines: numbers
          .map(({ entry, answer }) => ({ who: nameOf(entry.playerId), text: String(answer.value), mine: entry.playerId === me }))
          .sort(byName),
      };
    }
    case "caption": {
      const scored = scoreTogether(field, challenge, instance);
      const pointsOf = (id: string) => scored.find((e) => e.playerId === id)?.score ?? 0;
      return {
        heading: "Who wrote what",
        lines: answersOf(field, "caption")
          .filter(({ answer }) => answer.text)
          .sort((a, b) => pointsOf(b.entry.playerId) - pointsOf(a.entry.playerId))
          .map(({ entry, answer }) => {
            const p = pointsOf(entry.playerId);
            return {
              who: `${nameOf(entry.playerId)}, ${p} ${p === 1 ? "point" : "points"}`,
              text: answer.text!,
              mine: entry.playerId === me,
            };
          }),
      };
    }
    case "rare-pick": {
      const answers = answersOf(field, "unique");
      return {
        heading: "Who picked what",
        lines: uniqueQuestions(seed).map((q, i) => {
          const by = new Map<string, string[]>();
          for (const { entry, answer } of answers) {
            const p = answer.picks[i];
            if (p) by.set(p, [...(by.get(p) ?? []), nameOf(entry.playerId)]);
          }
          const text = [...by.entries()]
            .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
            .map(([p, who]) => {
              const said = who.length === 1 ? `${p}: only ${who[0]}` : `${p}: ${who.length}`;
              return q.wrong.includes(p) ? `${said} (wrong, no points)` : said;
            })
            .join(" · ");
          const mineAlone = answers.some(
            ({ entry, answer }) => {
              const p = answer.picks[i];
              return entry.playerId === me && !!p && !q.wrong.includes(p) && by.get(p)?.length === 1;
            },
          );
          return { who: q.asks, text: text || "Nobody answered in time.", mine: mineAlone };
        }),
      };
    }
    case "peer-quiz":
      return {
        heading: "Who said what",
        lines: saidOf(field)
          .map((a) => ({
            who: nameOf(a.playerId),
            text: `${askedQuestion(a.questionId)?.asks ?? ""} “${a.said}”`,
            mine: a.playerId === me,
          }))
          .sort(byName),
      };
  }
}
