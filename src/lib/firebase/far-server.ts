/**
 * Faraway Friends on the server: the camera link, the photo that comes back, and throwing
 * away everything we said we would.
 *
 * The rules are the challenge engine's (`far.ts`). This file knows where things are kept:
 *
 * | Document | Holds | Gone |
 * | --- | --- | --- |
 * | `cameraLinks/{season_instance_player}` | The link, and where the player was | When the challenge closes |
 * | `cameraHelpers/{scrambled number}` | Which player a phone has helped | When the challenge closes |
 * | `seasons/{id}/entryProofs/{entry}` | The photo | When somebody takes it down, or two weeks after the finale |
 * | `photoReceipts/{token}` | Which photo a contact can take down | With the photo |
 *
 * Where the contact was is turned into kilometres and the name of the nearest town the
 * moment it arrives, and the spot itself is never written down. The town is kept with the
 * photo and shown with it, so a tribe all leaning on one person overseas can be seen. No phone reads any of these directly: the database
 * rules refuse, and everything goes through here.
 *
 * Server only. Takes the database as an argument so an emulator test can drive it.
 */
import { createHash, randomBytes } from "node:crypto";
import type { DocumentReference, Firestore, Query } from "firebase-admin/firestore";
import { townNear } from "@/modules/places";
import { ISLAND_TIME_ZONE, type Player, type Season, type Tribe } from "@/modules/game-core";
import {
  FAR_REFUSALS,
  JUNIOR_APPROVED,
  JUNIOR_CHALLENGES,
  bankKm,
  beatsBanked,
  checkArrival,
  cleanJpeg,
  entryIdFor,
  farTally,
  firstName,
  getChallenge,
  isOpen,
  isPastDeadline,
  kmBetween,
  ladderFor,
  photosGoneBy,
  readPlace,
  takeEntry,
  townPlace,
  type Challenge,
  type ChallengeInstance,
  type Entry,
  type Place,
} from "@/modules/challenge-engine";
import { MAX_PHOTO_CHARS, entryDoc, inPlayWithTribes, instanceDoc, instanceEntries, proofDoc } from "./challenges-server";
import { paths } from "./collections";

const JPEG = "data:image/jpeg;base64,";
/** 32 random bytes. Nobody guesses one, and there is nothing in it to read. */
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
export const isToken = (value: unknown): value is string => typeof value === "string" && TOKEN.test(value);
export const newToken = () => randomBytes(32).toString("base64url");
const iso = (ms: number) => new Date(ms).toISOString();

interface LinkDoc {
  token: string;
  seasonId: string;
  instanceId: string;
  playerId: string;
  /** Where the player was when they made it, or the town for a junior. */
  from: Place;
  expiresAt: string;
  arrivals: number;
}

/** The photo behind an entry. Same place and shape as any other proof, so the bunker can show it. */
interface FarProof {
  entryId: string;
  photoId: string;
  image?: string;
  /** The contact's way back to it, so it goes when the photo does. */
  receipt?: string;
  /** Junior only: nobody but whoever runs the season sees it yet. */
  held?: boolean;
  /** Somebody took it down. The kilometres stay. */
  gone?: boolean;
  /**
   * The nearest town. It outlasts a photo the game took down, or that would be the way to
   * hide it, and goes when the contact asks. Never kept for a junior, whose contact is family.
   */
  town?: string;
}

interface ReceiptDoc {
  seasonId: string;
  entryId: string;
  photoId: string;
  deleteAfter: string;
}

const linkDoc = (db: Firestore, seasonId: string, instanceId: string, playerId: string) =>
  db.doc(`cameraLinks/${seasonId}_${instanceId}_${playerId}`);
const helperDoc = (db: Firestore, instance: string, helper: string) =>
  db.doc(`cameraHelpers/${createHash("sha256").update(`${instance}:${helper}`).digest("hex")}`);
const receiptDoc = (db: Firestore, token: string) => db.doc(`photoReceipts/${token}`);
/** The town a junior season measures from. Only the organiser's phone is ever asked. */
const startTownDoc = (db: Firestore, seasonId: string) => db.doc(`${paths.season(seasonId)}/farawayFriends/startTown`);

/** Tests pass `juniorApproved` to prove the junior rules. Nothing in the app ever does. */
export interface FarOptions {
  juniorApproved?: boolean;
}

