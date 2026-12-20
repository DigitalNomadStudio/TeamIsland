/**
 * The challenges nobody can score alone.
 *
 * Who Said What, Best Caption, Secret Allocation, Split the Difference and Read
 * the Room all depend on what everybody else did, so a phone has no number to
 * send. It sends an **answer**, the answer sits on the entry where only the
 * server can read it, and the score is worked out from all of them once the
 * deadline has gone.
 *
 * Worked out each time it is asked for, like the Exile ladder, and never kept:
 * there is no second copy to fall out of step, and nothing has to run at the
 * deadline. `scoreTogether` is the way in. Anything that ranks entries calls it
 * first.
 *
 * **One pot, two ladders.** Exile Island does the same challenge, so its answers
 * count in the average, the group's order and the caption ranking like anybody
 * else's, and each ladder is then ranked on its own. Shots are the exception:
 * they only go to people on your own ladder, because a handful of people who are
 * out could otherwise decide who is safe.
 *
 * Pure and seeded. No clock reads.
 */
import { ladderFor } from "./entries";
import type { Answer, Challenge, ChallengeFormat, ChallengeInstance, Entry } from "./types";

const TOGETHER = {
  "peer-quiz": "about",
  caption: "caption",
  allocation: "shots",
  "group-guess": "number",
  ordering: "order",
} as const satisfies Partial<Record<ChallengeFormat, Answer["kind"]>>;

export type TogetherFormat = keyof typeof TOGETHER;

/** Does this one wait for everybody before anybody has a score? */
export function scoredTogether(format: ChallengeFormat): format is TogetherFormat {
  return format in TOGETHER;
}

type Field = Pick<ChallengeInstance, "kind" | "eligiblePlayerIds" | "exilePlayerIds">;

/** Everybody doing it, on either ladder. */
export function everybodyIn(instance: Field): string[] {
  return [...new Set([...instance.eligiblePlayerIds, ...(instance.exilePlayerIds ?? [])])];
}

