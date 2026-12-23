/**
 * Buried Treasure in a real season: when the digs land, who can dig now, and which tribe won.
 *
 * `treasure.ts` makes the map and says what a dig tells you. This is a whole tribe on one map,
 * over a day, each on their own phone. The map itself is only ever on the server.
 *
 * Pure. The caller passes the time in.
 */
import { ISLAND_TIME_ZONE } from "@/modules/game-core";
import { DIGS_EACH, bagsFound, digsEach, nearestBag, treasureMap, type TreasureMap } from "./treasure";
import type { ChallengeInstance, Entry } from "./types";

const HOUR_MS = 3_600_000;
/** Morning, lunch and night, by the island's clock. */
const HANDED_OUT_AT = [8, 12, 19];
/** Digs never land closer together than this. */
const APART_MS = 3 * HOUR_MS;

/** Exile Island digs on a map of its own, and it is nobody's tribe. */
export const EXILE_SIDE = "exile";

const islandHour = (ms: number) =>
  Number(new Intl.DateTimeFormat("en-AU", { timeZone: ISLAND_TIME_ZONE, hour: "2-digit", hourCycle: "h23" }).format(new Date(ms)));

/**
 * When each dig lands. The first is there when it opens, so nobody opens it to nothing. The
 * others come at the next of morning, lunch and night. One that opens at eight at night lands
 * the rest at breakfast and at lunch. Where they wouldn't all land before it closes, which only
 * a test season does, they are spread evenly instead.
 */
export function digTimes(opensAt: string, deadlineAt: string): string[] {
  const [opens, closes] = [Date.parse(opensAt), Date.parse(deadlineAt)];
  let times = [opens];
  for (let at = Math.floor(times[0] / HOUR_MS) * HOUR_MS; times.length < DIGS_EACH; at += HOUR_MS) {
    if (at - times[times.length - 1] >= APART_MS && HANDED_OUT_AT.includes(islandHour(at))) times.push(at);
  }
  if (times[times.length - 1] >= closes) times = times.map((_, n) => opens + Math.floor(((closes - opens) * n) / DIGS_EACH));
  return times.map((ms) => new Date(ms).toISOString());
}

type Dug = Pick<ChallengeInstance, "opensAt" | "digsAt" | "eligiblePlayerIds" | "exilePlayerIds" | "tribeOf">;

/** Whose map this player digs on: their tribe's, or Exile Island's. */
export function digSideOf(instance: Dug, playerId: string): string | null {
  if (instance.exilePlayerIds?.includes(playerId)) return EXILE_SIDE;
  return instance.eligiblePlayerIds.includes(playerId) ? (instance.tribeOf?.[playerId] ?? null) : null;
}

/** Everybody digging on one map. Frozen when it opened. */
export function diggersOn(instance: Dug, side: string): string[] {
  return side === EXILE_SIDE
    ? (instance.exilePlayerIds ?? [])
    : instance.eligiblePlayerIds.filter((id) => digSideOf(instance, id) === side);
}

/** The tribes digging against each other. */
export function digTribes(instance: Dug): string[] {
  return [...new Set(instance.eligiblePlayerIds.map((id) => digSideOf(instance, id)))].filter((s): s is string => s !== null).sort();
}

/** The most players on any one tribe's map, which is what the digs and the map are sized on. */
function biggest(instance: Dug, side: string): number {
  if (side === EXILE_SIDE) return diggersOn(instance, side).length;
  return Math.max(...digTribes(instance).map((t) => diggersOn(instance, t).length));
}

/** One side's map. `secret` is drawn on the server and never leaves it. */
export function sideMap(instance: Dug, side: string, secret: string): TreasureMap {
  return treasureMap(`${secret}:${side}`, DIGS_EACH * biggest(instance, side));
}