/** The challenge, if it is one of these and is allowed to run. */
function farChallenge(id: string, { juniorApproved = JUNIOR_APPROVED }: FarOptions = {}): Challenge | undefined {
  const challenge = getChallenge(id) ?? (juniorApproved ? JUNIOR_CHALLENGES.find((c) => c.id === id) : undefined);
  return challenge?.format === "far-photo" ? challenge : undefined;
}

const isJunior = (challenge: Challenge) => challenge.audience === "juniors";

type Answer<T = object> = ({ ok: true } & T) | { ok: false; message: string };
const no = (message: string): { ok: false; message: string } => ({ ok: false, message });

// ---------------------------------------------------------------------------
// The player
// ---------------------------------------------------------------------------

/**
 * Make this player's link, or hand back the one they've already got. One each, so where
 * they were standing is settled once: sending it on to somebody else from the other side
 * of town doesn't change what it's measured from.
 */
export async function makeCameraLink(
  db: Firestore,
  uid: string,
  seasonId: string,
  instanceId: string,
  rawPlace: unknown,
  nowMs: number,
  options?: FarOptions,
): Promise<Answer<{ token: string }>> {
  return db.runTransaction(async (tx): Promise<Answer<{ token: string }>> => {
    const instance = (await tx.get(instanceDoc(db, seasonId, instanceId))).data() as ChallengeInstance | undefined;
    const challenge = instance && farChallenge(instance.challengeId, options);
    if (!instance || !challenge || !isOpen(instance, iso(nowMs))) return no("This challenge isn't open.");
    if (ladderFor(instance, uid) === null) return no("You are not in this challenge.");

    const ref = linkDoc(db, seasonId, instanceId, uid);
    const existing = (await tx.get(ref)).data() as LinkDoc | undefined;
    if (existing) return { ok: true, token: existing.token };

    let from: Place | null;
    if (isJunior(challenge)) {
      // Whatever the phone sent is ignored. A junior's own position is never used or kept.
      from = ((await tx.get(startTownDoc(db, seasonId))).data() as { place: Place } | undefined)?.place ?? null;
      if (!from) return no("Your coach needs to set the starting town first.");
    } else {
      from = readPlace(rawPlace);
      if (!from) return no("Your phone didn't say where you are. Turn location on and try again.");
    }
    const link: LinkDoc = { token: newToken(), seasonId, instanceId, playerId: uid, from, expiresAt: instance.deadlineAt, arrivals: 0 };
    tx.set(ref, link);
    return { ok: true, token: link.token };
  });
}

export interface MyFar {
  /** Set once they have made a link, and until it closes. */
  token?: string;
  /** Banked so far. */
  km?: number;
  town?: string;
  photo: PhotoState;
}

/** Is there a photo, and can it be looked at? */
export type PhotoState = "none" | "there" | "held" | "gone";

const photoState = (proof: FarProof | undefined): PhotoState =>
  !proof ? "none" : proof.gone ? "gone" : proof.held ? "held" : "there";

export async function myFar(db: Firestore, uid: string, seasonId: string, instanceId: string): Promise<MyFar> {
  const entryId = entryIdFor(instanceId, uid);
  const [link, entry, proof] = await Promise.all([
    linkDoc(db, seasonId, instanceId, uid).get(),
    entryDoc(db, seasonId, entryId).get(),
    proofDoc(db, seasonId, entryId).get(),
  ]);
  return {
    token: (link.data() as LinkDoc | undefined)?.token,
    km: (entry.data() as Entry | undefined)?.score ?? undefined,
    town: (proof.data() as FarProof | undefined)?.town,
    photo: photoState(proof.data() as FarProof | undefined),
  };
}

// ---------------------------------------------------------------------------
// The contact, who is nobody to us but the holder of a link
// ---------------------------------------------------------------------------

/** Everything a contact is told. Nothing else about the season may be added to this. */
export interface LinkView {
  senderName: string;
  closesAt: string;
  /** When the photo is deleted, whatever happens. */
  photoGoneBy: string;
  /** The contact has to be a grown-up in the family, and a coach sees it first. */
  junior: boolean;
  /** Being tried out by one person, with no game behind it. See far-test-server.ts. */
  test?: boolean;
}

async function findLink(db: Firestore, token: string): Promise<LinkDoc | null> {
  if (typeof token !== "string" || !TOKEN.test(token)) return null;
  const snap = await db.collection("cameraLinks").where("token", "==", token).limit(1).get();
  return (snap.docs[0]?.data() as LinkDoc | undefined) ?? null;
}

