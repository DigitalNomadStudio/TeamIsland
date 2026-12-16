/**
 * The merge, and coming back.
 *
 * Both happen on a council night, once its torches are out: two tribes become
 * one at the end of the merge period, and whoever wins the return duel walks in
 * at the end of the return period. `nightOver` is the one answer to "is tonight
 * finished", so the two can never run ahead of the vote.
 *
 * Pure. The caller passes the time in.
 */
import { activePlayers } from "./lifecycle";
import { smallerTribe } from "./latecomers";
import { MERGED_TRIBE } from "./tribes";
import type { Player, Season, SeasonPlan, Tribe } from "./types";

export const MERGED_TRIBE_ID = "tribe-merged";

/** Let the torch going out land before the next piece of news does. */
export const NIGHT_SETTLE_MS = 2 * 60_000;

/** A council nobody ever opened must not hold the merge up for good. */
export const NIGHT_LOST_MS = 6 * 60 * 60_000;

/** A council, as far as the night being over goes. */
export interface CouncilNight {
  period: number;
  settled: boolean;
  settledAt?: string;
}

/**
 * The period whose council night the tribes merge on. The planner's merge
 * period, or the last one with a council in a season too short to have both.
 */
export function mergePeriod(plan: SeasonPlan): number {
  return Math.max(1, Math.min(plan.mergeAtPeriod, plan.finalePeriod - 1));
}

/** Has this period's council night finished, every torch out and a moment passed? */
export function nightOver(plan: SeasonPlan, period: number, councils: CouncilNight[], nowMs: number): boolean {
  const at = plan.periods.find((p) => p.index === period)?.council?.at;
  if (!at || nowMs < Date.parse(at)) return false;
  const tonight = councils.filter((c) => c.period === period);
  if (tonight.length === 0) return nowMs >= Date.parse(at) + NIGHT_LOST_MS;
  return tonight.every((c) => c.settled && nowMs >= Date.parse(c.settledAt ?? at) + NIGHT_SETTLE_MS);
}

export interface MergeChange {
  tribe: Tribe;
  /** Everybody still in, now in the one tribe. */
  players: Player[];
}

/**
 * Two tribes become one. The old two are left exactly as they were: their chats
 * turn read-only and the people in them keep what was said.
 */
export function mergeTribes(season: Season, players: Player[]): MergeChange {
  const stillIn = activePlayers(players);
  return {
    tribe: {
      id: MERGED_TRIBE_ID,
      seasonId: season.id,
      name: MERGED_TRIBE.name,
      colour: MERGED_TRIBE.colour,
      memberIds: stillIn.map((p) => p.id),
      merged: true,
    },
    players: stillIn.map((p) => ({ ...p, tribeId: MERGED_TRIBE_ID })),
  };
}

/**
 * The return duel is won. They are back in the main game, in the merged tribe,
 * or in the smaller of the two if a season brings somebody back before it merges.
 */
export function comeBack(
  player: Player,
  period: number,
  tribes: Tribe[],
  players: Player[],
): { player: Player; tribe?: Tribe } {
  const main = tribes.filter((t) => !t.exile);
  const into = main.find((t) => t.merged) ?? smallerTribe(main, players);
  const back: Player = { ...player, status: "in", returnedAtPeriod: period, tribeId: into?.id ?? player.tribeId };
  delete back.leftAtPeriod;
  return {
    player: back,
    tribe: into ? { ...into, memberIds: [...new Set([...into.memberIds, player.id])] } : undefined,
  };
}
