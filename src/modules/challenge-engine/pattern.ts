/**
 * Crack the Pattern (A110). Twenty picture puzzles, each with one rule behind it: find
 * the rule, tap the picture that fits. Les's idea, 21 December 2026, after an online
 * test of the same kind. Coconuts, clams and sticks instead of circles and squares.
 *
 * The order is the point. The first six are meant to be got by nearly everybody, with
 * four pictures to choose from. After that there are six, and the rules get deeper,
 * with only the last three or four meant to stop people.
 *
 * Shape, number and place carry every rule, never colour, so nobody is out because of
 * how they see it.
 *
 * Pure and seeded: everybody in the season is dealt the same twenty.
 */
import { mulberry32, seedFrom, shuffle } from "./generate";

/** The ones the patterns are made of. */
export const PATTERN_THINGS = ["coconut", "clam", "stick", "starfish", "leaf"] as const;
/** The same two, opened up. */
const OPENED = { coconut: "half", clam: "open" } as const;
const SEA = ["fish", "octopus", "dolphin", "whale", "shark"] as const;
const LAND = ["parrot", "monkey", "lizard"] as const;
const FRUIT = ["banana", "pineapple", "mango", "melon"] as const;
const CAMP = ["fire", "tent", "palm", "boat"] as const;

export type PatternThing =
  | (typeof PATTERN_THINGS)[number]
  | "half"
  | "open"
  /** A coconut on the end of a stick, so you can see which way it points. */
  | "club"
  | (typeof SEA)[number]
  | (typeof LAND)[number]
  | (typeof FRUIT)[number]
  | (typeof CAMP)[number];

/** One thing in a picture. The picture is a hundred across and a hundred down. */
export interface Placed {
  thing: PatternThing;
  x: number;
  y: number;
  size: number;
  /** Degrees, clockwise. */
  turn?: number;
}

export type PatternFrame = "rope" | "square" | "triangle";

export interface Picture {
  things: Placed[];
  /** What it all sits inside, when it sits inside something. */
  frame?: PatternFrame;
  /** Where a piece has been cut out. */
  hole?: { x: number; y: number; size: number };
}

export interface PatternPuzzle {
  asks: string;
  /** The pictures to work it out from, in reading order. Null is the gap. None for "which doesn't belong". */
  board: (Picture | null)[];
  /** How many pictures across the board is. */
  columns: number;
  choices: Picture[];
  /** Which of the choices is right, counting from nought. */
  answer: number;
  /** The rule, in a sentence, for afterwards. */
  why: string;
}

export const PATTERN_COUNT = 20;
/** How many at the start are the easy ones, with four to choose from. */
export const PATTERN_EASY = 6;

const BELONG = "Which one doesn't belong?";
const NEXT = "What comes next?";
const GAP = "Which one fills the gap?";
const PIECE = "Which piece is missing?";

type Rand = () => number;

const below = (n: number, rand: Rand) => Math.floor(rand() * n);
const round = (n: number) => Math.round(n * 10) / 10;

/** How far round a thing goes before it looks the same again. */
function sameAfter(thing: PatternThing): number {
  return thing === "coconut" || thing === "half" ? 1 : thing === "stick" ? 180 : 360;
}

/** Two pictures with the same key look the same. */
export function pictureKey(p: Picture): string {
  const things = p.things
    .map((t) => {
      const every = sameAfter(t.thing);
      return [t.thing, round(t.x), round(t.y), t.size, (((t.turn ?? 0) % every) + every) % every].join(",");
    })
    .sort();
  return [p.frame ?? "", ...things].join("|");
}

const NAMES: Partial<Record<PatternThing, [one: string, many: string]>> = {
  half: ["open coconut", "open coconuts"],
  open: ["open clam", "open clams"],
  club: ["coconut on a stick", "coconuts on sticks"],
  starfish: ["starfish", "starfish"],
  leaf: ["leaf", "leaves"],
  fish: ["fish", "fish"],
};
const COUNTS = ["no", "one", "two", "three", "four", "five", "six"];
const many = (thing: PatternThing) => NAMES[thing]?.[1] ?? `${thing}s`;
const some = (thing: PatternThing, n: number) =>
  `${COUNTS[n] ?? n} ${n === 1 ? (NAMES[thing]?.[0] ?? thing) : many(thing)}`;

/** What is in a picture, for somebody listening rather than looking. */
export function pictureWords(p: Picture): string {
  const counts = new Map<PatternThing, number>();
  for (const t of p.things) counts.set(t.thing, (counts.get(t.thing) ?? 0) + 1);
  const words = [...counts].map(([thing, n]) => some(thing, n)).join(", ");
  return `${words || "empty"}${p.frame ? ` inside a ${p.frame === "rope" ? "ring" : p.frame}` : ""}`;
}