const goneBy = (season: Season, instance: ChallengeInstance) => photosGoneBy(season.plan, instance.deadlineAt);

export async function openCameraLink(
  db: Firestore,
  token: string,
  nowMs: number,
  options?: FarOptions,
): Promise<Answer<{ link: LinkView }>> {
  const link = await findLink(db, token);
  // A made-up link and one that has run out get the same answer, so neither says anything.
  if (!link || nowMs > Date.parse(link.expiresAt)) return no(FAR_REFUSALS.closed);
  const [season, instance, player] = await Promise.all([
    db.doc(paths.season(link.seasonId)).get(),
    instanceDoc(db, link.seasonId, link.instanceId).get(),
    db.doc(paths.player(link.seasonId, link.playerId)).get(),
  ]);
  const open = instance.data() as ChallengeInstance | undefined;
  const challenge = open && farChallenge(open.challengeId, options);
  if (!open || !challenge || !season.exists || !player.exists) return no(FAR_REFUSALS.closed);
  return {
    ok: true,
    link: {
      senderName: firstName((player.data() as Player).displayName),
      closesAt: link.expiresAt,
      photoGoneBy: goneBy(season.data() as Season, open),
      junior: isJunior(challenge),
    },
  };
}

export interface PhotoInput {
  photo: string;
  /** Straight off the phone. Read, measured from and dropped. */
  place: unknown;
  /** They read what it is for and said yes. */
  agreed: boolean;
  /** A random number the contact's browser keeps, so one person helps one player. */
  helper: string;
}

