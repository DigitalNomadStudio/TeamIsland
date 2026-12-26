/**
 * A live season's challenges on the server: opened on their day, entered once
 * per player, and read back as a ladder.
 *
 * Thin, like council on the server. The challenge engine decides what is due,
 * what the instance is, whether an entry is accepted and what it scores; this
 * file reads the season, writes what it is handed, and stamps with the
 * server's own clock so a phone cannot choose its own time.
 *
 * Takes the database as an argument so an emulator test can drive it.
 */
import { randomUUID } from "node:crypto";
import type { Firestore } from "firebase-admin/firestore";
import { activePlayers, exilePlayers, type Player, type Season, type SeasonPlan } from "@/modules/game-core";
import {
  digsWaiting,
  digsLanded,
  duePicks,
  entriesInside,
  entryIdFor,
  fenceFor,
  fitsGrid,
  getChallenge,
  groupStage,
  groupTodo,
  insideFence,
  isOpen,
  isPastDeadline,
  ladderFor,
  letterGrid,
  pickChallenges,
  instanceFromPick,
  planAsDealt,
  scoredTogether,
  slotOf,
  takeAnswer,
  takeEntry,
  type ChallengeInstance,
  type Entry,
  type EntryCheck,
  type PickedChallenge,
} from "@/modules/challenge-engine";
import { paths } from "./collections";

/** Seasons whose challenges run. A draft has no players to enter them. */
const RUNNING = ["running", "final"];

/** A photo is kept small enough to sit in one document beside the entry. */
export const MAX_PHOTO_CHARS = 400_000;

export const instanceDoc = (db: Firestore, seasonId: string, instanceId: string) =>
  db.doc(`${paths.challenges(seasonId)}/${instanceId}`);
export const entryDoc = (db: Firestore, seasonId: string, entryId: string) =>
  db.doc(`${paths.entries(seasonId)}/${entryId}`);
/** The proof photo, apart from the entry so a ladder read does not drag every picture along. */
export const proofDoc = (db: Firestore, seasonId: string, entryId: string) =>
  db.doc(`${paths.season(seasonId)}/entryProofs/${entryId}`);

/** Who is in play, with the tribe they are in. A player's own tribe field first, the tribe lists as a fallback. */
export async function inPlayWithTribes(
  db: Firestore,
  seasonId: string,
): Promise<{ players: Player[]; inPlay: { id: string; tribeId?: string }[] }> {
  const [playerSnap, tribeSnap] = await Promise.all([
    db.collection(paths.players(seasonId)).get(),
    db.collection(paths.tribes(seasonId)).get(),
  ]);
  const players = playerSnap.docs.map((d) => d.data() as Player);
  const tribes = tribeSnap.docs.map((d) => d.data() as { id: string; memberIds?: string[]; exile?: boolean });
  const tribeOf = (id: string) => tribes.find((t) => !t.exile && t.memberIds?.includes(id))?.id;
  const inPlay = activePlayers(players).map((p) => ({ id: p.id, tribeId: p.tribeId ?? tribeOf(p.id) }));
  return { players, inPlay };
}

/** The season's draw. The same season and players always give the same one. */
function seasonPicks(season: Season, seasonId: string, players: Player[]): PickedChallenge[] {
  const active = activePlayers(players);
  return pickChallenges({
    plan: season.plan,
    packIds: season.setup?.packIds ?? [],
    playerCount: season.setup?.playerCount ?? active.length,
    unit: season.plan.unit,
    // Exile Island does the same challenge, so their consent counts too.
    photoConsentComplete: [...active, ...exilePlayers(players)].every((p) => p.photoConsent),
    pairsPossible: true,
    seed: seasonId,
    junior: season.setup?.junior,
    anyLength: season.testSeason,
  }).picks;
}

/** The plan with the deadlines the draw gives it, for saying one out loud as it opens. */
export function dealtPlan(season: Season, seasonId: string, players: Player[]): SeasonPlan {
  return planAsDealt(season.plan, seasonPicks(season, seasonId, players));
}