const alone = (thing: PatternThing, turn = 0): Picture => ({ things: [{ thing, x: 50, y: 50, size: 62, turn }] });

/** Where so many of a thing sit, the way dots sit on a dice. */
const SPOTS: Record<number, [number, number][]> = {
  0: [],
  1: [[50, 50]],
  2: [[29, 50], [71, 50]],
  3: [[50, 28], [28, 70], [72, 70]],
  4: [[29, 29], [71, 29], [29, 71], [71, 71]],
  5: [[24, 24], [76, 24], [50, 50], [24, 76], [76, 76]],
};

function group(thing: PatternThing, n: number): Picture {
  const size = n === 1 ? 46 : n === 5 ? 28 : 36;
  return { things: SPOTS[n].map(([x, y]) => ({ thing, x, y, size })) };
}

/** Shuffle the right one in among the wrong ones. */
function choose(right: Picture, wrong: Picture[], rand: Rand): Pick<PatternPuzzle, "choices" | "answer"> {
  const choices = shuffle([right, ...wrong], rand);
  return { choices, answer: choices.indexOf(right) };
}

/** Three by three, with the last one left out. */
function grid(cell: (row: number, column: number) => Picture): (Picture | null)[] {
  return Array.from({ length: 9 }, (_, i) => (i === 8 ? null : cell(Math.floor(i / 3), i % 3)));
}

/** Three things that go together and one that doesn't. */
function oddOne(same: readonly PatternThing[], others: readonly PatternThing[], why: string, rand: Rand): PatternPuzzle {
  const three = shuffle(same, rand).slice(0, 3).map((t) => alone(t));
  return { asks: BELONG, board: [], columns: 0, ...choose(alone(others[below(others.length, rand)]), three, rand), why };
}

/* ---- The easy six ---- */

const animals = (rand: Rand) => oddOne([...SEA, ...LAND], CAMP, "The other three are animals.", rand);

const fruit = (rand: Rand) => oddOne(FRUIT, CAMP, "The other three are fruit.", rand);

const swimmers = (rand: Rand) => oddOne(SEA, LAND, "The other three live in the sea.", rand);

function takingTurns(rand: Rand): PatternPuzzle {
  const [a, b, c, d] = shuffle(PATTERN_THINGS, rand);
  return {
    asks: NEXT,
    board: [alone(a), alone(b), alone(a), alone(b), null],
    columns: 5,
    ...choose(alone(a), [alone(b), alone(c), alone(d)], rand),
    why: "They take turns.",
  };
}

function oneMore(rand: Rand): PatternPuzzle {
  const [a] = shuffle(PATTERN_THINGS, rand);
  return {
    asks: NEXT,
    board: [group(a, 1), group(a, 2), group(a, 3), null],
    columns: 4,
    ...choose(group(a, 4), [group(a, 2), group(a, 3), group(a, 5)], rand),
    why: "One more each time.",
  };
}

function turning(rand: Rand): PatternPuzzle {
  const from = below(4, rand) * 90;
  const at = (step: number) => alone("club", (from + step * 90) % 360);
  return {
    asks: NEXT,
    board: [at(0), at(1), at(2), null],
    columns: 4,
    ...choose(at(3), [at(0), at(1), at(2)], rand),
    why: "It makes a quarter turn each time.",
  };
}

/* ---- Working up ---- */

function rowsAndColumns(rand: Rand): PatternPuzzle {
  const [a, b, c] = shuffle(PATTERN_THINGS, rand);
  return {
    asks: GAP,
    board: grid((row, column) => group([a, b, c][column], row + 1)),
    columns: 3,
    ...choose(group(c, 3), [group(c, 2), group(c, 1), group(b, 3), group(a, 3), group(b, 2)], rand),
    why: `The last column is all ${many(c)}, and the bottom row is all threes.`,
  };
}

