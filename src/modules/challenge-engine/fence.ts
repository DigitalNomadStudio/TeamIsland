/**
 * The fence around a challenge played inside each tribe.
 *
 * Before the merge both tribes play the same quick-fire on the same day, but each
 * plays its own: Tide against Tide, for Tide's prize. Les's call, 23 December 2026:
 * nobody sees anything of the other tribe's, not a name, a score or a photo. So
 * whatever is shown, asked or scored goes through here first.
 *
 * The big challenge is tribe against tribe, so it has no fence.
 */
import type { ChallengeInstance, Entry } from "./types";

type Fenceable = Pick<ChallengeInstance, "kind" | "scope" | "tribeOf" | "eligiblePlayerIds" | "exilePlayerIds">;

export function isFenced(instance: Pick<ChallengeInstance, "kind" | "scope" | "tribeOf">): boolean {
  return instance.kind === "quick-fire" && instance.scope === "per-tribe" && !!instance.tribeOf;
}

/** Everybody on this player's side of the fence, themselves included. Exile Island is a side of its own. */
export function insideFence(instance: Fenceable, playerId: string): string[] {
  const exile = instance.exilePlayerIds ?? [];
  if (!isFenced(instance)) return [...new Set([...instance.eligiblePlayerIds, ...exile])];
  if (exile.includes(playerId)) return exile;
  const tribe = instance.tribeOf?.[playerId];
  return tribe ? instance.eligiblePlayerIds.filter((id) => instance.tribeOf?.[id] === tribe) : [];
}

export function sameSide(instance: Fenceable, a: string, b: string): boolean {
  return insideFence(instance, a).includes(b);
}

/** The challenge as one player's side of the fence knows it: nobody else was ever in it. */
export function fenceFor(instance: ChallengeInstance, playerId: string): ChallengeInstance {
  if (!isFenced(instance)) return instance;
  const side = insideFence(instance, playerId);
  const exile = (instance.exilePlayerIds ?? []).includes(playerId);
  return { ...instance, eligiblePlayerIds: exile ? [] : side, exilePlayerIds: exile ? side : [] };
}

export function entriesInside(instance: ChallengeInstance, entries: Entry[], playerId: string): Entry[] {
  if (!isFenced(instance)) return entries;
  const side = new Set(insideFence(instance, playerId));
  return entries.filter((e) => side.has(e.playerId));
}