/** The plan with the deadlines of whatever has opened, for working out what has closed. */
export function openedPlan(plan: SeasonPlan, instances: ChallengeInstance[]): SeasonPlan {
  return planAsDealt(
    plan,
    instances.map((i) => ({ periodIndex: i.periodIndex, slot: slotOf(i), deadlineAt: i.deadlineAt })),
  );
}

/**
 * Open whatever challenges have come due. Safe to call from every clock tick
 * and every page load: an instance's id is its slot, and it is created inside
 * a transaction, so two callers open it once.
 */
export async function openDueChallenges(db: Firestore, seasonId: string, nowMs: number): Promise<string[]> {
  const seasonSnap = await db.doc(paths.season(seasonId)).get();
  if (!seasonSnap.exists) return [];
  const season = seasonSnap.data() as Season;
  if (!RUNNING.includes(season.status)) return [];

  const opened = (await db.collection(paths.challenges(seasonId)).select().get()).docs.map((d) => d.id);
  const { players, inPlay } = await inPlayWithTribes(db, seasonId);
  const exileIds = exilePlayers(players).map((p) => p.id);
  const picks = seasonPicks(season, seasonId, players);

  const made: string[] = [];
  for (const pick of duePicks(picks, nowMs, opened)) {
    const challenge = getChallenge(pick.challengeId);
    if (!challenge) continue;
    // Nobody out yet means nobody to fight for the way back.
    if (pick.kind === "return-duel" && exileIds.length === 0) continue;
    const instance = instanceFromPick({
      pick,
      seasonId,
      challenge,
      inPlay,
      merged: season.merged,
      exileIds,
      easier: season.setup?.junior,
    });
    const ref = instanceDoc(db, seasonId, instance.id);
    const created = await db.runTransaction(async (tx) => {
      if ((await tx.get(ref)).exists) return false;
      tx.set(ref, instance);
      return true;
    });
    if (created) made.push(instance.id);
  }
  return made;
}

export async function seasonInstances(db: Firestore, seasonId: string): Promise<ChallengeInstance[]> {
  const snap = await db.collection(paths.challenges(seasonId)).get();
  return snap.docs
    .map((d) => d.data() as ChallengeInstance)
    .sort((a, b) => a.opensAt.localeCompare(b.opensAt));
}

/** Whose phones buzz for the digs that land after the first round. Somebody who has left hears nothing. */
export async function digRounds(db: Firestore, seasonId: string, stillIn: string[], nowMs: number) {
  const open = (await seasonInstances(db, seasonId)).filter((i) => i.digsAt && isOpen(i, new Date(nowMs).toISOString()));
  return open.flatMap((i) =>
    (i.digsAt ?? []).slice(1).flatMap((at, n) => {
      if (at >= i.deadlineAt) return [];
      const before = new Date(Date.parse(at) - 1).toISOString();
      const toIds = [...i.eligiblePlayerIds, ...(i.exilePlayerIds ?? [])].filter(
        (id) => stillIn.includes(id) && digsLanded(i, id, at) > digsLanded(i, id, before),
      );
      return [{ instanceId: i.id, round: n + 1, at, toIds }];
    }),
  );
}

export async function instanceEntries(db: Firestore, seasonId: string, instanceId: string): Promise<Entry[]> {
  const snap = await db.collection(paths.entries(seasonId)).where("instanceId", "==", instanceId).get();
  return snap.docs.map((d) => d.data() as Entry);
}

export interface EntryInput {
  score: number;
  secondary?: number;
  partial?: boolean;
  twistMet?: boolean;
  localDate?: string;
  localTime?: string;
  /** A small JPEG, for a challenge that needs the camera. */
  photo?: string;
  /** For a challenge scored on everybody's answers, what this player put. Checked by `takeAnswer`. */
  answer?: unknown;
  /** The Long Word: the word the score came from. */
  word?: string;
}

