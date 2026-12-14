"use server";

/**
 * A live season's challenges, asked for from a phone. Who is asking comes from
 * the sign-in token; the entry is stamped with the server's clock.
 */
import { nowMs, type Player, type Season } from "@/modules/game-core";
import {
  getChallenge,
  isPastDeadline,
  rankEntries,
  type BunkerCheck,
  type ChallengeInstance,
  type Entry,
} from "@/modules/challenge-engine";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { isInSeason } from "@/lib/firebase/councils-server";
import { paths } from "@/lib/firebase/collections";
import {
  enterFor,
  instanceEntries,
  openDueChallenges,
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
      .map((i) => ({
        id: i.id,
        name: getChallenge(i.challengeId)?.name ?? "A challenge",
        week: plan.periods.find((p) => p.index === i.periodIndex)?.label ?? "",
        kind: i.kind,
        deadlineAt: i.deadlineAt,
        open: !isPastDeadline(i, new Date(now).toISOString()),
        entered: entered.has(i.id),
        yours: i.eligiblePlayerIds.includes(who.uid),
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
  allowance?: { total: number; spent: number; left: number };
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
  const week = (seasonSnap.data() as Season).plan.periods.find((p) => p.index === instance.periodIndex)?.label;

  const entries = await instanceEntries(who.db, seasonId, instanceId);
  const mine = entries.find((e) => e.playerId === who.uid);
  const pastDeadline = isPastDeadline(instance, new Date(now).toISOString());
  const base = { ok: true, instance, week, playerName: nameOf(who.uid), mine, pastDeadline };
  // Nobody sees anybody's number until the deadline, and then all at once. That
  // is also when an entry can go to the bunker: the week's politics start there.
  if (!pastDeadline) return base;

  const ladder = rankEntries(entries, {
    mode: challenge.scoring,
    normalise: challenge.normalise,
    eligiblePlayerIds: instance.eligiblePlayerIds,
    seed: instance.seed,
    tiePolicy: "break",
  });
  const { checks, allowance } = await askChecksFor(who.db, who.uid, seasonId, entries, instance, now);
  return {
    ...base,
    allowance,
    ladder: ladder.standings.map((s) => {
      const entry = entries.find((e) => e.playerId === s.playerId);
      return {
        entryId: entry?.id,
        playerName: nameOf(s.playerId),
        rank: s.rank,
        value: s.value,
        state: s.state,
        mine: s.playerId === who.uid,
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
