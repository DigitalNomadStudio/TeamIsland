"use server";

/** Buried Treasure from a player's phone: dig a square, and tell the tribe. Who is asking comes from the sign-in. */
import { nowMs } from "@/modules/game-core";
import { getAdminMessaging } from "@/lib/firebase/admin";
import { whoIsAsking } from "@/lib/firebase/caller-server";
import { isInSeason } from "@/lib/firebase/councils-server";
import { serviceSender } from "@/lib/firebase/notify-server";
import { digFor, sayFromMap } from "@/lib/firebase/treasure-server";

type Answer<T = object> = ({ ok: true } & T) | { ok: false; message: string };

async function inSeason(idToken: string, seasonId: string) {
  const who = await whoIsAsking(idToken);
  if (!who.ok) return who;
  return (await isInSeason(who.db, who.uid, seasonId)) ? who : { ok: false as const, message: "You are not in this season." };
}

/** Where the nearest bag is comes back with the map, not here. */
export async function digHere(idToken: string, seasonId: string, instanceId: string, square: number): Promise<Answer<{ bag: boolean }>> {
  const who = await inSeason(idToken, seasonId);
  if (!who.ok) return who;
  const answer = await digFor(who.db, who.uid, seasonId, instanceId, square, nowMs());
  return answer.ok ? { ok: true, bag: answer.dig.bag } : answer;
}

/** `hole` is the square they were counting from. */
export async function tellTribe(
  idToken: string,
  seasonId: string,
  instanceId: string,
  hole: number | null,
  body: string,
): Promise<Answer<{ held?: string }>> {
  const who = await inSeason(idToken, seasonId);
  if (!who.ok) return who;
  // The notification service has no local stand-in.
  const messaging = getAdminMessaging();
  const sender = messaging && !process.env.FIRESTORE_EMULATOR_HOST ? serviceSender(messaging) : null;
  const sent = await sayFromMap(who.db, sender, who.uid, seasonId, instanceId, hole, body, nowMs());
  if (!sent.ok) return { ok: false, message: sent.message ?? "That did not send." };
  return { ok: true, held: sent.held ? sent.message : undefined };
}
