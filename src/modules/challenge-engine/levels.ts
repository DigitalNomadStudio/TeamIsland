/**
 * How hard a challenge is.
 *
 * One list of levels for the whole engine, and each game says what a level means in its
 * own terms: fewer ropes, more torches. To add a level, put it in `LEVELS` where it
 * belongs, name it, and give a row to each game that should have it. A game without a
 * row for it doesn't offer it.
 *
 * Pure. Nothing here knows about any one game.
 */
import type { Challenge, ChallengeInstance } from "./types";

/** Easiest first. The order is what "one easier" means. */
export const LEVELS = ["easy", "medium", "hard"] as const;

export type Level = (typeof LEVELS)[number];

/** The level every game was first built at. No level written down means this one. */
export const DEFAULT_LEVEL = "medium" satisfies Level;

export const LEVEL_NAMES: Record<Level, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };

/** A game's own settings, a row for each level it has. It always has the default. */
export type LevelTable<T> = Partial<Record<Level, T>> & Record<typeof DEFAULT_LEVEL, T>;

/** The levels a game has a row for, easiest first. For `levels` in the catalogue. */
export function levelsIn(table: LevelTable<unknown>): Level[] {
  return LEVELS.filter((l) => table[l] !== undefined);
}

/** A game's settings at a level. The default's when there is no level, or no row for it. */
export function atLevel<T>(table: LevelTable<T>, level: Level = DEFAULT_LEVEL): T {
  return table[level] ?? table[DEFAULT_LEVEL];
}

export interface LevelChoice {
  /** Picked for this one on purpose. It stands as picked, and `easier` leaves it alone. */
  level?: Level;
  /** A junior season: one level easier than the challenge would be, if it has one. */
  easier?: boolean;
}

/**
 * The level a challenge is played at. Undefined for one that has no levels, whatever was
 * asked for. A level the challenge doesn't have is ignored.
 */
export function levelFor(
  challenge: Pick<Challenge, "level" | "levels">,
  { level, easier }: LevelChoice = {},
): Level | undefined {
  const has = LEVELS.filter((l) => challenge.levels?.includes(l));
  if (has.length === 0) return undefined;
  if (level && has.includes(level)) return level;
  const usual = challenge.level ?? DEFAULT_LEVEL;
  if (!easier) return usual;
  return has.filter((l) => LEVELS.indexOf(l) < LEVELS.indexOf(usual)).at(-1) ?? usual;
}

/**
 * The level an instance was made at. One made before there were levels was dealt at the
 * default, so it stays there even if the challenge's own level has moved since.
 */
export function levelOf(instance: Pick<ChallengeInstance, "level">): Level {
  return instance.level ?? DEFAULT_LEVEL;
}