/** The entry's own date and time, as the island would say them. */
function islandStamp(ms: number): { localDate: string; localTime: string } {
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: ISLAND_TIME_ZONE, ...options }).format(new Date(ms));
  return {
    localDate: part({ year: "numeric", month: "2-digit", day: "2-digit" }),
    localTime: part({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
  };
}

export type PhotoAnswer = Answer<{
  /** False when a photo from further away is already in. Theirs was not kept. */
  kept: boolean;
  receipt?: string;
  playerId: string;
  seasonId: string;
  instanceId: string;
  km: number;
}>;

/**
 * A photo comes back. Checked, measured and banked in one step, so two arriving together
 * can't both count and a phone can't help two players.
 */
export async function takeContactPhoto(
  db: Firestore,
  token: string,
  input: PhotoInput,
  nowMs: number,
  options?: FarOptions,
): Promise<PhotoAnswer> {
  const image = cleanPhoto(input.photo);
  if (!image) return no("That photo didn't come through. Take it again.");
  const helper = typeof input.helper === "string" ? input.helper.slice(0, 100) : "";
  if (!helper) return no("That photo didn't come through. Take it again.");
  const found = await findLink(db, token);
  if (!found) return no(FAR_REFUSALS.closed);
  const { seasonId, instanceId, playerId } = found;
  const { inPlay } = await inPlayWithTribes(db, seasonId);
  const tribeId = inPlay.find((p) => p.id === playerId)?.tribeId;
  const entryId = entryIdFor(instanceId, playerId);
  const place = readPlace(input.place);

  return db.runTransaction(async (tx): Promise<PhotoAnswer> => {
    const linkRef = linkDoc(db, seasonId, instanceId, playerId);
    const helperRef = helperDoc(db, `${seasonId}/${instanceId}`, helper);
    const [linkSnap, instanceSnap, seasonSnap, helperSnap, entrySnap, proofSnap] = await Promise.all([
      tx.get(linkRef),
      tx.get(instanceDoc(db, seasonId, instanceId)),
      tx.get(db.doc(paths.season(seasonId))),
      tx.get(helperRef),
      tx.get(entryDoc(db, seasonId, entryId)),
      tx.get(proofDoc(db, seasonId, entryId)),
    ]);
    const link = linkSnap.data() as LinkDoc | undefined;
    const instance = instanceSnap.data() as ChallengeInstance | undefined;
    const challenge = instance && farChallenge(instance.challengeId, options);
    if (!link || !instance || !challenge || !seasonSnap.exists) return no(FAR_REFUSALS.closed);

    const refusal = checkArrival({
      opensAt: instance.opensAt,
      closesAt: instance.deadlineAt,
      arrivedAt: iso(nowMs),
      place,
      agreed: input.agreed === true,
      playerId,
      helpedAlready: (helperSnap.data() as { playerId: string } | undefined)?.playerId,
      arrivals: link.arrivals,
    });
    if (refusal) return no(FAR_REFUSALS[refusal]);

    const km = bankKm(kmBetween(link.from, place as Place));
    tx.update(linkRef, { arrivals: link.arrivals + 1 });
    tx.set(helperRef, { playerId, expiresAt: instance.deadlineAt });
    const answer = { ok: true as const, playerId, seasonId, instanceId, km };

    const before = entrySnap.data() as Entry | undefined;
    if (!beatsBanked(before?.score, km)) return { ...answer, kept: false };

    const { entry, check } = takeEntry({
      instance,
      challenge,
      playerId,
      tribeId,
      takenAt: iso(nowMs),
      ...islandStamp(nowMs),
      score: km,
    });
    if (!entry) return no(check.message ?? FAR_REFUSALS.closed);

    const old = proofSnap.data() as FarProof | undefined;
    if (old?.receipt) tx.delete(receiptDoc(db, old.receipt));
    const receipt = newToken();
    const photoId = newToken();
    const town = isJunior(challenge) ? null : townNear(place as Place);
    const proof: FarProof = { entryId, photoId, image, receipt, ...(isJunior(challenge) ? { held: true } : {}), ...(town ? { town } : {}) };
    const kept: ReceiptDoc = { seasonId, entryId, photoId, deleteAfter: goneBy(seasonSnap.data() as Season, instance) };
    tx.set(entryDoc(db, seasonId, entryId), entry);
    tx.set(proofDoc(db, seasonId, entryId), proof);
    tx.set(receiptDoc(db, receipt), kept);
    return { ...answer, kept: true, receipt };
  });
}

/** Only a photo, and nothing written inside it. */
export function cleanPhoto(photo: unknown): string | null {
  if (typeof photo !== "string" || !photo.startsWith(JPEG) || photo.length > MAX_PHOTO_CHARS) return null;
  const clean = cleanJpeg(Buffer.from(photo.slice(JPEG.length), "base64"));
  return clean ? JPEG + Buffer.from(clean).toString("base64") : null;
}

// ---------------------------------------------------------------------------
// Looking at a photo, and taking one down
// ---------------------------------------------------------------------------

async function runsSeason(db: Firestore, uid: string, seasonId: string): Promise<boolean> {
  const [season, player] = await Promise.all([
    db.doc(paths.season(seasonId)).get(),
    db.doc(paths.player(seasonId, uid)).get(),
  ]);
  return (season.data() as Season | undefined)?.organiserId === uid || (player.data() as Player | undefined)?.role === "offsider";
}

/**
 * One photo, for somebody in this season. The caller has already checked they are. Your
 * own as soon as it lands, everybody's once the time is up, and a junior's only after
 * whoever runs the season has looked at it.
 */
export async function farPhotoFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  entryId: string,
  nowMs: number,
): Promise<string | null> {
  const entry = (await entryDoc(db, seasonId, entryId).get()).data() as Entry | undefined;
  if (!entry) return null;
  const instance = (await instanceDoc(db, seasonId, entry.instanceId).get()).data() as ChallengeInstance | undefined;
  if (!instance || (entry.playerId !== uid && !isPastDeadline(instance, iso(nowMs)))) return null;
  const proof = (await proofDoc(db, seasonId, entryId).get()).data() as FarProof | undefined;
  return proof?.held ? null : (proof?.image ?? null);
}

export interface RevealLine {
  entryId: string;
  playerName: string;
  mine: boolean;
  tribeId: string;
  /** Null when nothing came back, or the bunker struck it. */
  km: number | null;
  struck: boolean;
  /** One of their tribe's best few. */
  counts: boolean;
  /** Where the photo came from, near enough. */
  town?: string;
  photo: PhotoState;
  canTakeDown: boolean;
}

/** Everything the host reads out when the day is up, in the order it is read. */
export interface FarReveal {
  best: number;
  /** Best first. */
  tribes: { id: string; name: string; colour: string; km: number; rank: number }[];
  lines: RevealLine[];
}

/**
 * The result, player by player. Null until it closes. Added up from who was in which tribe
 * when it opened, so it still reads the same after the merge. Somebody evacuated since is
 * left out, the same as they are when the week is settled.
 */
