/**
 * Tells everybody how the week's challenges came out, on the island's own clock: which
 * tribe is going to council, then who in it is safe.
 *
 * Both are worked out from the entries as they stand, and a bunker ruling can strike one
 * any time up to council. So it looks again every so often, and if the answer has
 * changed the host says so rather than letting council be the surprise.
 *
 * Server only.
 */
import type { Firestore } from "firebase-admin/firestore";
import type { Player, Season, SeasonPeriod, Tribe } from "@/modules/game-core";
import { getChallenge, isFenced, type ChallengeInstance, type WeekResult } from "@/modules/challenge-engine";
import { islandTime, playingFor, puzzleNews, safetyNews, tribeNews, type PlayingFor, type WeekNews } from "@/modules/host";
import { openedPlan, seasonInstances } from "./challenges-server";
import { postHostLine } from "./chats-server";
import { paths } from "./collections";
import { weekResultFor } from "./councils-server";
import type { PushSender } from "./notify-server";

/** How often it looks again for a ruling that changed the answer. */
export const LOOK_AGAIN_MS = 30 * 60_000;

interface WeekNewsDoc {
  key: string;
  checkedAt: string;
  /** How many of the week's deadlines had gone when it last looked. */
  closed: number;
  losingTribeId?: string;
  safeIds?: string[];
  puzzleIds?: string[];
}

/** The period's deadlines, as far as the news goes: the big one, then the small one. */
function deadlines(period: SeasonPeriod, nowMs: number) {
  const gone = (kind: string) => {
    const c = period.challenges.find((x) => x.kind === kind);
    return { planned: c, closed: !!c && Date.parse(c.deadlineAt) <= nowMs };
  };
  const big = gone("immunity");
  const small = gone("quick-fire");
  const tribal = !!period.council?.losingTribeOnly;
  // After the merge it is the big one that makes somebody safe. Before it, the small one.
  const safety = tribal && small.planned ? small : big;
  return { tribal, big, small, safetySettled: big.closed && safety.closed };
}

/**
 * The news, in names. Tribe first, then who is safe, then who in the other tribe has the
 * secret puzzle. Each is null until it is settled.
 */
export function newsFor(args: {
  season: Season;
  period: SeasonPeriod;
  week: WeekResult;
  players: Player[];
  tribes: Tribe[];
  nowMs: number;
}): { tribe: WeekNews | null; safety: WeekNews | null; puzzle: WeekNews | null } {
  const { period, week, nowMs } = args;
  const { tribal, big, small, safetySettled } = deadlines(period, nowMs);
  if (!big.closed) return { tribe: null, safety: null, puzzle: null };
  const tribeName = (id?: string) => args.tribes.find((t) => t.id === id)?.name;
  const nameOf = (id: string) => args.players.find((p) => p.id === id)?.displayName ?? "A player";
  const input = {
    loser: tribeName(week.losingTribeId),
    winner: tribeName(week.winningTribeId),
    safe: safetySettled ? week.immuneIds.map(nameOf) : undefined,
    safetyOpens: small.planned ? islandTime(small.planned.opensAt) : undefined,
  };
  return {
    tribe: tribeNews(input),
    safety: safetySettled ? safetyNews(input) : null,
    puzzle:
      tribal && small.closed && input.winner
        ? puzzleNews({ tribe: input.winner, name: week.clueIds[0] ? nameOf(week.clueIds[0]) : undefined })
        : null,
  };
}

/** Whether one challenge, as the week stands, keeps a player out of the vote. */
export function safeFrom(
  args: { kind: ChallengeInstance["kind"]; period: SeasonPeriod; week: WeekResult; players: Player[]; nowMs: number },
  playerId: string,
): "self" | "tribe" | null {
  const { kind, period, week, players, nowMs } = args;
  const { tribal, big, small, safetySettled } = deadlines(period, nowMs);
  // With a quick-fire planned, it is that one that makes somebody in the losing tribe
  // safe, and not the big one.
  const decidesSafety = safetySettled && (kind === "quick-fire" || !(tribal && small.planned));
  if (decidesSafety && week.immuneIds.includes(playerId)) return "self";
  const tribe = players.find((p) => p.id === playerId)?.tribeId;
  return big.closed && week.losingTribeId && tribe && tribe !== week.losingTribeId ? "tribe" : null;
}

async function seasonPeople(db: Firestore, seasonId: string): Promise<{ players: Player[]; tribes: Tribe[] }> {
  const [players, tribes] = await Promise.all([
    db.collection(paths.players(seasonId)).get(),
    db.collection(paths.tribes(seasonId)).get(),
  ]);
  return { players: players.docs.map((d) => d.data() as Player), tribes: tribes.docs.map((d) => d.data() as Tribe) };
}

/** What one closed challenge decided, for its own screen. Null when it decided nothing. */
export interface ChallengeNews {
  /** What this player is told. A challenge inside each tribe has different news for each. */
  news: (playerId: string) => WeekNews | null;
  /** Played inside each tribe, and this player's tribe is known: its name, and whether they won the puzzle. */
  inside: (playerId: string) => { tribe: string; puzzle: boolean } | undefined;
  /** Whether this challenge, as it stands, keeps a player out of the vote, and how. */
  safe: (playerId: string) => "self" | "tribe" | null;
}

