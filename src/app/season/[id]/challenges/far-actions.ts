"use server";

/**
 * Faraway Friends from a player's phone: their link, how their photo is going, and looking at
 * photos. Who is asking comes from the sign-in, as everywhere else. What somebody holding
 * a link can do, with no account, is in `app/c/actions.ts`.
 */
import { nowMs } from "@/modules/game-core";
import { whoIsAsking } from "@/lib/firebase/caller-server";
import { isInSeason } from "@/lib/firebase/councils-server";
import {
  farPhotoFor,
  letPhotoThrough,
  makeCameraLink,
  myFar,
  overseerView,
  setStartTown,
  takeDownFarPhoto,
  type MyFar,
  type Overseen,
} from "@/lib/firebase/far-server";

type Answer<T = object> = ({ ok: true } & T) | { ok: false; message: string };

async function inSeason(idToken: string, seasonId: string) {
  const who = await whoIsAsking(idToken);
  if (!who.ok) return who;
  return (await isInSeason(who.db, who.uid, seasonId)) ? who : { ok: false as const, message: "You are not in this season." };
}

export async function makeMyLink(
  idToken: string,
  seasonId: string,
  instanceId: string,
  /** Straight off the phone. Left out for juniors, whose phones are never asked. */
  place?: unknown,
): Promise<Answer<{ token: string }>> {
  const who = await inSeason(idToken, seasonId);
  return who.ok ? makeCameraLink(who.db, who.uid, seasonId, instanceId, place, nowMs()) : who;
}

export async function checkMyLink(idToken: string, seasonId: string, instanceId: string): Promise<Answer<{ mine: MyFar }>> {
  const who = await inSeason(idToken, seasonId);
  return who.ok ? { ok: true, mine: await myFar(who.db, who.uid, seasonId, instanceId) } : who;
}

export async function loadFarPhoto(idToken: string, seasonId: string, entryId: string): Promise<string | null> {
  const who = await inSeason(idToken, seasonId);
  return who.ok ? farPhotoFor(who.db, who.uid, seasonId, entryId, nowMs()) : null;
}

export async function takeDownPhoto(idToken: string, seasonId: string, entryId: string): Promise<Answer> {
  const who = await inSeason(idToken, seasonId);
  return who.ok ? takeDownFarPhoto(who.db, who.uid, seasonId, entryId) : who;
}

// For whoever runs a junior season. Nothing shows these until the junior switch is on, and
// each one checks who is asking.

export async function loadOverseen(idToken: string, seasonId: string, instanceId: string): Promise<Overseen | null> {
  const who = await inSeason(idToken, seasonId);
  return who.ok ? overseerView(who.db, who.uid, seasonId, instanceId) : null;
}

export async function setTown(idToken: string, seasonId: string, name: string, place: unknown): Promise<Answer> {
  const who = await inSeason(idToken, seasonId);
  return who.ok ? setStartTown(who.db, who.uid, seasonId, name, place) : who;
}

export async function letThrough(idToken: string, seasonId: string, entryId: string): Promise<Answer> {
  const who = await inSeason(idToken, seasonId);
  return who.ok ? letPhotoThrough(who.db, who.uid, seasonId, entryId) : who;
}