/** How many digs have been handed to this player so far. Somebody in a smaller tribe gets their extra ones early. */
export function digsLanded(instance: Dug, playerId: string, now: string): number {
  const side = digSideOf(instance, playerId);
  if (side === null) return 0;
  const players = diggersOn(instance, side);
  const mine = digsEach(players.length, biggest(instance, side))[players.indexOf(playerId)];
  const times = instance.digsAt ?? [instance.opensAt];
  return Array.from({ length: mine }, (_, n) => times[n % times.length]).filter((at) => Date.parse(at) <= Date.parse(now)).length;
}

/** One hole, as the server keeps it. */
export interface Dig {
  by: string;
  square: number;
  at: string;
  bag: boolean;
  /** The nearest bag from here, for the digger and nobody else. Null once they were all up. */
  next: number | null;
  /** They have told their tribe the way. */
  told?: boolean;
}

const usedBy = (digs: Dig[], playerId: string) => digs.filter((d) => d.by === playerId).length;

export const digsReady = (instance: Dug, digs: Dig[], playerId: string, now: string): number =>
  Math.max(0, digsLanded(instance, playerId, now) - usedBy(digs, playerId));

/** How many this player has waiting, going by their entry, for a screen that has no map in front of it. */
export function digsWaiting(instance: Dug, entry: Pick<Entry, "answer"> | undefined, playerId: string, now: string): number {
  const used = entry?.answer?.kind === "digs" ? entry.answer.used : 0;
  return Math.max(0, digsLanded(instance, playerId, now) - used);
}

export type DigTurn = "dig" | "none" | "somebody-else";

/**
 * Whether this player can dig now. Whoever just dug can see the next bag, so somebody else has
 * to be the one to dig it. That is let go when nobody else has a dig, or when more have landed
 * since, so a tribe is never stuck behind somebody who isn't there.
 */
export function digTurn(args: { instance: Dug; side: string; digs: Dig[]; playerId: string; stillIn: string[]; now: string }): DigTurn {
  const { instance, side, digs, playerId, stillIn, now } = args;
  if (digsReady(instance, digs, playerId, now) === 0) return "none";
  const last = digs[digs.length - 1];
  if (last?.by !== playerId) return "dig";
  if (digsLanded(instance, playerId, now) > digsLanded(instance, playerId, last.at)) return "dig";
  const others = diggersOn(instance, side).filter((id) => id !== playerId && stillIn.includes(id));
  return others.some((id) => digsReady(instance, digs, id, now) > 0) ? "somebody-else" : "dig";
}

/** Dig a square. Null when it is off the map or somebody got there first, and no dig is spent. */
export function digSquare(map: TreasureMap, digs: Dig[], by: string, square: number, at: string): Dig | null {
  const dug = digs.map((d) => d.square);
  if (!Number.isInteger(square) || square < 0 || square >= map.columns * map.rows || dug.includes(square)) return null;
  return { by, square, at, bag: map.bags.includes(square), next: nearestBag(map, square, [...dug, square]) };
}

export const allFound = (map: TreasureMap, digs: Dig[]): boolean => bagsFound(map, digs.map((d) => d.square)) === map.bags.length;

/**
 * The tribes, best first. More bags wins, and level goes to whoever got there first. Two that
 * can't be separated share a rank. `secondary` on an entry is when its last bag came up.
 */
export function rankDigs(instance: Dug, entries: Entry[]): { tribeId: string; bags: number; rank: number }[] {
  const rows = digTribes(instance).map((tribeId) => {
    const mine = entries.filter((e) => e.status === "scored" && digSideOf(instance, e.playerId) === tribeId);
    return {
      tribeId,
      bags: mine.reduce((n, e) => n + (e.score ?? 0), 0),
      last: Math.max(0, ...mine.filter((e) => (e.score ?? 0) > 0).map((e) => e.secondary ?? 0)),
    };
  });
  const better = (a: (typeof rows)[number], b: (typeof rows)[number]) => b.bags - a.bags || a.last - b.last;
  return rows.sort(better).map((r) => ({ tribeId: r.tribeId, bags: r.bags, rank: rows.filter((o) => better(o, r) < 0).length + 1 }));
}
