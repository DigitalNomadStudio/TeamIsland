"use server";

/**
 * The roster's question to the server: bring a newcomer onto the island.
 * Who is asking comes from the sign-in token, never from the phone.
 */
import { nowMs } from "@/modules/game-core";
import { getAdminAuth, getAdminDb, getAdminMessaging } from "@/lib/firebase/admin";
import { admitPlayer, runsSeason, type AdmitAnswer } from "@/lib/firebase/roster-server";
import { serviceSender } from "@/lib/firebase/notify-server";

export async function bringIn(
  idToken: string,
  seasonId: string,
  playerId: string,
  replacingId?: string,
): Promise<AdmitAnswer> {
  const db = getAdminDb();
  const auth = getAdminAuth();
  if (!db || !auth) return { ok: false, message: "Bringing players in is not running on this build yet." };
  let uid: string;
  try {
    uid = (await auth.verifyIdToken(idToken)).uid;
  } catch {
    return { ok: false, message: "Your sign-in has run out. Sign in again." };
  }
  if (!(await runsSeason(db, uid, seasonId))) {
    return { ok: false, message: "Only the people running the season can bring somebody in." };
  }
  const messaging = getAdminMessaging();
  return admitPlayer(db, messaging ? serviceSender(messaging) : null, seasonId, playerId, replacingId, nowMs());
}