/** One go. The server's clock stamps it, and a second go is refused. */
export async function enterFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  instanceId: string,
  input: EntryInput,
  nowMs: number,
): Promise<EntryCheck & { entry?: Entry }> {
  if (!Number.isFinite(input.score)) return { ok: false, message: "That score did not come through." };
  if (input.photo !== undefined) {
    if (!input.photo.startsWith("data:image/jpeg;base64,") || input.photo.length > MAX_PHOTO_CHARS) {
      return { ok: false, message: "That photo did not come through. Take it again." };
    }
  }
  const { players, inPlay } = await inPlayWithTribes(db, seasonId);
  const tribeId = inPlay.find((p) => p.id === uid)?.tribeId;
  const challengeOf = (await instanceDoc(db, seasonId, instanceId).get()).get("challengeId") as string | undefined;
  const format = challengeOf ? getChallenge(challengeOf)?.format : undefined;
  if (format && scoredTogether(format)) return answerFor(db, uid, seasonId, instanceId, input, players, tribeId, nowMs);

  return db.runTransaction(async (tx) => {
    const instanceSnap = await tx.get(instanceDoc(db, seasonId, instanceId));
    if (!instanceSnap.exists) return { ok: false, message: "That challenge is not open." };
    const instance = instanceSnap.data() as ChallengeInstance;
    const challenge = getChallenge(instance.challengeId);
    if (!challenge) return { ok: false, message: "That challenge is not open." };
    // Kilometres only ever come from a photo arriving through a link. See far-server.ts.
    if (challenge.format === "far-photo") return { ok: false, message: "Send your camera link for this one." };
    // Bags only ever come out of the map on the server. See treasure-server.ts.
    if (challenge.format === "treasure-dig") return { ok: false, message: "Dig on the map for this one." };

    const ref = entryDoc(db, seasonId, entryIdFor(instanceId, uid));
    if ((await tx.get(ref)).exists) return { ok: false, message: "You have had your go at this one." };

    // The ladder shows the word, so it has to be one the letters make and the score fits.
    const word = challenge.format === "word-grid" ? input.word?.toUpperCase() : undefined;
    if (challenge.format === "word-grid" && (!word || word.length !== input.score || !fitsGrid(word, letterGrid(instance.seed ?? instance.id)))) {
      return { ok: false, message: "That word did not come through. Send it again." };
    }

    const { entry, check } = takeEntry({
      instance,
      challenge,
      playerId: uid,
      tribeId,
      word,
      takenAt: new Date(nowMs).toISOString(),
      localDate: input.localDate,
      localTime: input.localTime,
      score: input.score,
      secondary: input.secondary,
      partial: input.partial,
      twistMet: input.twistMet,
    });
    if (!entry) return check;
    tx.set(ref, entry);
    if (input.photo) tx.set(proofDoc(db, seasonId, entry.id), { entryId: entry.id, image: input.photo });
    return { ...check, entry };
  });
}

/**
 * A go at a challenge scored on everybody's answers. The answer goes on the
 * entry with no score; the scores come at the deadline, from all of them.
 *
 * Best Caption and Who Said What come in two parts, so the second part joins
 * the entry the first part made, or makes one for somebody who missed part one.
 * Everybody's entries are read inside the transaction, because whether you can
 * have a question depends on whether somebody else just took it.
 */
