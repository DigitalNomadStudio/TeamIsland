/**
 * Camp: the screen a player comes back to between things.
 *
 * What the server hands one phone. It is worked out for that one player, so anything
 * they may not know is never in it.
 */

/** Where the person looking stands in the season. */
export type CampSide =
  /** Still in the game. */
  | "in"
  /** On Exile Island. */
  | "exile"
  /** On the jury. */
  | "jury"
  /** Running it, or no longer playing. They look on. */
  | "watching";

/** An open challenge, as this player may see it. */
export interface CampChallenge {
  id: string;
  name: string;
  kind: string;
  /** Before the merge: tribe against tribe, or played inside each tribe. */
  perTribe: boolean;
  /** They play it on Exile Island's ladder. */
  exile: boolean;
  opensAt: string;
  /** When the part that is on now closes. */
  closesAt: string;
  /** Still theirs to do. */
  yourTurn: boolean;
  /** Part two is on, for a challenge that has one. */
  partTwo: boolean;
  /** Part two is still to come. */
  partOne: boolean;
  /** How many on their side of the fence have had a go. Missing for somebody who isn't in it. */
  field?: { done: number; of: number };
  /** What is riding on it, in a line. The challenge's own screen says the rest. */
  prize?: string;
}

/** A council on now, as this player may see it. */
export interface CampCouncil {
  /** The tribe voting. Missing when everybody does. */
  tribe?: string;
  stage: "opening" | "voting" | "reading";
  revote: boolean;
  closesAt?: string;
  /** Whether they can vote this round, and whether they have. */
  canVote: boolean;
  voted: boolean;
}

export type CampStage =
  /** Not started: everybody is in the departure lounge. */
  | "lounge"
  /** Started, and the tribes are still being picked. */
  | "tribes"
  | "running"
  | "finale"
  | "over";

/** What is on, as cards. The first one is the biggest. */
export interface CampCard {
  id: string;
  /** Above the title, small. */
  kicker: string;
  title: string;
  body?: string;
  /** Wants something from this player now. */
  yourTurn: boolean;
  /** Counts down to this. */
  until?: { at: string; words: string };
  /** The picture for a challenge. */
  badge?: { kind: string; perTribe: boolean };
  /** Inside the season, such as "/council". */
  path: string;
  button: string;
}

/** Something still to come. */
export interface CampNext {
  at?: string;
  words: string;
  badge?: { kind: string; perTribe: boolean };
}

export interface CampNews {
  id: string;
  at: string;
  headline: string;
  body?: string;
  path: string;
}

export interface CampTribe {
  id: string;
  name: string;
  colour: string;
  mine: boolean;
  in: { id: string; name: string }[];
  out: { id: string; name: string }[];
}

/** Your people, round the fire: whoever shares your tribe's room, and who is there now. */
export interface CampFire {
  roomId: string;
  /** Who can read what is said there, in the chats' own words. */
  readBy: string;
  people: { id: string; name: string; here: boolean }[];
}

export interface CampView {
  stage: CampStage;
  side: CampSide;
  seasonName: string;
  /** "Week 2". */
  period?: string;
  cards: CampCard[];
  next: CampNext[];
  news: CampNews[];
  tribes: CampTribe[];
  /** Missing for somebody with no tribe to sit with. */
  fire?: CampFire;
  /** Somebody is on Exile Island, so there is something there to see. */
  exileOpen: boolean;
}
