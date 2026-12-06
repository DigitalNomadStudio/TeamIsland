"use client";

/**
 * Everything that writes a game, its invite and its players to Firestore.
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
  createGame,
  createInvite,
  joinCheck,
  newPlayer,
  normaliseCode,
  rosterFromInvite,
  VAR_FLAGS_PER_SEASON,
  type Game,
  type GameRole,
  type GameSetup,
  type Invite,
  type JoinCheck,
  type Membership,
  type Player,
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
 * Launch: write the game, write its invite, hand back both.
 *
 * The game goes straight to "inviting" rather than "draft". The organiser has
 * finished choosing; what happens next is people arriving.
 */
export async function launchGame(
  setup: GameSetup,
  organiserId: string,
): Promise<{ game: Game; invite: Invite }> {
  const d = db();
  const gameRef = doc(collection(d, COLLECTIONS.games));
  const invite = createInvite(gameRef.id, setup, organiserId);
  const game: Game = {
    ...createGame(setup, organiserId, { id: gameRef.id }),
    status: "inviting",
    inviteCode: invite.code,
  };

  // The organiser gets a membership so the game shows up in their list, but no
  // player document: running a game and playing in one are different things,
  // and plenty of conveners never take a spot. They can take one from the
  // roster screen if they want to play as well.
  const membership: Membership = {
    gameId: game.id,
    gameName: setup.name.trim(),
    role: "organiser",
    joinedAt: game.createdAt,
  };

  await runTransaction(d, async (tx) => {
    tx.set(gameRef, { ...game, serverCreatedAt: serverTimestamp() });
    tx.set(doc(d, COLLECTIONS.invites, invite.code), invite);
    tx.set(doc(d, userPaths.membership(organiserId, game.id)), membership);
  });

  return { game, invite };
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
export async function joinGame(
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
      const mine = await tx.get(doc(d, paths.player(invite.gameId, userId)));
      if (mine.exists()) roster.userIds = [userId];
    }

    const check = joinCheck(invite, roster, displayName, { userId });
    if (!check.ok || !invite) return check;

    const name = displayName.trim();
    const player: Player = {
      ...newPlayer(invite.gameId, name, {
        id: userId,
        role: check.role,
        status: check.status,
        paid: check.paid,
        photoConsent,
      }),
      flagsLeft: VAR_FLAGS_PER_SEASON,
    };

    const membership: Membership = {
      gameId: invite.gameId,
      gameName: invite.gameName,
      role: check.role,
      joinedAt: new Date().toISOString(),
    };

    tx.set(doc(d, paths.player(invite.gameId, userId)), player);
    tx.set(doc(d, userPaths.membership(userId, invite.gameId)), membership);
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
  gameId: string,
  onChange: Watch<Player[]>,
  onError?: WatchError,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    collection(d, paths.players(gameId)),
    (snap) => onChange(snap.docs.map((docSnap) => docSnap.data() as Player)),
    onError,
  );
}

export function watchGame(
  gameId: string,
  onChange: Watch<Game | null>,
  onError?: WatchError,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    doc(d, paths.game(gameId)),
    (snap) => onChange(snap.exists() ? (snap.data() as Game) : null),
    onError,
  );
}

export function watchInviteForGame(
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

/** One player's own row, so a screen can tell whether they are in this game. */
export function watchMyPlayer(
  gameId: string,
  uid: string,
  onChange: Watch<Player | null>,
  onError?: WatchError,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    doc(d, paths.player(gameId, uid)),
    (snap) => onChange(snap.exists() ? (snap.data() as Player) : null),
    onError,
  );
}

/**
 * Hand the controls to somebody, or take them back. The organiser only: the
 * pure check is canChangeRole, and the rules enforce the same thing.
 */
export async function changePlayerRole(
  gameId: string,
  playerId: string,
  role: GameRole,
): Promise<void> {
  const d = db();
  await setDoc(doc(d, paths.player(gameId, playerId)), { role }, { merge: true });
  await setDoc(doc(d, userPaths.membership(playerId, gameId)), { role }, { merge: true });
}

/** Change what a fresh invite link grants, without reissuing the code. */
export async function setInviteRole(code: string, role: GameRole): Promise<void> {
  await updateDoc(doc(db(), COLLECTIONS.invites, normaliseCode(code)), { role });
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
 * is actually in the game.
 */
export async function markPlayerPaid(gameId: string, playerId: string): Promise<void> {
  await setDoc(
    doc(db(), paths.player(gameId, playerId)),
    { paid: true, status: "paid" },
    { merge: true },
  );
}
