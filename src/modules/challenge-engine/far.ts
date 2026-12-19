/**
 * Faraway Friends: the rules. Les's idea, 19 December 2026.
 *
 * Each player sends a camera link to somebody they know, as far away as they can, who
 * takes a photo of themselves at a landmark. The kilometres between the two are banked
 * for the player's tribe and the most kilometres wins. Maths alone decides it.
 *
 * Pure, like the rest of the module. Where a position comes from, where a photo is kept
 * and when either is thrown away belong to the server (`far-server.ts`); what a position
 * is worth and whether a photo counts are decided here.
 *
 * **What this can and can't prove.** The clock is the server's, so a late photo can't get
 * in. The position is whatever the phone said, and a phone can be told to lie. The bunker
 * is the check on that, the same as it is for every other number a phone sends in.
 */
import type { SeasonPlan } from "@/modules/game-core";
import { aggregateTribes } from "./tribes";
import type { Standing } from "./types";

/** Les's call, 19 December 2026: open for a full day, in the long game only. */
export const FAR_HOURS = 24;

/** Photos one link will take before it stops listening. Plenty for a fussy taker, no use to a pest. */
export const MAX_ARRIVALS = 10;

/** Days the photos stay up after the finale. */
export const PHOTO_DAYS_AFTER_FINALE = 14;

/** A phone this unsure of itself is guessing from the internet connection. */
const VAGUE_METRES = 50_000;

const EARTH_KM = 6371.0088;