/** Five by five on the board, two by two in the piece that has been cut out. */
function missingPiece(rand: Rand): PatternPuzzle {
  const [a, b] = shuffle(["coconut", "clam", "starfish", "leaf"] as const, rand);
  const rules: [(row: number, column: number) => boolean, string][] = [
    [(row, column) => (row + column) % 2 === 0, "They take turns, both across and down."],
    [(row) => row % 2 === 0, "Each row is all the same, and the rows take turns."],
    [(_, column) => column % 2 === 0, "Each column is all the same, and the columns take turns."],
  ];
  const [rule, why] = rules[below(rules.length, rand)];
  const top = 1 + below(2, rand);
  const left = 1 + below(2, rand);
  const things: Placed[] = [];
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column < 5; column++) {
      if (row >= top && row < top + 2 && column >= left && column < left + 2) continue;
      things.push({ thing: rule(row, column) ? a : b, x: 10 + column * 20, y: 10 + row * 20, size: 17 });
    }
  }
  const piece = (is: (row: number, column: number) => boolean): Picture => ({
    things: [0, 1, 2, 3].map((i) => {
      const [row, column] = [Math.floor(i / 2), i % 2];
      return { thing: is(row, column) ? a : b, x: 27 + column * 46, y: 27 + row * 46, size: 40 };
    }),
  });
  const right = piece((row, column) => rule(top + row, left + column));
  const every = [
    piece((row, column) => (row + column) % 2 === 0),
    piece((row, column) => (row + column) % 2 === 1),
    piece((row) => row === 0),
    piece((row) => row === 1),
    piece((_, column) => column === 0),
    piece((_, column) => column === 1),
  ];
  return {
    asks: PIECE,
    board: [{ things, hole: { x: left * 20, y: top * 20, size: 40 } }],
    columns: 1,
    ...choose(right, every.filter((p) => pictureKey(p) !== pictureKey(right)), rand),
    why,
  };
}

function turningGrid(rand: Rand): PatternPuzzle {
  const from = below(4, rand) * 90;
  const at = (turn: number) => alone("club", (from + turn) % 360);
  return {
    asks: GAP,
    board: grid((row, column) => at((row + column) * 90)),
    columns: 3,
    ...choose(at(0), [at(90), at(180), at(270), at(45), at(225)], rand),
    why: "Along each row it makes a quarter turn each time.",
  };
}

/** Five places in a picture, with something different in each. */
const PLACES: [number, number][] = [[24, 24], [76, 24], [50, 50], [24, 76], [76, 76]];

/** A row's own arrangement, and a way of asking for some of it: 0 to 4. */
function arrangement(rand: Rand): (...which: number[]) => Picture {
  const things = shuffle(PATTERN_THINGS, rand);
  const places = shuffle(PLACES, rand);
  return (...which) => ({
    things: which.map((i) => ({ thing: things[i], x: places[i][0], y: places[i][1], size: 34 })),
  });
}

function addUp(rand: Rand): PatternPuzzle {
  const [one, two, three] = [arrangement(rand), arrangement(rand), arrangement(rand)];
  return {
    asks: GAP,
    board: [one(0), one(1), one(0, 1), two(0), two(1, 2), two(0, 1, 2), three(0, 1), three(2), null],
    columns: 3,
    ...choose(three(0, 1, 2), [three(0, 1), three(0, 2), three(1, 2), three(2), three(0, 1, 2, 3)], rand),
    why: "The first two pictures added together make the third.",
  };
}

function sliding(rand: Rand): PatternPuzzle {
  const [thing] = shuffle(["coconut", "clam", "starfish"] as const, rand);
  const backwards = rand() < 0.5;
  const along = [20, 50, 80];
  /** Where the thing is on each stick: 0, 1 or 2 along, or null for none. */
  const sticks = (...at: (number | null)[]): Picture => ({
    things: at.flatMap((step, i): Placed[] => {
      const y = 22 + i * 28;
      const stick: Placed = { thing: "stick", x: 50, y, size: 84 };
      return step === null ? [stick] : [stick, { thing, x: along[backwards ? 2 - step : step], y, size: 25 }];
    }),
  });
  return {
    asks: GAP,
    board: grid((row, column) => sticks(...[0, 1, 2].map((i) => (i <= row ? column : null)))),
    columns: 3,
    ...choose(sticks(2, 2, 2), [sticks(1, 1, 1), sticks(0, 0, 0), sticks(2, 2, null), sticks(2, 1, 2), sticks(0, 1, 2)], rand),
    why: `The ${many(thing)} slide along the sticks, and each row down has one more.`,
  };
}

function openingUp(rand: Rand): PatternPuzzle {
  const shut = rand() < 0.5 ? "coconut" : "clam";
  const totals = shuffle([2, 3, 4], rand);
  const picture = (closed: number, opened: number): Picture => {
    const line = (thing: PatternThing, n: number, y: number): Placed[] =>
      Array.from({ length: n }, (_, i) => ({ thing, x: 50 + (i - (n - 1) / 2) * 23, y, size: 22 }));
    return { things: [...line(shut, closed, 32), ...line(OPENED[shut], opened, 68)] };
  };
  const total = totals[2];
  return {
    asks: GAP,
    board: grid((row, column) => picture(totals[row] - column, column)),
    columns: 3,
    ...choose(
      picture(total - 2, 2),
      [picture(total - 2, 1), picture(total - 1, 1), picture(total - 2, 3), picture(total - 1, 2), picture(total, 0)],
      rand,
    ),
    why: `Along each row, one more ${shut} is opened each time.`,
  };
}

