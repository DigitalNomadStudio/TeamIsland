"use server";

/**
 * A live season's challenges, asked for from a phone. Who is asking comes from
 * the sign-in token; the entry is stamped with the server's clock.
 */
import { nowMs, type Player, type Season } from "@/modules/game-core";
import {
  captionStage,
  everybodyIn,
  getChallenge,
  isPastDeadline,
  ladderFor,
  rankEntries,
  revealTogether,
  scoreTogether,
  type BunkerCheck,
  type ChallengeInstance,
  type Entry,
  type Reveal,
} from "@/modules/challenge-engine";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { isInSeason } from "@/lib/firebase/councils-server";
import { paths } from "@/lib/firebase/collections";
import {
  captionsToRank,
  enterFor,
  instanceEntries,
  openDueChallenges,
  rankCaptionsFor,
  seasonInstances,
  type EntryInput,
} from "@/lib/firebase/challenges-server";
import { askChecksFor } from "@/lib/firebase/bunker-server";

const NOT_RUNNING = "Challenges are not running on this build yet.";

async function whoIsAsking(idToken: string, seasonId: string) {
  const db = getAdminDb();
  const auth = getAdminAuth();
  if (!db || !auth) return { error: NOT_RUNNING } as const;
  let uid: string;
  try {
    uid = (await auth.verifyIdToken(idToken)).uid;
  } catch {
    return { error: "Your sign-in has run out. Sign in again." } as const;
  }
  if (!(await isInSeason(db, uid, seasonId))) return { error: "You are not in this season." } as const;
  return { db, uid } as const;
}

export interface ChallengeListItem {
  id: string;
  name: string;
  week: string;
  kind: ChallengeInstance["kind"];
  deadlineAt: string;
  open: boolean;
  entered: boolean;
  /** Whether you were in the field when it opened. */
  yours: boolean;
  /** You did it on Exile Island, so you are ranked on Exile Island's ladder. */
  exile: boolean;
}

export async function listSeasonChallenges(
  idToken: string,
  seasonId: string,
): Promise<{ ok: boolean; message?: string; items: ChallengeListItem[] }> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return { ok: false, message: who.error, items: [] };
  const now = nowMs();
  await openDueChallenges(who.db, seasonId, now);
  const [instances, season, mine] = await Promise.all([
    seasonInstances(who.db, seasonId),
    who.db.doc(paths.season(seasonId)).get(),
    who.db.collection(paths.entries(seasonId)).where("playerId", "==", who.uid).get(),
  ]);
  const plan = (season.data() as Season).plan;
  const entered = new Set(mine.docs.map((d) => (d.data() as Entry).instanceId));
  return {
    ok: true,
    items: instances
      // The main game is not told there is a duel on. The return is a surprise.
      .filter((i) => i.kind !== "return-duel" || ladderFor(i, who.uid) !== null)
      .map((i) => ({
        id: i.id,
        name: getChallenge(i.challengeId)?.name ?? "A challenge",
        week: plan.periods.find((p) => p.index === i.periodIndex)?.label ?? "",
        kind: i.kind,
        deadlineAt: i.deadlineAt,
        open: !isPastDeadline(i, new Date(now).toISOString()),
        entered: entered.has(i.id),
        yours: ladderFor(i, who.uid) !== null,
        exile: ladderFor(i, who.uid) === "exile",
      }))
      .reverse(),
  };
}

export interface LadderLine {
  entryId?: string;
  playerName: string;
  rank: number;
  value: number | null;
  state: "scored" | "did-not-submit" | "voided";
  mine: boolean;
  /** Something came in but it was not finished, so it sits below everything that was. */
  partial: boolean;
  /** Whether you can send this one to the bunker, and why not when you cannot. */
  ask?: BunkerCheck;
}

export interface ChallengeBoard {
  ok: boolean;
  message?: string;
  instance?: ChallengeInstance;
  week?: string;
  playerName?: string;
  mine?: Entry;
  pastDeadline?: boolean;
  /** Only once the deadline has passed: until then every number is kept back. */
  ladder?: LadderLine[];
  /** Your ladder is Exile Island's. */
  exile?: boolean;
  /** Who did best on the other ladder of the same challenge. */
  otherBest?: { playerName: string; value: number | null };
  allowance?: { total: number; spent: number; left: number };
  /** Everybody doing it, for the challenges that are about the other players. */
  players?: { id: string; name: string }[];
  /** Best Caption only: whether it is being written or ranked. */
  captions?: {
    stage: "writing" | "ranking" | "over";
    /** Everybody else's, with no names on. Only while you still have them to rank. */
    toRank?: { id: string; text: string }[];
  };
  /** What everybody put, once the deadline has gone. */
  reveal?: Reveal;
}

