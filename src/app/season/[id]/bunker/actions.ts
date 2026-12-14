"use server";

/**
 * The bunker, asked for from a phone. Who is asking comes from the sign-in
 * token, never from anything the phone says about itself: a panel vote is
 * secret until the ruling, and only the server reads it.
 */
import { nowMs } from "@/modules/game-core";
import type { BunkerGround, BunkerVerdict } from "@/modules/challenge-engine";
import { getAdminAuth, getAdminDb, getAdminMessaging } from "@/lib/firebase/admin";
import { isInSeason } from "@/lib/firebase/councils-server";
import { serviceSender } from "@/lib/firebase/notify-server";
import { getLineWriter } from "@/lib/host/writer-server";
import {
  askFor,
  backFor,
  bunkerBoardFor,
  voteFor,
  withdrawFor,
  type BunkerBoard,
} from "@/lib/firebase/bunker-server";

const NOT_RUNNING = "The bunker is not running on this build yet.";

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

/** Phones are only buzzed from a real deployment, never from the emulators. */
function sender() {
  const messaging = getAdminMessaging();
  return messaging && !process.env.FIRESTORE_EMULATOR_HOST ? serviceSender(messaging) : null;
}

type Answer = { ok: boolean; message?: string };

export async function loadBunker(idToken: string, seasonId: string): Promise<BunkerBoard> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) {
    return { ok: false, message: who.error, cases: [], panelOpen: false, panelSize: 0, onPanel: false };
  }
  return bunkerBoardFor(who.db, who.uid, seasonId, nowMs());
}

export async function askAboutEntry(
  idToken: string,
  seasonId: string,
  entryId: string,
  ground: BunkerGround,
  grounds: string,
): Promise<Answer & { caseId?: string }> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return { ok: false, message: who.error };
  return askFor(who.db, who.uid, seasonId, entryId, ground, grounds, nowMs());
}

export async function backCase(idToken: string, seasonId: string, caseId: string): Promise<Answer> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return { ok: false, message: who.error };
  return backFor(who.db, sender(), who.uid, seasonId, caseId, nowMs(), getLineWriter());
}

export async function withdrawCase(idToken: string, seasonId: string, caseId: string): Promise<Answer> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return { ok: false, message: who.error };
  return withdrawFor(who.db, who.uid, seasonId, caseId);
}

export async function voteOnCase(
  idToken: string,
  seasonId: string,
  caseId: string,
  verdict: BunkerVerdict,
): Promise<Answer> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return { ok: false, message: who.error };
  return voteFor(who.db, sender(), who.uid, seasonId, caseId, verdict, nowMs(), getLineWriter());
}