function takeAway(rand: Rand): PatternPuzzle {
  const [one, two, three] = [arrangement(rand), arrangement(rand), arrangement(rand)];
  return {
    asks: GAP,
    board: [one(0, 1), one(1), one(0), two(0, 1, 2), two(0), two(1, 2), three(0, 1, 2, 3), three(1, 3), null],
    columns: 3,
    ...choose(three(0, 2), [three(1, 3), three(0), three(2), three(0, 1, 2), three(0, 1, 2, 3)], rand),
    why: "Take the second picture away from the first, and the third is what's left.",
  };
}

/* ---- Getting harder ---- */

function strips(rand: Rand): PatternPuzzle {
  const [thing] = shuffle(["coconut", "clam", "starfish"] as const, rand);
  const slant = rand() < 0.5 ? 45 : 135;
  const ways = shuffle([0, 90, slant], rand);
  /** So many strips of four side by side, all leaning one way. */
  const picture = (count: number, way: number): Picture => {
    const turn = (way * Math.PI) / 180;
    return {
      things: Array.from({ length: count * 4 }, (_, i) => {
        const along = ((i % 4) - 1.5) * 19;
        const across = (Math.floor(i / 4) - (count - 1) / 2) * 19;
        return {
          thing,
          x: round(50 + along * Math.cos(turn) - across * Math.sin(turn)),
          y: round(50 + along * Math.sin(turn) + across * Math.cos(turn)),
          size: 17,
        };
      }),
    };
  };
  const right = ways[4 % 3];
  const others = [0, 45, 90, 135].filter((w) => w !== right);
  return {
    asks: GAP,
    board: grid((row, column) => picture(row + 1, ways[(row + column) % 3])),
    columns: 3,
    ...choose(picture(3, right), [...others.map((w) => picture(3, w)), picture(2, right), picture(2, others[0])], rand),
    why: "Each row down has one more line, and every row has the same three directions.",
  };
}

/** Which of three things a square has, so that every row and column has all three. Two that never line up. */
const first = (row: number, column: number) => (row + column) % 3;
const second = (row: number, column: number) => (2 * row + column) % 3;

function oneOfEach(rand: Rand): PatternPuzzle {
  const things = shuffle(PATTERN_THINGS, rand).slice(0, 3);
  const counts = shuffle([1, 2, 3], rand);
  const picture = (n: number, t: number) => group(things[t], counts[n]);
  const [n, t] = [first(2, 2), second(2, 2)];
  return {
    asks: GAP,
    board: grid((row, column) => picture(first(row, column), second(row, column))),
    columns: 3,
    ...choose(
      picture(n, t),
      [picture((n + 1) % 3, t), picture((n + 2) % 3, t), picture(n, (t + 1) % 3), picture(n, (t + 2) % 3), picture((n + 1) % 3, (t + 1) % 3)],
      rand,
    ),
    why: `Every row has a one, a two and a three, and one lot each of ${things.map(many).join(", ").replace(/, ([^,]*)$/, " and $1")}.`,
  };
}

const FRAMES: PatternFrame[] = ["rope", "square", "triangle"];

function framed(frame: PatternFrame, thing: PatternThing, n: number): Picture {
  const y = frame !== "triangle" ? 50 : n === 1 ? 68 : 73;
  const size = n === 1 ? (frame === "triangle" ? 34 : 42) : 21;
  return {
    frame,
    things: Array.from({ length: n }, (_, i) => ({ thing, x: 50 + (i - (n - 1) / 2) * 22, y, size })),
  };
}

function insideOut(rand: Rand): PatternPuzzle {
  const things = shuffle(PATTERN_THINGS, rand).slice(0, 3);
  const frames = shuffle(FRAMES, rand);
  const picture = (f: number, t: number) => framed(frames[f], things[t], 1);
  const [f, t] = [first(2, 2), second(2, 2)];
  return {
    asks: GAP,
    board: grid((row, column) => picture(first(row, column), second(row, column))),
    columns: 3,
    ...choose(
      picture(f, t),
      [picture((f + 1) % 3, t), picture((f + 2) % 3, t), picture(f, (t + 1) % 3), picture(f, (t + 2) % 3), picture((f + 2) % 3, (t + 1) % 3)],
      rand,
    ),
    why: "Every row has a ring, a square and a triangle, and each thing inside turns up once.",
  };
}

