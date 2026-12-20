/**
 * Which formats have a play screen.
 *
 * `ChallengeFormat` is every format the catalogue has a name for. This is the
 * shorter list a player can actually play, and the draw refuses anything not on
 * it, so a live season is never dealt a challenge nobody can do.
 *
 * Adding a format here without building its screen does not compile: `Surface` in
 * `ChallengePlay.tsx` has to handle every one of them.
 */
import type { ChallengeFormat } from "./types";

export const PLAYABLE_FORMATS = [
  "sequence-memory",
  "pairs",
  "reaction",
  "hold",
  "quiz",
  "guess-number",
  "photo-brief",
  "peer-quiz",
  "caption",
  "allocation",
  "group-guess",
  "spot-the-one",
  "cipher",
  "word-grid",
  "tilt-balance",
  "ordering",
] as const satisfies readonly ChallengeFormat[];

export type PlayableFormat = (typeof PLAYABLE_FORMATS)[number];

export function hasScreen(format: ChallengeFormat): format is PlayableFormat {
  return (PLAYABLE_FORMATS as readonly ChallengeFormat[]).includes(format);
}
