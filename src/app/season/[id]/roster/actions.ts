"use server";

/**
 * The roster's questions to the server: bring a newcomer onto the island, and
 * everything that moves a spot. Who is asking comes from the sign-in token, never
 * from the phone.
 */
import {
  cancelPick,
  closeDoor,
  handPick,
  makeInviteCode,
  markPaid,
  markSent,
  moreTimeFor,
  moreTimeOnDoor,
  moreTimeToPay,
  nowMs,
  openDoor,
  parseNames,
  setInviteTime,
  type DoorAnswer,
  type DoorWorld,
  type InviteTime,
} from "@/modules/game-core";
import { getAdminAuth, getAdminDb, getAdminMessaging } from "@/lib/firebase/admin";
import { whoIsAsking } from "@/lib/firebase/caller-server";
import { changeDoor, type DoorResult } from "@/lib/firebase/door-server";
import { admitPlayer, runsSeason, type AdmitAnswer } from "@/lib/firebase/roster-server";
import { serviceSender } from "@/lib/firebase/notify-server";

export async function bringIn(
  idToken: string,
  seasonId: string,
  playerId: string,
  replacingId?: string,
): Promise<AdmitAnswer> {
  const db = getAdminDb();
  const auth = getAdminAuth();
  if (!db || !auth) return { ok: false, message: "Bringing players in is not running on this build yet." };
  let uid: string;
  try {
    uid = (await auth.verifyIdToken(idToken)).uid;
  } catch {
    return { ok: false, message: "Your sign-in has run out. Sign in again." };
  }
  if (!(await runsSeason(db, uid, seasonId))) {
    return { ok: false, message: "Only the people running the season can bring somebody in." };
  }
  const messaging = getAdminMessaging();
  return admitPlayer(db, messaging ? serviceSender(messaging) : null, seasonId, playerId, replacingId, nowMs());
}

/** What whoever runs the season can do about its spots. */
export type DoorMove =
  | { do: "hand-pick"; names: string }
  | { do: "sent"; code: string }
  | { do: "more-time"; code: string }
  | { do: "cancel"; code: string }
  | { do: "open"; at?: string }
  | { do: "close" }
  | { do: "more-time-on-link" }
  | { do: "invite-time"; time: InviteTime }
  | { do: "paid"; playerId: string }
  | { do: "more-time-to-pay"; playerId: string };

function ruleFor(move: DoorMove, world: DoorWorld, now: number): DoorAnswer {
  switch (move.do) {
    case "hand-pick":
      return handPick(world, parseNames(String(move.names)), makeInviteCode, now);
    case "sent":
      return markSent(world, move.code, now);
    case "more-time":
      return moreTimeFor(world, move.code, now);
    case "cancel":
      return cancelPick(world, move.code);
    case "open":
      return openDoor(world, move.at, now);
    case "close":
      return closeDoor(world);
    case "more-time-on-link":
      return moreTimeOnDoor(world, now);
    case "invite-time":
      return setInviteTime(world, move.time);
    case "paid":
      return markPaid(world, move.playerId);
    case "more-time-to-pay":
      return moreTimeToPay(world, move.playerId, now);
    default:
      return { ok: false, message: "That did not go through." };
  }
}

export async function runTheDoor(idToken: string, seasonId: string, move: DoorMove): Promise<DoorResult> {
  const caller = await whoIsAsking(idToken);
  if (!caller.ok) return caller;
  if (!(await runsSeason(caller.db, caller.uid, seasonId))) {
    return { ok: false, message: "Only the people running the season can do that." };
  }
  const now = nowMs();
  return changeDoor(caller.db, caller.sender, seasonId, now, (world) => ruleFor(move, world, now));
}
