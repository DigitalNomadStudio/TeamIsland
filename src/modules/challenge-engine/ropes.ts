/**
 * Untangle the Ropes: the knots, the ropes between them, and which ropes are still crossed.
 *
 * Pulling a network of lines apart until none cross is a very old idea. The tangle, the
 * drawing and the rule for winning here are our own.
 *
 * Pure and seeded. No clock reads.
 */
import { mulberry32, seedFrom } from "./generate";
import { atLevel, type Level, type LevelTable } from "./levels";

export interface Spot {
  x: number;
  y: number;
}

export interface RopeBoard {
  /** Where each knot is dealt. */
  knots: Spot[];
  /** Somewhere each knot could go that leaves nothing crossed. One answer of many. */
  home: Spot[];
  /** The two knots each rope is tied to. */
  ropes: [number, number][];
}

/** The sand the knots sit on. A phone gets about three and a half pixels to each of these. */
export const ROPE_AREA = { wide: 100, tall: 116 };

export interface RopeSize {
  knots: number;
  ropes: number;
  /** How many places ropes cross when it is dealt. Kept close, so one isn't a worse mess than another. */
  crossings: { least: number; most: number };
}

/** One size for everybody at a level, like Carry the Fire, so nobody's tangle is a smaller one. */
export const ROPE_LEVELS = {
  easy: { knots: 10, ropes: 14, crossings: { least: 20, most: 26 } },
  medium: { knots: 14, ropes: 21, crossings: { least: 44, most: 56 } },
  hard: { knots: 17, ropes: 26, crossings: { least: 72, most: 88 } },
} satisfies LevelTable<RopeSize>;

/** How close a knot can get to the edge, so there's always enough of it to take hold of. */
const EDGE = 6;
/** A rope this near the middle of a knot looks tied to it. So it counts as crossed. */
const KNOT_REACH = 3;
/** The answer is given more room than that, so it is plain to look at. */
const ANSWER_REACH = 5.5;
const APART = 17;
const MOST_ROPES = 4;

/**
 * What a hint adds to the time. More than Carry the Fire, because about eight of them undo
 * the whole tangle, and tapping a button must never beat doing it.
 */
export const ROPE_HINT_MS = 45_000;

const distance = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);

/** How far a spot is from the nearest bit of a rope. */
function offRope(p: Spot, a: Spot, b: Spot): number {
  const long = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const along = long === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / long));
  return distance(p, { x: a.x + along * (b.x - a.x), y: a.y + along * (b.y - a.y) });
}

/** Which side of the line through a and b a spot is on. */
const side = (a: Spot, b: Spot, p: Spot) => Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));

/** Two ropes cross, or one runs over a knot the other is tied to. */
function crossed(spots: Spot[], one: [number, number], two: [number, number], reach: number): boolean {
  const [a, b] = one.map((k) => spots[k]);
  const [c, d] = two.map((k) => spots[k]);
  // Nowhere near each other, which is most of them.
  if (Math.max(a.x, b.x) + reach < Math.min(c.x, d.x) || Math.max(c.x, d.x) + reach < Math.min(a.x, b.x)) return false;
  if (Math.max(a.y, b.y) + reach < Math.min(c.y, d.y) || Math.max(c.y, d.y) + reach < Math.min(a.y, b.y)) return false;
  if (two.some((k) => !one.includes(k) && offRope(spots[k], a, b) < reach)) return true;
  if (one.some((k) => !two.includes(k) && offRope(spots[k], c, d) < reach)) return true;
  if (one.some((k) => two.includes(k))) return false;
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
}

function tangles(spots: Spot[], ropes: [number, number][]): { caught: Set<number>; crossings: number } {
  const caught = new Set<number>();
  let crossings = 0;
  for (let i = 0; i < ropes.length; i++) {
    for (let j = i + 1; j < ropes.length; j++) {
      if (!crossed(spots, ropes[i], ropes[j], KNOT_REACH)) continue;
      crossings++;
      caught.add(i).add(j);
    }
  }
  return { caught, crossings };
}

/** The ropes still crossed, by number. None of them left is the whole of the rule for finishing. */
export function ropesCaught(board: RopeBoard, spots: Spot[]): Set<number> {
  return tangles(spots, board.ropes).caught;
}