// The same small generator `generate.ts` uses, keyed on a string.
function randomFrom(text: string): () => number {
  let a = 2166136261;
  for (let i = 0; i < text.length; i++) a = Math.imul(a ^ text.charCodeAt(i), 16777619);
  a >>>= 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mixed<T>(items: readonly T[], text: string): T[] {
  const rand = randomFrom(text);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

// ---------------------------------------------------------------------------
// Who Said What
// ---------------------------------------------------------------------------

export interface AboutQuestion {
  id: string;
  /** Two things to choose between. Neither is the right one. */
  options: [string, string];
}

/**
 * Easy to answer and nothing anybody would mind being read out. No money, no
 * bodies, no families, no faith, nothing a colleague should not ask.
 */
const ABOUT: AboutQuestion[] = [
  { id: "place", options: ["Beach", "Bush"] },
  { id: "time", options: ["Early morning", "Late night"] },
  { id: "drink", options: ["Tea", "Coffee"] },
  { id: "taste", options: ["Sweet", "Salty"] },
  { id: "plan", options: ["Plan it all", "Wing it"] },
  { id: "call", options: ["Ring somebody", "Send a message"] },
  { id: "pet", options: ["Dogs", "Cats"] },
  { id: "weather", options: ["Too hot", "Too cold"] },
  { id: "seat", options: ["Window", "Aisle"] },
  { id: "film", options: ["Something funny", "Something scary"] },
  { id: "job", options: ["Cook the dinner", "Do the dishes"] },
  { id: "arrive", options: ["Ten minutes early", "Ten minutes late"] },
  { id: "music", options: ["Sing along", "Just listen"] },
  { id: "trip", options: ["Drive there", "Fly there"] },
  { id: "lost", options: ["Ask for directions", "Keep walking"] },
  { id: "secret", options: ["Keep a secret", "Tell one person"] },
];

export const ABOUT_QUESTIONS = 8;

/** The questions everybody answers about themselves. The same ones for the whole season. */
export function aboutQuestions(seed: string): AboutQuestion[] {
  return mixed(ABOUT, `about:${seed}`).slice(0, ABOUT_QUESTIONS);
}

export interface Ask {
  question: AboutQuestion;
  /** Who you are guessing about. */
  playerId: string;
}

/**
 * Who you are asked about, one for each question. Everybody gets the same list,
 * except that nobody is asked about themselves: the next person along stands in.
 */
export function asksFor(seed: string, playerIds: string[], me: string): Ask[] {
  const order = mixed([...playerIds].sort(), `asks:${seed}`);
  if (!order.some((id) => id !== me)) return [];
  return aboutQuestions(seed).map((question, i) => {
    let at = i % order.length;
    while (order[at] === me) at = (at + 1) % order.length;
    return { question, playerId: order[at] };
  });
}

type AnswerOf<K extends Answer["kind"]> = Extract<Answer, { kind: K }>;

const answersOf = <K extends Answer["kind"]>(entries: Entry[], kind: K) =>
  entries.flatMap((e) => (e.answer?.kind === kind ? [{ entry: e, answer: e.answer as AnswerOf<K> }] : []));

// ---------------------------------------------------------------------------
// Best Caption
// ---------------------------------------------------------------------------

/** Drawn in the app, so there is no picture to store or ask anybody about. */
export const CAPTION_SCENES = {
  "crab-torch": "A crab on a moonlit beach, holding a lit torch above its head.",
  "lone-chair": "One empty chair on a tiny island, with a shark going round it.",
  "bird-chips": "A white bird standing over a box of chips, with more birds watching.",
  "snail-race": "Two snails at a finish line, one of them asleep.",
  "goat-raft": "A goat alone on a raft, sailing away from an island.",
  "fish-umbrella": "A fish under an umbrella, in the rain.",
} as const;

export type CaptionScene = keyof typeof CAPTION_SCENES;

export function captionScene(seed: string): CaptionScene {
  return mixed(Object.keys(CAPTION_SCENES) as CaptionScene[], `scene:${seed}`)[0];
}

export const CAPTION_MAX_CHARS = 100;
export const CAPTION_MAX_WORDS = 6;

type Window = Pick<ChallengeInstance, "opensAt" | "deadlineAt">;

/**
 * Captions shut halfway through the window and the ranking runs from there to
 * the deadline, so the result lands at the deadline like every other
 * challenge's. Les's call, 16 December 2026.
 */
export function captionsShutAt(instance: Window): string {
  const [from, to] = [Date.parse(instance.opensAt), Date.parse(instance.deadlineAt)];
  return new Date(from + Math.floor((to - from) / 2)).toISOString();
}

export function captionStage(instance: Window, now: string): "writing" | "ranking" | "over" {
  const at = Date.parse(now);
  if (at > Date.parse(instance.deadlineAt)) return "over";
  return at < Date.parse(captionsShutAt(instance)) ? "writing" : "ranking";
}

const wordsOf = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? [];

/** Why a caption cannot go in, or null. The twist is checked by its id. */
export function captionProblem(text: string, twistId: string | undefined, otherNames: string[]): string | null {
  const words = wordsOf(text);
  if (words.length === 0) return "Write something first.";
  if (text.trim().length > CAPTION_MAX_CHARS) return `Keep it under ${CAPTION_MAX_CHARS} characters.`;
  if (twistId === "A71-t1" && words.length > CAPTION_MAX_WORDS) {
    return `Six words at most. That is ${words.length}.`;
  }
  if (twistId === "A71-t2") {
    const named = otherNames.find((name) => {
      const first = wordsOf(name)[0];
      return first !== undefined && words.some((w) => w === first || w === `${first}'s` || w === `${first}’s`);
    });
    if (named) return `No naming another player, and that names ${named}.`;
  }
  return null;
}

/** How many captions you have to put in order. Three, or all of them when there are fewer. */
export function leastRanked(others: number): number {
  return Math.min(3, others);
}

/** Why a ranking cannot go in, or null. `others` is every caption but your own. */
export function rankingProblem(ranking: string[], others: string[]): string | null {
  if (new Set(ranking).size !== ranking.length || ranking.some((id) => !others.includes(id))) {
    return "That ranking did not come through. Try again.";
  }
  const least = leastRanked(others.length);
  return ranking.length < least ? `Pick at least ${least}, best first.` : null;
}

/** With eight captions to rank, first is worth eight, second seven, and one left off nothing. */
function captionPoints(entries: Entry[]): Map<string, { points: number; firsts: number }> {
  const captions = answersOf(entries, "caption");
  const byId = new Map(captions.map(({ entry, answer }) => [answer.id, entry.playerId]));
  const out = new Map(captions.map(({ entry }) => [entry.playerId, { points: 0, firsts: 0 }]));
  for (const { entry, answer } of captions) {
    (answer.ranking ?? []).forEach((id, place) => {
      const writer = byId.get(id);
      const got = writer === undefined || writer === entry.playerId ? undefined : out.get(writer);
      if (!got) return;
      got.points += captions.length - 1 - place;
      if (place === 0) got.firsts += 1;
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Secret Allocation
// ---------------------------------------------------------------------------

/** Everybody starts with three plates and three shots. Les's call, 16 December 2026. */
export const PLATES = 3;
export const SHOTS = 3;

/** Who you can shoot at: everybody on your own ladder but you. */
export function targetsFor(instance: Field, me: string): string[] {
  const side = ladderFor(instance, me);
  return everybodyIn(instance).filter((id) => id !== me && ladderFor(instance, id) === side);
}

/** The most that can go at one player, and how many have to be spent. */
export function shotRules(twistId: string | undefined, targets: number): { each: number; spend: number } {
  const each = twistId === "A59-t1" ? SHOTS - 1 : SHOTS;
  const spend = twistId === "A59-t2" ? SHOTS - 1 : SHOTS;
  return { each, spend: Math.min(spend, each * targets) };
}

export function shotsProblem(at: string[], targets: string[], twistId: string | undefined): string | null {
  const { each, spend } = shotRules(twistId, targets.length);
  if (at.some((id) => !targets.includes(id))) return "You cannot shoot at them.";
  if (at.length !== spend) return `You have to spend ${spend}.`;
  if (targets.some((id) => at.filter((x) => x === id).length > each)) return `No more than ${each} at one player.`;
  return null;
}

// ---------------------------------------------------------------------------
// Split the Difference
// ---------------------------------------------------------------------------

export const CROWD_MAX = 100;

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
// Read the Room
// ---------------------------------------------------------------------------

/** Every one of these is a nice thing to come top of, and no shame to come last in. */
const ROOM_QUESTIONS = [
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
  return mixed(ROOM_QUESTIONS, `room:${seed}`)[0];
}

/** Six is as many as anybody wants to drag about on a phone. */
export const ROOM_SIZE = 6;

/**
 * The players you put in order, in a starting order of your own so that leaving
 * it alone says nothing. You are only on your list when the twist puts you there.
 */
export function roomList(seed: string, playerIds: string[], me: string, withMe: boolean): string[] {
  const others = mixed([...playerIds].sort(), `list:${seed}`).filter((id) => id !== me);
  const list = withMe ? [me, ...others.slice(0, ROOM_SIZE - 1)] : others.slice(0, ROOM_SIZE);
  return mixed(list, `start:${seed}:${me}`);
}

/**
 * The order the group put everybody in: each player's average place over every
 * list they were on, best first. Lists can be different lengths, so a place is
 * counted as how far down the list it was.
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

/** How many places out, added up over everybody on your list. */
export function placesOut(mine: string[], group: string[]): number {
  const right = group.filter((id) => mine.includes(id));
  return mine.reduce((n, id, i) => n + Math.abs(i - right.indexOf(id)), 0);
}

// ---------------------------------------------------------------------------
// Taking an answer
// ---------------------------------------------------------------------------

export interface AnswerArgs {
  challenge: Pick<Challenge, "format">;
  instance: ChallengeInstance;
  playerId: string;
  /** What the phone sent. Nothing about it is trusted. */
  raw: unknown;
  /** Display names by player, for the twist that bans them. */
  names: Record<string, string>;
  /** When it was taken, by the server's clock. */
  at: string;
  /** A name for the caption that gives away nothing about whose it is. */
  newId: string;
}

const isChoice = (v: unknown): v is 0 | 1 => v === 0 || v === 1;
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

/** Read an answer off a phone: checked against the rules, or refused in plain words. */
export function readAnswer(args: AnswerArgs): { answer: Answer } | { message: string } {
  const { instance, playerId } = args;
  const { format } = args.challenge;
  const lost = { message: "That did not come through. Try again." };
  if (!args.raw || typeof args.raw !== "object" || !scoredTogether(format)) return lost;
  const raw = args.raw as Record<string, unknown>;
  if (raw.kind !== TOGETHER[format]) return lost;
  const seed = instance.seed ?? instance.id;
  const { twistId } = instance;
  const everybody = everybodyIn(instance);

  switch (format) {
    case "peer-quiz": {
      const { mine, guesses } = raw;
      if (!Array.isArray(mine) || mine.length !== ABOUT_QUESTIONS || !mine.every(isChoice)) {
        return { message: "Answer all of the ones about you first." };
      }
      if (!Array.isArray(guesses) || guesses.length !== asksFor(seed, everybody, playerId).length) return lost;
      if (!guesses.every((g): g is 0 | 1 | null => g === null || isChoice(g))) return lost;
      if (twistId === "A09-t2" && guesses.includes(null)) return { message: "Every question needs an answer." };
      const ms = typeof raw.ms === "number" && Number.isFinite(raw.ms) ? Math.max(0, Math.round(raw.ms)) : 0;
      return { answer: { kind: "about", mine, guesses, ms } };
    }
    case "caption": {
      if (typeof raw.text !== "string") return lost;
      if (captionStage(instance, args.at) !== "writing") {
        return { message: "Captions have shut. The ranking is under way." };
      }
      const others = everybody.filter((id) => id !== playerId).flatMap((id) => args.names[id] ?? []);
      const problem = captionProblem(raw.text, twistId, others);
      return problem ? { message: problem } : { answer: { kind: "caption", id: args.newId, text: raw.text.trim() } };
    }
    case "allocation": {
      if (!isStrings(raw.at)) return lost;
      const problem = shotsProblem(raw.at, targetsFor(instance, playerId), twistId);
      return problem ? { message: problem } : { answer: { kind: "shots", at: raw.at } };
    }
    case "group-guess": {
      if (typeof raw.value !== "number") return lost;
      const problem = numberProblem(raw.value, twistId);
      return problem ? { message: problem } : { answer: { kind: "number", value: raw.value } };
    }
    case "ordering": {
      const { order } = raw;
      if (!isStrings(order)) return lost;
      const list = roomList(seed, everybody, playerId, twistId === "A87-t1");
      const same = order.length === list.length && new Set(order).size === list.length;
      if (!same || !order.every((id) => list.includes(id))) return lost;
      return { answer: { kind: "order", order } };
    }
  }
}

// ---------------------------------------------------------------------------
// Scoring them all at once
// ---------------------------------------------------------------------------

/**
 * Put the scores on, from everybody's answers. Entries that carry no answer come
 * back untouched, so this is safe to call on any challenge.
 *
 * An answer the bunker struck still counts towards everybody else's score, and
 * its owner still has none. Taking it out would move the mark after the results
 * had been read.
 *
 * Only for after the deadline: before it, the scores give the answers away.
 */
export function scoreTogether(
  entries: Entry[],
  challenge: Pick<Challenge, "format">,
  instance: ChallengeInstance,
): Entry[] {
  if (!scoredTogether(challenge.format)) return entries;
  const score = scorerFor(challenge.format, entries.filter((e) => e.instanceId === instance.id), instance);
  return entries.map((e) => {
    if (e.instanceId !== instance.id || !e.answer || e.status === "struck" || e.status === "missed") return e;
    const got = score(e);
    return got ? { ...e, partial: false, ...got, status: "scored" } : e;
  });
}

type Scored = { score: number; secondary?: number; partial?: boolean };

function scorerFor(format: TogetherFormat, field: Entry[], instance: ChallengeInstance): (e: Entry) => Scored | null {
  const seed = instance.seed ?? instance.id;
  switch (format) {
    case "peer-quiz": {
      const said = new Map(answersOf(field, "about").map(({ entry, answer }) => [entry.playerId, answer.mine]));
      return (e) => {
        if (e.answer?.kind !== "about") return null;
        const { guesses, ms } = e.answer;
        // One ask for each question, in the same order as the answers. Somebody
        // who never answered about themselves cannot be guessed right.
        const right = asksFor(seed, everybodyIn(instance), e.playerId).filter((ask, i) => {
          const truth = said.get(ask.playerId)?.[i];
          return truth !== undefined && guesses[i] === truth;
        });
        return { score: right.length, secondary: ms };
      };
    }
    case "caption": {
      const points = captionPoints(field);
      return (e) => {
        const got = points.get(e.playerId);
        if (e.answer?.kind !== "caption" || !got) return null;
        // The proof is your caption and your ranking of the others. One without
        // the other is half a go, and ranks below everybody who did both.
        return { score: got.points, secondary: got.firsts, partial: points.size > 1 && !e.answer.ranking };
      };
    }
    case "allocation": {
      const hits = new Map<string, number>();
      for (const { answer } of answersOf(field, "shots")) {
        for (const id of answer.at) hits.set(id, (hits.get(id) ?? 0) + 1);
      }
      return (e) =>
        e.answer?.kind === "shots" ? { score: Math.max(0, PLATES - (hits.get(e.playerId) ?? 0)) } : null;
    }
    case "group-guess": {
      const mark = crowdMark(answersOf(field, "number").map(({ answer }) => answer.value), instance.twistId);
      return (e) => (e.answer?.kind === "number" ? { score: round1(Math.abs(e.answer.value - mark)) } : null);
    }
    case "ordering": {
      const group = groupOrder(answersOf(field, "order").map(({ answer }) => answer.order));
      return (e) => (e.answer?.kind === "order" ? { score: placesOut(e.answer.order, group) } : null);
    }
  }
}

// ---------------------------------------------------------------------------
// The reveal
// ---------------------------------------------------------------------------

export interface Reveal {
  heading: string;
  lines: { who?: string; text: string }[];
}

const SHOT_WORDS = ["no", "one", "two", "three"];

/** What everybody put, read out at once when the deadline has gone. Null when there is nothing to tell. */
export function revealTogether(
  entries: Entry[],
  challenge: Pick<Challenge, "format">,
  instance: ChallengeInstance,
  nameOf: (playerId: string) => string,
): Reveal | null {
  const { format } = challenge;
  if (!scoredTogether(format)) return null;
  const seed = instance.seed ?? instance.id;
  const field = entries.filter((e) => e.instanceId === instance.id && e.answer);
  if (field.length === 0) return null;
  const byName = (a: { who: string }, b: { who: string }) => a.who.localeCompare(b.who);

  switch (format) {
    case "peer-quiz": {
      const questions = aboutQuestions(seed);
      return {
        heading: "What they said",
        lines: answersOf(field, "about")
          .map(({ entry, answer }) => ({
            who: nameOf(entry.playerId),
            text: questions.map((q, i) => q.options[answer.mine[i]]).join(", "),
          }))
          .sort(byName),
      };
    }
    case "caption": {
      const points = captionPoints(field);
      const pointsOf = (e: Entry) => points.get(e.playerId)?.points ?? 0;
      return {
        heading: "Who wrote what",
        lines: answersOf(field, "caption")
          .sort((a, b) => pointsOf(b.entry) - pointsOf(a.entry))
          .map(({ entry, answer }) => ({ who: nameOf(entry.playerId), text: answer.text })),
      };
    }
    case "allocation":
      return {
        heading: "Who shot at whom",
        lines: answersOf(field, "shots")
          .map(({ entry, answer }) => ({
            who: nameOf(entry.playerId),
            text:
              [...new Set(answer.at)]
                .map((id) => `${SHOT_WORDS[answer.at.filter((x) => x === id).length]} at ${nameOf(id)}`)
                .join(", ") || "nobody to shoot at",
          }))
          .sort(byName),
      };
    case "group-guess": {
      const numbers = answersOf(field, "number");
      const mark = crowdMark(numbers.map(({ answer }) => answer.value), instance.twistId);
      return {
        heading: `The number to hit was ${mark}`,
        lines: numbers
          .map(({ entry, answer }) => ({ who: nameOf(entry.playerId), text: String(answer.value) }))
          .sort(byName),
      };
    }
    case "ordering":
      return {
        heading: roomQuestion(seed),
        lines: groupOrder(answersOf(field, "order").map(({ answer }) => answer.order)).map((id, i) => ({
          text: `${i + 1}. ${nameOf(id)}`,
        })),
      };
  }
}
