/**
 * What the week's challenges decide: who goes to council, and who cannot be named.
 *
 * Les's call, 17 December 2026. Before the merge the big challenge is tribe against
 * tribe, and only the tribe that loses goes to council. Both tribes then play the same
 * small game. On the losing side it keeps its best player safe; on the winning side it
 * pays a go at a secret puzzle for a hidden idol (Les, 23 December 2026). After the merge the best in the big challenge is safe and there is
 * no tribe to lose.
 *
 * Worked out from the entries as they stand, so a bunker ruling that strikes one
 * before council changes the answer and nothing has to be put right afterwards.
 */
import { rankDigs } from "./dig";
import { settleChallenge } from "./score";
import { aggregateTribes, type TribeStanding } from "./tribes";
import type { Challenge, ChallengeInstance, ChallengeResult, Entry } from "./types";

export interface PlayedChallenge {
  instance: ChallengeInstance;
  challenge: Challenge;
  entries: Entry[];
}

export interface SettleWeekArgs {
  /** The week's challenges whose deadlines have gone. Any left off are not counted. */
  played: PlayedChallenge[];
  /** Everybody still in, with their tribe. */
  players: { id: string; tribeId?: string }[];
  /** The plan says this week is tribe against tribe. */
  tribeAgainstTribe: boolean;
  /** Settles a dead heat nothing else can. */
  seed: string;
}

export interface WeekResult {
  /** Tribe against tribe only. The tribe at council, and the one that is not. */
  losingTribeId?: string;
  winningTribeId?: string;
  /** Cannot be named at council. */
  immuneIds: string[];
  /** Won the small game on the side with nothing to fear. They get the secret puzzle for a hidden idol. */
  clueIds: string[];
}

/** The best of these players in one challenge, by its own rules. Nobody, if none of them entered. */
function bestOf(p: PlayedChallenge, playerIds: string[]): string[] {
  return settle(p, playerIds).immunePlayerIds;
}

function settle(p: PlayedChallenge, playerIds: string[]): ChallengeResult {
  return settleChallenge({
    instance: { ...p.instance, awardsImmunity: true, eligiblePlayerIds: playerIds },
    challenge: p.challenge,
    entries: p.entries.filter((e) => playerIds.includes(e.playerId)),
    settledAt: p.instance.deadlineAt,
  });
}

function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/**
 * The tribes, best first. Level on score goes to the tribe more of whom had a go, then
 * to the smaller one, and then to a draw. Two tribes can always be separated, because
 * somebody has to go to council.
 */
function rankTribes(args: SettleWeekArgs, big: PlayedChallenge | undefined, tribeIds: string[]): string[] {
  const members = (tribeId: string) => args.players.filter((p) => p.tribeId === tribeId).map((p) => p.id);
  let standings: TribeStanding[] = [];
  const hadAGo = new Map<string, number>(tribeIds.map((t) => [t, 0]));
  if (big) {
    const field = big.instance.eligiblePlayerIds.filter((id) => args.players.some((p) => p.id === id));
    const result = settle(big, field);
    standings = aggregateTribes({
      standings: result.standings,
      tribeOf: Object.fromEntries(args.players.flatMap((p) => (p.tribeId ? [[p.id, p.tribeId]] : []))),
      tribeIds,
      mode: big.challenge.scoring,
      aggregate: big.challenge.aggregate,
      missed: big.challenge.missed,
    });
    const scored = new Set(result.standings.filter((s) => s.state === "scored").map((s) => s.playerId));
    for (const t of tribeIds) hadAGo.set(t, members(t).filter((id) => scored.has(id)).length);
  }
  // Buried Treasure is the tribe's bags on the tribe's map, so nobody's are averaged or left out.
  const digs = big?.challenge.format === "treasure-dig" ? rankDigs(big.instance, big.entries) : null;
  const rank = (t: string) => (digs ?? standings).find((s) => s.tribeId === t)?.rank ?? 1;
  return [...tribeIds].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (hadAGo.get(b) as number) - (hadAGo.get(a) as number) ||
      members(a).length - members(b).length ||
      hash(`${args.seed}:${a}`) - hash(`${args.seed}:${b}`),
  );
}

export function settleWeek(args: SettleWeekArgs): WeekResult {
  const big = args.played.find((p) => p.instance.kind === "immunity");
  const small = args.played.find((p) => p.instance.kind === "quick-fire");
  const everybody = args.players.map((p) => p.id);
  const tribeIds = [...new Set(args.players.map((p) => p.tribeId).filter((t): t is string => !!t))].sort();

  if (!args.tribeAgainstTribe || tribeIds.length < 2) {
    return { immuneIds: big ? bestOf(big, everybody) : [], clueIds: small ? bestOf(small, everybody) : [] };
  }

  const ranked = rankTribes(args, big, tribeIds);
  const winningTribeId = ranked[0];
  const losingTribeId = ranked[ranked.length - 1];
  const members = (tribeId: string) => args.players.filter((p) => p.tribeId === tribeId).map((p) => p.id);
  // A season with no small games: the losing tribe's best in the big one is safe.
  const forSafety = small ?? (big?.instance.awardsImmunity ? big : undefined);
  return {
    losingTribeId,
    winningTribeId,
    immuneIds: forSafety ? bestOf(forSafety, members(losingTribeId)) : [],
    clueIds: small ? bestOf(small, members(winningTribeId)) : [],
  };
}
