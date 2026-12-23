/**
 * Buried Treasure on the server: one map for each tribe, and everybody's digs on it.
 *
 * The rules are the challenge engine's (`dig.ts`). This file keeps each side's map at
 * `seasons/{id}/treasure/{instance}_{side}`, which no phone can read, and gives a phone only
 * what it is allowed to know: the holes, both counts, and the way to the nearest bag from a
 * hole that player dug themselves.
 *
 * A dig is one transaction, so two people digging at once both count, and two on the same
 * square spend one dig between them. When a tribe finds its last bag the challenge closes there
 * and then, for both.
 *
 * Server only. Takes the database as an argument so an emulator test can drive it.
 */
import { randomUUID } from "node:crypto";
import type { DocumentReference, Firestore, Transaction } from "firebase-admin/firestore";
import { activePlayers, exilePlayers, type Player } from "@/modules/game-core";
import {
  EXILE_SIDE,
  allFound,
  bagsFound,
  digSideOf,
  digSquare,
  digTribes,
  digTurn,
  diggersOn,
  digsLanded,
  digsReady,
  entryIdFor,
  getChallenge,
  isOpen,
  isPastDeadline,
  rankDigs,
  sideMap,
  takeEntry,
  type ChallengeInstance,
  type Dig,
  type DigTurn,
  type Entry,
  type TreasureMap,
} from "@/modules/challenge-engine";
import { roomId } from "@/modules/messaging";
import { entryDoc, instanceDoc, instanceEntries } from "./challenges-server";
import { postMessage, type SendResult } from "./chats-server";
import { paths } from "./collections";
import type { PushSender } from "./notify-server";

const iso = (ms: number) => new Date(ms).toISOString();
type No = { ok: false; message: string };
const no = (message: string): No => ({ ok: false, message });

/** One side's map and everything dug on it. */
interface SideDoc {
  instanceId: string;
  side: string;
  map: TreasureMap;
  digs: Dig[];
}

const sideDoc = (db: Firestore, seasonId: string, instanceId: string, side: string): DocumentReference =>
  db.doc(`${paths.season(seasonId)}/treasure/${instanceId}_${side}`);

const isTreasure = (i: ChallengeInstance | undefined): i is ChallengeInstance =>
  !!i && getChallenge(i.challengeId)?.format === "treasure-dig";

/** The chat this side tells each other the way in. */
const chatFor = (seasonId: string, side: string) =>
  side === EXILE_SIDE ? roomId(seasonId, "exile") : roomId(seasonId, "tribe", side);

const squares = (digs: Dig[]) => digs.map((d) => d.square);

/** The side's map, made the first time anybody looks. What it is drawn from is made up here and written nowhere else. */
async function sideIn(tx: Transaction, db: Firestore, instance: ChallengeInstance, side: string): Promise<{ doc: SideDoc; fresh: boolean }> {
  const had = (await tx.get(sideDoc(db, instance.seasonId, instance.id, side))).data() as SideDoc | undefined;
  if (had) return { doc: had, fresh: false };
  return { doc: { instanceId: instance.id, side, map: sideMap(instance, side, randomUUID()), digs: [] }, fresh: true };
}

async function openSide(db: Firestore, instance: ChallengeInstance, side: string): Promise<SideDoc> {
  const ref = sideDoc(db, instance.seasonId, instance.id, side);
  const had = (await ref.get()).data() as SideDoc | undefined;
  if (had) return had;
  return db.runTransaction(async (tx) => {
    const { doc, fresh } = await sideIn(tx, db, instance, side);
    if (fresh) tx.set(ref, doc);
    return doc;
  });
}

async function people(db: Firestore, seasonId: string) {
  const players = (await db.collection(paths.players(seasonId)).get()).docs.map((d) => d.data() as Player);
  return {
    stillIn: [...activePlayers(players), ...exilePlayers(players)].map((p) => p.id),
    nameOf: (id: string) => players.find((p) => p.id === id)?.displayName ?? "A player",
  };
}

/** Everything a player's phone is told. Where a bag is only goes to whoever dug the hole it is nearest to. */
export interface TreasureView {
  columns: number;
  rows: number;
  /** How many are buried. */
  bags: number;
  holes: { square: number; bag: boolean; by: string; mine: boolean }[];
  /** How many the other tribe has. Left off on Exile Island, which is up against nobody. */
  theirs?: number;
  turn: DigTurn;
  /** Digs you can use now. */
  ready: number;
  /** When your next one lands. */
  nextAt?: string;
  /** The nearest bag from each of your own holes, while it is still in the ground. */
  secrets: { hole: number; bag: number }[];
  /** You have just dug, you can see a bag, and nobody has been told the way. */
  toTell?: number;
  /** The chat it is all said in. */
  roomId: string;
}

