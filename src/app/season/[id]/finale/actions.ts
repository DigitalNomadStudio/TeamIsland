"use server";

/**
 * What a phone can ask the server to do at the finale. Each one proves who is
 * asking with the player's sign-in token, then hands over to finale-server. The
 * answers are written for a player to read, and none of them says how a juror
 * voted, or whether a particular juror has.
 */
import { nowMs } from "@/modules/game-core";
import type { BallotCheck } from "@/modules/voting";
import { getAdminAuth, getAdminDb, getAdminMessaging } from "@/lib/firebase/admin";
import { isInSeason, tickSeason } from "@/lib/firebase/councils-server";
import {
  announceFinale,
  castJuryVoteFor,
  myJuryVoteFor,
  openFinaleFor,
  openJuryVoteFor,
  readVotesNowFor,
  sayToJuryFor,
  type Answer,
} from "@/lib/firebase/finale-server";
import { serviceSender } from "@/lib/firebase/notify-server";

const NOT_RUNNING = "The finale is not running on this build yet.";

const fail = (message?: string): Answer => ({ ok: false, message: message ?? NOT_RUNNING });

function sender() {
  const messaging = getAdminMessaging();
  return messaging && !process.env.FIRESTORE_EMULATOR_HOST ? serviceSender(messaging) : null;
}

async function whoIsAsking(idToken: string, seasonId: string) {
  const db = getAdminDb();
  const auth = getAdminAuth();
  if (!db || !auth) return { error: NOT_RUNNING } as const;
  let uid: string;
  try {
    uid = (await auth.verifyIdToken(idToken)).uid;
  } catch {
    return { error: "Your sign-in has run out. Sign in again." } as const;
  }
  if (!(await isInSeason(db, uid, seasonId))) return { error: "You are not in this season." } as const;
  return { db, uid } as const;
}

export async function openFinaleNow(idToken: string, seasonId: string): Promise<Answer> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return fail(who.error);
  return openFinaleFor(who.db, sender(), who.uid, seasonId, nowMs());
}

export async function sendWordsToJury(idToken: string, seasonId: string, body: string): Promise<Answer> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return fail(who.error);
  return sayToJuryFor(who.db, who.uid, seasonId, body, nowMs());
}

export async function openJuryVoteNow(idToken: string, seasonId: string): Promise<Answer> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return fail(who.error);
  return openJuryVoteFor(who.db, sender(), who.uid, seasonId, nowMs());
}

export async function castJuryVote(idToken: string, seasonId: string, candidateId: string): Promise<BallotCheck> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return { ok: false, message: who.error };
  return castJuryVoteFor(who.db, who.uid, seasonId, candidateId, nowMs());
}

export async function myJuryVote(idToken: string, seasonId: string): Promise<string | null> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return null;
  return myJuryVoteFor(who.db, who.uid, seasonId);
}

export async function readVotesNowAction(idToken: string, seasonId: string): Promise<Answer> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return fail(who.error);
  return readVotesNowFor(who.db, who.uid, seasonId, nowMs());
}

/** Move the jury vote along, and let the host say whatever is due. */
export async function tickFinale(idToken: string, seasonId: string): Promise<Answer> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return fail(who.error);
  const now = nowMs();
  await tickSeason(who.db, seasonId, now);
  await announceFinale(who.db, sender(), seasonId, now);
  return { ok: true };
}