const CORNERS: [number, number][] = [[20, 20], [80, 20], [80, 80], [20, 80]];
const SIDES: [number, number][] = [[50, 20], [80, 50], [50, 80], [20, 50]];

function goingRound(rand: Rand): PatternPuzzle {
  const [a, b] = shuffle(["coconut", "clam", "starfish", "leaf"] as const, rand);
  const starts = shuffle([0, 1, 2, 3], rand);
  const others = shuffle([0, 1, 2, 3], rand);
  const picture = (corner: number, side: number): Picture => ({
    things: [
      { thing: a, x: CORNERS[(corner + 8) % 4][0], y: CORNERS[(corner + 8) % 4][1], size: 32 },
      { thing: b, x: SIDES[(side + 8) % 4][0], y: SIDES[(side + 8) % 4][1], size: 32 },
    ],
  });
  const [c, s] = [starts[2] + 2, others[2] - 2];
  return {
    asks: GAP,
    board: grid((row, column) => picture(starts[row] + column, others[row] - column)),
    columns: 3,
    ...choose(picture(c, s), [picture(c, s + 1), picture(c, s + 2), picture(c + 1, s), picture(c - 1, s), picture(c + 1, s - 1)], rand),
    why: `Along each row, the ${NAMES[a]?.[0] ?? a} goes round the corners one way while the ${NAMES[b]?.[0] ?? b} goes round the sides the other way.`,
  };
}

/* ---- The hard ones ---- */

function inBoth(rand: Rand): PatternPuzzle {
  const [one, two, three] = [arrangement(rand), arrangement(rand), arrangement(rand)];
  return {
    asks: GAP,
    board: [one(0, 1), one(1, 2), one(1), two(0, 1, 2), two(1, 2, 3), two(1, 2), three(0, 1, 2, 3), three(1, 3, 4), null],
    columns: 3,
    ...choose(three(1, 3), [three(0, 1, 2, 3, 4), three(0, 2, 4), three(1), three(3), three(1, 3, 4)], rand),
    why: "The third picture only keeps what's in both of the first two.",
  };
}

function threeAtOnce(rand: Rand): PatternPuzzle {
  const things = shuffle(PATTERN_THINGS, rand).slice(0, 3);
  const frames = shuffle(FRAMES, rand);
  const picture = (f: number, t: number, n: number) => framed(frames[f], things[t], n);
  const [f, t] = [first(2, 2), second(2, 2)];
  return {
    asks: GAP,
    board: grid((row, column) => picture(first(row, column), second(row, column), row + 1)),
    columns: 3,
    ...choose(
      picture(f, t, 3),
      [picture(f, t, 2), picture((f + 1) % 3, t, 3), picture((f + 2) % 3, t, 3), picture(f, (t + 1) % 3, 3), picture(f, (t + 2) % 3, 3)],
      rand,
    ),
    why: "The bottom row is all threes, and every row has each shape once and each thing once.",
  };
}

function cancelOut(rand: Rand): PatternPuzzle {
  const [one, two, three] = [arrangement(rand), arrangement(rand), arrangement(rand)];
  return {
    asks: GAP,
    board: [one(0, 1), one(1, 2), one(0, 2), two(0, 1, 2), two(2, 3), two(0, 1, 3), three(0, 1, 2), three(1, 3, 4), null],
    columns: 3,
    ...choose(three(0, 2, 3, 4), [three(1), three(0, 1, 2, 3, 4), three(0, 2), three(3, 4), three(0, 1, 3, 4)], rand),
    why: "Add the first two together, but anything that's in both of them disappears.",
  };
}

/** Easiest first. Move one by moving its line. */
const ORDER: ((rand: Rand) => PatternPuzzle)[] = [
  animals, fruit, swimmers, takingTurns, oneMore, turning,
  rowsAndColumns, missingPiece, turningGrid, addUp, sliding, openingUp, takeAway,
  strips, oneOfEach, insideOut, goingRound,
  inBoth, threeAtOnce, cancelOut,
];

export function patternPuzzles(seed: string): PatternPuzzle[] {
  return ORDER.map((make, i) => make(mulberry32(seedFrom(`pattern:${seed}:${i}`))));
}

/** How many are right. A wrong one costs nothing, so a guess is always worth having. */
export function patternScore(puzzles: PatternPuzzle[], picks: (number | null)[]): number {
  return puzzles.filter((p, i) => picks[i] === p.answer).length;
}