export async function farReveal(
  db: Firestore,
  uid: string,
  seasonId: string,
  instance: ChallengeInstance,
  nowMs: number,
): Promise<FarReveal | null> {
  if (!instance.tribeOf || !instance.tribeIds || !isPastDeadline(instance, iso(nowMs))) return null;
  const [entries, playerSnap, tribeSnap, overseer] = await Promise.all([
    instanceEntries(db, seasonId, instance.id),
    db.collection(paths.players(seasonId)).get(),
    db.collection(paths.tribes(seasonId)).get(),
    runsSeason(db, uid, seasonId),
  ]);
  const people = new Map(playerSnap.docs.map((d) => [d.id, d.data() as Player]));
  const tribes = new Map(tribeSnap.docs.map((d) => [d.id, d.data() as Tribe]));
  const entryOf = new Map(entries.map((e) => [e.playerId, e]));
  const players = Object.entries(instance.tribeOf)
    .filter(([id]) => people.get(id)?.status !== "evacuated")
    .map(([id, tribeId]) => ({ id, tribeId }));
  const counted = entries.filter((e) => e.status !== "struck" && e.score !== null && e.score !== undefined);
  const tally = farTally({
    players,
    km: Object.fromEntries(counted.map((e) => [e.playerId, e.score as number])),
    tribeIds: instance.tribeIds,
  });
  // Only whether each photo is there, not the photos. They come down one at a time.
  const refs = tally.lines.map((l) => proofDoc(db, seasonId, entryIdFor(instance.id, l.playerId)));
  const proofs = refs.length ? await db.getAll(...refs, { fieldMask: ["gone", "held", "town"] }) : [];
  return {
    best: tally.best,
    tribes: tally.tribes.map((t) => ({
      id: t.tribeId,
      name: tribes.get(t.tribeId)?.name ?? "A tribe",
      colour: tribes.get(t.tribeId)?.colour ?? "",
      km: t.km,
      rank: t.rank,
    })),
    lines: tally.lines.map((l, i) => {
      const proof = proofs[i].exists ? (proofs[i].data() as FarProof) : undefined;
      const photo = photoState(proof);
      return {
        entryId: entryIdFor(instance.id, l.playerId),
        playerName: people.get(l.playerId)?.displayName ?? "A player",
        mine: l.playerId === uid,
        tribeId: l.tribeId,
        km: l.km,
        struck: entryOf.get(l.playerId)?.status === "struck",
        counts: l.counts,
        ...(proof?.town ? { town: proof.town } : {}),
        photo,
        canTakeDown: photo === "there" && (overseer || l.playerId === uid),
      };
    }),
  };
}

/**
 * The picture goes and stays gone. The kilometres were earned, so nobody loses by asking.
 * The contact, who has the photo's own number, takes the town with it. The game can't: the
 * receipt stays so that they still can, and so the town goes on the usual date.
 */
async function removePhoto(db: Firestore, seasonId: string, entryId: string, photoId?: string): Promise<boolean> {
  return db.runTransaction(async (tx) => {
    const ref = proofDoc(db, seasonId, entryId);
    const proof = (await tx.get(ref)).data() as FarProof | undefined;
    if (!proof?.photoId) return false;
    const stub: FarProof = { entryId, photoId: proof.photoId, gone: true };
    if (photoId) {
      if (proof.photoId !== photoId) return false;
      tx.set(ref, stub);
      if (proof.receipt) tx.delete(receiptDoc(db, proof.receipt));
      return true;
    }
    if (proof.gone) return false;
    tx.set(ref, { ...stub, ...(proof.town ? { town: proof.town } : {}), ...(proof.receipt ? { receipt: proof.receipt } : {}) });
    return true;
  });
}

/** The contact, from the link they were given when they sent it. */
export async function removeByReceipt(db: Firestore, receipt: string): Promise<void> {
  if (typeof receipt !== "string" || !TOKEN.test(receipt)) return;
  const got = (await receiptDoc(db, receipt).get()).data() as ReceiptDoc | undefined;
  if (got) await removePhoto(db, got.seasonId, got.entryId, got.photoId);
}

/** Is the photo a receipt is for still up? Asked when the contact comes back. */
export async function receiptIsLive(db: Firestore, receipt: string): Promise<boolean> {
  return TOKEN.test(receipt) && (await receiptDoc(db, receipt).get()).exists;
}

/** The player it was sent for, or whoever runs the season. */
export async function takeDownFarPhoto(db: Firestore, uid: string, seasonId: string, entryId: string): Promise<Answer> {
  const entry = (await entryDoc(db, seasonId, entryId).get()).data() as Entry | undefined;
  if (!entry) return no("That photo isn't there.");
  if (entry.playerId !== uid && !(await runsSeason(db, uid, seasonId))) {
    return no("Only the player it was sent for, or whoever runs the season, can take it down.");
  }
  return (await removePhoto(db, seasonId, entryId)) ? { ok: true } : no("That photo has already gone.");
}