/** A knot kept on the sand, however far the finger goes. */
export function onSand({ x, y }: Spot): Spot {
  return {
    x: Math.max(EDGE, Math.min(ROPE_AREA.wide - EDGE, x)),
    y: Math.max(EDGE, Math.min(ROPE_AREA.tall - EDGE, y)),
  };
}

/** Knots scattered with room between them. */
function scatter(rand: () => number, wanted: number): Spot[] {
  const out: Spot[] = [];
  for (let go = 0; go < 2_000 && out.length < wanted; go++) {
    const p = {
      x: EDGE + rand() * (ROPE_AREA.wide - 2 * EDGE),
      y: EDGE + rand() * (ROPE_AREA.tall - 2 * EDGE),
    };
    if (out.every((q) => distance(p, q) >= APART)) out.push(p);
  }
  return out;
}

/**
 * Ties the knots together without crossing anything. The knot with the fewest ropes goes
 * next and takes its nearest free neighbour, so the ropes end up shared about evenly.
 */
function tie(spots: Spot[], wanted: number): [number, number][] {
  const ropes: [number, number][] = [];
  const tied = spots.map(() => 0);
  while (ropes.length < wanted) {
    const order = spots.map((_, i) => i).sort((a, b) => tied[a] - tied[b] || a - b);
    const next = order.flatMap((a) => {
      if (tied[a] >= MOST_ROPES) return [];
      const to = spots
        .map((_, b) => b)
        .filter((b) => b !== a && tied[b] < MOST_ROPES && !ropes.some((r) => r.includes(a) && r.includes(b)))
        .sort((b, c) => distance(spots[a], spots[b]) - distance(spots[a], spots[c]))
        .find(
          (b) =>
            spots.every((p, k) => k === a || k === b || offRope(p, spots[a], spots[b]) >= ANSWER_REACH) &&
            ropes.every((r) => !crossed(spots, [a, b], r, ANSWER_REACH)),
        );
      return to === undefined ? [] : [[a, to] as [number, number]];
    })[0];
    if (!next) return [];
    ropes.push(next);
    next.forEach((k) => tied[k]++);
  }
  return ropes;
}

/** One tangle, and not two lying side by side. Every knot on at least two ropes. */
function holdsTogether(ropes: [number, number][], knots: number): boolean {
  const reached = new Set([0]);
  for (let grew = true; grew; ) {
    const before = reached.size;
    ropes.forEach(([a, b]) => {
      if (reached.has(a) || reached.has(b)) reached.add(a).add(b);
    });
    grew = reached.size > before;
  }
  return reached.size === knots && [...reached].every((k) => ropes.filter((r) => r.includes(k)).length >= 2);
}

/**
 * A tangle that can always be undone, because it is tied undone first. The knots are then
 * dealt round a ring in any old order. The same seed and level deal the same tangle.
 */
export function ropeBoard(seed: string, level?: Level): RopeBoard {
  const size = atLevel<RopeSize>(ROPE_LEVELS, level);
  const rand = mulberry32(seedFrom(`ropes:${seed}`));
  for (;;) {
    const home = scatter(rand, size.knots);
    if (home.length < size.knots) continue;
    const ropes = tie(home, size.ropes);
    if (ropes.length === 0 || !holdsTogether(ropes, size.knots)) continue;
    for (let deal = 0; deal < 40; deal++) {
      const places = home.map((_, i) => i);
      for (let i = places.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [places[i], places[j]] = [places[j], places[i]];
      }
      const knots = places.map((place) => {
        const turn = (place / places.length) * 2 * Math.PI;
        return {
          x: ROPE_AREA.wide / 2 + (ROPE_AREA.wide / 2 - EDGE - 1) * Math.sin(turn),
          y: ROPE_AREA.tall / 2 - (ROPE_AREA.tall / 2 - EDGE - 1) * Math.cos(turn),
        };
      });
      const { crossings } = tangles(knots, ropes);
      if (crossings >= size.crossings.least && crossings <= size.crossings.most) return { knots, home, ropes };
    }
  }
}

/** The answer as it is, and turned over each way. They are all answers. */
function answers(home: Spot[]): Spot[][] {
  const { wide, tall } = ROPE_AREA;
  return [
    home,
    home.map(({ x, y }) => ({ x: wide - x, y })),
    home.map(({ x, y }) => ({ x, y: tall - y })),
    home.map(({ x, y }) => ({ x: wide - x, y: tall - y })),
  ];
}

