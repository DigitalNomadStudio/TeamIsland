/**
 * The pretend half of Faraway Friends: where everybody's friends happen to live. Only the
 * people are made up. The kilometres are worked out by the same rules as a real season.
 */
import { bankKm, farTally, kmBetween, type Place } from "@/modules/challenge-engine";
import type { FarReveal, PhotoState } from "@/lib/firebase/far-server";

export interface FarAway extends Place {
  name: string;
  landmark: string;
}

/** Where the demo pretends you are. */
export const HOME: Place = { lat: -33.86, lng: 151.21 };

/** What you can pretend your own person is near. Close, middling, and about as far as it goes. */
export const PRETEND: FarAway[] = [
  { name: "Across town", landmark: "🗼", lat: -33.92, lng: 151.07 },
  { name: "Perth", landmark: "🌉", lat: -31.95, lng: 115.86 },
  { name: "Tokyo", landmark: "🗼", lat: 35.68, lng: 139.69 },
  { name: "London", landmark: "🎡", lat: 51.5, lng: -0.12 },
  { name: "Lisbon", landmark: "🏰", lat: 38.72, lng: -9.14 },
];

const THEIRS: FarAway[] = [
  { name: "Wollongong", landmark: "⛱️", lat: -34.42, lng: 150.89 },
  { name: "Hobart", landmark: "⛰️", lat: -42.88, lng: 147.33 },
  { name: "Auckland", landmark: "🗼", lat: -36.85, lng: 174.76 },
  { name: "Suva", landmark: "🌴", lat: -18.14, lng: 178.44 },
  { name: "Singapore", landmark: "🎡", lat: 1.35, lng: 103.82 },
  { name: "Cairo", landmark: "🐫", lat: 29.98, lng: 31.13 },
  { name: "New York", landmark: "🗽", lat: 40.69, lng: -74.04 },
  { name: "Easter Island", landmark: "🗿", lat: -27.12, lng: -109.35 },
];

export const kmFromHome = (place: Place): number => bankKm(kmBetween(HOME, place));

function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

export interface DemoFar {
  reveal: FarReveal;
  /** The pretend photos, by line. Yours isn't here. */
  postcards: Record<string, FarAway>;
}

/** You and three others against four, one of whom never got round to it. */
export function demoFar(seed: string, names: string[], mine: { km: number | undefined; photo: PhotoState; town?: string }): DemoFar {
  const places = [...THEIRS].sort((a, b) => hash(`${seed}:${a.name}`) - hash(`${seed}:${b.name}`));
  const forgot = names[names.length - 3];
  const players = [{ id: "you", tribeId: "ember" }, ...names.map((id, i) => ({ id, tribeId: i < 3 ? "ember" : "tide" }))];
  const postcards: Record<string, FarAway> = {};
  const km: Record<string, number> = mine.km === undefined ? {} : { you: mine.km };
  names.forEach((name, i) => {
    if (name === forgot) return;
    postcards[name] = places[i];
    km[name] = kmFromHome(places[i]);
  });
  const tally = farTally({ players, km, tribeIds: ["ember", "tide"] });
  const look = { ember: { name: "Ember", colour: "#e8622c" }, tide: { name: "Tide", colour: "#3f8fb0" } };
  return {
    postcards,
    reveal: {
      best: tally.best,
      tribes: tally.tribes.map((t) => ({ id: t.tribeId, km: t.km, rank: t.rank, ...look[t.tribeId as "ember" | "tide"] })),
      lines: tally.lines.map((l) => ({
        entryId: l.playerId,
        playerName: l.playerId === "you" ? "You" : l.playerId,
        mine: l.playerId === "you",
        tribeId: l.tribeId,
        km: l.km,
        struck: false,
        counts: l.counts,
        town: l.playerId === "you" ? mine.town : postcards[l.playerId]?.name,
        photo: l.playerId === "you" ? mine.photo : "there",
        canTakeDown: false,
      })),
    },
  };
}
