/**
 * Season core — the types every other module builds on.
 * Owns: Season, Player, Tribe. See README.md for the module interface.
 */

/** How long a season runs and how densely challenges land. Chosen at setup. */
export type SeasonFormatId = "classic" | "traditional" | "blitz" | "mini" | "custom";

/** A period is one week (Classic, Mini) or one night (Blitz). */
export type PeriodUnit = "week" | "night";

/**
 * Who pays for the season. Organiser picks at setup.
 * Never worded as "the club pays": half the market is businesses.
 */
export type PaymentMode = "pay-as-you-play" | "one-payment";

/** How long an invite lasts. The organiser picks. Les's call, 16 December 2026. */
export type InviteTime = "2h" | "24h" | "48h" | "week" | "until-full";

/** Where the finale happens: the last tribal council and the winner reveal. */
export type FinaleMode = "in-person" | "remote";

/** How the 20 players become two tribes. */
export type TribeSplitMode =
  /** Shell Dig: the bandanas are dealt in secret and everybody digs up their own. */
  | "shell-dig"
  /** A quick first challenge decides the two tribe captains, who then pick their teams. */
  | "by-challenge"
  /** The organiser sets the teams themselves. */
  | "convener"
  | "random"
  | "ai-balanced";

export type SeasonStatus =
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

/**
 * What somebody can do in a season. One axis, not two.
 *
 * Veo splits role from permission because a season of footage has a lot to
 * administer. A season has far less, so this collapses to three: the person who
 * made it, the people they trust with the same controls, and everybody else.
 */
export type SeasonRole = "organiser" | "offsider" | "player";

export type ChallengeKind = "immunity" | "quick-fire" | "exile" | "return-duel";

export interface SeasonFormat {
  id: SeasonFormatId;
  name: string;
  tagline: string;
  unit: PeriodUnit;
  /** Number of periods, including the finale. */
  periods: number;
  /** Before the merge one of these keeps somebody safe. After it, never immunity. */
  quickFires: boolean;
}

/** Everything the organiser chooses on the setup screen. */
export interface SeasonSetup {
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
  /** Missing on a season set up before there was a choice. */
  inviteTime?: InviteTime;
  finaleMode: FinaleMode;
  prize: string;
  /** Business backing the season. Shown on the winner screen and the team collage. */
  sponsor: string;
  /**
   * Who reads the chats: nobody, or whoever runs the season. One setting,
   * locked at launch (Les's call, 6 December 2026). Not on the setup screen
   * yet, so a season without it reads as "nobody", the stricter answer.
   */
  chatOversight?: "nobody" | "organiser";
  /** A junior season: no private player-to-player chats, and safety holds before sending. */
  junior?: boolean;
}

/**
 * A person, across every season they are in.
 *
 * A Player is what somebody is inside one season. This is who they are
 * everywhere: one account, many seasons, a different role in each. It is what
 * lets a coach run the under 12s and play in the Thursday night one.
 */
export interface UserProfile {
  id: string;
  displayName: string;
  email: string | null;
  photoURL: string | null;
  createdAt: string;
  updatedAt: string;
}

/** One line in "my seasons". Kept under the user so it needs no index to read. */
export interface Membership {
  seasonId: string;
  seasonName: string;
  role: SeasonRole;
  joinedAt: string;
}

/**
 * Where the tribe split is up to, once the season has started.
 * - captains: by challenge, waiting on the first challenge to name the two captains
 * - picking: by challenge, the captains taking turns
 * - convener: the organiser putting the teams together
 * - revealed: everybody has a tribe and can see it
 */
export type SplitStage = "digging" | "captains" | "picking" | "convener" | "revealed";

/** One pick by a captain, in the order it was made. */
export interface TribePick {
  playerId: string;
  tribeId: string;
  /** Who tapped it: the captain, or whoever runs the season picking for them. */
  by: string;
}

