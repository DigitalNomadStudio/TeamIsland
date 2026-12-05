/**
 * Game core — the types every other module builds on.
 * Owns: Game, Player, Tribe. See README.md for the module interface.
 */

/** How long a season runs and how densely challenges land. Chosen at setup. */
export type SeasonFormatId = "classic" | "blitz" | "mini" | "custom";

/** A period is one week (Classic, Mini) or one night (Blitz). */
export type PeriodUnit = "week" | "night";

/**
 * Who pays the $5 a head. Organiser picks at setup.
 * Never worded as "the club pays": half the market is businesses.
 */
export type PaymentMode = "pay-as-you-play" | "one-payment";

/** Where the finale happens: the last tribal council and the winner reveal. */
export type FinaleMode = "in-person" | "remote";

/** How the 20 players become two tribes. */
export type TribeSplitMode =
  /** A quick first challenge decides the two tribe captains, who then pick their teams. */
  | "by-challenge"
  /** The organiser sets the teams themselves. */
  | "convener"
  | "random"
  | "ai-balanced";

export type GameStatus =
  | "draft" // organiser still in setup
  | "inviting" // invites out, waiting on players and payment
  | "running" // season under way
  | "final" // down to the finalists, jury vote pending
  | "complete"
  | "abandoned";

/**
 * A player leaves the island in one of three ways, and they are not the same thing.
 * - voted-out: the real elimination. Goes to Exile Island, then the jury.
 * - evacuated: organiser pulled a dropout. No Exile place, no jury seat.
 * - withdrawn: never paid or never accepted the invite, so never started.
 */
export type PlayerStatus =
  | "invited"
  | "paid"
  | "in"
  | "exile"
  | "jury"
  | "finalist"
  | "winner"
  | "voted-out"
  | "evacuated"
  | "withdrawn";

export type ChallengeKind = "immunity" | "quick-fire" | "exile" | "return-duel";

export interface SeasonFormat {
  id: SeasonFormatId;
  name: string;
  tagline: string;
  unit: PeriodUnit;
  /** Number of periods, including the finale. */
  periods: number;
  /** Quick-fires pay reputation and idol clues, never immunity. */
  quickFires: boolean;
}

/** Everything the organiser chooses on the setup screen. */
export interface GameSetup {
  name: string;
  formatId: SeasonFormatId;
  /** Only read when formatId is "custom". */
  customPeriods?: number;
  customUnit?: PeriodUnit;
  customQuickFires?: boolean;
  playerCount: number;
  startDate: string; // ISO date
  /** 0-6, Sunday is 0. Ignored for night formats, which council every night. */
  councilDay: number;
  councilTime: string; // "20:00"
  finalistCount: 2 | 3;
  /** How many Exile Island players fight their way back in. */
  exileReturns: number;
  islandId: string;
  hostId: string;
  packIds: string[];
  tribeSplit: TribeSplitMode;
  paymentMode: PaymentMode;
  finaleMode: FinaleMode;
  prize: string;
  /** Business backing the game. Shown on the winner screen and the team collage. */
  sponsor: string;
}

export interface Game {
  id: string;
  setup: GameSetup;
  status: GameStatus;
  organiserId: string;
  /** Generated from the setup. Regenerated if the organiser changes the format before launch. */
  plan: SeasonPlan;
  merged: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Player {
  id: string;
  gameId: string;
  displayName: string;
  avatarId?: string;
  tribeId?: string;
  status: PlayerStatus;
  reputation: number;
  /** VAR flags left. Two a season, spent whether the flag is upheld or not. */
  flagsLeft: number;
  /** Set when they were voted out or evacuated, so the host can recap it. */
  leftAtPeriod?: number;
  photoConsent: boolean;
  paid: boolean;
  isTestAccount: boolean;
}

export interface Tribe {
  id: string;
  gameId: string;
  name: string;
  /** Bandana colour, shown on every member's avatar. */
  colour: string;
  memberIds: string[];
  merged: boolean;
}

export interface PlannedChallenge {
  kind: ChallengeKind;
  /** Immunity challenges open a day before the deadline on week formats. */
  opensAt: string;
  deadlineAt: string;
  awardsImmunity: boolean;
}

export interface PlannedCouncil {
  at: string;
  /** More than one when the maths needs a double elimination. */
  eliminations: number;
  /** Pre-merge both tribes vote; after the merge there is one council. */
  perTribe: boolean;
}

export interface SeasonPeriod {
  index: number; // 1-based
  label: string; // "Week 3", "Night 5", "Finale"
  challenges: PlannedChallenge[];
  council?: PlannedCouncil;
  /** Plain-English notes the setup screen shows against the period. */
  notes: string[];
  /** Players still in the game at the end of this period. */
  playersRemaining: number;
}

export interface SeasonPlan {
  formatId: SeasonFormatId;
  unit: PeriodUnit;
  periods: SeasonPeriod[];
  totals: {
    periods: number;
    immunityChallenges: number;
    quickFires: number;
    challenges: number;
    councils: number;
    eliminations: number;
  };
  mergeAtPeriod: number;
  exileReturnPeriods: number[];
  finalePeriod: number;
  /** Shown in amber on the setup screen. The organiser can still confirm. */
  warnings: string[];
}
