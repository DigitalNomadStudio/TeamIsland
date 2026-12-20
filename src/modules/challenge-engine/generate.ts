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
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFrom(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function shuffle<T>(items: T[], rand: () => number): T[] {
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

/**
 * Who else is still holding, for the live counter on Hold the Rope.
 *
 * Watching the counter is the entertainment, so it has to be there from the
 * first second rather than appearing when the first person drops. In a real
 * season these are live reads; seeded here so the screen can be built and
 * tested before there is a season behind it.
 */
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

// ---------------------------------------------------------------------------
// Odd One Out
// ---------------------------------------------------------------------------

/** Shapes with no symmetry to hide behind: turn one and it looks turned. */
const ODD_SHAPES = ["arrow", "flag", "fish", "boot"] as const;

export type OddShape = (typeof ODD_SHAPES)[number];

export interface OddRound {
  shape: OddShape;
  columns: number;
  count: number;
  /** Which one is different, counting from nought. */
  odd: number;
  /** Which way the rest of them point, in degrees. */
  turn: number;
  /** How the odd one points. */
  oddTurn: number;
  /** How big the odd one is beside the rest. */
  oddScale: number;
}

/**
 * Every round, hardest last. The grid grows and the difference shrinks, and it is
 * always a turn or a size and never a colour, so nobody is out because of how
 * they see colour.
 */
export function oddRounds(seed: string, rounds = 15): OddRound[] {
  const rand = mulberry32(seedFrom(`odd:${seed}`));
  return Array.from({ length: rounds }, (_, i) => {
    const along = rounds === 1 ? 0 : i / (rounds - 1);
    const columns = Math.min(7, 3 + Math.floor(i / 3));
    const count = columns * columns;
    const turn = Math.floor(rand() * 8) * 45;
    const turned = rand() < 0.6;
    // Falls away quickly and then slowly, so the middle rounds already bite.
    const ease = (1 - along) ** 2;
    const by = Math.round(7 + 83 * ease) * (rand() < 0.5 ? -1 : 1);
    return {
      shape: ODD_SHAPES[Math.floor(rand() * ODD_SHAPES.length)],
      columns,
      count,
      odd: Math.floor(rand() * count),
      turn,
      oddTurn: turned ? turn + by : turn,
      oddScale: turned ? 1 : Math.round((0.9 - 0.4 * ease) * 100) / 100,
    };
  });
}

/** What separates two players out in the same round: how quickly they got the last one right. */
export function oddSpeed(lastRoundMs: number): number {
  return Math.max(0, 60_000 - Math.round(lastRoundMs));
}

// ---------------------------------------------------------------------------
// Break the Code
// ---------------------------------------------------------------------------

/** The key words. No letter twice in any of them, so the alphabet is easy to build. */
const CIPHER_KEYS = ["TORCH", "BEACH", "ISLAND", "DRUM", "ROPE", "CRAB", "PALMS", "TIDE", "NIGHT", "FLAME"];

const CIPHER_LINES = [
  "somebody at this fire is lying to you",
  "keep your friends close and your torch closer",
  "the quiet ones always last the longest",
  "nobody votes the way they said they would",
  "count the names before you trust the numbers",
  "the best plan is the one nobody else has heard",
  "a promise made on sand washes out by morning",
  "watch who walks to the water alone",
  "the loudest voice is rarely the one in charge",
  "every secret here has at least two owners",
  "sleep with one eye open and both shoes on",
  "you only need one more vote than they have",
];

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** The key word first, then every letter it did not use, in order. */
export function keyedAlphabet(key: string): string {
  return [...new Set(key.toUpperCase() + ALPHABET)].join("");
}

export interface CipherPuzzle {
  /** What the player sees: the sentence swapped, with the key word left plain in it. */
  line: string;
  key: string;
  /** The sentence itself. Never on the screen before it is solved. */
  answer: string;
}

/**
 * One sentence and one substitution. The key is in the line somewhere: it is the
 * only real word there, and it is how the swapped alphabet starts.
 */
export function cipherPuzzle(seed: string): CipherPuzzle {
  const rand = mulberry32(seedFrom(`cipher:${seed}`));
  const key = CIPHER_KEYS[Math.floor(rand() * CIPHER_KEYS.length)];
  const answer = CIPHER_LINES[Math.floor(rand() * CIPHER_LINES.length)].toUpperCase();
  const swapped = keyedAlphabet(key);
  const words = [...answer]
    .map((ch) => (ch === " " ? ch : swapped[ALPHABET.indexOf(ch)]))
    .join("")
    .split(" ");
  words.splice(1 + Math.floor(rand() * (words.length - 1)), 0, key);
  return { line: words.join(" "), key, answer };
}

/**
 * Right is right, however it was typed. Whatever sits where the key word was does
 * not matter: it can be the word itself, left out, or half turned into nonsense.
 */
export function cipherSolved(guess: string, puzzle: CipherPuzzle): boolean {
  const letters = (s: string) => s.toUpperCase().replace(/[^A-Z]/g, "");
  const right = letters(puzzle.answer);
  if (letters(guess) === right) return true;
  const key = puzzle.line.split(" ").indexOf(puzzle.key);
  const rest = guess.trim().split(/\s+/).filter((_, i) => i !== key);
  return letters(rest.join("")) === right;
}

/** What a wrong guess adds to the clock in Break the Code. */
export const CIPHER_WRONG_MS = 30_000;

export function cipherScore(elapsedMs: number, wrong: number): number {
  return elapsedMs + wrong * CIPHER_WRONG_MS;
}

// ---------------------------------------------------------------------------
// The Long Word
// ---------------------------------------------------------------------------

/** One of these is in every grid, so there is always something long to find. */
export const PLANTED_WORDS = [
  "adventurous", "alternative", "blacksmiths", "breathtaking", "celebration", "comfortable",
  "competition", "confidential", "conversation", "destination", "disappointed", "environment",
  "expeditions", "handwriting", "hospitality", "imagination", "independent", "information",
  "investigate", "nightingales", "observation", "outstanding", "permanently", "personality",
  "possibility", "precautions", "preparation", "relationship", "responsible", "shipwrecked",
  "storyteller", "temperature", "thunderstorm", "traditional", "transported", "unfortunate",
  "wilderness", "windsurfing",
];

/** Roughly how often each letter turns up, with nothing that cannot be used. */
const FILLER = "EEEEAAAIIOOUTTTNNNRRRSSSLLDDGGMPCHBFWY";

/** Sixteen letters, four by four. */
export function letterGrid(seed: string): string[] {
  const rand = mulberry32(seedFrom(`letters:${seed}`));
  const planted = PLANTED_WORDS[Math.floor(rand() * PLANTED_WORDS.length)].toUpperCase();
  const fill = Array.from({ length: 16 - planted.length }, () => FILLER[Math.floor(rand() * FILLER.length)]);
  return shuffle([...planted, ...fill], rand);
}

/** The shortest word that counts. Longer, when that is the twist. */
export const WORD_LEAST = { usual: 3, twist: 5 };

/** Each letter on the grid is there to be used once. */
export function fitsGrid(word: string, grid: string[]): boolean {
  const left = [...grid];
  for (const ch of word.toUpperCase()) {
    const at = left.indexOf(ch);
    if (at < 0) return false;
    left.splice(at, 1);
  }
  return true;
}

/** Why a word does not count, in words the player can read, or null when it does. */
export function wordProblem(word: string, grid: string[], least: number, list: ReadonlySet<string>): string | null {
  if (word.length < least) return `Nothing shorter than ${least} letters counts.`;
  if (!fitsGrid(word, grid)) return "Those letters are not all on the grid.";
  return list.has(word.toLowerCase()) ? null : "That one is not on the island's list.";
}

// ---------------------------------------------------------------------------
// Steady Hands
// ---------------------------------------------------------------------------

/** Where the marker is and how fast it is going. The ring is one across from its middle. */
export interface Marker {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export const MARKER_AT_REST: Marker = { x: 0, y: 0, vx: 0, vy: 0 };

/**
 * The push on the marker at a moment, the same for everybody, and stronger all
 * the time. Most of it is one slow lean that turns, with a wobble on top, so a
 * phone left flat on a table tips in a few seconds and only a hand can hold it.
 */
export function drift(seed: string): (elapsedMs: number) => { x: number; y: number } {
  const rand = mulberry32(seedFrom(`drift:${seed}`));
  const wave = () => ({ speed: 0.5 + rand() * 0.9, from: rand() * Math.PI * 2 });
  const [a, b, c, d] = [wave(), wave(), wave(), wave()];
  const lean = rand() * Math.PI * 2;
  return (elapsedMs) => {
    const t = Math.max(0, elapsedMs) / 1000;
    const push = 0.6 + t * 0.05;
    const way = lean + t * 0.35;
    return {
      x: push * (0.6 * Math.cos(way) + 0.2 * (Math.sin(t * a.speed + a.from) + Math.sin(t * b.speed + b.from))),
      y: push * (0.6 * Math.sin(way) + 0.2 * (Math.cos(t * c.speed + c.from) + Math.cos(t * d.speed + d.from))),
    };
  };
}

/** How hard a tilt pulls, beside the drift. */
const TILT_PULL = 2.4;
const DRAG = 1.1;

/** One frame. `tilt` runs from minus one to one each way, and level is nought. */
export function stepMarker(
  m: Marker,
  tilt: { x: number; y: number },
  push: { x: number; y: number },
  dtMs: number,
): Marker {
  // A phone that stalls for a moment does not throw the marker across the ring.
  const dt = Math.min(50, Math.max(0, dtMs)) / 1000;
  const vx = m.vx + (tilt.x * TILT_PULL + push.x - m.vx * DRAG) * dt;
  const vy = m.vy + (tilt.y * TILT_PULL + push.y - m.vy * DRAG) * dt;
  return { x: m.x + vx * dt, y: m.y + vy * dt, vx, vy };
}

export function insideRing(m: Marker): boolean {
  return Math.hypot(m.x, m.y) <= 1;
}

/** How far the phone is tipped, in degrees, as a share of the most that counts. */
export function tiltFrom(gamma: number, beta: number): { x: number; y: number } {
  const share = (deg: number) => Math.max(-1, Math.min(1, deg / 25));
  return { x: share(gamma), y: share(beta) };
}