export async function treasureViewFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  instanceId: string,
  nowMs: number,
): Promise<TreasureView | null> {
  const instance = (await instanceDoc(db, seasonId, instanceId).get()).data() as ChallengeInstance | undefined;
  if (!isTreasure(instance) || !isOpen(instance, iso(nowMs))) return null;
  const side = digSideOf(instance, uid);
  if (side === null) return null;
  const other = digTribes(instance).find((t) => t !== side);
  const [mine, theirs, { stillIn, nameOf }] = await Promise.all([
    openSide(db, instance, side),
    side === EXILE_SIDE || !other ? null : openSide(db, instance, other),
    people(db, seasonId),
  ]);
  const { map, digs } = mine;
  const now = iso(nowMs);
  const dug = squares(digs);
  const secrets = digs.flatMap((d) => (d.by === uid && d.next !== null && !dug.includes(d.next) ? [{ hole: d.square, bag: d.next }] : []));
  const last = [...digs].reverse().find((d) => d.by === uid);
  const landed = digsLanded(instance, uid, now);
  return {
    columns: map.columns,
    rows: map.rows,
    bags: map.bags.length,
    holes: digs.map((d) => ({ square: d.square, bag: d.bag, by: nameOf(d.by), mine: d.by === uid })),
    theirs: theirs ? bagsFound(theirs.map, squares(theirs.digs)) : undefined,
    turn: digTurn({ instance, side, digs, playerId: uid, stillIn, now }),
    ready: digsReady(instance, digs, uid, now),
    nextAt: instance.digsAt?.find((at) => at > now && at < instance.deadlineAt && digsLanded(instance, uid, at) > landed),
    secrets,
    toTell: last && !last.told && secrets.some((s) => s.hole === last.square) ? last.square : undefined,
    roomId: chatFor(seasonId, side),
  };
}

export type DigAnswer = { ok: true; dig: Dig; over: boolean } | No;

/** Dig one square. The entry goes in with it, so the bags are always on the ladder as they stand. */
export async function digFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  instanceId: string,
  square: number,
  nowMs: number,
): Promise<DigAnswer> {
  const { stillIn } = await people(db, seasonId);
  const now = iso(nowMs);
  return db.runTransaction(async (tx): Promise<DigAnswer> => {
    const ref = instanceDoc(db, seasonId, instanceId);
    const instance = (await tx.get(ref)).data() as ChallengeInstance | undefined;
    if (!isTreasure(instance)) return no("That challenge is not open.");
    const challenge = getChallenge(instance.challengeId)!;
    const side = digSideOf(instance, uid);
    if (side === null || !stillIn.includes(uid)) return no("You are not in this challenge.");
    if (!isOpen(instance, now)) return no("It's over. No more digging.");

    const { doc } = await sideIn(tx, db, instance, side);
    const entryRef = entryDoc(db, seasonId, entryIdFor(instanceId, uid));
    const had = (await tx.get(entryRef)).data() as Entry | undefined;
    const turn = digTurn({ instance, side, digs: doc.digs, playerId: uid, stillIn, now });
    if (turn === "none") return no("You've used the digs you have for now.");
    if (turn === "somebody-else") return no("You can see that bag, so somebody else has to dig next. Tell them the way.");
    const dig = digSquare(doc.map, doc.digs, uid, square, now);
    if (!dig) return no("Somebody has dug that one already. Pick another. You still have your dig.");

    const digs = [...doc.digs, dig];
    const bags = digs.filter((d) => d.by === uid && d.bag).length;
    const lastBag = dig.bag ? nowMs - Date.parse(instance.opensAt) : (had?.secondary ?? 0);
    const answer = { kind: "digs" as const, used: digs.filter((d) => d.by === uid).length };
    if (had) tx.set(entryRef, { score: bags, secondary: lastBag, answer }, { merge: true });
    else {
      const { entry, check } = takeEntry({
        instance,
        challenge,
        playerId: uid,
        tribeId: instance.tribeOf?.[uid],
        takenAt: now,
        score: bags,
        secondary: lastBag,
        twistMet: true,
      });
      if (!entry) return no(check.message ?? "That dig did not go in. Try again.");
      tx.set(entryRef, { ...entry, answer });
    }
    tx.set(sideDoc(db, seasonId, instanceId, side), { ...doc, digs });
    // First to find the lot wins, so it is over for both tribes now and not at the deadline.
    const over = side !== EXILE_SIDE && allFound(doc.map, digs);
    if (over) tx.set(ref, { deadlineAt: now }, { merge: true });
    return { ok: true, dig, over };
  });
}

