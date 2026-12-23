/**
 * Players' selfies, on the server. Kept one to a document, apart from the players, so
 * reading the roster never drags the pictures along with it.
 *
 * Who may send one and who may be shown is gamification's to say. Consent is checked on
 * the way in and again on every read, so taking the tick off is enough to hide a face.
 *
 * Server only.
 */
import type { Firestore } from "firebase-admin/firestore";
import type { Player } from "@/modules/game-core";
import { facesToShow, selfieProblem } from "@/modules/gamification";
import { isComputer, pretendFace } from "@/modules/test-season";
import { paths } from "./collections";
import { isInSeason } from "./councils-server";

interface Selfie {
  playerId: string;
  image: string;
  takenAt: string;
}

export async function saveSelfieFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  image: unknown,
  nowMs: number,
): Promise<{ ok: boolean; message?: string }> {
  return db.runTransaction(async (tx) => {
    const playerDoc = db.doc(paths.player(seasonId, uid));
    const player = (await tx.get(playerDoc)).data() as Player | undefined;
    const problem = selfieProblem(player, image);
    if (problem) return { ok: false, message: problem };
    const takenAt = new Date(nowMs).toISOString();
    const selfie: Selfie = { playerId: uid, image: image as string, takenAt };
    tx.set(db.collection(paths.selfies(seasonId)).doc(uid), selfie);
    tx.update(playerDoc, { selfieAt: takenAt });
    return { ok: true };
  });
}

/** Every face this person may see. Nothing at all for somebody outside the season. */
export async function facesFor(db: Firestore, uid: string, seasonId: string): Promise<Record<string, string>> {
  if (!(await isInSeason(db, uid, seasonId))) return {};
  const [people, selfies] = await Promise.all([
    db.collection(paths.players(seasonId)).get(),
    db.collection(paths.selfies(seasonId)).get(),
  ]);
  const players = people.docs.map((d) => d.data() as Player);
  const kept = Object.fromEntries(selfies.docs.map((d) => [d.id, (d.data() as Selfie).image]));
  for (const p of players) if (isComputer(p.id)) kept[p.id] = pretendFace(p.id);
  return facesToShow(players, kept);
}