async function answerFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  instanceId: string,
  input: EntryInput,
  players: Player[],
  tribeId: string | undefined,
  nowMs: number,
): Promise<EntryCheck & { entry?: Entry }> {
  const now = new Date(nowMs).toISOString();
  const names = Object.fromEntries(players.map((p) => [p.id, p.displayName]));
  return db.runTransaction(async (tx) => {
    const instanceSnap = await tx.get(instanceDoc(db, seasonId, instanceId));
    if (!instanceSnap.exists) return { ok: false, message: "That challenge is not open." };
    const instance = instanceSnap.data() as ChallengeInstance;
    const challenge = getChallenge(instance.challengeId);
    if (!challenge) return { ok: false, message: "That challenge is not open." };
    if (Date.parse(now) < Date.parse(instance.opensAt)) return { ok: false, message: "That challenge is not open yet." };

    const all = await tx.get(db.collection(paths.entries(seasonId)).where("instanceId", "==", instanceId));
    // Inside a fence, the other tribe's answers were never there.
    const entries = entriesInside(instance, all.docs.map((d) => d.data() as Entry), uid);
    const had = entries.find((e) => e.playerId === uid);
    const got = takeAnswer({
      challenge,
      instance: fenceFor(instance, uid),
      playerId: uid,
      mine: had?.answer,
      entries,
      raw: input.answer,
      names,
      now,
      newId: randomUUID().slice(0, 8),
    });
    if ("message" in got) return { ok: false, message: got.message };

    const ref = entryDoc(db, seasonId, entryIdFor(instanceId, uid));
    if (had) {
      tx.set(ref, { answer: got.answer }, { merge: true });
      return { ok: true, message: got.note, entry: { ...had, answer: got.answer } };
    }
    // The stamp and the checks are the same as any entry's. The score is not
    // known yet, so it stays empty until the deadline.
    const { entry, check } = takeEntry({
      instance,
      challenge,
      playerId: uid,
      tribeId,
      takenAt: now,
      localDate: input.localDate,
      localTime: input.localTime,
      score: 0,
      twistMet: true,
    });
    if (!entry) return check;
    const waiting: Entry = { ...entry, score: null, secondary: null, status: "submitted", answer: got.answer };
    tx.set(ref, waiting);
    return { ...check, message: got.note ?? check.message, entry: waiting };
  });
}

/** Whether somebody still has something to do in an open challenge. */
export function stillToDo(i: ChallengeInstance, entries: Entry[], playerId: string, nowMs: number): boolean {
  if (ladderFor(i, playerId) === null) return false;
  const format = getChallenge(i.challengeId)?.format;
  if (format && scoredTogether(format)) {
    return groupTodo(format, fenceFor(i, playerId), entriesInside(i, entries, playerId), playerId, new Date(nowMs).toISOString()) !== null;
  }
  const mine = entries.find((e) => e.playerId === playerId);
  if (format === "treasure-dig") return digsWaiting(i, mine, playerId, new Date(nowMs).toISOString()) > 0;
  return !mine;
}

/** What a screen left open on a challenge checks for. When any of it changes, the screen loads again. */
export interface ChallengeBeat {
  closed: boolean;
  /** How many on your side of the fence have had their go. */
  in: number;
  /** Part two is on, for a challenge that has one. */
  partTwo: boolean;
}

export async function challengeBeatFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  instanceId: string,
  nowMs: number,
): Promise<ChallengeBeat | null> {
  const instance = (await instanceDoc(db, seasonId, instanceId).get()).data() as ChallengeInstance | undefined;
  if (!instance) return null;
  const side = insideFence(instance, uid);
  if (!side.includes(uid)) return null;
  const entries = await db.collection(paths.entries(seasonId)).where("instanceId", "==", instanceId).select("playerId").get();
  return {
    closed: isPastDeadline(instance, new Date(nowMs).toISOString()),
    partTwo: groupStage(instance, new Date(nowMs).toISOString()) === "two",
    in: entries.docs.filter((d) => side.includes(d.get("playerId") as string)).length,
  };
}

/**
 * The photo behind one entry. Your own any time; anybody else's once it has closed, and
 * only on your side of the fence.
 */
export async function entryPhotoFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  entryId: string,
  nowMs: number,
): Promise<string | null> {
  const entry = (await entryDoc(db, seasonId, entryId).get()).data() as Entry | undefined;
  if (!entry) return null;
  if (entry.playerId !== uid) {
    const instance = (await instanceDoc(db, seasonId, entry.instanceId).get()).data() as ChallengeInstance | undefined;
    if (!instance || !isPastDeadline(instance, new Date(nowMs).toISOString())) return null;
    if (!insideFence(instance, uid).includes(entry.playerId)) return null;
  }
  const proof = await proofDoc(db, seasonId, entryId).get();
  // One still waiting on whoever runs the season is for nobody else's eyes.
  return proof.get("held") || proof.get("gone") ? null : ((proof.get("image") as string | undefined) ?? null);
}
