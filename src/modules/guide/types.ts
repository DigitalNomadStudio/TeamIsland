/**
 * The Guide's words, kept apart from any screen so they can be checked, timed
 * and one day recorded without touching React.
 */

/** The six things the PRD says a new player must understand, plus the two ends. */
export type GuideBeatId =
  | "welcome"
  | "tribes"
  | "challenges"
  | "chats"
  | "council"
  | "exile"
  | "finale"
  | "hand-over";

export interface GuideBeat {
  id: GuideBeatId;
  /** A few words over the beat, for the screen and the progress dots. */
  title: string;
  /**
   * What Finn says, one string per breath. Written to be read aloud as it
   * stands, so it is also the recording script.
   */
  lines: string[];
  /**
   * The rule in one plain sentence, for the player who skims past the joke.
   * Never a joke itself.
   */
  takeaway: string;
  /**
   * A line Finn glitches on: the screen stutters it, the voice repeats it.
   * Must be one of `lines`, word for word.
   */
  glitch?: string;
}

/**
 * The parts of a season that change what Finn has to explain. Everything is
 * optional, and a missing value reads as the standard season in the PRD.
 */
export interface GuideSeason {
  /** "week" or "night": how often a challenge and a council come round. */
  unit?: "week" | "night";
  /** The weekly formats run a quick-fire between immunity challenges. */
  quickFires?: boolean;
  /** Long enough for tribe against tribe, where only the losers go to council. */
  tribeAgainstTribe?: boolean;
  /** No private player-to-player chats in a junior season. */
  junior?: boolean;
  /** How many Exile Island players fight their way back in. */
  exileReturns?: number;
  /** How many face the jury at the finale. */
  finalistCount?: number;
}

/** Who Finn hands over to. A season has one; the open walk-through has both. */
export interface GuideHost {
  id: string;
  name: string;
}
