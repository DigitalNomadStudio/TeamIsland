/**
 * Exile Island. Owns: the ladder, the two Exile tribes' week, the return duel
 * and the twist they choose. See README.md for the module interface.
 */
import type { ChallengeKind } from "@/modules/game-core";
import type { ExileTwistEffect } from "@/modules/island";

/** One challenge on Exile Island's ladder, once it has closed. */
export interface ExileResult {
  instanceId: string;
  periodIndex: number;
  kind: ChallengeKind;
  deadlineAt: string;
  /** Points by player. Everybody who could have entered is in here, on nothing if they did not. */
  points: Record<string, number>;
  /** Where each player who had a go came. */
  ranks: Record<string, number>;
}

/** One player's line on the ladder. */
export interface LadderRow {
  playerId: string;
  /** Level players share a place. */
  rank: number;
  total: number;
  /** Points by period. */
  periods: Record<number, number>;
  /** Challenges they topped. */
  wins: number;
}

/** A player in the return duel, and what decided it. */
export interface DuelRow {
  playerId: string;
  /** Where they came in the duel, or null when they did not enter. */
  place: number | null;
  duelPoints: number;
  /** Their average over the challenges of the last two periods. */
  form: number;
  /** The duel counted double, plus form. */
  total: number;
}

export interface DuelDecision {
  /** Best first. The winner is the first one. */
  rows: DuelRow[];
  winnerId: string | null;
}

/** How the two Exile tribes went in a period, and who gets to choose. */
export interface WeekWin {
  winnerTribeId: string;
  loserTribeId: string;
  /** Average points a player, over each tribe's best few. */
  averages: Record<string, number>;
  /** The winning tribe's best player of the period. They choose the twist. */
  chooserId: string;
}

/** A twist somebody can choose right now. */
export interface TwistChoice {
  effect: ExileTwistEffect;
  name: string;
  words: string;
  /** When it lands on the main game. Never shown to the main game. */
  hitsAt: string;
  /** After this it cannot be chosen. */
  chooseBy: string;
}

export interface ChosenTwist extends TwistChoice {
  chosenBy: string;
  chosenAt: string;
}
