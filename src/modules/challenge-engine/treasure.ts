/**
 * Buried Treasure: where the bags are, what a dig tells you, and which tribe won.
 *
 * Les's idea, 20 December 2026. Tribe against tribe over a full day. Everybody gets three
 * digs, one each in the morning, at lunch and at night. A dig tells the digger, and nobody
 * else, the way to the nearest bag, and somebody else has to dig it. The last hole dug is the
 * one everybody counts from, and it's highlighted on the whole tribe's map.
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

const across = (map: Pick<TreasureMap, "columns">, from: number, to: number) => (to % map.columns) - (from % map.columns);
const down = (map: Pick<TreasureMap, "columns">, from: number, to: number) =>
  Math.floor(to / map.columns) - Math.floor(from / map.columns);

/** Steps between two squares when a step can go corner to corner. */
const stepsApart = (map: TreasureMap, a: number, b: number) => Math.max(Math.abs(across(map, a, b)), Math.abs(down(map, a, b)));

/** What the digger is pointed to: the nearest bag still in the ground. Null once they are all up. */
export function nearestBag(map: TreasureMap, hole: number, dug: number[]): number | null {
  const left = map.bags.filter((b) => !dug.includes(b));
  return left.length === 0 ? null : left.reduce((a, b) => (stepsApart(map, hole, b) < stepsApart(map, hole, a) ? b : a));
}

/**
 * The way from one square to another, like an old treasure map: corner to corner as far as that
 * goes, then straight. It only ever lands on one square, so a wrong one is somebody's own doing.
 */
export function directions(map: Pick<TreasureMap, "columns">, from: number, to: number): string {
  const [x, y] = [across(map, from, to), down(map, from, to)];
  const [upDown, leftRight] = [y < 0 ? "north" : "south", x < 0 ? "west" : "east"];
  const slanted = Math.min(Math.abs(x), Math.abs(y));
  const straight = Math.max(Math.abs(x), Math.abs(y)) - slanted;
  const leg = (n: number, way: string) => `${n} ${n === 1 ? "step" : "steps"} ${way}`;
  return [
    slanted > 0 ? leg(slanted, `${upDown}-${leftRight}`) : "",
    straight > 0 ? leg(straight, Math.abs(x) > Math.abs(y) ? leftRight : upDown) : "",
  ]
    .filter(Boolean)
    .join(", then ");
}

const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const PLAIN: Record<string, [number, number]> = {
  n: [0, -1], north: [0, -1], up: [0, -1],
  s: [0, 1], south: [0, 1], down: [0, 1],
  e: [1, 0], east: [1, 0], right: [1, 0],
  w: [-1, 0], west: [-1, 0], left: [-1, 0],
};
const WORDS = new RegExp(`\\b(?:\\d+|${NUMBERS.join("|")}|(?:north|south)[\\s-]*(?:east|west)|${Object.keys(PLAIN).join("|")}|[ns][ew])\\b`, "g");

/**
 * Where typed directions end up, for the pretend mates on the Try it page. It takes "2 steps
 * north-west, then 1 north", "2 nw 1 n", "north 2" and "up two, left one". "lost" when there's
 * no direction in it, and "sea" when it runs off the map. In a season a person reads it.
 */
export function follow(map: TreasureMap, from: number, text: string): number | "lost" | "sea" {
  const words = text.toLowerCase().replace(/['\u2019]/g, "").replace(/(\d)([a-z])/g, "$1 $2").match(WORDS) ?? [];
  const steps = words.map((word) => {
    const n = /^\d/.test(word) ? Number(word) : NUMBERS.indexOf(word);
    if (n >= 0) return n;
    if (PLAIN[word]) return PLAIN[word];
    const slant = word.replace(/[\s-]/g, "");
    const [x] = PLAIN[slant.length === 2 ? slant[1] : slant.slice(5)];
    return [x, PLAIN[slant.length === 2 ? slant[0] : slant.slice(0, 5)][1]] as [number, number];
  });
  if (!steps.some((s) => typeof s !== "number")) return "lost";
  // "North 2" ends on its number and "2 north" doesn't.
  if (typeof steps[steps.length - 1] === "number") steps.reverse();
  let [column, row] = [from % map.columns, Math.floor(from / map.columns)];
  let many = 1;
  for (const step of steps) {
    if (typeof step === "number") many = step;
    else {
      column += step[0] * many;
      row += step[1] * many;
      many = 1;
    }
  }
  return column < 0 || column >= map.columns || row < 0 || row >= map.rows ? "sea" : row * map.columns + column;
}

/**
 * Where you end up by getting the directions wrong: east for west, north for south, or a step
 * out. Where they said, if every way of getting it wrong is off the map or dug already.
 */
export function muddled(map: TreasureMap, from: number, to: number, dug: number[], seed: string): number {
  const [x, y] = [across(map, from, to), down(map, from, to)];
  const [x0, y0] = [from % map.columns, Math.floor(from / map.columns)];
  const wrong = [[-x, y], [x, -y], [x + Math.sign(x), y], [x, y + Math.sign(y)]]
    .map(([dx, dy]) => [x0 + dx, y0 + dy])
    .filter(([c, r]) => c >= 0 && c < map.columns && r >= 0 && r < map.rows)
    .map(([c, r]) => r * map.columns + c)
    .filter((s) => s !== to && !dug.includes(s));
  if (wrong.length === 0) return to;
  return wrong[Math.floor(mulberry32(seedFrom(`muddled:${seed}:${dug.length}`))() * wrong.length)];
}

/** Where a pretend player digs when they've been sent somewhere. `right` is how often they get there. */
export function pretendDig(map: TreasureMap, dug: number[], to: number, seed: string, right: number): number {
  const rand = mulberry32(seedFrom(`dig:${seed}:${dug.length}`));
  return rand() < right ? to : muddled(map, dug[dug.length - 1], to, dug, seed);
}

/** One tribe's day, each digging from the last one's hole: what it had found after each dig. */
export function pretendTribe(map: TreasureMap, digs: number, seed: string, right: number): number[] {
  const rand = mulberry32(seedFrom(`first:${seed}`));
  const dug = [Math.floor(rand() * map.columns * map.rows)];
  return Array.from({ length: digs }, (_, i) => {
    const to = i === 0 ? null : nearestBag(map, dug[dug.length - 1], dug);
    if (to !== null) dug.push(pretendDig(map, dug, to, seed, right));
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