/**
 * Say something to the tribe from the map. It goes in the tribe's own chat like anything else
 * said there, and carries the hole it was counting from, so it still makes sense after
 * somebody else has dug.
 */
export async function sayFromMap(
  db: Firestore,
  sender: PushSender | null,
  uid: string,
  seasonId: string,
  instanceId: string,
  hole: number | null,
  body: string,
  nowMs: number,
): Promise<SendResult> {
  const instance = (await instanceDoc(db, seasonId, instanceId).get()).data() as ChallengeInstance | undefined;
  const side = isTreasure(instance) ? digSideOf(instance, uid) : null;
  if (!instance || side === null) return no("You are not in this challenge.");
  const ref = sideDoc(db, seasonId, instanceId, side);
  const { digs } = await openSide(db, instance, side);
  const from = digs.find((d) => d.square === hole);
  const sent = await postMessage(db, sender, uid, seasonId, chatFor(seasonId, side), body, nowMs, from && { instanceId, square: from.square });
  if (sent.ok && !sent.held && from?.by === uid && !from.told) {
    await db.runTransaction(async (tx) => {
      const doc = (await tx.get(ref)).data() as SideDoc;
      tx.update(ref, { digs: doc.digs.map((d) => (d.square === from.square ? { ...d, told: true } : d)) });
    });
  }
  return sent;
}

/** Once it is over: the maps, with everything on them. A tribe sees both; Exile Island sees its own. */
export interface TreasureReveal {
  /** Tribe against tribe only. Null when nothing could separate them on the map. */
  won?: "us" | "them" | null;
  sides: { name: string; mine: boolean; map: TreasureMap; dug: number[]; found: number }[];
}

export async function treasureRevealFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  instance: ChallengeInstance,
  nowMs: number,
): Promise<TreasureReveal | null> {
  if (!isTreasure(instance) || !isPastDeadline(instance, iso(nowMs))) return null;
  const mine = digSideOf(instance, uid);
  const tribes = digTribes(instance);
  const show = mine === EXILE_SIDE ? [EXILE_SIDE] : [...tribes].sort((a, b) => Number(b === mine) - Number(a === mine));
  const [docs, names, entries] = await Promise.all([
    Promise.all(show.map((side) => openSide(db, instance, side))),
    Promise.all(tribes.map(async (id) => [id, (await db.doc(`${paths.tribes(seasonId)}/${id}`).get()).get("name") as string | undefined] as const)),
    instanceEntries(db, seasonId, instance.id),
  ]);
  const nameOf = new Map(names);
  const top = rankDigs(instance, entries).filter((r) => r.rank === 1);
  return {
    won: mine === null || mine === EXILE_SIDE ? undefined : top.length !== 1 ? null : top[0].tribeId === mine ? "us" : "them",
    sides: docs.map((d) => ({
      name: d.side === EXILE_SIDE ? "Exile Island" : (nameOf.get(d.side) ?? "A tribe"),
      mine: d.side === mine,
      map: d.map,
      dug: squares(d.digs),
      found: bagsFound(d.map, squares(d.digs)),
    })),
  };
}

/** One map as the computer players of a test season need it. Never sent to a phone. */
export interface DigScene {
  side: string;
  map: TreasureMap;
  digs: Dig[];
  /** Who can dig now. */
  ready: string[];
  /** What the last digger told the tribe, if they have. */
  words?: string;
}

export async function digScenes(db: Firestore, instance: ChallengeInstance, nowMs: number): Promise<DigScene[]> {
  const { stillIn } = await people(db, instance.seasonId);
  const now = iso(nowMs);
  const sides = [...digTribes(instance), ...(instance.exilePlayerIds?.length ? [EXILE_SIDE] : [])];
  return Promise.all(
    sides.map(async (side) => {
      const { map, digs } = await openSide(db, instance, side);
      const last = digs[digs.length - 1];
      const said = last?.told
        ? await db.collection(`${paths.season(instance.seasonId)}/chats/${chatFor(instance.seasonId, side)}/messages`).where("hole.square", "==", last.square).get()
        : null;
      const words = said?.docs
        .map((d) => d.data() as { authorId: string; body: string; sentAt: string; hole?: { instanceId: string } })
        .filter((l) => l.hole?.instanceId === instance.id && l.authorId === last?.by)
        .sort((a, b) => b.sentAt.localeCompare(a.sentAt))[0]?.body;
      const ready = diggersOn(instance, side).filter(
        (id) => stillIn.includes(id) && digTurn({ instance, side, digs, playerId: id, stillIn, now }) === "dig",
      );
      return { side, map, digs, ready, words };
    }),
  );
}
