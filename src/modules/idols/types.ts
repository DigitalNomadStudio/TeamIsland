/** Hidden immunity idols: a secret puzzle for one, and playing it at council. */

/**
 * One week's chance at an idol. It belongs to whoever won the quick-fire in the tribe
 * that isn't going to council. Kept on the server and never sent whole to any phone.
 */
export interface IdolChance {
  /** One a week, so the week names it. */
  period: number;
  playerId: string;
  /** Made at random when the puzzle is opened, so nobody can work the answer out from anything else. */
  seed: string;
  startedAt: string;
  endsAt: string;
  result?: "found" | "missed";
  /** The council it was played at. An idol is worth one council. */
  playedAt?: string;
}

/** What the player themselves is told. */
export type IdolStage = "nothing" | "ready" | "playing" | "found" | "missed";