export async function challengeNews(
  db: Firestore,
  season: Season,
  instance: ChallengeInstance,
  nowMs: number,
): Promise<ChallengeNews | null> {
  const period = openedPlan(season.plan, [instance]).periods.find((p) => p.index === instance.periodIndex);
  const live = instance.kind === "immunity" || (instance.kind === "quick-fire" && instance.scope === "per-tribe");
  // Once council has started the votes are the news, and the players have moved on.
  if (!period?.council || !live || !getChallenge(instance.challengeId) || nowMs >= Date.parse(period.council.at)) return null;
  const [week, people] = await Promise.all([weekResultFor(db, season, period.index, nowMs), seasonPeople(db, season.id)]);
  const news = newsFor({ season, period, week, ...people, nowMs });
  const fenced = isFenced(instance);
  const tribeIdOf = (id: string) => instance.tribeOf?.[id];
  return {
    news: (id) => {
      if (instance.kind === "immunity") return news.tribe ?? news.safety;
      if (!fenced) return news.safety;
      const tribe = tribeIdOf(id);
      if (!tribe) return null;
      return tribe === week.losingTribeId ? news.safety : news.puzzle;
    },
    inside: (id) => {
      const tribe = fenced ? people.tribes.find((t) => t.id === tribeIdOf(id)) : undefined;
      return tribe && { tribe: tribe.name, puzzle: week.clueIds.includes(id) };
    },
    safe: (id) => safeFrom({ kind: instance.kind, period, week, players: people.players, nowMs }, id),
  };
}

/** What one player is in an open challenge for. Null where there is nothing particular to say. */
export async function playingForWhat(
  db: Firestore,
  season: Season,
  instance: ChallengeInstance,
  playerId: string,
  nowMs: number,
): Promise<PlayingFor | null> {
  const tribeId = instance.scope === "per-tribe" ? instance.tribeOf?.[playerId] : undefined;
  if (!tribeId) return null;
  const { tribes } = await seasonPeople(db, season.id);
  const mine = tribes.find((t) => t.id === tribeId)?.name;
  const other = tribes.find((t) => t.id !== tribeId && instance.tribeIds?.includes(t.id))?.name;
  if (!mine || !other) return null;
  if (instance.kind === "immunity") {
    const challenge = getChallenge(instance.challengeId);
    return playingFor({
      kind: "tribes",
      mine,
      other,
      total: !!challenge?.aggregate?.startsWith("sum"),
      bags: challenge?.format === "treasure-dig",
    });
  }
  if (!isFenced(instance)) return null;
  const week = await weekResultFor(db, season, instance.periodIndex, nowMs);
  if (!week.losingTribeId) return null;
  return playingFor({ kind: week.losingTribeId === tribeId ? "safety" : "puzzle", mine, other });
}

/** Say whatever has been settled since the last look. Returns what it said. */
export async function announceWeek(
  db: Firestore,
  sender: PushSender | null,
  seasonId: string,
  nowMs: number,
): Promise<string[]> {
  const seasonSnap = await db.doc(paths.season(seasonId)).get();
  if (!seasonSnap.exists) return [];
  const season = { ...(seasonSnap.data() as Season), id: seasonId };
  const plan = openedPlan(season.plan, await seasonInstances(db, seasonId));
  const period = plan.periods.find(
    (p) => p.council && nowMs < Date.parse(p.council.at) && deadlines(p, nowMs).big.closed,
  );
  if (!period) return [];

  const { big, small, safetySettled, tribal } = deadlines(period, nowMs);
  const closed = [big, small].filter((d) => d.closed).length;
  const ref = db.doc(`${paths.season(seasonId)}/hostBeats/week-p${period.index}`);
  const before = (await ref.get()).data() as WeekNewsDoc | undefined;
  if (before && before.closed === closed && nowMs - Date.parse(before.checkedAt) < LOOK_AGAIN_MS) return [];

  const week = await weekResultFor(db, season, period.index, nowMs);
  const next: WeekNewsDoc = {
    key: `week-p${period.index}`,
    checkedAt: new Date(nowMs).toISOString(),
    closed,
    ...(week.losingTribeId ? { losingTribeId: week.losingTribeId } : {}),
    ...(safetySettled ? { safeIds: week.immuneIds } : {}),
    ...(tribal && small.closed ? { puzzleIds: week.clueIds } : {}),
  };
  // Claimed on what it last said, so two clocks firing together say it once.
  const mine = await db.runTransaction(async (tx) => {
    const now = (await tx.get(ref)).data() as WeekNewsDoc | undefined;
    if (now?.checkedAt !== before?.checkedAt) return false;
    tx.set(ref, next);
    return true;
  });
  if (!mine) return [];

  const { tribe, safety, puzzle } = newsFor({ season, period, week, ...(await seasonPeople(db, seasonId)), nowMs });
  const newTribe = tribal && next.losingTribeId !== before?.losingTribeId ? tribe : null;
  const newSafety = safety && JSON.stringify(next.safeIds) !== JSON.stringify(before?.safeIds) ? safety : null;
  // With no quick-fire both settle at once, and the tribe's news already names who is safe.
  const toSay = [newTribe, newTribe && !small.planned ? null : newSafety].filter((n): n is WeekNews => n !== null);

  // What a quick-fire inside each tribe decided is that tribe's business, so it goes in
  // that tribe's own chat and the other one never hears it.
  const inside = tribal && !!small.planned;
  const newPuzzle = puzzle && JSON.stringify(next.puzzleIds) !== JSON.stringify(before?.puzzleIds) ? puzzle : null;
  if (newPuzzle) toSay.push(newPuzzle);

  for (const news of toSay) {
    const changed = news === tribe ? before?.losingTribeId : news === puzzle ? before?.puzzleIds : before?.safeIds;
    const tribeId = !inside || news === tribe ? undefined : news === puzzle ? week.winningTribeId : week.losingTribeId;
    const body = changed ? `A bunker ruling changed the result. ${news.body}` : news.body;
    await postHostLine(db, sender, season, { headline: news.headline, body, tribeId, buzz: true }, nowMs);
  }
  return toSay.map((n) => n.headline);
}
