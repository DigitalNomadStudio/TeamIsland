/**
 * Who is asking. Every server action starts the same way: is there a database
 * behind this build, and whose sign-in is this? The answer comes from the
 * sign-in token, never from what the phone says about itself.
 *
 * Server only.
 */
import type { Firestore } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb, getAdminMessaging } from "./admin";
import { serviceSender, type PushSender } from "./notify-server";

export type Caller =
  | { ok: true; db: Firestore; uid: string; sender: PushSender | null }
  | { ok: false; message: string };

export async function whoIsAsking(idToken: string): Promise<Caller> {
  const db = getAdminDb();
  const auth = getAdminAuth();
  if (!db || !auth) return { ok: false, message: "Invites are not running on this build yet." };
  let uid: string;
  try {
    uid = (await auth.verifyIdToken(idToken)).uid;
  } catch {
    return { ok: false, message: "Your sign-in has run out. Sign in again." };
  }
  const messaging = getAdminMessaging();
  return { ok: true, db, uid, sender: messaging ? serviceSender(messaging) : null };
}
