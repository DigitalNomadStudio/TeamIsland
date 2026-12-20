/**
 * Buried Treasure: where the bags are, what a dig tells you, and which tribe won.
 *
 * Les's idea, 20 December 2026. Tribe against tribe over a full day. Everybody gets three
 * digs, one each in the morning, at lunch and at night, and a dig says how far it is to the
 * nearest bag. One tribe's digs all go on one map.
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

/** Squares per dig and digs per bag. Set by playing it out: a good tribe gets there on its last few digs. */
const SQUARES_PER_DIG = 4.4;
const DIGS_PER_BAG = 2.25;

/** Moves between two squares, going up, down, left and right. */
export function squaresApart(map: Pick<TreasureMap, "columns">, a: number, b: number): number {
  const { columns } = map;
  return Math.abs((a % columns) - (b % columns)) + Math.abs(Math.floor(a / columns) - Math.floor(b / columns));
}

/** The map for a tribe with this many digs between them. More digs, more ground and more bags. */
export function treasureMap(seed: string, digs: number): TreasureMap {
  const rand = mulberry32(seedFrom(`treasure:${seed}`));
  const side = Math.min(10, Math.max(6, Math.round(Math.sqrt(digs * SQUARES_PER_DIG))));
  const wanted = Math.max(2, Math.round(digs / DIGS_PER_BAG));
  for (;;) {
    const map: TreasureMap = { columns: side, rows: side, bags: [] };
    // A few tries for each bag, then start the map again, so it can't paint itself into a corner.
    for (let tries = 0; tries < wanted * 20 && map.bags.length < wanted; tries++) {
      const at = Math.floor(rand() * side * side);
      // Not side by side, so finding one never gives away the next.
      if (map.bags.every((b) => squaresApart(map, at, b) > 2)) map.bags.push(at);
    }
    if (map.bags.length === wanted) return map;
  }
}

export const bagsFound = (map: TreasureMap, dug: number[]): number => map.bags.filter((b) => dug.includes(b)).length;

/**
 * How far a hole is from the nearest bag still in the ground. Nothing at a bag that has been
 * dug up, and null once they all have. It is worked out fresh each time, so when a bag comes
 * up every number on the map moves on to the next one and none of them is ever out of date.
 */
export function bagIsAway(map: TreasureMap, hole: number, dug: number[]): number | null {
  if (map.bags.includes(hole)) return 0;
  const left = map.bags.filter((b) => !dug.includes(b));
  return left.length === 0 ? null : Math.min(...left.map((b) => squaresApart(map, hole, b)));
}

/** The squares a hole is pointing at: every one that far away and not dug yet. A bag is under at least one. */
export function pointsAt(map: TreasureMap, hole: number, dug: number[]): number[] {
  const away = bagIsAway(map, hole, dug);
  if (!away) return [];
  return squares(map).filter((s) => !dug.includes(s) && squaresApart(map, hole, s) === away);
}

const squares = (map: TreasureMap): number[] => Array.from({ length: map.columns * map.rows }, (_, i) => i);

/**
 * Where a pretend player digs: somewhere the numbers don't rule out, and more often than not
 * somewhere several of them point at. `sense` is how often they stop to work it out.
 */
export function pretendDig(map: TreasureMap, dug: number[], seed: string, sense: number): number {
  const rand = mulberry32(seedFrom(`dig:${seed}:${dug.length}`));
  const holes = dug.map((h) => ({ h, away: bagIsAway(map, h, dug) })).filter((x) => x.away);
  const open = squares(map).filter((s) => !dug.includes(s));
  const could = open.filter((s) => holes.every(({ h, away }) => squaresApart(map, h, s) >= (away as number)));
  const from = could.length > 0 ? could : open;
  const any = from[Math.floor(rand() * from.length)];
  if (rand() > sense) return any;
  const pointed = (s: number) => holes.filter(({ h, away }) => squaresApart(map, h, s) === away).length;
  const best = Math.max(...from.map(pointed));
  const top = from.filter((s) => pointed(s) === best);
  return top[Math.floor(rand() * top.length)];
}

/** One tribe's day: what it had found after each dig. */
export function pretendTribe(map: TreasureMap, digs: number, seed: string, sense: number): number[] {
  const dug: number[] = [];
  return Array.from({ length: digs }, () => {
    if (bagsFound(map, dug) < map.bags.length) dug.push(pretendDig(map, dug, seed, sense));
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
