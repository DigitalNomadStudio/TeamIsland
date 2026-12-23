/**
 * Council on the server: the only code that reads a ballot.
 *
 * Thin on purpose. Every rule is the voting module's or game core's; this file
 * fetches the documents, hands them to a pure function with the time, and
 * writes back what it gets. Each step runs in a transaction, so two phones
 * asking at the same moment cannot open a council twice or read past each
 * other, and a vote cast in the last second either lands before the count or
 * is refused.
 *
 * Takes the database as an argument so the emulator test can drive it too.
 */
import type { Firestore, Transaction } from "firebase-admin/firestore";
import { activePlayers, voteOut, type Player, type Season } from "@/modules/game-core";
import {
  DEFAULT_LIVE_TIMING,
  advanceLive,
  ballotKey,
  castLiveBallot,
  councilsTonight,
  needsAdvance,
  openLive,
  type Ballot,
  type BallotCheck,
  type LiveCouncil,
} from "@/modules/voting";
import {
  getChallenge,
  isPastDeadline,
  scoreTogether,
  settleWeek,
  type PlayedChallenge,
  type WeekResult,
} from "@/modules/challenge-engine";
import type { IdolChance } from "@/modules/idols";
import { crown, type Finale } from "@/modules/finale-sponsors";
import { inPlayWithTribes, instanceEntries, seasonInstances } from "./challenges-server";
import { paths } from "./collections";

/** A council document is the readable LiveCouncil, keyed by the council's id. */
const councilDoc = (db: Firestore, seasonId: string, councilId: string) =>
  db.doc(`${paths.councils(seasonId)}/${councilId}`);

const votesOf = (db: Firestore, seasonId: string, councilId: string) =>
  db.collection(paths.votes(seasonId, councilId));

