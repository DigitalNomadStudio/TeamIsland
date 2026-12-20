/**
 * The Exile ladder: the season-long competition for the Exile title.
 *
 * A player earns points from every challenge they do on Exile Island, by where
 * they came among the players on Exile Island. Nothing else pays: not chat, not
 * choosing a twist. A stand-in until Les settles it, and the simplest rule that
 * could be argued with: see "Still open" in docs/exile-island.md.
 *
 * The points do not depend on how many people are there. A win in week two
 * against two others is worth the same as a win in week seven against ten, so
 * going out early is a head start and never a handicap, which is what the design
 * asks the ladder to do.
 *
 * Worked out from the entries every time rather than kept as a running total, so
 * there is no second copy to fall out of step.
 */
import { getChallenge, isPastDeadline, rankEntries, scoreTogether, type ChallengeInstance, type Entry } from "@/modules/challenge-engine";
import type { ExileResult, LadderRow } from "./types";

/** First, second, third and so on. Anybody further down who had a go gets one. */
export const LADDER_POINTS = [10, 8, 6, 5, 4, 3, 2];

export function ladderPoints(rank: number): number {
  return LADDER_POINTS[rank - 1] ?? 1;
}

/**
 * Every closed challenge, scored for Exile Island alone. Includes the return
 * duel, which is marked by its kind and pays nothing on the ladder.
 */
export function exileResults(instances: ChallengeInstance[], entries: Entry[], nowMs: number): ExileResult[] {
  const now = new Date(nowMs).toISOString();
  const out: ExileResult[] = [];
  for (const instance of instances) {
    const field = instance.kind === "return-duel" ? instance.eligiblePlayerIds : (instance.exilePlayerIds ?? []);
    const challenge = getChallenge(instance.challengeId);
    if (field.length === 0 || !challenge || !isPastDeadline(instance, now)) continue;
    const { standings } = rankEntries(
      // Scored on everybody's answers, then ranked on Exile Island's alone.
      scoreTogether(entries.filter((e) => e.instanceId === instance.id), challenge, instance).filter((e) =>
        field.includes(e.playerId),
      ),
      {
        mode: challenge.scoring,
        normalise: challenge.normalise,
        eligiblePlayerIds: field,
        seed: instance.seed,
        // Level is level: both get the points. Only the duel has to find one winner.
        tiePolicy: instance.kind === "return-duel" ? "break" : "share",
      },
    );
    const points: Record<string, number> = {};
    const ranks: Record<string, number> = {};
    for (const s of standings) {
      points[s.playerId] = s.state === "scored" ? ladderPoints(s.rank) : 0;
      if (s.state === "scored") ranks[s.playerId] = s.rank;
    }
    out.push({
      instanceId: instance.id,
      periodIndex: instance.periodIndex,
      kind: instance.kind,
      deadlineAt: instance.deadlineAt,
      points,
      ranks,
    });
  }
  return out.sort((a, b) => a.deadlineAt.localeCompare(b.deadlineAt) || a.instanceId.localeCompare(b.instanceId));
}

/** The results the ladder counts. The duel pays the way back and nothing here. */
const onLadder = (results: ExileResult[]) => results.filter((r) => r.kind !== "return-duel");

export function pointsByPeriod(results: ExileResult[], playerId: string): Record<number, number> {
  const periods: Record<number, number> = {};
  for (const r of onLadder(results)) {
    if (r.points[playerId] === undefined) continue;
    periods[r.periodIndex] = (periods[r.periodIndex] ?? 0) + r.points[playerId];
  }
  return periods;
}

/**
 * The ladder, best first, over whoever is on Exile Island now. Somebody who won
 * their way back is off it; their points come back with them if they ever do.
 */
export function exileLadder(results: ExileResult[], exileIds: string[]): LadderRow[] {
  const rows = exileIds.map((playerId) => {
    const periods = pointsByPeriod(results, playerId);
    return {
      playerId,
      rank: 0,
      total: Object.values(periods).reduce((n, v) => n + v, 0),
      periods,
      wins: onLadder(results).filter((r) => r.ranks[playerId] === 1).length,
    };
  });
  rows.sort((a, b) => b.total - a.total || b.wins - a.wins || a.playerId.localeCompare(b.playerId));
  return rows.map((row) => ({ ...row, rank: rows.filter((r) => r.total > row.total).length + 1 }));
}

/**
 * Who takes the title. One person always, because the champion holds the vote
 * that keeps the jury odd: level on points goes to more wins, then to the better
 * most recent challenge, working back, and then to a draw anybody can replay.
 * Null when nobody on Exile Island has a point.
 */
export function exileChampion(results: ExileResult[], exileIds: string[], seed: string): string | null {
  const ladder = exileLadder(results, exileIds).filter((r) => r.total > 0);
  if (ladder.length === 0) return null;
  const latest = [...onLadder(results)].reverse();
  const draw = (id: string) => {
    let h = 2166136261;
    for (const ch of `${seed}:${id}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return h >>> 0;
  };
  return [...ladder].sort((a, b) => {
    if (a.total !== b.total) return b.total - a.total;
    if (a.wins !== b.wins) return b.wins - a.wins;
    for (const r of latest) {
      const diff = (r.points[b.playerId] ?? 0) - (r.points[a.playerId] ?? 0);
      if (diff !== 0) return diff;
    }
    return draw(a.playerId) - draw(b.playerId);
  })[0].playerId;
}