/** How far apart the spots are that a hint tries. */
const TRY_EVERY = 5;

const TRIES: Spot[] = [];
for (let x = EDGE; x <= ROPE_AREA.wide - EDGE; x += TRY_EVERY) {
  for (let y = EDGE; y <= ROPE_AREA.tall - EDGE; y += TRY_EVERY) TRIES.push({ x, y });
}

interface Move {
  spots: Spot[];
  moved: number[];
  /** How many ropes are still crossed after it, and in how many places. */
  caught: number;
  crossings: number;
}

const better = (a: Move, b: Move) => a.caught - b.caught || a.crossings - b.crossings;

/** The best few places to move each knot to, whether or not they help. */
function movesFrom(spots: Spot[], ropes: [number, number][], each: number, only?: Set<number>): Move[] {
  return spots.flatMap((_, knot) => {
    if (only && !only.has(knot)) return [];
    const mine = ropes.filter((r) => r.includes(knot));
    const others = ropes.filter((r) => !r.includes(knot));
    // Moving a knot changes nothing between ropes that aren't tied to it.
    const still = tangles(spots, others);
    const found: Move[] = [];
    for (const to of TRIES) {
      // Room to get a finger on it afterwards.
      if (spots.some((s, k) => k !== knot && distance(s, to) < 3 * KNOT_REACH)) continue;
      const after = [...spots];
      after[knot] = to;
      const caught = new Set(still.caught);
      let crossings = still.crossings;
      let mineCaught = 0;
      mine.forEach((one, i) => {
        const before = crossings;
        others.forEach((two, j) => {
          if (!crossed(after, one, two, KNOT_REACH)) return;
          crossings++;
          caught.add(j);
        });
        const folded = mine.some((two, j) => j !== i && crossed(after, one, two, KNOT_REACH));
        if (folded || crossings > before) mineCaught++;
      });
      found.push({ spots: after, moved: [knot], caught: caught.size + mineCaught, crossings });
    }
    return found.sort(better).slice(0, each);
  });
}

/** One move that clears a rope, or failing that the best two together. */
function bestMoves(spots: Spot[], ropes: [number, number][]): Move | null {
  const { caught } = tangles(spots, ropes);
  const one = movesFrom(spots, ropes, 1).sort(better)[0];
  if (one && one.caught < caught.size) return one;

  // Only the knots on a crossed rope are in the way, so only they go.
  const inTheWay = (now: Spot[]) => new Set([...tangles(now, ropes).caught].flatMap((i) => ropes[i]));
  const two = movesFrom(spots, ropes, 3, inTheWay(spots))
    .sort(better)
    .slice(0, 14)
    .flatMap((first) => movesFrom(first.spots, ropes, 1, inTheWay(first.spots)).map((next) => ({ ...next, moved: [...first.moved, ...next.moved] })))
    .sort(better)[0];
  return two && two.caught < caught.size ? two : null;
}

/**
 * What a hint does, and it always clears at least one more rope, so nobody pays for nothing.
 * One knot if one is enough, or two. Failing both, it puts knots where they go in the answer, whichever
 * way round is nearest to what they have done, and stops as soon as a rope comes clear.
 * Null when there is nothing left to clear.
 */
export function ropeHint(board: RopeBoard, spots: Spot[]): { spots: Spot[]; moved: number[] } | null {
  const before = ropesCaught(board, spots).size;
  if (before === 0) return null;

  const best = bestMoves(spots, board.ropes);
  if (best) return { spots: best.spots, moved: best.moved };

  const off = (answer: Spot[]) => answer.reduce((sum, p, k) => sum + distance(p, spots[k]), 0);
  const answer = answers(board.home).sort((p, q) => off(p) - off(q))[0];
  let now = spots;
  const moved: number[] = [];
  while (ropesCaught(board, now).size >= before) {
    const next = spots
      .map((_, knot) => knot)
      .filter((knot) => !moved.includes(knot))
      .map((knot) => {
        const after = now.map((s, k) => (k === knot ? answer[knot] : s));
        return { knot, after, left: tangles(after, board.ropes).crossings };
      })
      .sort((p, q) => p.left - q.left || p.knot - q.knot)[0];
    now = next.after;
    moved.push(next.knot);
  }
  return { spots: now, moved };
}
