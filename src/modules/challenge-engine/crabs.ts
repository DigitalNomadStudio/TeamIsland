/**
 * Hidden Crabs: a beach in patches, with one crab under each.
 *
 * One crab in every patch, every row and every column, and no two touching, corners
 * included. Puzzles with rules like these have been in newspapers for years. The beach, the
 * drawing, the times and the way a beach is dealt here are our own.
 *
 * Every beach can be worked out a step at a time, so it has one answer and nobody ever has
 * to guess.
 *
 * Pure and seeded. No clock reads.
 */
import { mulberry32, seedFrom, shuffle } from "./generate";
import { atLevel, type Level, type LevelTable } from "./levels";

export interface CrabBeach {
  /** Squares along a side. As many patches and as many crabs. */
  side: number;
  /** Which patch each square is in. A square is `row * side + column`. */
  patches: number[];
  /** The square each row's crab is under, top row first. */
  crabs: number[];
}

export interface CrabSize {
  side: number;
  /** The fewest squares a patch can have. A patch of one is a crab given away. */
  smallest: number;
}

export const CRAB_LEVELS = {
  easy: { side: 6, smallest: 1 },
  medium: { side: 8, smallest: 2 },
  hard: { side: 9, smallest: 2 },
} satisfies LevelTable<CrabSize>;

/** What digging where there's no crab adds to the time. Enough that digging everywhere is a slow way to win. */
export const CRAB_WRONG_MS = 20_000;
/** What a hint adds. More than a wrong dig, because a hint is always right. */
export const CRAB_HINT_MS = 45_000;

/** Every square a crab here rules out: its row, its column, its patch and all round it. */
export function crabRulesOut({ side, patches }: Pick<CrabBeach, "side" | "patches">, at: number): number[] {
  const row = Math.floor(at / side);
  const col = at % side;
  return patches.flatMap((patch, c) => {
    if (c === at) return [];
    const down = Math.abs(Math.floor(c / side) - row);
    const across = Math.abs((c % side) - col);
    return down === 0 || across === 0 || patch === patches[at] || (down === 1 && across === 1) ? [c] : [];
  });
}

/** Rows, then columns, then patches. Each has to end up with one crab. */
function unitsOf({ side, patches }: Pick<CrabBeach, "side" | "patches">): number[][] {
  const units: number[][] = Array.from({ length: side * 3 }, () => []);
  patches.forEach((patch, c) => {
    units[Math.floor(c / side)].push(c);
    units[side + (c % side)].push(c);
    units[side * 2 + patch].push(c);
  });
  return units;
}

/**
 * Works a beach out the way a person does, from the crabs already found. A row, column or
 * patch with one square left has its crab there. A square that would leave another row,
 * column or patch with nowhere to go can't have one. Gives the crabs in the order they come
 * out, and stops when neither of those gets any further.
 */
export function workOutCrabs(beach: Pick<CrabBeach, "side" | "patches">, found: readonly number[] = []): number[] {
  const units = unitsOf(beach);
  const outs = beach.patches.map((_, c) => crabRulesOut(beach, c));
  const could = beach.patches.map(() => true);
  const crabs = new Set<number>();
  const order: number[] = [];
  const put = (c: number) => {
    crabs.add(c);
    order.push(c);
    for (const o of outs[c]) could[o] = false;
  };
  found.forEach(put);
  for (;;) {
    const single = units.map((u) => u.filter((c) => could[c])).find((left) => left.length === 1 && !crabs.has(left[0]));
    if (single) {
      put(single[0]);
      continue;
    }
    let ruled = false;
    for (let c = 0; c < could.length; c++) {
      if (!could[c] || crabs.has(c)) continue;
      const gone = new Set(outs[c]);
      if (units.some((u) => !u.some((o) => could[o] && !gone.has(o)))) {
        could[c] = false;
        ruled = true;
      }
    }
    if (!ruled) return order.slice(found.length);
  }
}

/** The square a hint digs: the next crab anybody could work out. Null when they are all found. */
export function crabHint(beach: CrabBeach, found: readonly number[]): number | null {
  return workOutCrabs(beach, found).find((c) => beach.crabs.includes(c)) ?? beach.crabs.find((c) => !found.includes(c)) ?? null;
}

