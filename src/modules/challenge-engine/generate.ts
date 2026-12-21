/**
 * The content a play surface needs, generated from the instance's seed.
 *
 * This is here and not in the components because screens stay thin: a sequence
 * a player has to tap back is a rule about the challenge, it has to be the same
 * for everybody in the season, and it has to be replayable afterwards when
 * somebody disputes it. None of that survives being worked out in a render.
 *
 * Pure and seeded throughout. No clock reads.
 */

/** Small, fast, seedable. The same one the tribe split uses. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFrom(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The six island symbols a sequence is built from. */
export const ISLAND_SYMBOLS = ["torch", "shell", "leaf", "stone", "rope", "drum"] as const;

export type IslandSymbol = (typeof ISLAND_SYMBOLS)[number];

/**
 * Lights in Order. Round 1 is three symbols and each round adds one, which is
 * why the whole run is generated at once: the sequence a player sees in round
 * four has to start with the one they saw in round three.
 */
export function lightSequence(seed: string, rounds = 8): IslandSymbol[][] {
  const rand = mulberry32(seedFrom(`lights:${seed}`));
  const run: IslandSymbol[] = [];
  const out: IslandSymbol[][] = [];
  for (let round = 0; round < rounds; round++) {
    const add = round === 0 ? 3 : 1;
    for (let i = 0; i < add; i++) {
      run.push(ISLAND_SYMBOLS[Math.floor(rand() * ISLAND_SYMBOLS.length)]);
    }
    out.push([...run]);
  }
  return out;
}

export interface LoreQuestion {
  statement: string;
  answer: boolean;
}

/**
 * True or Not, on the island's own rules.
 *
 * Deliberately about how the game works, so a player who keeps getting these
 * right is a player who has read the rules — and so the challenge teaches them
 * to everybody else on the way past.
 */
const LORE: LoreQuestion[] = [
  { statement: "A torch that goes out can come back, if it goes to Exile Island first.", answer: true },
  { statement: "The organiser can change a vote once it has been cast.", answer: false },
  { statement: "Winning a challenge means you cannot be voted out that night.", answer: true },
  { statement: "You can take a photo from your gallery and send it in as an entry.", answer: false },
  { statement: "Everybody in the season gets the same twist on a challenge.", answer: true },
  { statement: "Two players can raise a bunker request between them.", answer: false },
  { statement: "The host decides who goes out.", answer: false },
  { statement: "An entry taken before the deadline still counts if it uploads late.", answer: true },
  { statement: "The panel that rules on a dispute is made up of players who are out.", answer: true },
  { statement: "A tie in the bunker strikes the entry.", answer: false },
  { statement: "Before the merge, both sides go to council.", answer: true },
  { statement: "A player who never submits can still win immunity.", answer: false },
  { statement: "The last three standing face the jury.", answer: true },
  { statement: "An evacuated player keeps their jury seat.", answer: false },
];

/** Shuffled per instance, so two seasons do not get the same run. */
export function loreRun(seed: string, length = 12): LoreQuestion[] {
  const rand = mulberry32(seedFrom(`lore:${seed}`));
  return shuffle(LORE, rand).slice(0, Math.min(length, LORE.length));
}

/**
 * Closest Without Going Over. The host's hidden number, which in a real season
 * is a count from the season itself — entries submitted last period, words in
 * the island's story — and here is drawn from the seed.
 */
export function hiddenNumber(seed: string, max = 100): number {
  const rand = mulberry32(seedFrom(`hidden:${seed}`));
  return 1 + Math.floor(rand() * max);
}

/**
 * How far off a guess was, for `closest`. Going over is out of it entirely,
 * which is the whole tension of the challenge, so that returns null rather
 * than a very large number.
 */
export function distanceFrom(target: number, guess: number): number | null {
  if (guess > target) return null;
  return target - guess;
}

/** Chase the Crab: how near the middle of a crab the finger has to get, in per cent of the box. */
export const CRAB_REACH = 13;