export async function loadChallengeBoard(
  idToken: string,
  seasonId: string,
  instanceId: string,
): Promise<ChallengeBoard> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return { ok: false, message: who.error };
  const now = nowMs();
  const [instanceSnap, seasonSnap, playerSnap] = await Promise.all([
    who.db.doc(`${paths.challenges(seasonId)}/${instanceId}`).get(),
    who.db.doc(paths.season(seasonId)).get(),
    who.db.collection(paths.players(seasonId)).get(),
  ]);
  if (!instanceSnap.exists) return { ok: false, message: "That challenge has not opened." };
  const instance = instanceSnap.data() as ChallengeInstance;
  const challenge = getChallenge(instance.challengeId);
  if (!challenge) return { ok: false, message: "That challenge has not opened." };
  const players = playerSnap.docs.map((d) => d.data() as Player);
  const nameOf = (id: string) => players.find((p) => p.id === id)?.displayName ?? "A player";
  const duel = instance.kind === "return-duel";
  const side = ladderFor(instance, who.uid);
  if (duel && side === null) return { ok: false, message: "That challenge has not opened." };
  // Two ladders off one challenge. Anybody on neither is shown the main game's.
  const exile = side === "exile";
  const mainIds = duel ? [] : instance.eligiblePlayerIds;
  const exileIds = duel ? instance.eligiblePlayerIds : (instance.exilePlayerIds ?? []);
  const week = (seasonSnap.data() as Season).plan.periods.find((p) => p.index === instance.periodIndex)?.label;

  const stored = await instanceEntries(who.db, seasonId, instanceId);
  const at = new Date(now).toISOString();
  const pastDeadline = isPastDeadline(instance, at);
  // A challenge that needs everybody's answers has no scores until the deadline.
  const entries = pastDeadline ? scoreTogether(stored, challenge, instance) : stored;
  const mine = entries.find((e) => e.playerId === who.uid);
  const base: ChallengeBoard = {
    ok: true,
    instance,
    week,
    playerName: nameOf(who.uid),
    mine,
    pastDeadline,
    exile,
    players: everybodyIn(instance).map((id) => ({ id, name: nameOf(id) })),
  };
  if (challenge.format === "caption") {
    const stage = captionStage(instance, at);
    const owing = stage === "ranking" && mine?.answer?.kind === "caption" && !mine.answer.ranking;
    base.captions = { stage, toRank: owing ? captionsToRank(stored, who.uid) : undefined };
  }
  // Nobody sees anybody's number until the deadline, and then all at once. That
  // is also when an entry can go to the bunker: the week's politics start there.
  if (!pastDeadline) return base;

  const rank = (ids: string[], share: boolean) =>
    rankEntries(
      entries.filter((e) => ids.includes(e.playerId)),
      {
        mode: challenge.scoring,
        normalise: challenge.normalise,
        eligiblePlayerIds: ids,
        seed: instance.seed,
        tiePolicy: share ? "share" : "break",
      },
    ).standings;
  // Level players share the points on Exile Island, so they share the place too.
  const standings = exile ? rank(exileIds, !duel) : rank(mainIds, false);
  const best = (exile ? rank(mainIds, false) : rank(exileIds, true)).find((s) => s.state === "scored");
  // The bunker is for the main game's ladder. Exile Island keeps its own.
  const mainEntries = exile ? [] : entries.filter((e) => mainIds.includes(e.playerId));
  const { checks, allowance } = await askChecksFor(who.db, who.uid, seasonId, mainEntries, instance, now);
  return {
    ...base,
    reveal: revealTogether(entries, challenge, instance, nameOf) ?? undefined,
    allowance,
    otherBest: best && { playerName: nameOf(best.playerId), value: best.value },
    ladder: standings.map((s) => {
      const entry = entries.find((e) => e.playerId === s.playerId);
      return {
        entryId: entry?.id,
        playerName: nameOf(s.playerId),
        rank: s.rank,
        value: s.value,
        state: s.state,
        mine: s.playerId === who.uid,
        partial: entry?.partial ?? false,
        ask: entry ? checks[entry.id] : undefined,
      };
    }),
  };
}

export async function enterSeasonChallenge(
  idToken: string,
  seasonId: string,
  instanceId: string,
  input: EntryInput,
): Promise<{ ok: boolean; message?: string }> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return { ok: false, message: who.error };
  const answer = await enterFor(who.db, who.uid, seasonId, instanceId, input, nowMs());
  return { ok: answer.ok, message: answer.message };
}

export async function rankSeasonCaptions(
  idToken: string,
  seasonId: string,
  instanceId: string,
  ranking: string[],
): Promise<{ ok: boolean; message?: string }> {
  const who = await whoIsAsking(idToken, seasonId);
  if ("error" in who) return { ok: false, message: who.error };
  return rankCaptionsFor(who.db, who.uid, seasonId, instanceId, ranking, nowMs());
}
