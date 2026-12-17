"use server";

/**
 * What a phone can ask the server to do at council. Each one proves who is
 * asking with the player's sign-in token, then hands over to councils-server,
 * which is the only code that touches a ballot.
 *
 * The answers are written for a player to read. None of them says how anybody
 * else voted, or whether they have.
 */
import { nowMs } from "@/modules/game-core";
import type { BallotCheck } from "@/modules/voting";
import { getAdminAuth, getAdminDb, getAdminMessaging } from "@/lib/firebase/admin";
import { castVoteFor, isInSeason, myVoteFor, tickSeason } from "@/lib/firebase/councils-server";
import { settleDueCases } from "@/lib/firebase/bunker-server";
import { serviceSender } from "@/lib/firebase/notify-server";
import { syncRooms } from "@/lib/firebase/chats-server";

const NOT_RUNNING = "Council is not running on this build yet.";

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
  if (!(await isInSeason(db, uid, seasonId))) {
    return { error: "You are not in this season." } as const;
  }
  return { db, uid } as const;
}

export async function castVote(
  idToken: string,
  seasonId: string,
  councilId: string,
  candidateId: string,
): Promise<BallotCheck> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return { ok: false, message: who.error };
  return castVoteFor(who.db, who.uid, seasonId, councilId, candidateId, nowMs());
}

export async function myVote(
  idToken: string,
  seasonId: string,
  councilId: string,
): Promise<string | null> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return null;
  return myVoteFor(who.db, who.uid, seasonId, councilId);
}

/** Move the season's council along to where the clock says it should be. */
export async function tickCouncils(
  idToken: string,
  seasonId: string,
): Promise<{ ok: boolean; message?: string }> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return { ok: false, message: who.error };
  const now = nowMs();
  const { torchesOut } = await tickSeason(who.db, seasonId, now, () => settleDueCases(who.db, sender(), seasonId, now, null));
  // The phones nudge council along too, so they move the rooms on the same step.
  if (torchesOut.length > 0) await syncRooms(who.db, seasonId, now);
  return { ok: true };
}
