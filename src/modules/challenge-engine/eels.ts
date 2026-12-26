/**
 * Free the Eels: a rock pool full of eels, and which of them has a clear way out.
 *
 * Clearing a board of arrows in the right order is an idea lots of games use. The pool, the
 * drawing, the times and the way a pool is dealt here are our own.
 *
 * Letting an eel out only ever makes room, so nobody can get stuck. The skill is in
 * spotting the next one, and that is why a wrong tap costs time.
 *
 * Pure and seeded. No clock reads.
 */
import { mulberry32, seedFrom, shuffle } from "./generate";
import { atLevel, type Level, type LevelTable } from "./levels";

/** Up, right, down, left. */
export const WAYS = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
] as const;

export interface Eel {
  /** The squares it lies on, tail first and head last. A square is `y * wide + x`. */
  cells: number[];
  /** Which way its head points, as a place in `WAYS`. */
  way: number;
  /** 0 to 3. Two that lie side by side are different where it can be done. It means nothing else. */
  colour: number;
}

export interface EelPool {
  wide: number;
  tall: number;
  eels: Eel[];
}

export interface EelSize {
  wide: number;
  tall: number;
  eels: number;
  /** The longest an eel gets, in squares. */
  longest: number;
  /** The most that can swim out before anybody has moved. */
  openAtStart: number;
  /**
   * The most that are free at any one time, on average, all the way through. This is what
   * makes a pool hard, more than its size: with plenty free, wherever they look there's one to tap.
   */
  freeOnAverage: number;
  /** How many places each eel tries before it takes the best of them. */
  looks: number;
  /** What shutting one eel in is worth, and how long a way out goes on being worth more. */
  shutIn: number;
  reach: number;
}

const USUAL = { looks: 10, shutIn: 1, reach: 4 };

/**
 * One size for everybody at a level, like the ropes, so nobody's pool is a smaller one.
 *
 * Hard was 24 eels until 26 December 2026. Les cleared it in 22 seconds, two quicker than
 * medium, because more of them were free at once.
 */
export const EEL_LEVELS = {
  easy: { wide: 7, tall: 9, eels: 11, longest: 6, openAtStart: 4, freeOnAverage: Infinity, ...USUAL },
  medium: { wide: 9, tall: 11, eels: 18, longest: 7, openAtStart: 5, freeOnAverage: Infinity, ...USUAL },
  hard: { wide: 12, tall: 16, eels: 30, longest: 7, openAtStart: 6, freeOnAverage: 2.8, looks: 40, shutIn: 3, reach: 6 },
} satisfies LevelTable<EelSize>;

/** What tapping an eel that can't get out adds to the time. */
export const EEL_WRONG_MS = 10_000;
/** What a hint adds. More than a wrong tap, because a hint is always right. */
export const EEL_HINT_MS = 20_000;

const SHORTEST = 3;
export const EEL_COLOURS = 4;

/** The square next to this one, or null off the edge. */
function beside({ wide, tall }: Pick<EelPool, "wide" | "tall">, at: number, way: number): number | null {
  const x = (at % wide) + WAYS[way].x;
  const y = Math.floor(at / wide) + WAYS[way].y;
  return x >= 0 && x < wide && y >= 0 && y < tall ? y * wide + x : null;
}

/** The squares from an eel's nose to the edge of the pool. */
export function wayOut({ wide, tall }: Pick<EelPool, "wide" | "tall">, head: number, way: number): number[] {
  const out: number[] = [];
  let x = (head % wide) + WAYS[way].x;
  let y = Math.floor(head / wide) + WAYS[way].y;
  while (x >= 0 && x < wide && y >= 0 && y < tall) {
    out.push(y * wide + x);
    x += WAYS[way].x;
    y += WAYS[way].y;
  }
  return out;
}

const headOf = (eel: Eel): number => eel.cells[eel.cells.length - 1];

/** The first eel in this one's way, or null when it can swim straight out. */
export function eelInTheWay(pool: EelPool, gone: ReadonlySet<number>, at: number): number | null {
  const lying = new Map<number, number>();
  pool.eels.forEach((e, i) => {
    if (!gone.has(i)) for (const c of e.cells) lying.set(c, i);
  });
  for (const c of wayOut(pool, headOf(pool.eels[at]), pool.eels[at].way)) {
    const other = lying.get(c);
    if (other !== undefined) return other;
  }
  return null;
}

/** Every eel that could swim out right now. */
export function eelsFree(pool: EelPool, gone: ReadonlySet<number>): number[] {
  return pool.eels.map((_, i) => i).filter((i) => !gone.has(i) && eelInTheWay(pool, gone, i) === null);
}

/**
 * The one a hint lets out: whichever makes the most room, so it is worth paying for. Null
 * when the pool is empty.
 */
export function eelHint(pool: EelPool, gone: ReadonlySet<number>): number | null {
  let best: number | null = null;
  let most = -1;
  for (const i of eelsFree(pool, gone)) {
    const after = eelsFree(pool, new Set([...gone, i])).length;
    if (after > most) [best, most] = [i, after];
  }
  return best;
}