// ---------------------------------------------------------------------------
// Juniors. Switched off: see junior.ts.
// ---------------------------------------------------------------------------

/** The organiser stands in the town and taps once. Kept to about ten kilometres. */
export async function setStartTown(db: Firestore, uid: string, seasonId: string, name: string, rawPlace: unknown): Promise<Answer> {
  if (!(await runsSeason(db, uid, seasonId))) return no("Only whoever runs the season can set the town.");
  const place = readPlace(rawPlace);
  const town = name.trim().slice(0, 60);
  if (!town || !place) return no("Type the town's name and turn location on.");
  await startTownDoc(db, seasonId).set({ name: town, place: townPlace(place) });
  return { ok: true };
}

export interface Overseen {
  town?: string;
  /** Waiting to be looked at. No player has seen these. */
  waiting: { entryId: string; playerName: string; image: string }[];
}

export async function overseerView(db: Firestore, uid: string, seasonId: string, instanceId: string): Promise<Overseen | null> {
  if (!(await runsSeason(db, uid, seasonId))) return null;
  const [town, entries] = await Promise.all([
    startTownDoc(db, seasonId).get(),
    db.collection(paths.entries(seasonId)).where("instanceId", "==", instanceId).get(),
  ]);
  const waiting: Overseen["waiting"] = [];
  for (const entry of entries.docs.map((d) => d.data() as Entry)) {
    const proof = (await proofDoc(db, seasonId, entry.id).get()).data() as FarProof | undefined;
    if (!proof?.held || !proof.image) continue;
    const player = (await db.doc(paths.player(seasonId, entry.playerId)).get()).data() as Player | undefined;
    waiting.push({ entryId: entry.id, playerName: player?.displayName ?? "A player", image: proof.image });
  }
  return { town: (town.data() as { name: string } | undefined)?.name, waiting };
}

/** Looked at, and fine for the players to see. */
export async function letPhotoThrough(db: Firestore, uid: string, seasonId: string, entryId: string): Promise<Answer> {
  if (!(await runsSeason(db, uid, seasonId))) return no("Only whoever runs the season can let a photo through.");
  return db.runTransaction(async (tx): Promise<Answer> => {
    const ref = proofDoc(db, seasonId, entryId);
    const proof = (await tx.get(ref)).data() as FarProof | undefined;
    if (!proof?.held) return no("That photo isn't waiting.");
    tx.update(ref, { held: false });
    return { ok: true };
  });
}

// ---------------------------------------------------------------------------
// Throwing things away
// ---------------------------------------------------------------------------

async function drop(query: Query, also?: (data: unknown) => DocumentReference[]): Promise<number> {
  const snap = await query.limit(200).get();
  if (snap.empty) return 0;
  const batch = snap.docs[0].ref.firestore.batch();
  for (const d of snap.docs) {
    also?.(d.data()).forEach((ref) => batch.delete(ref));
    batch.delete(d.ref);
  }
  await batch.commit();
  return snap.size;
}

/**
 * Forget where every player was, as soon as their challenge closes. The kilometres are
 * already banked, so nothing needs it any more. Run by the clock, and again by the first
 * person to look at the result, in case the clock is off.
 */
export async function forgetPlaces(db: Firestore, nowMs: number): Promise<number> {
  const closed = (name: string) => drop(db.collection(name).where("expiresAt", "<", iso(nowMs)));
  const [links] = await Promise.all([closed("cameraLinks"), closed("cameraHelpers")]);
  return links;
}

const withPhoto = (db: Firestore) => (data: unknown) => {
  const r = data as ReceiptDoc;
  return [proofDoc(db, r.seasonId, r.entryId)];
};

/** Delete every photo whose date has come. Run by the clock, whatever state its season is in. */
export async function deleteOldPhotos(db: Firestore, nowMs: number): Promise<number> {
  return drop(db.collection("photoReceipts").where("deleteAfter", "<=", iso(nowMs)), withPhoto(db));
}

/** Delete a season's photos now, without waiting for the date. */
export async function deleteSeasonPhotos(db: Firestore, seasonId: string): Promise<number> {
  return drop(db.collection("photoReceipts").where("seasonId", "==", seasonId), withPhoto(db));
}