/** Where the crabs come up, in per cent of the box. Never close to the last one, so none of them is a gift. */
export function crabSpots(seed: string, count = 300): { x: number; y: number }[] {
  const rand = mulberry32(seedFrom(`crabs:${seed}`));
  const spots: { x: number; y: number }[] = [];
  let last = { x: 50, y: 50 };
  while (spots.length < count) {
    const next = { x: Math.round(16 + rand() * 68), y: Math.round(16 + rand() * 68) };
    if (Math.hypot(next.x - last.x, next.y - last.y) < (spots.length === 0 ? 28 : 38)) continue;
    spots.push(next);
    last = next;
  }
  return spots;
}

/**
 * How long a crab stays up, from how far into the go it came up. It starts easy and
 * runs out somewhere past forty seconds, when no finger can get there in time. It goes
 * by the clock and not by the count, so being quick never brings the hard ones sooner.
 */
export function crabMs(elapsedMs: number): number {
  return Math.max(250, Math.round(2_200 * Math.exp(-Math.max(0, elapsedMs) / 32_000)));
}

/** How long the pretend players lasted, for a timed challenge that hasn't said. */
export function holdRivals(
  seed: string,
  playerNames: string[],
): { name: string; lastsMs: number }[] {
  const rand = mulberry32(seedFrom(`hold:${seed}`));
  return playerNames.map((name) => ({
    name,
    // Between twenty seconds and four minutes: long enough to watch, short
    // enough that a demo does not outlast the person looking at it.
    lastsMs: Math.round(20_000 + rand() * 220_000),
  }));
}

/** Ten things to find two of. */
const PAIR_SYMBOLS = [...ISLAND_SYMBOLS, "fish", "moon", "crab", "palm"] as const;

export type PairSymbol = (typeof PAIR_SYMBOLS)[number];

/** Pairs in the Sand. Sixteen tiles, or twenty when the twist makes the board bigger. */
export function pairsBoard(seed: string, bigger = false): PairSymbol[] {
  const rand = mulberry32(seedFrom(`pairs:${seed}`));
  const pick = shuffle([...PAIR_SYMBOLS], rand).slice(0, bigger ? 10 : 8);
  return shuffle([...pick, ...pick], rand);
}

/** What a pair that does not match costs. More, when the twist is that every flip counts. */
export const PAIRS_MISS_MS = { usual: 2_000, dear: 4_000 };

export function pairsScore(elapsedMs: number, misses: number, missMs: number): number {
  return elapsedMs + misses * missMs;
}

/** The colours the photo hunt can deal. */
export const HUNT_COLOURS = [
  { name: "red", swatch: "#e5322d" },
  { name: "blue", swatch: "#2f6fe0" },
  { name: "green", swatch: "#2f9e4f" },
  { name: "yellow", swatch: "#ffd21f" },
  { name: "orange", swatch: "#ff7a1a" },
  { name: "pink", swatch: "#f27ab5" },
] as const;

export type HuntColour = (typeof HUNT_COLOURS)[number];

/**
 * What each clue goes with. The clue is the twist, so it is keyed by twist id.
 *
 * `colours` leaves out the pairs nobody could find: there is hardly any blue food. The
 * examples are all white or brown, which are never dealt, so an example can't hand
 * anybody the answer.
 */
const CLUES: Record<string, { colours: HuntColour["name"][]; example: string }> = {
  "A37-t1": { colours: ["red", "blue", "green", "yellow", "pink"], example: "Say it was white. A white shirt would do." },
  "A37-t2": { colours: ["red", "green", "yellow", "orange"], example: "Say it was brown. A slice of toast would do." },
  "A37-t3": { colours: ["red", "blue", "green", "yellow"], example: "Say it was white. A white mug would do." },
  "A37-t4": { colours: ["red", "blue", "green", "yellow", "orange"], example: "Say it was white. An envelope would do." },
  "A37-t5": { colours: ["red", "blue", "green", "yellow", "orange", "pink"], example: "Say it was white. A button would do." },
};

