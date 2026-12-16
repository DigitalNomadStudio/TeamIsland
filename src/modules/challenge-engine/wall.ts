/**
 * The photo wall. The group judges first, and the bunker is the appeal.
 *
 * Les's call, 16 December 2026. Before it, nobody saw a photo until it was already in a
 * dispute, so nobody could know there was anything to dispute. Now every photo goes up
 * together once the challenge closes, everybody says whether each one looks right, and a
 * player whose photo is turned down can accept that or take it to the bunker.
 */
import type { BunkerVerdict } from "./types";

export interface WallVote {
  voterId: string;
  /** Whether it fits what was asked for. */
  right: boolean;
}

/**
 * How many have to say a photo isn't right before it can be turned down. Never one
 * person's whinge, which is the same reason a bunker request needs a second player.
 */
export const WALL_MIN_AGAINST = 2;

/** One vote each, changed as often as they like, and never on their own photo. */
export function castWallVote(votes: WallVote[], vote: WallVote, ownerId: string): WallVote[] {
  if (vote.voterId === ownerId) return votes;
  return [...votes.filter((v) => v.voterId !== vote.voterId), vote];
}

export interface WallCall {
  right: number;
  notRight: number;
  verdict: BunkerVerdict;
}

/**
 * What the group makes of one photo. It counts unless at least two say it isn't right and
 * they outnumber the ones who say it is. A split, or nobody looking, leaves it standing.
 */
export function wallCall(votes: WallVote[]): WallCall {
  const right = votes.filter((v) => v.right).length;
  const notRight = votes.length - right;
  const turnedDown = notRight >= WALL_MIN_AGAINST && notRight > right;
  return { right, notRight, verdict: turnedDown ? "struck" : "stands" };
}

/** Only whoever took it, and only once the group has turned it down. */
export function canAppeal(votes: WallVote[], ownerId: string, byId: string): boolean {
  return byId === ownerId && wallCall(votes).verdict === "struck";
}

/**
 * Whether the photo counts in the end. The bunker's ruling beats the group's, whichever
 * way it goes. No appeal, or one still being heard, leaves the group's call as it is.
 */
export function wallOutcome(votes: WallVote[], bunker?: BunkerVerdict): BunkerVerdict {
  return bunker ?? wallCall(votes).verdict;
}
