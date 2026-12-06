/**
 * Challenge packs the organiser ticks at setup, on top of the island's own pack.
 *
 * Decision (5 Dec 2026): all challenges are written in-house. No coach-written or
 * player-submitted challenges, so there is no moderation pipeline to build.
 */
export type ChallengeType =
  | "scavenger"
  | "skill"
  | "creative"
  | "physical"
  | "brain"
  | "social"
  | "rally"
  | "escape";

export interface ChallengePack {
  id: string;
  name: string;
  audience: string;
  style: string;
  available: boolean;
  /** Junior seasons cannot ship until a child-safety adviser signs off. */
  needsSafetyReview?: boolean;
}

export const CHALLENGE_PACKS: ChallengePack[] = [
  {
    id: "sporting-club",
    name: "Sporting Club",
    audience: "Adult squads at a sporting club",
    style: "Competitive, physical and skill, bold dares",
    available: true,
  },
  {
    id: "club-ground",
    name: "Club Ground",
    audience: "Any sporting club",
    style: "Done at the club's own ground or courts",
    available: true,
  },
  {
    id: "around-town",
    name: "Around Town",
    audience: "Anyone",
    style: "Scavenger and rally style around the local area",
    available: true,
  },
  {
    id: "workplace",
    name: "Workplace",
    audience: "Any team at work",
    style: "Work-appropriate, problem solving and team trust, fitted around the working day",
    available: false,
  },
  {
    id: "corporate",
    name: "Corporate",
    audience: "Bigger companies and offsites",
    style: "Polished and scheduled. Nothing that needs a change of clothes",
    available: false,
  },
  {
    id: "rainy-day",
    name: "Rainy Day",
    audience: "Anyone",
    style: "At home, brain and creative tasks",
    available: false,
  },
  {
    id: "junior",
    name: "Junior",
    audience: "Under 12s and other junior squads",
    style: "Parent-supervised, no live location, simple tasks",
    available: false,
    needsSafetyReview: true,
  },
];

export function getPack(id: string): ChallengePack | undefined {
  return CHALLENGE_PACKS.find((p) => p.id === id);
}

/** Proof rules, same for every pack. Anti-cheat starts here. */
export const PROOF_RULES = {
  inAppCameraOnly: true,
  galleryUploads: false,
  stamp: ["season", "challenge", "player", "date", "time", "gps"] as const,
  randomTwistOnTheDay: true,
} as const;