/** The tribe split as it happens. Lives on the season, so every phone sees it move. */
export interface SeasonSplit {
  mode: TribeSplitMode;
  stage: SplitStage;
  startedAt: string;
  /** By challenge: the two captains, in the order they pick. Captain i leads tribe i. */
  captainIds?: string[];
  /** Shell Dig: who has opened their shell. Never which bandana was in it. */
  dugIds?: string[];
  /** Every pick a captain made, in order. Captains themselves are not picks. */
  picks: TribePick[];
  revealedAt?: string;
  /** The host's line at the reveal, said once on the server. */
  hostLine?: string;
}

export interface Season {
  id: string;
  setup: SeasonSetup;
  status: SeasonStatus;
  organiserId: string;
  /** Generated from the setup. Regenerated if the organiser changes the format before launch. */
  plan: SeasonPlan;
  merged: boolean;
  /** Who won Exile Island. Set after the last council; the title and the jury vote land at the finale. */
  exileChampionId?: string;
  /** Set when the organiser starts the season. */
  split?: SeasonSplit;
  /** The code on the invite link. Lives on the season so the roster can find it. */
  inviteCode?: string;
  /** Mostly played by the computer, and moved along by a Next button. See @/modules/test-season. */
  testSeason?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Player {
  id: string;
  seasonId: string;
  displayName: string;
  /** What they can do. Comes from the invite link they arrived on. */
  role: SeasonRole;
  avatarId?: string;
  tribeId?: string;
  status: PlayerStatus;
  reputation: number;
  /** VAR flags left. Two a season, spent whether the flag is upheld or not. */
  flagsLeft: number;
  /** Set when they were voted out or evacuated, so the host can recap it. */
  leftAtPeriod?: number;
  /** Set when they won the return duel and came back into the main game. */
  returnedAtPeriod?: number;
  /** The tribe an evacuated player left, so a replacement can take their place. */
  formerTribeId?: string;
  /** On an evacuated player: who took their place. */
  replacedBy?: string;
  /** On a replacement: whose place they took. */
  replaces?: string;
  photoConsent: boolean;
  /** When they last took their selfie. The picture is kept apart: see selfies-server.ts. */
  selfieAt?: string;
  paid: boolean;
  /** Under pay as you play: after this an unpaid spot can go to the next in line. See door.ts. */
  payBy?: string;
  isTestAccount: boolean;
}

export interface Tribe {
  id: string;
  seasonId: string;
  name: string;
  /** Bandana colour, shown on every member's avatar. */
  colour: string;
  memberIds: string[];
  merged: boolean;
  /** One of Exile Island's two tribes, formed the night the main game merges. */
  exile?: boolean;
}

export interface PlannedChallenge {
  kind: ChallengeKind;
  /**
   * On a week format the immunity challenge opens five days before council and
   * closes two days before it, so the day after the deadline is free for scoring
   * and the bunker and council day is free for the scramble. The quick-fire sits
   * inside that window on the weekend, or on the day before council while there are
   * two tribes, because it is what keeps one of the losing tribe safe.
   */
  opensAt: string;
  deadlineAt: string;
  awardsImmunity: boolean;
  /**
   * Before the merge. The big one is tribe against tribe, and the small one is
   * played inside each tribe: for safety on the losing side, for a clue on the other.
   */
  perTribe?: boolean;
}

export interface PlannedCouncil {
  at: string;
  /** More than one when the maths needs a double elimination. */
  eliminations: number;
  /** Only the tribe that lost the week's big challenge votes. Otherwise everybody does. */
  losingTribeOnly: boolean;
}

export interface SeasonPeriod {
  index: number; // 1-based
  label: string; // "Week 3", "Night 5", "Finale"
  challenges: PlannedChallenge[];
  council?: PlannedCouncil;
  /** Plain-English notes the setup screen shows against the period. */
  notes: string[];
  /** Players still in the season at the end of this period. */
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
    returnDuels: number;
    challenges: number;
    councils: number;
    eliminations: number;
  };
  mergeAtPeriod: number;
  exileReturnPeriods: number[];
  finalePeriod: number;
  /** When the finale is meant to be. Seasons launched before 22 December 2026 have none. */
  finaleAt?: string;
  /** Shown in amber on the setup screen. The organiser can still confirm. */
  warnings: string[];
}
