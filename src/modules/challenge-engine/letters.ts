/**
 * Letter Hunt. A tribe cracks a hidden phrase from a clue, then each player photographs one
 * of its letters on a street sign, and the photos spell it out.
 *
 * Settled with Les, 26 December 2026, and written up in docs/test-season-notes.md. Each tribe
 * has a phrase of its own with a letter for each player, so nobody can leak it to the other
 * side and tribes of different sizes are marked fairly.
 *
 * Pure: no clock, no photos, nothing about where anybody is.
 */
import { mulberry32, seedFrom, shuffle } from "./generate";

export interface Phrase {
  text: string;
  clue: string;
}

/** A pair, one for each tribe: the same number of letters, and about as hard as each other. */
export type PhrasePair = readonly [Phrase, Phrase];

/** Hard to find on a street sign, so no phrase has one. */
export const SCARCE_LETTERS = "JQXZ";

const pair = (a: string, aClue: string, b: string, bClue: string): PhrasePair => [
  { text: a, clue: aClue },
  { text: b, clue: bClue },
];

export const PHRASE_PAIRS: readonly PhrasePair[] = [
  pair("CORAL", "Pretty to look at, painful to stand on", "STORM", "It ruins a good night under the stars"),
  pair("BEACH", "Where everybody lands", "OCEAN", "It's all around you"),
  pair("SUNSET", "Free show, every night", "LAGOON", "Calm water, close to shore"),
  pair("ANCHOR", "Drop it and you stay put", "PADDLE", "You're stuck up the creek without one"),
  pair("LOW TIDE", "The best time to look for shells", "HOT SAND", "Why everybody runs to the water"),
  pair("SEA LEGS", "You find them after a day or two on a boat", "OLD ROPE", "Easy money comes from this"),
  pair("PALM TREE", "Shade, if you're lucky", "TALL SHIP", "Lots of sails and no engine"),
  pair("COLD FEET", "You get them just before something big", "HIGH TIDE", "It takes your towel if you're not careful"),
  pair("LOST AT SEA", "No land in sight", "SHARK BAIT", "Whoever swims out the furthest"),
  pair("SANDY FEET", "Wipe them before you come inside", "TREE HOUSE", "Home, up a ladder"),
  pair("SINK OR SWIM", "No middle ground", "BURIED GOLD", "X marks the spot"),
  pair("TELL NO LIES", "Good advice nobody here will follow", "ALL HANDS UP", "Everybody votes yes"),
  pair("MAKE A SPLASH", "What a big entrance does", "LAND IN SIGHT", "Good news from the top of the mast"),
  pair("WATCH THE TIDE", "Keep an eye on the water", "MIND THE CRABS", "A warning for your toes"),
];

/** Fewer than this and it's over before it starts. A tiny tribe shares the spare letters. */
export const FEWEST_LETTERS = 5;
/** A tribe bigger than this has a few people helping instead of hunting. */
export const MOST_LETTERS = 12;

/** The letters of a phrase in order, without the gaps between words. */
export const lettersOf = (text: string): string[] => [...text.toUpperCase()].filter((c) => /[A-Z]/.test(c));

/** How many letters a tribe of this many has to find. */
export const lettersFor = (players: number): number => Math.min(MOST_LETTERS, Math.max(FEWEST_LETTERS, players));

/**
 * A phrase for each tribe. Two tribes the same size get the two halves of one pair. Two of
 * different sizes get the same half of their own pairs.
 */
export function phrasesFor(seed: string, players: readonly [number, number]): [Phrase, Phrase] {
  const [a, b] = players.map((n) => {
    const right = PHRASE_PAIRS.filter(([p]) => lettersOf(p.text).length === lettersFor(n));
    return shuffle(right, mulberry32(seedFrom(`${seed}:phrase:${lettersFor(n)}`)))[0];
  });
  const flip = mulberry32(seedFrom(`${seed}:sides`))() < 0.5 ? 1 : 0;
  return [a[flip], b[a === b ? 1 - flip : flip]];
}

/** Capitals, gaps and full stops don't matter. */
export const phraseCracked = (phrase: Phrase, typed: string): boolean =>
  lettersOf(typed).join("") === lettersOf(phrase.text).join("");

/** A wrong guess shuts the whole tribe out of guessing for this long. */
export const GUESS_LOCK_MS = 5 * 60_000;

/** When a tribe is stuck: the first free letter, and then another every hour. */
export const FIRST_LETTER_MS = 2 * 3_600_000;
export const NEXT_LETTER_MS = 3_600_000;

/** How many free letters a tribe has been given, this long after it opened. */
export const freeLetters = (elapsedMs: number): number =>
  elapsedMs < FIRST_LETTER_MS ? 0 : 1 + Math.floor((elapsedMs - FIRST_LETTER_MS) / NEXT_LETTER_MS);

/** Which spots show, for that many free letters. The same ones for the whole tribe. */
export function shownSpots(phrase: Phrase, free: number, seed: string): number[] {
  const spots = lettersOf(phrase.text).map((_, i) => i);
  return shuffle(spots, mulberry32(seedFrom(`${seed}:free`))).slice(0, free);
}

/**
 * How a letter came in. "own" is whoever it belonged to. "helped" is somebody finding it for
 * a teammate who didn't. A spare letter nobody owned counts as "own", because nobody let anybody down.
 */
export type LetterFound = "own" | "helped" | "missing";

export const LETTER_POINTS: Record<LetterFound, number> = { own: 10, helped: 5, missing: -5 };

/**
 * Marks for the tribe that hands in first. Small enough that being first with a letter somebody else had to find
 * never beats finding every one yourselves, whatever the size of the tribe.
 */
export const FIRST_IN_MARKS = 3;

/** A tribe's mark out of 100. The same work gets the same mark in a tribe of any size. */
export function letterMark(letters: readonly LetterFound[], first: boolean): number {
  if (letters.length === 0) return 0;
  const points = letters.reduce((sum, l) => sum + LETTER_POINTS[l], 0);
  const mark = Math.round((points / (letters.length * LETTER_POINTS.own)) * 100);
  return Math.min(100, Math.max(0, mark) + (first ? FIRST_IN_MARKS : 0));
}

/** Who won. Level marks go to whoever handed in first. */
export function letterWinner(us: { mark: number; first: boolean }, them: { mark: number }): "us" | "them" {
  if (us.mark !== them.mark) return us.mark > them.mark ? "us" : "them";
  return us.first ? "us" : "them";
}
