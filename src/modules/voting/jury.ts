/**
 * The jury vote at the finale.
 *
 * Mechanically it is the same council: secret ballots, read one at a time, most
 * votes wins. Three things are different and all three are lists rather than
 * code paths — the jurors are not candidates, the candidates are the finalists,
 * and the count crowns somebody instead of sending them out.
 *
 * Who sits on it was settled 7 December 2026: early exits compete on Exile
 * Island, late exits judge, and the Exile champion gets a vote of their own.
 * That last seat is not a courtesy — it is what makes the jury odd, so it cannot
 * tie. See docs/exile-island.md.
 */
import { ballotsForRound, tally, type SettleOptions } from "./council";
import type { Council, CouncilOutcome, DiceThrow, JuryOutcome, JurySeat, TallyLine } from "./types";

export interface JurySeatsArgs {
  /** Everybody in the season. Only the jurors are picked out. */
  players: { id: string; status: string; leftAtPeriod?: number }[];
  /**
   * Who won Exile Island. Gets the seat that makes the jury odd.
   * Left off only if the Exile title has not been decided.
   */
  exileChampionId?: string;
}

/**
 * The jury, in the order their torches went out, with the Exile champion last.
 *
 * A player is a juror because their status says so: `voteOut` decides that at
 * the council itself, from whether Exile Island was still open. This function
 * does not re-derive it, so there is one place that rule lives.
 */
export function jurySeats(args: JurySeatsArgs): JurySeat[] {
  const seats: JurySeat[] = args.players
    .filter((p) => p.status === "jury")
    .map((p) => ({ playerId: p.id, leftAtPeriod: p.leftAtPeriod, isExileChampion: false }))
    .sort(
      (a, b) =>
        (a.leftAtPeriod ?? 0) - (b.leftAtPeriod ?? 0) || a.playerId.localeCompare(b.playerId),
    );

  if (args.exileChampionId && !seats.some((s) => s.playerId === args.exileChampionId)) {
    seats.push({ playerId: args.exileChampionId, isExileChampion: true });
  }
  return seats;
}

/**
 * Is the jury odd? It is meant to be, by construction. An evacuated juror can
 * still make it even, which is the one case the finale has to be warned about
 * before it starts rather than after the votes are read.
 */
export function juryIsOdd(seats: JurySeat[]): boolean {
  return seats.length % 2 === 1;
}

/**
 * The warning the organiser sees before the finale opens, or null when the jury
 * is sound. Plain English: it goes on a screen.
 */
export function juryWarning(seats: JurySeat[], finalistCount: number): string | null {
  if (seats.length === 0) return "There is nobody on the jury yet.";
  if (!seats.some((s) => s.isExileChampion)) {
    return "The Exile Island champion has no seat yet, so the jury can tie.";
  }
  if (finalistCount > 2 && seats.length < finalistCount) {
    return "There are fewer jurors than finalists, so the vote may not separate them.";
  }
  if (!juryIsOdd(seats)) {
    return "The jury is even, so the vote can tie. Usually an evacuation did this.";
  }
  return null;
}

export interface OpenJuryArgs {
  id: string;
  seasonId: string;
  /** The finale period. */
  period: number;
  at: string;
  seats: JurySeat[];
  /** The last two or three standing. */
  finalistIds: string[];
}

/**
 * Open the jury vote. Jurors vote, finalists are voted for, and the two lists do
 * not overlap — which is why a juror can never cast a self-vote and immunity
 * means nothing here.
 */
export function openJuryCouncil(args: OpenJuryArgs): Council {
  const finalistIds = [...new Set(args.finalistIds)];
  const voterIds = [...new Set(args.seats.map((s) => s.playerId))].filter(
    (id) => !finalistIds.includes(id),
  );
  return {
    id: args.id,
    seasonId: args.seasonId,
    kind: "jury",
    period: args.period,
    at: args.at,
    status: "open",
    voterIds,
    candidateIds: finalistIds,
    immuneIds: [],
    eliminations: 1, // one winner, read the same way as one torch
    ballots: [],
    revoteRound: 0,
  };
}

function describe(winnerId: string | undefined, lines: TallyLine[]): string {
  if (!winnerId) return "The jury is split and the count cannot separate them.";
  const counts = lines.filter((l) => l.votes > 0).map((l) => l.votes);
  const spread = counts.length > 1 ? `${counts[0]} votes to ${counts[1]}. ` : "";
  return `${spread}The season belongs to them.`;
}

/**
 * How a live jury vote separates a tie, as the finale runs it.
 *
 * A jury of three finalists can still tie (seven votes, 3-3-1), and so can a
 * jury with somebody who did not vote. A season has to end. Les's call, 21
 * December 2026: the jurors vote again between the tied finalists only, and if
 * that is level too the tied finalists throw a dice. The larger number wins, and
 * they keep throwing until somebody is ahead.
 *
 * The jurors are never candidates, so on a revote all of them vote again, which
 * is what a jury revote should be. The dice are seeded from the council, so the
 * throws can be replayed and checked.
 */
export function juryTieOptions(options: SettleOptions = {}): SettleOptions {
  return { ...options, rule: "revote-then-dice" };
}

/** The throws, in words: "Ana 4, Ben 4. Again: Ana 2, Ben 5." */
export function diceWords(throws: DiceThrow[], nameOf: (id: string) => string): string {
  return throws
    .map((t, i) => `${i === 0 ? "" : "Again: "}${t.rolls.map((r) => `${nameOf(r.playerId)} ${r.roll}`).join(", ")}.`)
    .join(" ");
}

/** What the screen says about a settled jury count. Never mentions a torch. */
export function jurySummary(outcome: Pick<CouncilOutcome, "outIds" | "tally" | "needsRevote" | "tieBreak" | "dice">): string {
  if (outcome.needsRevote) {
    return "The jury is level. The jurors vote again, between the tied finalists only.";
  }
  if (outcome.outIds.length === 0) return "The jury could not separate them.";
  const counts = outcome.tally.filter((l) => l.votes > 0).map((l) => l.votes);
  const spread = counts.length > 1 ? `${counts[0]} votes to ${counts[1]}. ` : counts.length === 1 ? "Every vote. " : "";
  if (outcome.tieBreak === "dice") {
    const throws = outcome.dice?.length ?? 1;
    const how = throws === 1 ? "so the finalists threw the dice" : `so the finalists threw the dice, ${throws} times`;
    return `${spread}The jury was level twice, ${how}. The highest number wins the season.`;
  }
  return `${spread}The season belongs to them.`;
}

/**
 * Who won, on one count. No revote and no draw: a jury that ties is reported, not
 * resolved. The live finale, which has to finish, goes on to `juryTieOptions`.
 */
export function settleJury(council: Council): JuryOutcome {
  const cast = ballotsForRound(council, 0);
  const lines = tally(cast, council.candidateIds);
  const abstainedIds = council.voterIds.filter((v) => !cast.some((b) => b.voterId === v));

  const top = lines[0]?.votes ?? 0;
  const leaders = lines.filter((l) => l.votes === top && top > 0).map((l) => l.candidateId);

  if (leaders.length === 1) {
    return {
      councilId: council.id,
      winnerId: leaders[0],
      tally: lines,
      tiedIds: [],
      abstainedIds,
      summary: describe(leaders[0], lines),
    };
  }

  return {
    councilId: council.id,
    winnerId: undefined,
    tally: lines,
    tiedIds: leaders.length > 1 ? leaders : council.candidateIds,
    abstainedIds,
    summary: describe(undefined, lines),
  };
}