/** A fixed seed per council, so the reveal order can be replayed. */
function seedFor(seasonId: string, councilId: string): number {
  let h = 2166136261;
  for (const ch of `${seasonId}/${councilId}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

export async function castVoteFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  councilId: string,
  candidateId: string,
  nowMs: number,
): Promise<BallotCheck> {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(councilDoc(db, seasonId, councilId));
    if (!snap.exists) return { ok: false, message: "That council is not open." };
    const live = snap.data() as LiveCouncil;
    const { ballot, check } = castLiveBallot(live, uid, candidateId, nowMs);
    if (ballot) tx.set(votesOf(db, seasonId, councilId).doc(ballotKey(ballot)), ballot);
    return check;
  });
}

/** The caller's own vote this round, and nobody else's. */
export async function myVoteFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  councilId: string,
): Promise<string | null> {
  const snap = await councilDoc(db, seasonId, councilId).get();
  if (!snap.exists) return null;
  const live = snap.data() as LiveCouncil;
  const vote = await votesOf(db, seasonId, councilId)
    .doc(ballotKey({ round: live.council.revoteRound, voterId: uid }))
    .get();
  return vote.exists ? (vote.data() as Ballot).candidateId : null;
}

export async function isInSeason(db: Firestore, uid: string, seasonId: string): Promise<boolean> {
  const [player, season] = await Promise.all([
    db.doc(paths.player(seasonId, uid)).get(),
    db.doc(paths.season(seasonId)).get(),
  ]);
  return player.exists || (season.exists && (season.data() as Season).organiserId === uid);
}

/**
 * What a period's challenges decided, from the entries as they stand now. One whose
 * deadline has not gone is left out, so nothing is given away early.
 */
export async function weekResultFor(db: Firestore, season: Season, periodIndex: number, nowMs: number): Promise<WeekResult> {
  const now = new Date(nowMs).toISOString();
  const [{ inPlay }, instances] = await Promise.all([inPlayWithTribes(db, season.id), seasonInstances(db, season.id)]);
  const closed = instances.filter((i) => i.periodIndex === periodIndex && isPastDeadline(i, now));
  const played: PlayedChallenge[] = [];
  for (const instance of closed) {
    const challenge = getChallenge(instance.challengeId);
    // A group challenge has no scores until now: they come from everybody's answers.
    if (challenge) {
      const entries = scoreTogether(await instanceEntries(db, season.id, instance.id), challenge, instance);
      played.push({ instance, challenge, entries });
    }
  }
  const council = season.plan.periods.find((p) => p.index === periodIndex)?.council;
  return settleWeek({
    played,
    players: inPlay,
    tribeAgainstTribe: !!council?.losingTribeOnly && !season.merged,
    seed: `${season.id}/${periodIndex}`,
  });
}

/**
 * Open tonight's council if it is due, then move every open council along.
 *
 * Opens only the latest period whose council time has passed. A council that
 * nobody looked at during its whole window still opens, late, with a full
 * voting window from now: a torch going out late beats a season that skips one.
 */
export async function tickSeason(
  db: Firestore,
  seasonId: string,
  nowMs: number,
  /**
   * Run once, just before a council opens. The bunker closes when council starts, so
   * this is where anything still in front of the panel is ruled on: a struck entry can
   * change which tribe lost.
   */
  beforeOpening?: () => Promise<unknown>,
): Promise<{ torchesOut: string[] }> {
  const timing = DEFAULT_LIVE_TIMING;
  const seasonSnap = await db.doc(paths.season(seasonId)).get();
  if (!seasonSnap.exists) return { torchesOut: [] };
  const season = seasonSnap.data() as Season;
  const torchesOut: string[] = [];

  const due = [...season.plan.periods]
    .reverse()
    .find((p) => p.council && Date.parse(p.council.at) <= nowMs);

  const alreadyOpen =
    due &&
    !(await db.collection(paths.councils(seasonId)).where("council.period", "==", due.index).limit(1).get())
      .empty;

  // Once the finale is open no tribal council opens, whatever the calendar says.
  const finaleOn = season.status === "final" || season.status === "complete";

  if (due?.council && due.council.eliminations > 0 && !alreadyOpen && !finaleOn) {
    const council = due.council;
    await beforeOpening?.();
    const week = await weekResultFor(db, season, due.index, nowMs);
    const tribeOf = new Map((await inPlayWithTribes(db, seasonId)).inPlay.map((p) => [p.id, p.tribeId]));
    await db.runTransaction(async (tx) => {
      const existing = await tx.get(
        db.collection(paths.councils(seasonId)).where("council.period", "==", due.index),
      );
      if (!existing.empty) return;
      const players = (await tx.get(db.collection(paths.players(seasonId)))).docs.map(
        (d) => d.data() as Player,
      );
      const at = Date.parse(council.at);
      const openedAtMs = nowMs - at < timing.votingMs ? at : nowMs;
      const made = councilsTonight({
        seasonId,
        period: due.index,
        at: council.at,
        eliminations: council.eliminations,
        losingTribeId: week.losingTribeId,
        players: activePlayers(players).map((p) => ({ id: p.id, tribeId: p.tribeId ?? tribeOf.get(p.id) })),
        immuneIds: week.immuneIds,
      });
      for (const c of made) {
        const live = openLive({ council: c, openedAtMs, seed: seedFor(seasonId, c.id), timing });
        tx.set(councilDoc(db, seasonId, c.id), live);
      }
    });
  }

  const open = await db
    .collection(paths.councils(seasonId))
    .where("council.status", "in", ["open", "revote"])
    .get();
  for (const doc of open.docs) {
    torchesOut.push(...(await advanceOne(db, season, doc.id, nowMs)));
  }
  return { torchesOut };
}

/** Move one council along. Says whose torches went out on this step, if any. */
async function advanceOne(db: Firestore, season: Season, councilId: string, nowMs: number): Promise<string[]> {
  return db.runTransaction(async (tx: Transaction) => {
    const ref = councilDoc(db, season.id, councilId);
    const snap = await tx.get(ref);
    if (!snap.exists) return [];
    const live = snap.data() as LiveCouncil;
    // Most ticks land between beats. Those read no ballot and write nothing.
    if (!needsAdvance(live, nowMs)) return [];

    const ballots = (await tx.get(votesOf(db, season.id, councilId))).docs.map(
      (d) => d.data() as Ballot,
    );
    const players = (await tx.get(db.collection(paths.players(season.id)))).docs.map(
      (d) => d.data() as Player,
    );
    // The jury vote crowns somebody instead of sending them out. Read before any write.
    const isJury = live.council.kind === "jury";
    const finaleSnap = isJury ? await tx.get(db.doc(paths.finale(season.id))) : null;
    const idols = (await tx.get(db.collection(paths.idols(season.id)).where("playedAt", "==", councilId))).docs.map(
      (d) => (d.data() as IdolChance).playerId,
    );
    const result = advanceLive(
      live,
      ballots,
      nowMs,
      { players: players.map((p) => ({ id: p.id, reputation: p.reputation })) },
      idols,
    );
    if (!result.changed) return [];
    tx.set(ref, result.live);

    if (isJury) {
      if (!finaleSnap?.exists) return [];
      const finale = finaleSnap.data() as Finale;
      const winnerId = result.settledOutIds?.[0];
      if (winnerId) {
        const crowned = crown(finale, winnerId, nowMs);
        tx.set(db.doc(paths.finale(season.id)), crowned.finale);
        for (const { playerId, status } of crowned.statuses) {
          tx.set(db.doc(paths.player(season.id, playerId)), { status }, { merge: true });
        }
        tx.set(
          db.doc(paths.season(season.id)),
          { status: "complete", updatedAt: new Date(nowMs).toISOString() },
          { merge: true },
        );
      } else if (result.live.council.revoteRound !== live.council.revoteRound) {
        // A revote: nobody has voted in it yet.
        tx.set(db.doc(paths.finale(season.id)), { votesIn: 0 }, { merge: true });
      }
      return [];
    }

    if (result.settledOutIds) {
      const period = live.council.period;
      const exileStillOpen = season.plan.exileReturnPeriods.some((r) => r > period);
      for (const id of result.settledOutIds) {
        const player = players.find((p) => p.id === id);
        if (!player) continue;
        const out = voteOut(player, period, exileStillOpen);
        tx.set(
          db.doc(paths.player(season.id, id)),
          { status: out.status, leftAtPeriod: out.leftAtPeriod },
          { merge: true },
        );
      }
    }
    return result.settledOutIds ?? [];
  });
}
