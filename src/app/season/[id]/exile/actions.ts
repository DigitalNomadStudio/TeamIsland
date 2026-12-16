"use server";

/**
 * What a phone can ask the server to do on Exile Island. Each one proves who is
 * asking with the player's sign-in token, then hands over: exile-view works out
 * what this person may see, exile-server does what they asked.
 */
import { nowMs } from "@/modules/game-core";
import { getAdminAuth, getAdminDb, getAdminMessaging } from "@/lib/firebase/admin";
import { chooseTwistFor, sendExileMessageFor, type ExileAnswer } from "@/lib/firebase/exile-server";
import { exileViewFor, type ExileView } from "@/lib/firebase/exile-view";
import { serviceSender } from "@/lib/firebase/notify-server";

const NOT_RUNNING = "Exile Island is not running on this build yet.";

type Asker = { db: NonNullable<ReturnType<typeof getAdminDb>>; uid: string } | { error: string };

async function whoIsAsking(idToken: string): Promise<Asker> {
  const db = getAdminDb();
  const auth = getAdminAuth();
  if (!db || !auth) return { error: NOT_RUNNING };
  try {
    return { db, uid: (await auth.verifyIdToken(idToken)).uid };
  } catch {
    return { error: "Your sign-in has run out. Sign in again." };
  }
}

/** The notification service has no local stand-in, so against the emulators nothing is sent. */
function sender() {
  const messaging = getAdminMessaging();
  return messaging && !process.env.FIRESTORE_EMULATOR_HOST ? serviceSender(messaging) : null;
}

export async function loadExile(idToken: string, seasonId: string): Promise<ExileView> {
  const who = await whoIsAsking(idToken);
  if ("error" in who) return { ok: false, message: who.error };
  return exileViewFor(who.db, who.uid, seasonId, nowMs());
}

export async function chooseExileTwist(
  idToken: string,
  seasonId: string,
  period: number,
  effect: string,
): Promise<ExileAnswer> {
  const who = await whoIsAsking(idToken);
  if ("error" in who) return { ok: false, message: who.error };
  return chooseTwistFor(who.db, who.uid, seasonId, period, effect, nowMs());
}

export async function sendExileMessage(idToken: string, seasonId: string, body: string): Promise<ExileAnswer> {
  const who = await whoIsAsking(idToken);
  if ("error" in who) return { ok: false, message: who.error };
  return sendExileMessageFor(who.db, sender(), who.uid, seasonId, body, nowMs());
}
