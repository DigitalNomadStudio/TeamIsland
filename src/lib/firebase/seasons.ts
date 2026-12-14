"use client";

/**
 * Everything that writes a season, its invite and its players to Firestore.
 *
 * The rules live in @/modules/game-core and are pure. This file is the only
 * place that knows about documents. Every function returns null or throws a
 * plain message when the project is not configured, because the app has to run
 * without Firebase.
 */
import {
  collection,
  doc,
  getDoc,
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
  joinCheck,
  newPlayer,
  normaliseCode,
  rosterFromInvite,
  VAR_FLAGS_PER_SEASON,
  type Season,
  type SeasonRole,
  type SeasonSetup,
  type Invite,
  type JoinCheck,
  type Membership,
  type Player,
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

export async function getInvite(code: string): Promise<Invite | null> {
  const snap = await getDoc(doc(db(), COLLECTIONS.invites, normaliseCode(code)));
  return snap.exists() ? (snap.data() as Invite) : null;
}

/**
 * Take a spot.
 *
 * Runs as a transaction so two people pressing Join at the same moment cannot
 * both take the last seat. The checks themselves are joinCheck's, against the
 * counters on the invite: a joiner is not a player yet, so the rules will not
 * let them read the roster.
 */
export async function joinSeason(
  code: string,
  userId: string,
  displayName: string,
  photoConsent: boolean,
): Promise<JoinCheck> {
  const d = db();
  const inviteRef = doc(d, COLLECTIONS.invites, normaliseCode(code));

  return runTransaction(d, async (tx) => {
    const snap = await tx.get(inviteRef);
    const invite = snap.exists() ? (snap.data() as Invite) : null;

    // Every read before any write, and the roster from the invite's own
    // counters, because a joiner cannot read the players collection.
    const roster = invite ? rosterFromInvite(invite) : { taken: 0, names: [] };
    if (invite) {
      const mine = await tx.get(doc(d, paths.player(invite.seasonId, userId)));
      if (mine.exists()) roster.userIds = [userId];
    }

    const check = joinCheck(invite, roster, displayName, { userId });
    if (!check.ok || !invite) return check;

    const name = displayName.trim();
    const player: Player = {
      ...newPlayer(invite.seasonId, name, {
        id: userId,
        role: check.role,
        status: check.status,
        paid: check.paid,
        photoConsent,
      }),
      flagsLeft: VAR_FLAGS_PER_SEASON,
    };

    const membership: Membership = {
      seasonId: invite.seasonId,
      seasonName: invite.seasonName,
      role: check.role,
      joinedAt: new Date().toISOString(),
    };

    tx.set(doc(d, paths.player(invite.seasonId, userId)), player);
    tx.set(doc(d, userPaths.membership(userId, invite.seasonId)), membership);
    tx.update(inviteRef, {
      seatsTaken: invite.seatsTaken + 1,
      takenNames: [...invite.takenNames, name.toLowerCase()],
    });
    return check;
  });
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

export function watchInviteForSeason(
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
 *
 * The invite's takenNames is deliberately left alone: only the organiser may
 * write it, and it is a snapshot of the names used at join time so that two
 * people do not land on the same one. A name freed up by a rename stays spoken
 * for until the season starts, which is the harmless way to be wrong.
 */
export async function renamePlayer(
  seasonId: string,
  playerId: string,
  displayName: string,
): Promise<void> {
  await setDoc(doc(db(), paths.player(seasonId, playerId)), { displayName }, { merge: true });
}

/** Shut the door. The organiser's call, any time before the season starts. */
export async function setInviteClosed(code: string, closed: boolean): Promise<void> {
  await updateDoc(doc(db(), COLLECTIONS.invites, normaliseCode(code)), { closed });
}

/**
 * Mark a player paid.
 *
 * A stand-in until the payments module lands. Decision (5 Dec 2026): payment
 * gates entry, so this is the step that turns an invited player into one who
 * is actually in the season.
 */
export async function markPlayerPaid(seasonId: string, playerId: string): Promise<void> {
  await setDoc(
    doc(db(), paths.player(seasonId, playerId)),
    { paid: true, status: "paid" },
    { merge: true },
  );
}
