/**
 * Bringing a newcomer onto the island, on the server. The rules are game
 * core's `admit`; this reads the season, writes the result in one go, has the
 * host welcome them, and opens their rooms.
 */
import type { Firestore } from "firebase-admin/firestore";
import { admit, type Player, type Season, type Tribe } from "@/modules/game-core";
import { paths } from "./collections";
import { hostAnnounce, syncRooms } from "./chats-server";
import type { PushSender } from "./notify-server";

export interface AdmitAnswer {
  ok: boolean;
  message: string;
}

/** Whether this person runs the season: the organiser, or an offsider. */
export async function runsSeason(db: Firestore, uid: string, seasonId: string): Promise<boolean> {
  const season = await db.doc(paths.season(seasonId)).get();
  if (!season.exists) return false;
  if ((season.data() as Season).organiserId === uid) return true;
  const me = await db.doc(paths.player(seasonId, uid)).get();
  return me.exists && (me.data() as Player).role === "offsider";
}

export async function admitPlayer(
  db: Firestore,
  sender: PushSender | null,
  seasonId: string,
  playerId: string,
  replacingId: string | undefined,
  nowMs: number,
): Promise<AdmitAnswer> {
  const result = await db.runTransaction(async (tx) => {
    const seasonSnap = await tx.get(db.doc(paths.season(seasonId)));
    if (!seasonSnap.exists) return { ok: false as const, message: "That season is not there." };
    const season = seasonSnap.data() as Season;
    const players = (await tx.get(db.collection(paths.players(seasonId)))).docs.map((d) => d.data() as Player);
    const tribes = (await tx.get(db.collection(paths.tribes(seasonId)))).docs.map((d) => d.data() as Tribe);

    const answer = admit({ season, players, tribes, playerId, replacingId, nowMs });
    if (!answer.ok) return answer;

    tx.set(db.doc(paths.player(seasonId, answer.player.id)), answer.player);
    tx.set(db.doc(`${paths.tribes(seasonId)}/${answer.tribe.id}`), { memberIds: answer.tribe.memberIds }, { merge: true });
    if (answer.replaced) {
      tx.set(db.doc(paths.player(seasonId, answer.replaced.id)), { replacedBy: answer.player.id }, { merge: true });
    }
    return { ...answer, season };
  });

  if (!result.ok) return { ok: false, message: result.message };

  // Their rooms open and the island hears about it. Neither can undo the
  // arrival, so they run after it has been written.
  await syncRooms(db, seasonId, nowMs);
  await hostAnnounce(db, sender, result.season, "newcomer", result.player.displayName, nowMs);

  const who = result.player.displayName;
  return {
    ok: true,
    message: result.replaced
      ? `${who} takes ${result.replaced.displayName}'s place in ${result.tribe.name}.`
      : `${who} is on the island, in ${result.tribe.name}.`,
  };
}
