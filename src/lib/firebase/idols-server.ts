/**
 * Hidden idols on the server: who has the secret puzzle this week, their five minutes at
 * it, and playing an idol at council.
 *
 * Every rule is somebody else's. The challenge engine says who won the chance, the idols
 * module times the puzzle and voting decides what an idol does to a count. This keeps the
 * records, and it is careful about what it says: only the player themselves is ever told
 * how it went, and the code's answer never leaves here.
 *
 * Server only. Takes the database as an argument so the emulator test can drive it.
 */
import { randomUUID } from "node:crypto";
import type { Firestore } from "firebase-admin/firestore";
import type { Season } from "@/modules/game-core";
import { codeBroken, codedLine, isFenced, isPastDeadline, type ChallengeInstance } from "@/modules/challenge-engine";
import { chanceStage, idolsHeld, openPuzzle, takeGuess, type IdolChance, type IdolStage } from "@/modules/idols";
import { idolRefusal, type LiveCouncil } from "@/modules/voting";
import { seasonInstances } from "./challenges-server";
import { paths } from "./collections";
import { weekResultFor } from "./councils-server";

const idolsOf = (db: Firestore, seasonId: string) => db.collection(paths.idols(seasonId));
const chanceDoc = (db: Firestore, seasonId: string, period: number) => idolsOf(db, seasonId).doc(`p${period}`);

/** This week's chance: from when the quick-fire closes until council starts. */
export interface IdolOffer {
  period: number;
  playerId: string;
  /** Set once they have opened it. */
  chance?: IdolChance;
}

export async function idolOfferFor(
  db: Firestore,
  seasonId: string,
  nowMs: number,
  known?: { season: Season; instances: ChallengeInstance[] },
): Promise<IdolOffer | null> {
  const season = known?.season ?? ((await db.doc(paths.season(seasonId)).get()).data() as Season | undefined);
  if (!season || season.merged) return null;
  const instances = known?.instances ?? (await seasonInstances(db, seasonId));
  const small = instances
    .filter((i) => isFenced(i) && isPastDeadline(i, new Date(nowMs).toISOString()))
    .sort((a, b) => b.periodIndex - a.periodIndex)[0];
  const council = small && season.plan.periods.find((p) => p.index === small.periodIndex)?.council;
  if (!council || nowMs >= Date.parse(council.at)) return null;
  const period = small.periodIndex;
  const chance = (await chanceDoc(db, seasonId, period).get()).data() as IdolChance | undefined;
  // Once it is opened it is theirs, whatever the bunker does to the ladder afterwards.
  if (chance) return { period, playerId: chance.playerId, chance };
  const [playerId] = (await weekResultFor(db, { ...season, id: seasonId }, period, nowMs)).clueIds;
  return playerId ? { period, playerId } : null;
}

/** Whether this offer is still waiting on its player. */
export function offerWaiting(offer: IdolOffer | null, nowMs: number): offer is IdolOffer {
  return !!offer && (!offer.chance || chanceStage(offer.chance, nowMs) === "playing");
}

export interface IdolView {
  stage: IdolStage;
  /** The coded line, while the clock is going. Never the answer. */
  coded?: string;
  leftMs?: number;
  /** How many idols they are holding. */
  held: number;
}

function viewOf(chance: IdolChance, held: number, nowMs: number): IdolView {
  const stage = chanceStage(chance, nowMs);
  if (stage !== "playing") return { stage, held };
  return {
    stage,
    held,
    coded: codedLine(chance.seed).coded,
    leftMs: Math.max(0, Date.parse(chance.endsAt) - nowMs),
  };
}

const heldBy = async (db: Firestore, seasonId: string, uid: string) =>
  idolsHeld(
    (await idolsOf(db, seasonId).where("playerId", "==", uid).get()).docs.map((d) => d.data() as IdolChance),
    uid,
  );

/** What one player's own screen may know. Everybody else gets the same "nothing". */
export async function idolViewFor(db: Firestore, uid: string, seasonId: string, nowMs: number): Promise<IdolView> {
  const [offer, idols] = await Promise.all([idolOfferFor(db, seasonId, nowMs), heldBy(db, seasonId, uid)]);
  if (!offer || offer.playerId !== uid) return { stage: "nothing", held: idols.length };
  return offer.chance ? viewOf(offer.chance, idols.length, nowMs) : { stage: "ready", held: idols.length };
}

