/**
 * Timed idol and advantage drops.
 *
 * A drop appears in a room, sits there for a window, and goes if nobody takes
 * it. First in wins, which is the whole tension of it: the player watching their
 * phone at the right moment gets the idol, and everybody can see afterwards that
 * somebody did.
 *
 * Nothing reads a clock. The caller passes the moment in, so a drop can be
 * replayed exactly in a test or on an audit screen.
 */
import type { Player } from "@/modules/game-core";
import { roomAccess } from "./rooms";
import type { ChatRoom, MessagingSeasonState } from "./types";

export type DropKind =
  /** Play it at council and your vote cannot be counted against you. */
  | "idol"
  /** Any other one-off edge: an extra vote, a steal, a skip. */
  | "advantage"
  /** Points at where an idol will land. Quick-fires pay these. */
  | "idol-clue";

export interface Drop {
  id: string;
  seasonId: string;
  kind: DropKind;
  /** The room it appears in. A drop is always somewhere, never in the ether. */
  roomId: string;
  /** What it is, in plain words, for the host to announce. */
  label: string;
  availableFrom: string; // ISO
  expiresAt: string; // ISO
  claimedById?: string;
  claimedAt?: string;
  /** Played and spent. An idol is worth one council. */
  spentAt?: string;
}

export type DropRefusal =
  | "not-yet-live"
  | "expired"
  | "already-claimed"
  | "no-access"
  | "not-in-play"
  | "wrong-season";

export interface DropCheck {
  ok: boolean;
  reason?: DropRefusal;
  message?: string;
}

const REFUSAL_MESSAGES: Record<DropRefusal, string> = {
  "not-yet-live": "Not yet. Keep an eye on this room.",
  expired: "Too slow. That one has gone.",
  "already-claimed": "Somebody got there first.",
  "no-access": "You cannot reach this room.",
  "not-in-play": "Your torch is out, so there is nothing here for you to take.",
  "wrong-season": "That drop belongs to another season.",
};

const at = (iso: string) => Date.parse(iso);

export interface ScheduleArgs {
  id: string;
  seasonId: string;
  kind: DropKind;
  roomId: string;
  label: string;
  availableFrom: string;
  /** How long the window stays open, in minutes. */
  windowMinutes: number;
}

export function scheduleDrop(args: ScheduleArgs): Drop {
  const minutes = Math.max(1, Math.round(args.windowMinutes));
  return {
    id: args.id,
    seasonId: args.seasonId,
    kind: args.kind,
    roomId: args.roomId,
    label: args.label,
    availableFrom: args.availableFrom,
    expiresAt: new Date(at(args.availableFrom) + minutes * 60000).toISOString(),
  };
}

export function isClaimed(drop: Drop): boolean {
  return drop.claimedById !== undefined;
}

/** Live means in its window and still there. A claimed drop is not live. */
export function isLive(drop: Drop, now: string): boolean {
  if (isClaimed(drop)) return false;
  return at(now) >= at(drop.availableFrom) && at(now) <= at(drop.expiresAt);
}

/** Gone: the window closed and nobody took it. A claimed drop has not expired. */
export function isExpired(drop: Drop, now: string): boolean {
  return !isClaimed(drop) && at(now) > at(drop.expiresAt);
}

/** Whole minutes left in the window. Negative once it has gone. */
export function minutesLeft(drop: Drop, now: string): number {
  return Math.floor((at(drop.expiresAt) - at(now)) / 60000);
}

export function liveDrops(drops: Drop[], now: string): Drop[] {
  return drops.filter((d) => isLive(d, now));
}

/** What a player holds and has not played. */
export function heldBy(drops: Drop[], playerId: string): Drop[] {
  return drops.filter((d) => d.claimedById === playerId && d.spentAt === undefined);
}

export interface ClaimArgs {
  drop: Drop;
  player: Player;
  room: ChatRoom;
  state: MessagingSeasonState;
  now: string;
}

/**
 * Can this player take it? Pure, so a screen can show the button live and grey
 * without a round trip.
 *
 * A player who is out cannot claim. An idol is only worth anything at a council
 * they are at, and letting Exile Island take one would hand the out-group a
 * lever on the main game — which is the one thing the room rules exist to stop.
 */
export function checkClaim(args: ClaimArgs): DropCheck {
  const refuse = (reason: DropRefusal): DropCheck => ({
    ok: false,
    reason,
    message: REFUSAL_MESSAGES[reason],
  });

  const { drop, player, room, state, now } = args;
  if (drop.seasonId !== state.seasonId) return refuse("wrong-season");
  if (isClaimed(drop)) return refuse("already-claimed");
  if (at(now) < at(drop.availableFrom)) return refuse("not-yet-live");
  if (at(now) > at(drop.expiresAt)) return refuse("expired");
  if (player.status !== "in" && player.status !== "finalist") return refuse("not-in-play");
  if (room.id !== drop.roomId) return refuse("no-access");
  if (roomAccess(room, player, state) === "none") return refuse("no-access");

  return { ok: true };
}

/** First in wins. A refused claim leaves the drop exactly as it was. */
export function claimDrop(args: ClaimArgs): { drop: Drop; check: DropCheck } {
  const check = checkClaim(args);
  if (!check.ok) return { drop: args.drop, check };
  return {
    check,
    drop: { ...args.drop, claimedById: args.player.id, claimedAt: args.now },
  };
}

/** Played. An idol is worth one council and then it is gone. */
export function spendDrop(drop: Drop, playerId: string, now: string): { drop: Drop; ok: boolean } {
  if (drop.claimedById !== playerId || drop.spentAt !== undefined) return { drop, ok: false };
  return { drop: { ...drop, spentAt: now }, ok: true };
}

/**
 * Plain English for the host's idol-clue duty. Says what and where, never who:
 * a drop nobody has taken yet is worth nothing once it is narrated to one person.
 */
export function dropSummary(drop: Drop, now: string): string {
  if (isClaimed(drop)) return `${drop.label} has been taken.`;
  if (isExpired(drop, now)) return `${drop.label} went unclaimed.`;
  if (at(now) < at(drop.availableFrom)) return `${drop.label} has not surfaced yet.`;
  const left = minutesLeft(drop, now);
  return left <= 1
    ? `${drop.label} is there now, and about to go.`
    : `${drop.label} is there for the next ${left} minutes.`;
}
