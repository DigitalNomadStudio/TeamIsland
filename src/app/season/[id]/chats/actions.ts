"use server";

/**
 * What a phone can ask the server to do in the chats. Each one proves who is
 * asking with the player's sign-in token, then hands over to chats-server,
 * which is the only code that writes a message. That is what keeps the word
 * list where nobody can step around it.
 */
import { nowMs } from "@/modules/game-core";
import { getAdminAuth, getAdminDb, getAdminMessaging } from "@/lib/firebase/admin";
import {
  markSeen,
  postMessage,
  reportLine,
  startRoom,
  syncRooms,
  type ReportResult,
  type SendResult,
  type StartResult,
} from "@/lib/firebase/chats-server";
import { serviceSender } from "@/lib/firebase/notify-server";

const NOT_RUNNING = "The chats are not running on this build yet.";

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

/**
 * The notification service has no local stand-in, so against the emulators
 * nothing is sent; the buzz is still decided and recorded.
 */
function sender() {
  const messaging = getAdminMessaging();
  return messaging && !process.env.FIRESTORE_EMULATOR_HOST ? serviceSender(messaging) : null;
}

/** Opening the chat list brings the rooms up to date with the season. */
export async function openChats(idToken: string, seasonId: string): Promise<{ ok: boolean; message?: string }> {
  const who = await whoIsAsking(idToken);
  if ("error" in who) return { ok: false, message: who.error };
  await syncRooms(who.db, seasonId, nowMs());
  return { ok: true };
}

export async function sendChat(idToken: string, seasonId: string, roomId: string, body: string): Promise<SendResult> {
  const who = await whoIsAsking(idToken);
  if ("error" in who) return { ok: false, message: who.error };
  const result = await postMessage(who.db, sender(), who.uid, seasonId, roomId, body, nowMs());
  // Who was buzzed is the server's business, not the sender's.
  return { ok: result.ok, message: result.message, held: result.held, id: result.id };
}

export async function reportChat(
  idToken: string,
  seasonId: string,
  roomId: string,
  messageId: string,
): Promise<ReportResult> {
  const who = await whoIsAsking(idToken);
  if ("error" in who) return { ok: false, message: who.error };
  return reportLine(who.db, who.uid, seasonId, roomId, messageId, nowMs());
}

export async function seenChat(idToken: string, seasonId: string, roomId: string): Promise<void> {
  const who = await whoIsAsking(idToken);
  if ("error" in who) return;
  await markSeen(who.db, who.uid, seasonId, roomId, nowMs());
}

export async function startChat(
  idToken: string,
  seasonId: string,
  kind: "private" | "alliance",
  otherIds: string[],
): Promise<StartResult> {
  const who = await whoIsAsking(idToken);
  if ("error" in who) return { ok: false, message: who.error };
  return startRoom(who.db, who.uid, seasonId, kind, otherIds, nowMs());
}
