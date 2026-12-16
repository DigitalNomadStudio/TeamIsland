/**
 * Invites: how a season gets its players.
 *
 * A link carries a short code and the code resolves to a season. There are two
 * kinds: the group link, one a season, first in, best dressed; and hand-picked
 * invites, one a person, each with a spot held. This file is the codes, the links
 * and who runs the season. Who gets which spot, and when, is door.ts. Everything
 * here is pure: persistence lives in lib/firebase.
 */
import type { InviteTime, SeasonRole, SeasonSetup, PaymentMode, Player, PlayerStatus } from "./types";

/**
 * No I, L, O, 0 or 1. Codes get read off a screen and typed into a phone by
 * somebody standing in a car park, so the ambiguous characters are out.
 */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export const INVITE_CODE_LENGTH = 6;

/** For a season whose setup did not say. The choices are in door.ts. */
export const DEFAULT_INVITE_TIME: InviteTime = "48h";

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
 * Stored at the root so somebody who is not yet a player can resolve the code
 * before they have any claim on the season itself. Anybody holding the code can
 * read it, so it carries counts and never the names of who is in.
 */
export interface Invite {
  code: string;
  /** Missing on a season launched before hand-picked invites, which means group. */
  kind?: "group" | "hand-picked";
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
  /** When the invite runs out. None means it lasts until the season is full. */
  expiresAt?: string;
  /** The organiser has the door shut. A new season starts this way. */
  closed: boolean;
  /**
   * When the door shuts for good: the first council. Nobody joins after votes
   * have been cast. Set at launch; older invites have none. See latecomers.ts.
   */
  joinBy?: string;

  // On the group link. The counts are the server's: no phone writes them.

  /** How long invites last. The organiser's pick. */
  inviteTime?: InviteTime;
  /** When the group link opened, or will. None means it never has. */
  opensAt?: string;
  /** Spots gone for good, plus holds with no clock on them. */
  seatsTaken: number;
  /** When each held or offered spot comes free, so a phone can count without asking. */
  heldUntil?: string[];
  /** How many people are on standby. They get any spot before the group link does. */
  standbyWaiting?: number;
  /** The next moment a clock runs out and the server has to do something about it. */
  nextDue?: string;

  // On a hand-picked invite.

  forName?: string;
  holdStatus?: "waiting" | "in" | "declined" | "lapsed" | "cancelled";
  /** Where to go once this one has run out. */
  groupCode?: string;
}

/** What joinCheck needs to know about who is already in. */
export interface Roster {
  taken: number;
  names: string[];
  userIds?: string[];
}

export type JoinRefusalReason =
  | "not-open"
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

/**
 * The season's group link. It starts shut, so the organiser can hand-pick people
 * first, and its clock starts when they open it rather than when they launched.
 */
export function createInvite(
  seasonId: string,
  setup: SeasonSetup,
  organiserId: string,
  options: { code?: string; now?: Date; random?: () => number; role?: SeasonRole } = {},
): Invite {
  return {
    code: options.code ?? makeInviteCode(options.random),
    kind: "group",
    seasonId,
    seasonName: setup.name.trim(),
    organiserId,
    role: options.role ?? "player",
    capacity: setup.playerCount,
    paymentMode: setup.paymentMode,
    createdAt: (options.now ?? new Date()).toISOString(),
    closed: true,
    inviteTime: setup.inviteTime ?? DEFAULT_INVITE_TIME,
    seatsTaken: 0,
  };
}

export type DoorState = "open" | "not-open" | "opens-later" | "closed" | "expired" | "under-way";

/** Where the group link is up to at this moment. */
export function doorState(door: Invite, nowMs: number): DoorState {
  const gone = (at?: string) => at !== undefined && Date.parse(at) <= nowMs;
  if (gone(door.joinBy)) return "under-way";
  // A link from before there was an opening only ever had a close.
  if (door.closed) return door.inviteTime && !door.opensAt ? "not-open" : "closed";
  if (door.opensAt && !gone(door.opensAt)) return "opens-later";
  if (gone(door.expiresAt)) return "expired";
  return "open";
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

/** Who is in and what they are called, from the roster itself. */
export function rosterFromPlayers(players: Player[]): Roster {
  const holding = players.filter((p) => HOLDS_A_SPOT.includes(p.status));
  return {
    taken: holding.length,
    names: holding.map((p) => p.displayName.trim().toLowerCase()),
    userIds: holding.map((p) => p.id),
  };
}

export function remainingSeats(invite: Invite, roster: Roster): number {
  return Math.max(0, invite.capacity - roster.taken);
}

const NOT_OPEN = { reason: "not-open", message: "This link is not open yet." } as const;

const SHUT: Record<Exclude<DoorState, "open">, { reason: JoinRefusalReason; message: string }> = {
  "not-open": NOT_OPEN,
  "opens-later": NOT_OPEN,
  closed: { reason: "closed", message: "This season has closed its invites." },
  expired: { reason: "expired", message: "This invite has run out." },
  "under-way": {
    reason: "under-way",
    message: "This season has held its first council, so it is too late to join. Catch the next one.",
  },
};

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

  const state = doorState(invite, now.getTime());
  if (state !== "open") return { ok: false, ...SHUT[state] };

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