export function huntExample(twistId?: string): string {
  return CLUES[twistId ?? ""]?.example ?? "Say it was white. A white mug would do.";
}

/** Ten minutes from the moment the colour is shown to the moment the photo is taken. */
export const HUNT_MS = 10 * 60_000;

/**
 * The colour everybody is dealt in Ten Minutes, One Colour. It is never in the name or the
 * brief, because a player who knew it would have the thing in hand before the clock started.
 */
export function huntColour(seed: string, twistId?: string): HuntColour {
  const rand = mulberry32(seedFrom(`colour:${seed}`));
  const fits = CLUES[twistId ?? ""]?.colours;
  const colours = HUNT_COLOURS.filter((c) => !fits || fits.includes(c.name));
  return colours[Math.floor(rand() * colours.length)];
}

/** One round of Stop on the Mark. Positions are out of a hundred, left to right. */
export interface Mark {
  at: number;
  /** Half the width of the mark. */
  half: number;
  /** How long the bar takes to cross once. */
  sweepMs: number;
}

/** Ten rounds, and the mark narrows every time. */
export function markRun(seed: string, narrow = false, rounds = 10): Mark[] {
  const rand = mulberry32(seedFrom(`marks:${seed}`));
  const [widest, tightest] = narrow ? [7, 2] : [11, 3];
  return Array.from({ length: rounds }, (_, i) => {
    const along = rounds === 1 ? 0 : i / (rounds - 1);
    return {
      at: Math.round(20 + rand() * 60),
      half: widest - (widest - tightest) * along,
      sweepMs: Math.round(1_500 - 600 * along),
    };
  });
}

/** Where the bar is: across and back, at the same speed, until it is stopped. */
export function barAt(elapsedMs: number, sweepMs: number, reversed = false): number {
  const along = (Math.max(0, elapsedMs) / sweepMs) % 2;
  const at = (along <= 1 ? along : 2 - along) * 100;
  return reversed ? 100 - at : at;
}

/** Nothing off the mark, five for the edge of it, ten for the middle. */
export function markPoints(at: number, mark: Mark): number {
  const off = Math.abs(at - mark.at);
  return off > mark.half ? 0 : 5 + Math.round(5 * (1 - off / mark.half));
}

/** What a false start costs in Beat the Light, where the slowest round is the score. */
export const FALSE_START_MS = 2_000;

/** How long the light makes everybody wait, round by round. The same for all of them. */
export function lightWaits(seed: string, longer = false, rounds = 5): number[] {
  const rand = mulberry32(seedFrom(`waits:${seed}`));
  const [least, spread] = longer ? [3_000, 5_000] : [1_200, 2_800];
  return Array.from({ length: rounds }, () => Math.round(least + rand() * spread));
}

/** What people might hide. Nobody in them, and nothing that gives a season away. */
const CODE_LINES = [
  "The boat leaves before the sun comes up",
  "Somebody has moved the map from the cave",
  "Trust nobody who smiles at council",
  "The idol is buried under the third palm",
  "Two of us swapped sides in the night",
  "Keep your torch dry and your friends close",
  "The rope will hold if you tie it twice",
  "There are footprints leading back to camp",
  "Whoever hid the food is sleeping well",
  "Count the votes again and tell no one",
];

export interface CodedLine {
  plain: string;
  coded: string;
  /** How many places along the alphabet every letter has moved. */
  shift: number;
}

/** Break the Code. One sentence, every letter moved along by the same amount. */
export function codedLine(seed: string): CodedLine {
  const rand = mulberry32(seedFrom(`code:${seed}`));
  const plain = CODE_LINES[Math.floor(rand() * CODE_LINES.length)];
  const shift = 3 + Math.floor(rand() * 20);
  const coded = plain
    .toUpperCase()
    .replace(/[A-Z]/g, (c) => String.fromCharCode(65 + ((c.charCodeAt(0) - 65 + shift) % 26)));
  return { plain, coded, shift };
}