/** An answer to these patches that isn't `not`, or null when there isn't one. */
export function otherAnswer({ side, patches }: Pick<CrabBeach, "side" | "patches">, not: readonly number[]): number[] | null {
  // Columns and patches already used are bits in a number: this runs over and over while a beach is dealt.
  const lastRow = Array.from({ length: side }, () => 0);
  patches.forEach((p, c) => (lastRow[p] = Math.floor(c / side)));
  const at: number[] = [];
  const look = (row: number, cols: number, used: number): boolean => {
    if (row === side) return at.some((c, i) => c !== not[i]);
    // A patch with no rows left and no crab can't be put right further down.
    for (let p = 0; p < side; p++) if (lastRow[p] < row && !(used & (1 << p))) return false;
    const above = row > 0 ? at[row - 1] % side : -2;
    for (let col = 0; col < side; col++) {
      const patch = 1 << patches[row * side + col];
      if (cols & (1 << col) || used & patch || Math.abs(above - col) === 1) continue;
      at[row] = row * side + col;
      if (look(row + 1, cols | (1 << col), used | patch)) return true;
    }
    return false;
  };
  return look(0, 0, 0) ? at : null;
}

function besides(side: number, c: number): number[] {
  const col = c % side;
  return [c - side, c + side, col > 0 ? c - 1 : -1, col < side - 1 ? c + 1 : -1].filter((n) => n >= 0 && n < side * side);
}

/** Whether a patch is still all in one piece without this square. */
function holdsWithout(side: number, patches: number[], without: number): boolean {
  const mine = patches.flatMap((p, c) => (p === patches[without] && c !== without ? [c] : []));
  if (mine.length === 0) return false;
  const seen = new Set([mine[0]]);
  for (const c of seen) for (const n of besides(side, c)) if (n !== without && patches[n] === patches[without]) seen.add(n);
  return seen.size === mine.length;
}

function crabRows(side: number, rand: () => number): number[] {
  for (;;) {
    const cols = shuffle(Array.from({ length: side }, (_, i) => i), rand);
    if (cols.every((c, i) => i === 0 || Math.abs(c - cols[i - 1]) > 1)) return cols.map((c, row) => row * side + c);
  }
}

/** Patches grown out from the crabs, a square at a time, until the beach is covered. */
function growPatches({ side, smallest }: CrabSize, crabs: number[], rand: () => number): number[] {
  const patches = Array.from({ length: side * side }, () => -1);
  crabs.forEach((c, i) => (patches[c] = i));
  // Some grow faster than others, so there are small ones to start on.
  const pull = crabs.map(() => 0.15 + rand());
  let left = side * side - side;
  // Everybody up to the smallest first, so none gets boxed in before it's big enough.
  for (let size = 1; size < smallest; size++) {
    crabs.forEach((_, i) => {
      const mine = patches.flatMap((p, at) => (p === i ? [at] : []));
      const to = shuffle(mine.flatMap((m) => besides(side, m)).filter((n) => patches[n] === -1), rand)[0];
      if (to === undefined) return;
      patches[to] = i;
      left--;
    });
  }
  while (left > 0) {
    const c = Math.floor(rand() * patches.length);
    if (patches[c] === -1) continue;
    const to = besides(side, c)[Math.floor(rand() * besides(side, c).length)];
    if (patches[to] !== -1 || rand() > pull[patches[c]]) continue;
    patches[to] = patches[c];
    left--;
  }
  return patches;
}

const REPAIRS = 60;

/**
 * The beach a seed deals. Grown, then put right: while there is another answer, a square
 * that answer uses is handed to the patch next door. Kept once it can all be worked out.
 */
export function crabBeach(seed: string, level?: Level): CrabBeach {
  const size = atLevel<CrabSize>(CRAB_LEVELS, level);
  const { side, smallest } = size;
  const rand = mulberry32(seedFrom(`crabs:${seed}`));
  for (;;) {
    const crabs = crabRows(side, rand);
    const patches = growPatches(size, crabs, rand);
    const big = (c: number) => patches.filter((p) => p === patches[c]).length;
    for (let i = 0; i < REPAIRS; i++) {
      const other = otherAnswer({ side, patches }, crabs);
      if (!other) {
        if (crabs.every((c) => big(c) >= smallest) && workOutCrabs({ side, patches }).length === side) return { side, patches, crabs };
        break;
      }
      const swaps = shuffle(
        other
          .filter((c) => !crabs.includes(c) && big(c) > smallest && holdsWithout(side, patches, c))
          .flatMap((c) => besides(side, c).filter((n) => patches[n] !== patches[c]).map((n) => [c, patches[n]])),
        rand,
      );
      if (swaps.length === 0) break;
      patches[swaps[0][0]] = swaps[0][1];
    }
  }
}
