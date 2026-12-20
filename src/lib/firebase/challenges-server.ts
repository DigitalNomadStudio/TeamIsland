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
import type { Firestore } from "firebase-admin/firestore";
import { activePlayers, exilePlayers, type Player, type Season } from "@/modules/game-core";
import {
  captionStage,
  duePicks,
  entryIdFor,
  getChallenge,
  pickChallenges,
  instanceFromPick,
  rankingProblem,
  readAnswer,
  scoredTogether,
  takeEntry,
  type Answer,
  type ChallengeInstance,
  type Entry,
  type EntryCheck,
} from "@/modules/challenge-engine";
import { screen } from "@/modules/messaging";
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
  const active = activePlayers(players);
  const onExile = exilePlayers(players);
  const exileIds = onExile.map((p) => p.id);
  const { picks } = pickChallenges({
    plan: season.plan,
    packIds: season.setup?.packIds ?? [],
    playerCount: season.setup?.playerCount ?? active.length,
    unit: season.plan.unit,
    // Exile Island does the same challenge, so their consent counts too.
    photoConsentComplete: [...active, ...onExile].every((p) => p.photoConsent),
    pairsPossible: true,
    seed: seasonId,
  });

  const made: string[] = [];
  for (const pick of duePicks(picks, nowMs, opened)) {
    const challenge = getChallenge(pick.challengeId);
    if (!challenge) continue;
    // Nobody out yet means nobody to fight for the way back.
    if (pick.kind === "return-duel" && exileIds.length === 0) continue;
    const instance = instanceFromPick({ pick, seasonId, challenge, inPlay, merged: season.merged, exileIds });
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

export async function instanceEntries(db: Firestore, seasonId: string, instanceId: string): Promise<Entry[]> {
  const snap = await db.collection(paths.entries(seasonId)).where("instanceId", "==", instanceId).get();
  return snap.docs.map((d) => d.data() as Entry);
}

export interface EntryInput {
  /** The surface's number. Not sent for a challenge that is scored together. */
  score?: number;
  /** What the player put, for one that is. Straight off a phone, so nothing about it is trusted. */
  answer?: unknown;
  secondary?: number;
  partial?: boolean;
  twistMet?: boolean;
  localDate?: string;
  localTime?: string;
  /** A small JPEG, for a challenge that needs the camera. */
  photo?: string;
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
  if (input.photo !== undefined) {
    if (!input.photo.startsWith("data:image/jpeg;base64,") || input.photo.length > MAX_PHOTO_CHARS) {
      return { ok: false, message: "That photo did not come through. Take it again." };
    }
  }
  const { players, inPlay } = await inPlayWithTribes(db, seasonId);
  const tribeId = inPlay.find((p) => p.id === uid)?.tribeId;
  const takenAt = new Date(nowMs).toISOString();

  return db.runTransaction(async (tx) => {
    const instanceSnap = await tx.get(instanceDoc(db, seasonId, instanceId));
    if (!instanceSnap.exists) return { ok: false, message: "That challenge is not open." };
    const instance = instanceSnap.data() as ChallengeInstance;
    const challenge = getChallenge(instance.challengeId);
    if (!challenge) return { ok: false, message: "That challenge is not open." };

    const ref = entryDoc(db, seasonId, entryIdFor(instanceId, uid));
    if ((await tx.get(ref)).exists) return { ok: false, message: "You have had your go at this one." };

    let answer: Answer | undefined;
    if (scoredTogether(challenge.format)) {
      const read = readAnswer({
        challenge,
        instance,
        playerId: uid,
        raw: input.answer,
        names: Object.fromEntries(players.map((p) => [p.id, p.displayName])),
        at: takenAt,
        newId: db.collection(paths.entries(seasonId)).doc().id,
      });
      if ("message" in read) return { ok: false, message: read.message };
      answer = read.answer;
      // A caption goes in front of everybody with no name on it, so it is held to
      // the same list as the chats. Mild swearing is fine, as it is there.
      if (answer.kind === "caption" && ["hold", "review"].includes(screen(answer.text) ?? "")) {
        return { ok: false, message: "Not that one. Write something you would say to their face." };
      }
    } else if (!Number.isFinite(input.score)) {
      return { ok: false, message: "That score did not come through." };
    }

    const { entry, check } = takeEntry({
      instance,
      challenge,
      playerId: uid,
      tribeId,
      takenAt,
      localDate: input.localDate,
      localTime: input.localTime,
      score: input.score,
      answer,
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

/** Every caption but your own, with nothing to say whose they are. Ordered by an id that means nothing. */
export function captionsToRank(entries: Entry[], uid: string): { id: string; text: string }[] {
  return entries
    .flatMap((e) => (e.playerId !== uid && e.answer?.kind === "caption" ? [{ id: e.answer.id, text: e.answer.text }] : []))
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** The second half of Best Caption: your order of everybody else's, once captions have shut. */
export async function rankCaptionsFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  instanceId: string,
  ranking: unknown,
  nowMs: number,
): Promise<{ ok: boolean; message?: string }> {
  if (!Array.isArray(ranking) || !ranking.every((id): id is string => typeof id === "string")) {
    return { ok: false, message: "That ranking did not come through. Try again." };
  }
  return db.runTransaction(async (tx) => {
    const instance = (await tx.get(instanceDoc(db, seasonId, instanceId))).data() as ChallengeInstance | undefined;
    const snap = await tx.get(db.collection(paths.entries(seasonId)).where("instanceId", "==", instanceId));
    const entries = snap.docs.map((d) => d.data() as Entry);
    const mine = entries.find((e) => e.playerId === uid);
    if (!instance || mine?.answer?.kind !== "caption") {
      return { ok: false, message: "The ranking is for everybody who wrote a caption." };
    }
    const stage = captionStage(instance, new Date(nowMs).toISOString());
    if (stage === "writing") return { ok: false, message: "Captions are still coming in. Come back when they have shut." };
    if (stage === "over") return { ok: false, message: "The deadline has gone. This one did not make it." };
    if (mine.answer.ranking) return { ok: false, message: "Your ranking is already in." };
    const problem = rankingProblem(ranking, captionsToRank(entries, uid).map((c) => c.id));
    if (problem) return { ok: false, message: problem };
    tx.update(entryDoc(db, seasonId, mine.id), { answer: { ...mine.answer, ranking } });
    return { ok: true };
  });
}