/** Open the puzzle, which starts the clock. Opening it twice carries on with the same one. */
export async function openPuzzleFor(db: Firestore, uid: string, seasonId: string, nowMs: number): Promise<IdolView> {
  const offer = await idolOfferFor(db, seasonId, nowMs);
  if (!offer || offer.playerId !== uid) return { stage: "nothing", held: (await heldBy(db, seasonId, uid)).length };
  const ref = chanceDoc(db, seasonId, offer.period);
  const chance = await db.runTransaction(async (tx) => {
    const had = (await tx.get(ref)).data() as IdolChance | undefined;
    if (had) return had;
    const made = openPuzzle({ period: offer.period, playerId: uid, seed: randomUUID(), nowMs });
    tx.set(ref, made);
    return made;
  });
  if (chance.playerId !== uid) return { stage: "nothing", held: 0 };
  return viewOf(chance, (await heldBy(db, seasonId, uid)).length, nowMs);
}

export async function guessFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  words: string,
  nowMs: number,
): Promise<IdolView & { wrong?: boolean }> {
  const offer = await idolOfferFor(db, seasonId, nowMs);
  if (!offer?.chance || offer.playerId !== uid) return idolViewFor(db, uid, seasonId, nowMs);
  const ref = chanceDoc(db, seasonId, offer.period);
  const chance = await db.runTransaction(async (tx) => {
    const had = (await tx.get(ref)).data() as IdolChance;
    const next = takeGuess(had, codeBroken(codedLine(had.seed), words.slice(0, 200)), nowMs);
    if (next !== had) tx.set(ref, next);
    return next;
  });
  const view = viewOf(chance, (await heldBy(db, seasonId, uid)).length, nowMs);
  return view.stage === "playing" ? { ...view, wrong: true } : view;
}

/** A computer player has a go: it beats the puzzle or it doesn't, through the same door. */
export async function pretendPuzzleFor(db: Firestore, uid: string, seasonId: string, beats: boolean, nowMs: number) {
  const offer = await idolOfferFor(db, seasonId, nowMs);
  if (!offer || offer.playerId !== uid || offer.chance) return;
  await openPuzzleFor(db, uid, seasonId, nowMs);
  const ref = chanceDoc(db, seasonId, offer.period);
  if (!beats) {
    await ref.set({ result: "missed" }, { merge: true });
    return;
  }
  const { seed } = (await ref.get()).data() as IdolChance;
  await guessFor(db, uid, seasonId, codedLine(seed).plain, nowMs);
}

export interface IdolAtCouncil {
  held: number;
  /** Played at this one already. */
  played: boolean;
}

export async function idolAtCouncilFor(db: Firestore, uid: string, seasonId: string, councilId: string): Promise<IdolAtCouncil> {
  const mine = (await idolsOf(db, seasonId).where("playerId", "==", uid).get()).docs.map((d) => d.data() as IdolChance);
  return { held: idolsHeld(mine, uid).length, played: mine.some((c) => c.playedAt === councilId) };
}

/** Play one. Nobody hears about it until voting closes, and it can't be taken back. */
export async function playIdolFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  councilId: string,
  nowMs: number,
): Promise<{ ok: boolean; message?: string }> {
  return db.runTransaction(async (tx) => {
    const [council, all] = await Promise.all([
      tx.get(db.doc(`${paths.councils(seasonId)}/${councilId}`)),
      tx.get(idolsOf(db, seasonId)),
    ]);
    const chances = all.docs.map((d) => d.data() as IdolChance);
    const [idol] = idolsHeld(chances, uid);
    if (!idol) return { ok: false, message: "You don't have an idol to play." };
    if (!council.exists) return { ok: false, message: "That council is not open." };
    const played = chances.filter((c) => c.playedAt === councilId).map((c) => c.playerId);
    const why = idolRefusal(council.data() as LiveCouncil, uid, played, nowMs);
    if (why) return { ok: false, message: why };
    tx.set(chanceDoc(db, seasonId, idol.period), { playedAt: councilId }, { merge: true });
    return { ok: true };
  });
}
