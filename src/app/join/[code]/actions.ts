"use server";

/**
 * The join screen's questions to the server: take a spot, say no to one, go on
 * standby, come off it. Who is asking comes from the sign-in token, and the code
 * on the link is the only thing that says which season.
 */
import {
  declineInvite,
  goOnStandby,
  leaveStandby,
  normaliseCode,
  nowMs,
  takeSpot,
  type DoorAnswer,
  type DoorWorld,
} from "@/modules/game-core";
import { whoIsAsking } from "@/lib/firebase/caller-server";
import { changeDoor, seasonForCode, type DoorResult } from "@/lib/firebase/door-server";

async function atTheDoor(
  idToken: string,
  code: string,
  rule: (world: DoorWorld, uid: string, now: number) => DoorAnswer,
): Promise<DoorResult> {
  const caller = await whoIsAsking(idToken);
  if (!caller.ok) return caller;
  const seasonId = await seasonForCode(caller.db, String(code));
  if (!seasonId) return { ok: false, message: "That code does not match a season. Check it with whoever sent you the link." };
  const now = nowMs();
  return changeDoor(caller.db, caller.sender, seasonId, now, (world) => rule(world, caller.uid, now));
}

export async function takeASpot(
  idToken: string,
  code: string,
  displayName: string,
  photoConsent: boolean,
): Promise<DoorResult> {
  return atTheDoor(idToken, code, (world, userId, now) =>
    takeSpot(world, normaliseCode(code), { userId, displayName: String(displayName), photoConsent: photoConsent === true }, now),
  );
}

export async function cannotMakeIt(idToken: string, code: string): Promise<DoorResult> {
  return atTheDoor(idToken, code, (world) => declineInvite(world, normaliseCode(code)));
}

export async function putMeOnStandby(
  idToken: string,
  code: string,
  displayName: string,
  photoConsent: boolean,
): Promise<DoorResult> {
  return atTheDoor(idToken, code, (world, userId, now) =>
    goOnStandby(world, { userId, displayName: String(displayName), photoConsent: photoConsent === true }, now),
  );
}

export async function takeMeOffStandby(idToken: string, code: string): Promise<DoorResult> {
  return atTheDoor(idToken, code, (world, userId) => leaveStandby(world, userId));
}
