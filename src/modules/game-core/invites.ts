/**
 * Invites: how a season gets its players.
 *
 * The organiser launches a season and gets one link. The link carries a short
 * code, the code resolves to a season, and whoever opens it can take a spot until
 * the spots run out. Everything here is pure so the rules can be tested without
 * a database: persistence lives in lib/firebase.
 */
import type { SeasonRole, SeasonSetup, PaymentMode, Player, PlayerStatus } from "./types";

/**
 * No I, L, O, 0 or 1. Codes get read off a screen and typed into a phone by
 * somebody standing in a car park, so the ambiguous characters are out.
 */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export const INVITE_CODE_LENGTH = 6;

/** How long an invite stays open before the organiser has to reissue it. */
export const INVITE_DAYS_TO_LIVE = 30;

/**
 * How many offsiders a season can have.
 *
 * Two, because the pre-season runs over the holidays and somebody is always
 * away. More than that and nobody knows who is actually running the thing.
 */
export const MAX_OFFSIDERS = 2;

/** What fits on a chip in the lounge and on a roster row without truncating. */
export const MAX_NAME_LENGTH = 40;

/**
 * One invite, one season. Stored at the root so somebody who is not yet a player
 * can resolve the code before they have any claim on the season itself.
 */
export interface Invite {
  code: string;
  seasonId: string;
  /** Copied from the season so the join screen can name it without reading the season. */
  seasonName: string;
  organiserId: string;
  /**
   * What this link grants. The link carries the authority, never the identity:
   * the organiser picks the role, copies one link and sends it to the group.
   */
  role: SeasonRole;
  /** Seats the organiser paid for, or expects to. From setup.playerCount. */
  capacity: number;
  paymentMode: PaymentMode;
  createdAt: string;
  expiresAt: string;
  /** The organiser can shut the door early, before the season starts. */
  closed: boolean;
  /**
   * When the door shuts for good: the first council. Nobody joins after votes
   * have been cast. Set at launch; older invites have none. See latecomers.ts.
   */
  joinBy?: string;
  /**
   * Seats gone and names used, carried on the invite itself.
   *
   * Somebody opening the link is not a player yet, so the rules will not let
   * them read the roster. These two are the only thing they can see, and the
   * only thing they are allowed to write. The roster stays the truth: the
   * organiser sees that, and a Cloud Function takes the check over for good
   * once payment is wired up, which is when getting it wrong starts to matter.
   */
  seatsTaken: number;
  /** Lower-cased, so the join screen can refuse a second Dave. */
  takenNames: string[];
}

/** What joinCheck needs to know about who is already in. */
export interface Roster {
  taken: number;
  names: string[];
  userIds?: string[];
}

export type JoinRefusalReason =
  | "under-way"
  | "unknown-code"
  | "closed"
  | "expired"
  | "full"
  | "name-taken"
  | "name-missing"
  | "already-in";

export type JoinCheck =
  | { ok: true; status: PlayerStatus; paid: boolean; role: SeasonRole }
  | { ok: false; reason: JoinRefusalReason; message: string };

/**
 * A code is six characters, which is short enough to read out over the phone
 * and long enough that nobody guesses their way into somebody else's season.
 */
export function makeInviteCode(random: () => number = Math.random): string {
  let code = "";
  for (let i = 0; i < INVITE_CODE_LENGTH; i++) {
    code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  }
  return code;
}

/** People type codes with spaces, hyphens and the wrong case. Take them all. */
export function normaliseCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isValidCodeShape(input: string): boolean {
  const code = normaliseCode(input);
  if (code.length !== INVITE_CODE_LENGTH) return false;
  return [...code].every((c) => CODE_ALPHABET.includes(c));
}

/** The link that goes out to the group. Origin comes from the caller, never window. */
export function inviteLink(origin: string, code: string): string {
  return `${origin.replace(/\/$/, "")}/join/${normaliseCode(code)}`;
}

export function createInvite(
  seasonId: string,
  setup: SeasonSetup,
  organiserId: string,
  options: { code?: string; now?: Date; random?: () => number; role?: SeasonRole } = {},
): Invite {
  const now = options.now ?? new Date();
  const expires = new Date(now);
  expires.setDate(expires.getDate() + INVITE_DAYS_TO_LIVE);
  return {
    code: options.code ?? makeInviteCode(options.random),
    seasonId,
    seasonName: setup.name.trim(),
    organiserId,
    role: options.role ?? "player",
    capacity: setup.playerCount,
    paymentMode: setup.paymentMode,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    closed: false,
    seatsTaken: 0,
    takenNames: [],
  };
}

/** Anybody who has taken a spot, whether or not they have paid for it yet. */
const HOLDS_A_SPOT: PlayerStatus[] = [
  "invited",
  "paid",
  "in",
  "exile",
  "jury",
  "finalist",
  "winner",
  "voted-out",
];

export function takenSeats(players: Player[]): number {
  return players.filter((p) => HOLDS_A_SPOT.includes(p.status)).length;
}

