/**
 * The return duel: one player gets back into the main game.
 *
 * Everybody on Exile Island can enter. It is decided on recent form and never on
 * the season ladder, or the first torch out would win it every time: the duel
 * itself counted double, plus the player's average over the last two periods.
 *
 * An average, not a total, so somebody who only got here last week stands level
 * with somebody who has been here since week one.
 *
 * Somebody always comes back when there is anybody to come back. The plan has
 * already counted them into every council after this one.
 */
import { ladderPoints } from "./ladder";
import type { DuelDecision, DuelRow, ExileResult } from "./types";

/** How many periods count as recent, the duel's own included. */
export const FORM_PERIODS = 2;

/** How much heavier the duel is than form. */
export const DUEL_WORTH = 2;

const oneDecimal = (n: number) => Math.round(n * 10) / 10;

/** Average points a challenge, over the ones they were here for in the last two periods. */
export function recentForm(results: ExileResult[], playerId: string, period: number): number {
  const theirs = results
    .filter((r) => r.kind !== "return-duel" && r.periodIndex <= period && r.periodIndex > period - FORM_PERIODS)
    .map((r) => r.points[playerId])
    .filter((p): p is number => p !== undefined);
  return theirs.length === 0 ? 0 : oneDecimal(theirs.reduce((n, v) => n + v, 0) / theirs.length);
}

export function decideDuel(args: {
  /** Every Exile result, the duel's own included. */
  results: ExileResult[];
  /** The duel, by instance id. Missing when it never opened. */
  duelId?: string;
  period: number;
  /** On Exile Island right now. Somebody evacuated since the duel cannot win it. */
  exileIds: string[];
  seed: string;
}): DuelDecision {
  const duel = args.results.find((r) => r.instanceId === args.duelId);
  const rows: DuelRow[] = args.exileIds.map((playerId) => {
    const place = duel?.ranks[playerId] ?? null;
    const duelPoints = place === null ? 0 : ladderPoints(place);
    const form = recentForm(args.results, playerId, args.period);
    return { playerId, place, duelPoints, form, total: oneDecimal(duelPoints * DUEL_WORTH + form) };
  });
  const draw = (id: string) => {
    let h = 2166136261;
    for (const ch of `${args.seed}:${id}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return h >>> 0;
  };
  rows.sort(
    (a, b) =>
      // Nobody who skipped the duel comes back ahead of somebody who fought it.
      Number(b.place !== null) - Number(a.place !== null) ||
      b.total - a.total ||
      (a.place ?? Infinity) - (b.place ?? Infinity) ||
      draw(a.playerId) - draw(b.playerId),
  );
  return { rows, winnerId: rows[0]?.playerId ?? null };
}
