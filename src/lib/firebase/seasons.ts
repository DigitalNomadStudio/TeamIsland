"use client";

/**
 * Launching a season, watching one, and the small things a phone may write.
 *
 * Nothing here moves a spot. Joining, standby, hand-picked invites and marking
 * somebody paid all go through the server (door-server.ts), because spots are
 * counted across all of them at once.
 *
 * The rules live in @/modules/game-core and are pure. This file is the only
 * place that knows about documents. Every function returns null or throws a
 * plain message when the project is not configured, because the app has to run
 * without Firebase.
 */
import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  createSeason,
  createInvite,
  firstCouncilAt,
  normaliseCode,
  type Season,
  type SeasonRole,
  type SeasonSetup,
  type Invite,
  type HandPicked,
  type Membership,
  type Player,
  type Standby,
  type Tribe,
} from "@/modules/game-core";
import { getDb } from "./client";
import { COLLECTIONS, paths } from "./collections";
import { userPaths } from "./users";

export class NotConfiguredError extends Error {
  constructor() {
    super("This build has no database behind it yet.");
    this.name = "NotConfiguredError";
  }
}

function db() {
  const d = getDb();
  if (!d) throw new NotConfiguredError();
  return d;
}

/**
 * Launch: write the season, write its invite, hand back both.
 *
 * The season goes straight to "inviting" rather than "draft". The organiser has
 * finished choosing; what happens next is people arriving.
 */
export async function launchSeason(
  setup: SeasonSetup,
  organiserId: string,
): Promise<{ season: Season; invite: Invite }> {
  const d = db();
  const seasonRef = doc(collection(d, COLLECTIONS.seasons));
  const season: Season = {
    ...createSeason(setup, organiserId, { id: seasonRef.id }),
    status: "inviting",
  };
  const joinBy = firstCouncilAt(season.plan);
  const invite: Invite = { ...createInvite(seasonRef.id, setup, organiserId), ...(joinBy ? { joinBy } : {}) };
  season.inviteCode = invite.code;

  // The organiser gets a membership so the season shows up in their list, but no
  // player document: running a season and playing in one are different things,
  // and plenty of conveners never take a spot. They can take one from the
  // roster screen if they want to play as well.
  const membership: Membership = {
    seasonId: season.id,
    seasonName: setup.name.trim(),
    role: "organiser",
    joinedAt: season.createdAt,
  };

  await runTransaction(d, async (tx) => {
    tx.set(seasonRef, { ...season, serverCreatedAt: serverTimestamp() });
    tx.set(doc(d, COLLECTIONS.invites, invite.code), invite);
    tx.set(doc(d, userPaths.membership(organiserId, season.id)), membership);
  });

  return { season, invite };
}

/**
 * Every watcher takes an onError.
 *
 * A listener that is refused by the rules does nothing at all unless you ask
 * it to, which leaves a screen sitting on "one moment" for good. Loud is
 * better: say the read failed and let the screen tell somebody.
 */
type Watch<T> = (value: T) => void;
type WatchError = (error: Error) => void;

/** Live roster for the organiser's screen. Returns a cleanup function. */
export function watchPlayers(
  seasonId: string,
  onChange: Watch<Player[]>,
  onError?: WatchError,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    collection(d, paths.players(seasonId)),
    (snap) => onChange(snap.docs.map((docSnap) => docSnap.data() as Player)),
    onError,
  );
}

export function watchSeason(
  seasonId: string,
  onChange: Watch<Season | null>,
  onError?: WatchError,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    doc(d, paths.season(seasonId)),
    (snap) => onChange(snap.exists() ? (snap.data() as Season) : null),
    onError,
  );
}

/** The season's tribes, live: the pick fills them one player at a time. */
export function watchSeasonTribes(
  seasonId: string,
  onChange: Watch<Tribe[]>,
  onError?: WatchError,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    collection(d, paths.tribes(seasonId)),
    (snap) =>
      onChange(snap.docs.map((docSnap) => docSnap.data() as Tribe).sort((a, b) => a.id.localeCompare(b.id))),
    onError,
  );
}

/** One link, live: the spots left move on every phone that has it open. */
export function watchInvite(
  code: string,
  onChange: Watch<Invite | null>,
  onError?: WatchError,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    doc(d, COLLECTIONS.invites, normaliseCode(code)),
    (snap) => onChange(snap.exists() ? (snap.data() as Invite) : null),
    onError,
  );
}

/** One player's own row, so a screen can tell whether they are in this season. */
export function watchMyPlayer(
  seasonId: string,
  uid: string,
  onChange: Watch<Player | null>,
  onError?: WatchError,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    doc(d, paths.player(seasonId, uid)),
    (snap) => onChange(snap.exists() ? (snap.data() as Player) : null),
    onError,
  );
}

/** Who the organiser asked for by name, and what each of them said. Only for whoever runs the season. */
export function watchHandPicked(
  seasonId: string,
  onChange: Watch<HandPicked[]>,
  onError?: WatchError,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    collection(d, paths.handPicked(seasonId)),
    (snap) => onChange(snap.docs.map((docSnap) => docSnap.data() as HandPicked)),
    onError,
  );
}

/** Everybody on standby. Only for whoever runs the season. */
export function watchStandby(
  seasonId: string,
  onChange: Watch<Standby[]>,
  onError?: WatchError,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    collection(d, paths.standby(seasonId)),
    (snap) => onChange(snap.docs.map((docSnap) => docSnap.data() as Standby)),
    onError,
  );
}

/** Your own place in the line. */
export function watchMyStandby(
  seasonId: string,
  uid: string,
  onChange: Watch<Standby | null>,
  onError?: WatchError,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    doc(d, `${paths.standby(seasonId)}/${uid}`),
    (snap) => onChange(snap.exists() ? (snap.data() as Standby) : null),
    onError,
  );
}

/**
 * Hand the controls to somebody, or take them back. The organiser only: the
 * pure check is canChangeRole, and the rules enforce the same thing.
 */
export async function changePlayerRole(
  seasonId: string,
  playerId: string,
  role: SeasonRole,
): Promise<void> {
  const d = db();
  await setDoc(doc(d, paths.player(seasonId, playerId)), { role }, { merge: true });
  await setDoc(doc(d, userPaths.membership(playerId, seasonId)), { role }, { merge: true });
}

/** Change what a fresh invite link grants, without reissuing the code. */
export async function setInviteRole(code: string, role: SeasonRole): Promise<void> {
  await updateDoc(doc(db(), COLLECTIONS.invites, normaliseCode(code)), { role });
}

/**
 * Change a player's name in this season.
 *
 * People tap through the join screen with whatever the browser prefilled, so
 * the lounge has to let them fix it. The rules let a player write their own
 * row as long as status, role and paid are untouched, and let the organiser
 * write anybody's.
 */
export async function renamePlayer(
  seasonId: string,
  playerId: string,
  displayName: string,
): Promise<void> {
  await setDoc(doc(db(), paths.player(seasonId, playerId)), { displayName }, { merge: true });
}
