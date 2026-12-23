/**
 * Whose face goes where. A face is a selfie, or the player's initial when there isn't one.
 *
 * Photo consent decides both ends of it: somebody who hasn't ticked it can't send a
 * selfie, and one sent earlier stops being shown the moment the tick comes off.
 */
import type { Player } from "@/modules/game-core";

/** A selfie is kept this many pixels square. The biggest one on any screen is a few centimetres. */
export const SELFIE_SIZE = 256;

/** Room for a square of that size as a JPEG, and not for much more. */
export const MAX_SELFIE_CHARS = 80_000;

type Sitter = Pick<Player, "photoConsent" | "status">;

/** Whether this player is asked for a selfie at all. */
export function asksForSelfie(player: Sitter | null | undefined): boolean {
  return !!player && player.photoConsent === true && player.status !== "withdrawn";
}

/** Why this selfie can't be kept, or null when it can. */
export function selfieProblem(player: Sitter | null | undefined, image: unknown): string | null {
  if (!player || player.status === "withdrawn") return "You are not in this season.";
  if (!player.photoConsent) return "You haven't agreed to photos, so your initial stands in for you.";
  if (typeof image !== "string" || image.length > MAX_SELFIE_CHARS || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(image)) {
    return "That photo did not come through. Take it again.";
  }
  return null;
}

/** The selfies that may be shown, by player. Everybody left out is shown as their initial. */
export function facesToShow(players: Player[], kept: Record<string, string>): Record<string, string> {
  return Object.fromEntries(players.filter((p) => asksForSelfie(p) && kept[p.id]).map((p) => [p.id, kept[p.id]]));
}

/** Changes when any face might have, so a phone knows to ask for them again. */
export function facesVersion(players: Player[]): string {
  return players
    .map((p) => `${p.id}:${asksForSelfie(p) ? (p.selfieAt ?? "") : "no"}`)
    .sort()
    .join("|");
}
