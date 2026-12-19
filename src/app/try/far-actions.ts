"use server";

/** The real two-phone try-out of Faraway Friends. Who is asking comes from the sign-in, and they only ever reach their own. */
import { nowMs } from "@/modules/game-core";
import { getAdminAuth } from "@/lib/firebase/admin";
import { whoIsAsking } from "@/lib/firebase/caller-server";
import type { MyFar } from "@/lib/firebase/far-server";
import { clearTest, makeTestLink, myTest, testPhoto } from "@/lib/firebase/far-test-server";

type Answer<T = object> = ({ ok: true } & T) | { ok: false; message: string };

export async function makeMyTest(idToken: string, place: unknown): Promise<Answer<{ token: string }>> {
  const who = await whoIsAsking(idToken);
  if (!who.ok) return who;
  const person = await getAdminAuth()?.getUser(who.uid).catch(() => undefined);
  return makeTestLink(who.db, who.uid, person?.displayName, place, nowMs());
}

export async function checkMyTest(idToken: string): Promise<Answer<{ mine: MyFar }>> {
  const who = await whoIsAsking(idToken);
  return who.ok ? { ok: true, mine: await myTest(who.db, who.uid, nowMs()) } : who;
}

export async function loadMyTestPhoto(idToken: string): Promise<string | null> {
  const who = await whoIsAsking(idToken);
  return who.ok ? testPhoto(who.db, who.uid, nowMs()) : null;
}

export async function clearMyTest(idToken: string): Promise<Answer> {
  const who = await whoIsAsking(idToken);
  if (!who.ok) return who;
  await clearTest(who.db, who.uid);
  return { ok: true };
}
