/**
 * Buried Treasure: where the bags are, what a dig tells you, and which tribe won.
 *
 * Les's idea, 20 December 2026. Tribe against tribe over a full day. Everybody gets three
 * digs, one each in the morning, at lunch and at night. A dig tells the digger, and nobody
 * else, how far away the nearest bag is and in which direction. They can't dig it themselves,
 * so it only comes up if they tell somebody who can.
 *
 * Pure and seeded. No clock reads.
 */
import { mulberry32, seedFrom } from "./generate";

export interface TreasureMap {
  columns: number;
  rows: number;
  /** The squares with a bag under them, counted along the rows from the top left. */
  bags: number[];
}

export const DIGS_EACH = 3;
/** When each dig is handed out, as hours from when it opens. */
export const DIG_HOURS = [0, 4, 11];
export const TREASURE_HOURS = 24;

/**
 * Squares per dig and digs per bag. Two bags for every three digs, so a tribe has to find one with
 * every single dig to be done before the night ones land.
 */
const SQUARES_PER_DIG = 3.6;
const DIGS_PER_BAG = 1.5;
/** Any more of the map than this and there is nowhere left to bury them apart. */
const MOST_OF_MAP = 0.3;

/** Moves between two squares, going up, down, left and right. */
export function squaresApart(map: Pick<TreasureMap, "columns">, a: number, b: number): number {
  const { columns } = map;
  return Math.abs((a % columns) - (b % columns)) + Math.abs(Math.floor(a / columns) - Math.floor(b / columns));
}

/** The map for a tribe with this many digs between them. More digs, more ground and more bags. */
export function treasureMap(seed: string, digs: number): TreasureMap {
  const rand = mulberry32(seedFrom(`treasure:${seed}`));
  const side = Math.min(10, Math.max(6, Math.round(Math.sqrt(digs * SQUARES_PER_DIG))));
  const wanted = Math.min(Math.floor(side * side * MOST_OF_MAP), Math.round(digs / DIGS_PER_BAG));
  for (;;) {
    const map: TreasureMap = { columns: side, rows: side, bags: [] };
    // A few tries for each bag, then start the map again, so it can't paint itself into a corner.
    for (let tries = 0; tries < wanted * 20 && map.bags.length < wanted; tries++) {
      const at = Math.floor(rand() * side * side);
      // Not side by side, so the next one always takes a message.
      if (map.bags.every((b) => squaresApart(map, at, b) > 1)) map.bags.push(at);
    }
    if (map.bags.length === wanted) return map;
  }
}

export const bagsFound = (map: TreasureMap, dug: number[]): number => map.bags.filter((b) => dug.includes(b)).length;

export type Way = "north" | "north-east" | "east" | "south-east" | "south" | "south-west" | "west" | "north-west";

export interface Clue {
  away: number;
  way: Way;
  /** Every square that far off in that direction and not dug yet. A bag is under at least one. */
  squares: number[];
}

/** The eight directions are the four plain ones and everything in between them. */
function wayTo(columns: number, from: number, to: number): Way {
  const across = Math.sign((to % columns) - (from % columns));
  const down = Math.sign(Math.floor(to / columns) - Math.floor(from / columns));
  const upDown = ["north", "", "south"][down + 1];
  const leftRight = ["west", "", "east"][across + 1];
  return [upDown, leftRight].filter(Boolean).join("-") as Way;
}

/** What the digger is told: the nearest bag still in the ground. Null once they are all up. */
export function clueFrom(map: TreasureMap, hole: number, dug: number[]): Clue | null {
  const left = map.bags.filter((b) => !dug.includes(b));
  if (left.length === 0) return null;
  const nearest = left.reduce((a, b) => (squaresApart(map, hole, b) < squaresApart(map, hole, a) ? b : a));
  const away = squaresApart(map, hole, nearest);
  const way = wayTo(map.columns, hole, nearest);
  return {
    away,
    way,
    squares: squares(map).filter((s) => !dug.includes(s) && squaresApart(map, hole, s) === away && wayTo(map.columns, hole, s) === way),
  };
}

/** Squares somebody named, and how many digs had been made when they named them. */
export interface Tip {
  squares: number[];
  after: number;
}

/** What is left of a tip. Nothing, once a bag has come up from it. */
export function stillOpen(map: TreasureMap, tip: Tip, dug: number[]): number[] {
  if (dug.slice(tip.after).some((s) => tip.squares.includes(s) && map.bags.includes(s))) return [];
  return tip.squares.filter((s) => !dug.includes(s));
}

const squares = (map: TreasureMap): number[] => Array.from({ length: map.columns * map.rows }, (_, i) => i);

/** What a square is called, the way anybody would type it: D7 is four across and seven down. */
export const squareName = (map: Pick<TreasureMap, "columns">, at: number): string =>
  `${String.fromCharCode(65 + (at % map.columns))}${Math.floor(at / map.columns) + 1}`;

/**
 * Where a pretend player digs: a square that as many of their tribe's tips as possible agree
 * on. `heard` is how often they read the messages first, and otherwise they dig anywhere.
 */
export function pretendDig(map: TreasureMap, dug: number[], tips: number[][], seed: string, heard: number): number {
  const rand = mulberry32(seedFrom(`dig:${seed}:${dug.length}`));
  const told = rand() < heard ? [...new Set(tips.flat())] : [];
  const named = (s: number) => tips.filter((t) => t.includes(s)).length;
  const most = Math.max(0, ...told.map(named));
  const from = told.length > 0 ? told.filter((s) => named(s) === most) : squares(map).filter((s) => !dug.includes(s));
  return from[Math.floor(rand() * from.length)];
}

/** One tribe's day, each player digging in turn: what it had found after each dig. */
export function pretendTribe(map: TreasureMap, players: number, seed: string, heard: number): number[] {
  const dug: number[] = [];
  const tips: Tip[] = [];
  return Array.from({ length: players * DIGS_EACH }, (_, i) => {
    if (bagsFound(map, dug) < map.bags.length) {
      // Nobody digs their own clue.
      const others = tips.filter((_, d) => d % players !== i % players).map((t) => stillOpen(map, t, dug));
      dug.push(pretendDig(map, dug, others, seed, heard));
      tips.push({ squares: clueFrom(map, dug[i], dug)?.squares ?? [], after: i + 1 });
    }
    return bagsFound(map, dug);
  });
}

/**
 * Which tribe won, from when each of its bags came up. More bags wins. Level, it is whoever
 * got there first, so finding the lot before the other tribe wins without a rule of its own.
 */
export function treasureWinner(ours: number[], theirs: number[]): "us" | "them" | "level" {
  if (ours.length !== theirs.length) return ours.length > theirs.length ? "us" : "them";
  const [us, them] = [Math.max(0, ...ours), Math.max(0, ...theirs)];
  return us === them ? "level" : us < them ? "us" : "them";
}

/**
 * The digs each player in a tribe gets. Both tribes have the same number to spend, however
 * many players they have left, so the smaller one shares the extra out. Les's rule on uneven
 * tribes, 10 December 2026: being a player down is no advantage to anybody.
 */
export function digsEach(players: number, biggerTribe: number): number[] {
  const total = DIGS_EACH * Math.max(players, biggerTribe);
  return Array.from({ length: players }, (_, i) => Math.floor(total / players) + (i < total % players ? 1 : 0));
}