/** Right is right, whatever the capitals, spaces and full stops are doing. */
export function codeBroken(line: CodedLine, typed: string): boolean {
  const letters = (text: string) => text.toLowerCase().replace(/[^a-z]/g, "");
  return letters(typed) === letters(line.plain);
}

export interface CodeHint {
  say: string;
  /** The code letters this one gives away, everywhere they turn up. */
  letters: string[];
  /** This one hands over the way the whole code works. */
  key?: boolean;
}

/**
 * The hints for Break the Code, in the order they are given. Les's design, 17 December
 * 2026: two letters, then a word, then how the code works, then a word at a time until it
 * is all there. The same for everybody, and asking for enough of them always gets there.
 */
export function codeHints(line: CodedLine): CodeHint[] {
  const words = line.coded.split(" ");
  const plain = line.plain.toUpperCase().split(" ");
  const real = new Map(words.flatMap((word, w) => [...word].map((letter, i) => [letter, plain[w][i]] as const)));
  const times = (letter: string) => line.coded.split(letter).length;
  const common = [...real.keys()].sort((a, b) => times(b) - times(a) || a.localeCompare(b));
  const known = new Set(common.slice(0, 2));

  const back = line.shift <= 13;
  const places = back ? line.shift : 26 - line.shift;
  const rule: CodeHint = {
    say: `Every letter has moved the same way. Count ${places} ${back ? "back" : "forward"} to get the real one.`,
    letters: [],
    key: true,
  };

  const byWord: CodeHint[] = [];
  for (const [word, w] of words.map((word, w) => [word, w] as const).sort((a, b) => a[0].length - b[0].length || a[1] - b[1])) {
    if ([...word].every((letter) => known.has(letter))) continue;
    for (const letter of word) known.add(letter);
    byWord.push({ say: `${word} is ${plain[w]}.`, letters: [...new Set(word)] });
  }

  return [
    ...common.slice(0, 2).map((letter) => ({ say: `Every ${letter} is really ${real.get(letter)}.`, letters: [letter] })),
    ...byWord.slice(0, 1),
    rule,
    ...byWord.slice(1),
  ];
}

/**
 * Steady Hands: how far the marker has wandered by itself, in degrees of tilt. It starts
 * still and wanders further for the first twenty seconds, then no further. After that it
 * is the ring that makes it harder.
 *
 * The numbers were set by playing it on a phone, 17 December 2026. Twice this pull was
 * next to impossible: somebody steady lasted about as long as a phone left on a table,
 * which is 20 seconds here. They should get to about 40, and a very steady hand past a minute.
 */
export function steadyDrift(seed: string, elapsedMs: number): { x: number; y: number } {
  const rand = mulberry32(seedFrom(`drift:${seed}`));
  const [a, b, c, d] = [rand(), rand(), rand(), rand()].map((r) => r * Math.PI * 2);
  const t = Math.max(0, elapsedMs) / 1000;
  const reach = Math.min(15, Math.max(0, t - 2) * 0.8);
  const turn = t * (0.35 + t / 240);
  return {
    x: reach * (0.7 * Math.sin(turn + a) + 0.3 * Math.sin(turn * 1.7 + b)),
    y: reach * (0.7 * Math.sin(turn * 0.8 + c) + 0.3 * Math.sin(turn * 1.9 + d)),
  };
}

/** How far from level the marker may get, in degrees. The ring closes in over a hundred seconds. */
export function steadyRing(elapsedMs: number): number {
  return 16 - 10 * Math.min(1, Math.max(0, elapsedMs) / 100_000);
}

/** Whole numbers for the pretend players in a demo, between two ends. */
export function pretendScores(seed: string, names: string[], low: number, high: number): Record<string, number> {
  const rand = mulberry32(seedFrom(`pretend:${seed}`));
  return Object.fromEntries(names.map((name) => [name, low + Math.floor(rand() * (high - low + 1))]));
}

/** The same shuffle for everybody in the season, for anything shown in a mixed-up order. */
export function seededOrder<T>(items: T[], seed: string): T[] {
  return shuffle(items, mulberry32(seedFrom(`order:${seed}`)));
}