/**
 * One go at filling a pool. Each eel goes in where it could swim straight back out past the
 * ones already there. So the last one in can always be the first one out, and every pool
 * can be emptied. Of the places it finds, it takes the one that
 * does most to shut the pool in.
 */
function fill(size: EelSize, rand: () => number): Omit<Eel, "colour">[] {
  const { wide, tall } = size;
  const taken = new Set<number>();
  const eels: Omit<Eel, "colour">[] = [];
  /** The ways out that nobody is lying in yet. */
  let open: number[][] = [];
  while (eels.length < size.eels) {
    let best: { eel: Omit<Eel, "colour">; out: number[] } | null = null;
    let most = -1;
    let looks = 0;
    for (const s of shuffle(Array.from({ length: wide * tall * 4 }, (_, i) => i), rand)) {
      const way = s % 4;
      const head = Math.floor(s / 4);
      if (taken.has(head)) continue;
      const out = wayOut(size, head, way);
      if (out.some((c) => taken.has(c))) continue;
      const body = [head];
      const want = SHORTEST + Math.floor(rand() * (size.longest - SHORTEST + 1));
      // Straight back from the head first, so it is always plain which way it points.
      let ways = [(way + 2) % 4];
      while (body.length < want) {
        const from = body[body.length - 1];
        const next = shuffle(ways, rand)
          .map((w) => beside(size, from, w))
          .find((c) => c !== null && !taken.has(c) && !out.includes(c) && !body.includes(c));
        if (next === undefined || next === null) break;
        body.push(next);
        ways = [0, 1, 2, 3];
      }
      if (body.length < SHORTEST) continue;
      const shutIn = open.filter((o) => o.some((c) => body.includes(c))).length;
      // One with its nose at the edge can never be shut in, so a longer way out is worth having.
      const worth = shutIn * size.shutIn + Math.min(out.length, size.reach);
      if (worth > most) [best, most] = [{ eel: { cells: body.reverse(), way }, out }, worth];
      if (++looks === size.looks) break;
    }
    if (!best) break;
    const { eel, out } = best;
    for (const c of eel.cells) taken.add(c);
    open = [...open.filter((o) => !o.some((c) => eel.cells.includes(c))), out];
    eels.push(eel);
  }
  return eels;
}

/** How many are free at once, on average, letting them out in the order they come free. */
export function freeOnAverage(pool: Pick<EelPool, "wide" | "tall"> & { eels: Omit<Eel, "colour">[] }): number {
  const lying = new Map<number, number>();
  pool.eels.forEach((e, i) => e.cells.forEach((c) => lying.set(c, i)));
  const inTheWay = pool.eels.map(
    (e) => new Set(wayOut(pool, e.cells[e.cells.length - 1], e.way).flatMap((c) => lying.get(c) ?? [])),
  );
  const free = inTheWay.flatMap((by, i) => (by.size === 0 ? [i] : []));
  let total = 0;
  for (let next = 0; next < free.length; next++) {
    total += free.length - next;
    inTheWay.forEach((by, i) => {
      if (by.delete(free[next]) && by.size === 0) free.push(i);
    });
  }
  return total / pool.eels.length;
}

function coloured(eels: Omit<Eel, "colour">[], wide: number, tall: number): Eel[] {
  const out: Eel[] = [];
  const size = { wide, tall };
  eels.forEach((eel, i) => {
    const round = new Set(eel.cells.flatMap((c) => [0, 1, 2, 3].map((w) => beside(size, c, w))));
    const near = out.filter((o) => o.cells.some((c) => round.has(c))).map((o) => o.colour);
    const spare = Array.from({ length: EEL_COLOURS }, (_, k) => (k + i) % EEL_COLOURS);
    out.push({ ...eel, colour: spare.find((k) => !near.includes(k)) ?? spare[0] });
  });
  return out;
}

const TRIES = 200;

/** The pool a seed deals: all the eels in it, and not many of them free to go at the start. */
export function eelPool(seed: string, level?: Level): EelPool {
  const size: EelSize = atLevel<EelSize>(EEL_LEVELS, level);
  const rand = mulberry32(seedFrom(`eels:${seed}`));
  let best: EelPool | null = null;
  let score = Infinity;
  for (let i = 0; i < TRIES; i++) {
    const eels = fill(size, rand);
    const pool: EelPool = { wide: size.wide, tall: size.tall, eels: coloured(eels, size.wide, size.tall) };
    const open = eelsFree(pool, new Set()).length;
    const tooMany = Math.max(0, freeOnAverage(pool) - size.freeOnAverage);
    const now = (size.eels - eels.length) * 100 + tooMany * 20 + open;
    if (now < score) [best, score] = [pool, now];
    if (score <= size.openAtStart) break;
  }
  return best as EelPool;
}
