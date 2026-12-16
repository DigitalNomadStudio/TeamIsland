/**
 * Exile Island's two tribes, formed the night the main game becomes one.
 *
 * Named for them at random out of the island's own pool: nobody chose to be
 * here, and it is the busiest night of the season.
 */
import { EXILE_COLOURS, splitTribes, type SeasonPlan, type Tribe } from "@/modules/game-core";
import type { Island } from "@/modules/island";
import { pointsByPeriod } from "./ladder";
import type { ExileResult, WeekWin } from "./types";

/** Fewer than this and a tribe is one person and a friend. They stay on the ladder. */
export const MIN_TO_SPLIT = 4;

export function exileTribesOf(tribes: Tribe[]): Tribe[] {
  return tribes.filter((t) => t.exile).sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * Worth splitting? There have to be enough of them, and at least one more
 * challenge for the two tribes to play each other in.
 */
export function shouldSplit(plan: SeasonPlan, afterPeriod: number, exileCount: number): boolean {
  const moreToPlay = plan.periods.some((p) => p.index > afterPeriod && p.challenges.some((c) => c.kind !== "return-duel"));
  return exileCount >= MIN_TO_SPLIT && moreToPlay;
}

function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Two even tribes, snaked down the ladder so neither gets all the form. */
export function splitExile(args: {
  seasonId: string;
  island: Island;
  exileIds: string[];
  results: ExileResult[];
}): Tribe[] {
  const total = (id: string) => Object.values(pointsByPeriod(args.results, id)).reduce((n, v) => n + v, 0);
  const { tribes } = splitTribes(
    args.exileIds.map((id) => ({ id, displayName: id, skill: total(id) })),
    "ai-balanced",
    { tribeCount: 2, seed: hash(args.seasonId) },
  );
  const names = [...args.island.exileTribeNames].sort(
    (a, b) => hash(`${args.seasonId}:${a}`) - hash(`${args.seasonId}:${b}`) || a.localeCompare(b),
  );
  return tribes.map((t, i) => ({
    ...t,
    id: `exile-${i + 1}`,
    seasonId: args.seasonId,
    name: names[i],
    colour: EXILE_COLOURS[i].colour,
    exile: true,
  }));
}

/**
 * Where somebody who turns up after the split goes: the smaller tribe, or the
 * one that lost last week when the two are even. Les's call, 7 December 2026.
 */
export function tribeToJoin(exileTribes: Tribe[], lostLastId?: string): Tribe | undefined {
  const [a, b] = exileTribes;
  if (!a || !b) return undefined;
  if (a.memberIds.length !== b.memberIds.length) return a.memberIds.length < b.memberIds.length ? a : b;
  return exileTribes.find((t) => t.id === lostLastId) ?? a;
}

/** Put everybody on Exile Island who has no tribe yet into one. Returns the tribes that changed. */
export function joinExileTribe(exileTribes: Tribe[], exileIds: string[], lostLastId?: string): Tribe[] {
  let tribes = exileTribes;
  const changed = new Set<string>();
  for (const id of [...exileIds].sort()) {
    if (tribes.some((t) => t.memberIds.includes(id))) continue;
    const into = tribeToJoin(tribes, lostLastId);
    if (!into) return [];
    changed.add(into.id);
    tribes = tribes.map((t) => (t.id === into.id ? { ...t, memberIds: [...t.memberIds, id] } : t));
  }
  return tribes.filter((t) => changed.has(t.id));
}

/** They are back in the main game. Returns the tribe they left, if they were in one. */
export function leaveExileTribe(tribes: Tribe[], playerId: string): Tribe | undefined {
  const from = exileTribesOf(tribes).find((t) => t.memberIds.includes(playerId));
  return from && { ...from, memberIds: from.memberIds.filter((id) => id !== playerId) };
}

/** Every challenge the two tribes share this period has closed. */
export function weekIsIn(plan: SeasonPlan, period: number, nowMs: number): boolean {
  const shared = plan.periods.find((p) => p.index === period)?.challenges.filter((c) => c.kind !== "return-duel") ?? [];
  return shared.length > 0 && shared.every((c) => nowMs > Date.parse(c.deadlineAt));
}

/**
 * Who won the week. Average points over each tribe's best few, where "few" is
 * the size of the smaller tribe, the same rule the main game uses: being a
 * player down costs depth and not the week.
 *
 * Dead level goes to the tribe with the best single player, then to a draw. Null
 * when nobody in either tribe had a go, because a tribe that did not turn up has
 * not won the right to choose anything.
 */
export function weekWinner(args: {
  seasonId: string;
  period: number;
  exileTribes: Tribe[];
  results: ExileResult[];
}): WeekWin | null {
  const [a, b] = args.exileTribes;
  if (!a || !b) return null;
  const points = (id: string) => pointsByPeriod(args.results, id)[args.period] ?? 0;
  const n = Math.max(1, Math.min(a.memberIds.length, b.memberIds.length));
  const side = (t: Tribe) => {
    const best = t.memberIds
      .map((id) => ({ id, points: points(id) }))
      .sort((x, y) => y.points - x.points || hash(`${args.period}:${x.id}`) - hash(`${args.period}:${y.id}`));
    const average = best.slice(0, n).reduce((sum, x) => sum + x.points, 0) / n;
    return { tribe: t, average: Math.round(average * 10) / 10, exact: average, top: best[0] };
  };
  const sides = [side(a), side(b)].sort(
    (x, y) =>
      y.exact - x.exact ||
      (y.top?.points ?? 0) - (x.top?.points ?? 0) ||
      hash(`${args.seasonId}:${args.period}:${x.tribe.id}`) - hash(`${args.seasonId}:${args.period}:${y.tribe.id}`),
  );
  const [won, lost] = sides;
  if (!won.top || won.top.points === 0) return null;
  return {
    winnerTribeId: won.tribe.id,
    loserTribeId: lost.tribe.id,
    averages: { [won.tribe.id]: won.average, [lost.tribe.id]: lost.average },
    chooserId: won.top.id,
  };
}