/** The truth, from the roster itself. What the organiser's screen uses. */
export function rosterFromPlayers(players: Player[]): Roster {
  const holding = players.filter((p) => HOLDS_A_SPOT.includes(p.status));
  return {
    taken: holding.length,
    names: holding.map((p) => p.displayName.trim().toLowerCase()),
    userIds: holding.map((p) => p.id),
  };
}

/** The copy a joiner can actually see. What the join screen uses. */
export function rosterFromInvite(invite: Invite): Roster {
  return { taken: invite.seatsTaken, names: invite.takenNames };
}

export function remainingSeats(invite: Invite, roster: Roster): number {
  return Math.max(0, invite.capacity - roster.taken);
}

/**
 * Can this person take a spot?
 *
 * Decision (5 Dec 2026): payment gates entry, so nobody is ever "in" before the
 * money is there. Under one payment for the season the organiser has already
 * covered the group, so a joiner lands paid. Under pay as you play they land
 * invited and the payment link finishes the job.
 */
export function joinCheck(
  invite: Invite | null,
  roster: Roster,
  displayName: string,
  options: { now?: Date; userId?: string } = {},
): JoinCheck {
  const now = options.now ?? new Date();

  if (!invite) {
    return {
      ok: false,
      reason: "unknown-code",
      message: "That code does not match a season. Check it with whoever sent you the link.",
    };
  }

  if (options.userId && roster.userIds?.includes(options.userId)) {
    return { ok: false, reason: "already-in", message: "You are already in this season." };
  }

  if (invite.closed) {
    return { ok: false, reason: "closed", message: "This season has closed its invites." };
  }

  if (new Date(invite.expiresAt).getTime() <= now.getTime()) {
    return {
      ok: false,
      reason: "expired",
      message: "This invite has run out. Ask the organiser for a new link.",
    };
  }

  if (invite.joinBy && Date.parse(invite.joinBy) <= now.getTime()) {
    return {
      ok: false,
      reason: "under-way",
      message: "This season has held its first council, so it is too late to join. Catch the next one.",
    };
  }

  const name = displayName.trim();
  if (name.length < 2) {
    return { ok: false, reason: "name-missing", message: "Put in the name your group knows you by." };
  }

  if (remainingSeats(invite, roster) <= 0) {
    return {
      ok: false,
      reason: "full",
      message: `This season is full. All ${invite.capacity} spots have gone.`,
    };
  }

  if (roster.names.includes(name.toLowerCase())) {
    return {
      ok: false,
      reason: "name-taken",
      message: `Somebody in this season is already called ${name}. Add a surname or a nickname.`,
    };
  }

  const paid = invite.paymentMode === "one-payment";
  return { ok: true, status: paid ? "paid" : "invited", paid, role: invite.role };
}

export function offsiders(players: Player[]): Player[] {
  return players.filter((p) => p.role === "offsider");
}

/**
 * Can this season take another offsider?
 *
 * The organiser who made the season does not count against the limit: they are
 * not a offsider, they are the one handing the job out.
 */
export function canAddOffsider(players: Player[]): boolean {
  return offsiders(players).length < MAX_OFFSIDERS;
}

export type RoleChange =
  | { ok: true }
  | { ok: false; message: string };

/** The organiser hands the controls out, and takes them back. */
export function canChangeRole(
  actorId: string,
  season: { organiserId: string },
  target: Player,
  next: SeasonRole,
  players: Player[],
): RoleChange {
  if (actorId !== season.organiserId) {
    return { ok: false, message: "Only the organiser can change who runs the season." };
  }
  if (next === "organiser") {
    return { ok: false, message: "A season has one organiser. Hand the whole season over instead." };
  }
  if (target.id === season.organiserId) {
    return { ok: false, message: "You cannot take your own controls away." };
  }
  if (target.role === next) {
    return { ok: false, message: `${target.displayName} is already a ${next}.` };
  }
  if (next === "offsider" && !canAddOffsider(players)) {
    return {
      ok: false,
      message: `A season can have ${MAX_OFFSIDERS} offsiders. Step one down first.`,
    };
  }
  return { ok: true };
}

/**
 * Can this player change their name to this one?
 *
 * The same two rules the join screen applies, without the seat arithmetic:
 * long enough to be a name, and not already somebody else's in this season.
 * People tap "Take my spot" faster than they read the field they just filled,
 * so this is the undo for that.
 */
export function renameCheck(
  players: Player[],
  userId: string,
  displayName: string,
): { ok: true; name: string } | { ok: false; message: string } {
  const name = displayName.trim();
  if (name.length < 2) {
    return { ok: false, message: "Put in the name your group knows you by." };
  }
  if (name.length > MAX_NAME_LENGTH) {
    return {
      ok: false,
      message: `That is a bit long. Keep it to ${MAX_NAME_LENGTH} characters.`,
    };
  }
  const clash = players.some(
    (p) => p.id !== userId && p.displayName.trim().toLowerCase() === name.toLowerCase(),
  );
  if (clash) {
    return {
      ok: false,
      message: `Somebody in this season is already called ${name}. Add a surname or a nickname.`,
    };
  }
  return { ok: true, name };
}