export interface Place {
  lat: number;
  lng: number;
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Great-circle distance: the shortest way round the outside of the world. */
export function kmBetween(a: Place, b: Place): number {
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * The kilometres as they are banked: a tenth up close, so a mate across town is worth
 * something, and whole ones from a hundred up. What is shown is exactly what is added up.
 */
export function bankKm(km: number): number {
  return km < 100 ? Math.round(km * 10) / 10 : Math.round(km);
}

/** "16,872 km", "3.4 km". */
export function kmWords(km: number): string {
  return `${km.toLocaleString("en-AU", { maximumFractionDigits: 1 })} km`;
}

/**
 * A position off a phone, or null if it isn't one. Rounded to about a hundred metres
 * before anything else sees it: that is nothing over the distances here, and it means
 * nobody's front door is ever written down.
 */
export function readPlace(raw: unknown): Place | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { lat, lng, accuracy } = raw as Record<string, unknown>;
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  // Nought, nought is the sea off Africa, and what a phone says when it doesn't know.
  if (lat === 0 && lng === 0) return null;
  if (typeof accuracy === "number" && accuracy > VAGUE_METRES) return null;
  const near = (n: number) => Math.round(n * 1000) / 1000;
  return { lat: near(lat), lng: near(lng) };
}

/**
 * A junior's starting place: the town, and never where the child is. A tenth of a degree
 * is about ten kilometres. The PRD allows no location sharing for juniors.
 */
export function townPlace(place: Place): Place {
  const near = (n: number) => Math.round(n * 10) / 10;
  return { lat: near(place.lat), lng: near(place.lng) };
}

export type FarRefusal = "closed" | "not-yet-open" | "no-place" | "not-agreed" | "used-elsewhere" | "enough";

export const FAR_REFUSALS: Record<FarRefusal, string> = {
  closed: "This link has closed. Either the time ran out, or part of the link is missing.",
  "not-yet-open": "This link isn't open yet.",
  "no-place": "Your phone didn't say where you are, so the photo can't count. Turn location on and try again.",
  "not-agreed": "You need to say yes first.",
  "used-elsewhere": "You've already taken one of these for somebody else in the same game. One person can only help one player.",
  enough: "This link has had all the photos it can take.",
};

export interface FarArrival {
  opensAt: string;
  closesAt: string;
  /** The server's clock when it arrived. */
  arrivedAt: string;
  place: Place | null;
  agreed: boolean;
  /** Whose link this is. */
  playerId: string;
  /** Who this phone has already taken a photo for in this challenge, if anybody. */
  helpedAlready?: string;
  /** Photos this link has already taken. */
  arrivals: number;
}

/** Does this photo count? Null when it does. */
export function checkArrival(a: FarArrival): FarRefusal | null {
  const at = Date.parse(a.arrivedAt);
  if (!(at <= Date.parse(a.closesAt))) return "closed";
  if (at < Date.parse(a.opensAt)) return "not-yet-open";
  if (!a.agreed) return "not-agreed";
  if (a.helpedAlready !== undefined && a.helpedAlready !== a.playerId) return "used-elsewhere";
  if (a.arrivals >= MAX_ARRIVALS) return "enough";
  if (!a.place) return "no-place";
  return null;
}

/** The longer one counts. Level keeps the first, which was there in time to be beaten. */
export function beatsBanked(banked: number | null | undefined, km: number): boolean {
  return banked === null || banked === undefined || km > banked;
}

/** "Les", from "Les Hornery". All a contact is ever told about who is playing. */
export function firstName(displayName: string): string {
  return displayName.trim().split(/\s+/)[0] || "Your friend";
}

/** The finale is one step after the last council. Photos go two weeks after that. */
export function photosGoneBy(plan: Pick<SeasonPlan, "periods" | "unit">, fallback: string): string {
  const day = 86_400_000;
  const last = plan.periods.map((p) => p.council?.at).filter((at): at is string => !!at).at(-1) ?? fallback;
  const finale = Date.parse(last) + (plan.unit === "week" ? 7 : 1) * day;
  return new Date(finale + PHOTO_DAYS_AFTER_FINALE * day).toISOString();
}

export interface FarLine {
  playerId: string;
  tribeId: string;
  /** Null when no photo came back. */
  km: number | null;
  /** In the tribe's best few. Somebody further down the bigger tribe isn't. */
  counts: boolean;
}

export interface FarTally {
  /** How many from each tribe are counted: everybody in the smaller one. */
  best: number;
  /** Best first. */
  tribes: { tribeId: string; km: number; rank: number }[];
  /** Everybody, in the order the host reads them out. */
  lines: FarLine[];
}

/**
 * Both tribes added up, each on its best n, where n is the size of the smaller one. It is
 * the same roll-up that decides who goes to council, so the two can't disagree.
 */
export function farTally(args: {
  players: { id: string; tribeId: string }[];
  /** Kilometres banked. Anybody left out sent nothing back. */
  km: Record<string, number>;
  tribeIds: string[];
}): FarTally {
  const players = args.players.filter((p) => args.tribeIds.includes(p.tribeId));
  const standings: Standing[] = players.map((p) => ({
    playerId: p.id,
    rank: 0,
    value: args.km[p.id] ?? null,
    state: args.km[p.id] === undefined ? "did-not-submit" : "scored",
  }));
  const rolled = aggregateTribes({
    standings,
    tribeOf: Object.fromEntries(players.map((p) => [p.id, p.tribeId])),
    tribeIds: args.tribeIds,
    mode: "highest",
    aggregate: "sum-of-best-n",
    missed: "zero",
  });

  const sides = args.tribeIds.map((tribeId) =>
    players
      .filter((p) => p.tribeId === tribeId)
      .sort((a, b) => (args.km[b.id] ?? -1) - (args.km[a.id] ?? -1) || a.id.localeCompare(b.id)),
  );
  const best = Math.min(...sides.map((s) => s.length).filter((n) => n > 0));
  const ranked = sides.map((side) =>
    side.map((p, i): FarLine => ({ playerId: p.id, tribeId: p.tribeId, km: args.km[p.id] ?? null, counts: i < best })),
  );

  // Shortest first, a tribe at a time, so the lead swaps and the big one is kept for last.
  const lines: FarLine[] = [];
  const longest = Math.max(0, ...ranked.map((side) => side.length));
  for (let i = longest - 1; i >= 0; i--) for (const side of ranked) if (side[i]) lines.push(side[i]);

  return {
    best: Number.isFinite(best) ? best : 0,
    tribes: rolled.map((t) => ({ tribeId: t.tribeId, km: t.value, rank: t.rank })),
    lines,
  };
}
