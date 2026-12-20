/**
 * The finale on the server. Thin, like council: every rule is the finale module's
 * or the voting module's. This file fetches the documents, hands them to a pure
 * function with the time, and writes back what it gets, in a transaction, so two
 * people pressing the same button cannot open the finale twice.
 *
 * The jury vote itself is an ordinary live council with the id "finale", so
 * `tickSeason` moves it along on the same beat as tribal council, and crowns the
 * winner when it settles (see councils-server). What is here is everything around
 * it: opening the finale, the finalists' words, opening the vote, a juror's vote,
 * reading the votes early, and what the host says at each step.
 *
 * Takes the database as an argument so the emulator test can drive it too.
 */
import type { Firestore } from "firebase-admin/firestore";
import type { Player, Season } from "@/modules/game-core";
import {
  FINALE_COUNCIL_ID,
  everyJurorIn,
  finaleOpenNews,
  juryVoteNews,
  openFinale,
  openJuryVote,
  readVotesNow,
  sayToJury,
  winnerNews,
  type Finale,
  type FinaleNews,
} from "@/modules/finale-sponsors";
import { ballotKey, castLiveBallot, type Ballot, type BallotCheck, type LiveCouncil } from "@/modules/voting";
import { paths } from "./collections";
import { postHostLine } from "./chats-server";
import { settleExile } from "./exile-server";
import { runsSeason } from "./roster-server";
import type { PushSender } from "./notify-server";

export type Answer = { ok: true } | { ok: false; message: string };

const finaleDoc = (db: Firestore, seasonId: string) => db.doc(paths.finale(seasonId));
const juryDoc = (db: Firestore, seasonId: string) => db.doc(`${paths.councils(seasonId)}/${FINALE_COUNCIL_ID}`);
const juryVotes = (db: Firestore, seasonId: string) => db.collection(paths.votes(seasonId, FINALE_COUNCIL_ID));

const NOT_YOURS: Answer = { ok: false, message: "Only whoever runs the season can do that." };

function seedFor(seasonId: string): number {
  let h = 2166136261;
  for (const ch of `${seasonId}/finale`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/**
 * Open the finale. The Exile title is settled first, because the champion holds
 * the jury seat that keeps it odd.
 */
export async function openFinaleFor(
  db: Firestore,
  sender: PushSender | null,
  uid: string,
  seasonId: string,
  nowMs: number,
): Promise<Answer> {
  if (!(await runsSeason(db, uid, seasonId))) return NOT_YOURS;
  const before = (await db.doc(paths.season(seasonId)).get()).data() as Season | undefined;
  if (before && !before.exileChampionId) await settleExile(db, sender, seasonId, nowMs);

  const answer = await db.runTransaction(async (tx): Promise<Answer> => {
    const [seasonSnap, finaleSnap, playersSnap, councilsSnap] = await Promise.all([
      tx.get(db.doc(paths.season(seasonId))),
      tx.get(finaleDoc(db, seasonId)),
      tx.get(db.collection(paths.players(seasonId))),
      tx.get(db.collection(paths.councils(seasonId))),
    ]);
    if (!seasonSnap.exists) return { ok: false, message: "That season is not there." };
    const season = seasonSnap.data() as Season;
    const players = playersSnap.docs.map((d) => d.data() as Player);
    const councils = councilsSnap.docs.map((d) => d.data() as LiveCouncil);
    const made = openFinale({
      season,
      players,
      councils,
      by: uid,
      nowMs,
      existing: finaleSnap.exists ? (finaleSnap.data() as Finale) : null,
    });
    if (!made.ok) return made;

    tx.set(finaleDoc(db, seasonId), made.finale);
    tx.set(db.doc(paths.season(seasonId)), { status: "final", updatedAt: new Date(nowMs).toISOString() }, { merge: true });
    for (const id of made.finale.finalistIds) {
      tx.set(db.doc(paths.player(seasonId, id)), { status: "finalist" }, { merge: true });
    }
    return { ok: true };
  });
  if (answer.ok) await announceFinale(db, sender, seasonId, nowMs);
  return answer;
}

/** A finalist's word to the jury. */
export async function sayToJuryFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  body: string,
  nowMs: number,
): Promise<Answer> {
  return db.runTransaction(async (tx): Promise<Answer> => {
    const snap = await tx.get(finaleDoc(db, seasonId));
    if (!snap.exists) return { ok: false, message: "The finale is not open yet." };
    const said = sayToJury(snap.data() as Finale, uid, body, nowMs);
    if (!said.ok) return said;
    tx.set(finaleDoc(db, seasonId), said.finale);
    return { ok: true };
  });
}

/** The talking is done. The jury votes. */
export async function openJuryVoteFor(
  db: Firestore,
  sender: PushSender | null,
  uid: string,
  seasonId: string,
  nowMs: number,
): Promise<Answer> {
  if (!(await runsSeason(db, uid, seasonId))) return NOT_YOURS;
  const answer = await db.runTransaction(async (tx): Promise<Answer> => {
    const [seasonSnap, finaleSnap, jurySnap] = await Promise.all([
      tx.get(db.doc(paths.season(seasonId))),
      tx.get(finaleDoc(db, seasonId)),
      tx.get(juryDoc(db, seasonId)),
    ]);
    if (!seasonSnap.exists || !finaleSnap.exists) return { ok: false, message: "The finale is not open yet." };
    if (jurySnap.exists) return { ok: false, message: "The jury vote is already open." };
    const opened = openJuryVote({
      finale: finaleSnap.data() as Finale,
      season: seasonSnap.data() as Season,
      nowMs,
      seed: seedFor(seasonId),
    });
    if (!opened.ok) return opened;
    tx.set(finaleDoc(db, seasonId), opened.finale);
    tx.set(juryDoc(db, seasonId), opened.live);
    return { ok: true };
  });
  if (answer.ok) await announceFinale(db, sender, seasonId, nowMs);
  return answer;
}

/**
 * A juror's vote. Like a council vote, with one thing more: the finale counts how
 * many are in, and the moment the last juror votes, the reading starts. A trial
 * game has no clock to wait for.
 */
export async function castJuryVoteFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  candidateId: string,
  nowMs: number,
): Promise<BallotCheck> {
  return db.runTransaction(async (tx): Promise<BallotCheck> => {
    const [jurySnap, finaleSnap] = await Promise.all([tx.get(juryDoc(db, seasonId)), tx.get(finaleDoc(db, seasonId))]);
    if (!jurySnap.exists || !finaleSnap.exists) return { ok: false, message: "The jury is not voting yet." };
    const live = jurySnap.data() as LiveCouncil;
    const { ballot, check } = castLiveBallot(live, uid, candidateId, nowMs);
    if (!ballot) return check;

    const round = live.council.revoteRound;
    const cast = (await tx.get(juryVotes(db, seasonId).where("round", "==", round))).docs.map((d) => d.data() as Ballot);
    const votesIn = new Set([...cast.map((b) => b.voterId), uid]).size;

    tx.set(juryVotes(db, seasonId).doc(ballotKey(ballot)), ballot);
    tx.set(finaleDoc(db, seasonId), { votesIn }, { merge: true });
    if (everyJurorIn(live, votesIn)) tx.set(juryDoc(db, seasonId), readVotesNow(live, nowMs));
    return check;
  });
}

/** The caller's own jury vote this round. */
export async function myJuryVoteFor(db: Firestore, uid: string, seasonId: string): Promise<string | null> {
  const snap = await juryDoc(db, seasonId).get();
  if (!snap.exists) return null;
  const live = snap.data() as LiveCouncil;
  const vote = await juryVotes(db, seasonId).doc(ballotKey({ round: live.council.revoteRound, voterId: uid })).get();
  return vote.exists ? (vote.data() as Ballot).candidateId : null;
}

/** A juror has gone quiet. Read what is in. */
export async function readVotesNowFor(db: Firestore, uid: string, seasonId: string, nowMs: number): Promise<Answer> {
  if (!(await runsSeason(db, uid, seasonId))) return NOT_YOURS;
  return db.runTransaction(async (tx): Promise<Answer> => {
    const snap = await tx.get(juryDoc(db, seasonId));
    if (!snap.exists) return { ok: false, message: "The jury is not voting yet." };
    const live = snap.data() as LiveCouncil;
    const next = readVotesNow(live, nowMs);
    if (next === live) return { ok: false, message: "The votes are already being read." };
    tx.set(juryDoc(db, seasonId), next);
    return { ok: true };
  });
}

/**
 * Whatever the host has not yet said about the finale. Safe to run as often as
 * anybody likes: each line is claimed in a transaction before it is posted.
 */
export async function announceFinale(
  db: Firestore,
  sender: PushSender | null,
  seasonId: string,
  nowMs: number,
): Promise<void> {
  const [seasonSnap, playersSnap] = await Promise.all([
    db.doc(paths.season(seasonId)).get(),
    db.collection(paths.players(seasonId)).get(),
  ]);
  if (!seasonSnap.exists) return;
  const season = seasonSnap.data() as Season;
  const nameOf = new Map(playersSnap.docs.map((d) => [d.id, (d.data() as Player).displayName]));

  const claim = async (key: keyof Finale["said"], news: (f: Finale) => FinaleNews | null) =>
    db.runTransaction(async (tx) => {
      const snap = await tx.get(finaleDoc(db, seasonId));
      if (!snap.exists) return null;
      const finale = snap.data() as Finale;
      if (finale.said?.[key]) return null;
      const said = news(finale);
      if (!said) return null;
      tx.set(finaleDoc(db, seasonId), { said: { ...finale.said, [key]: true } }, { merge: true });
      return said;
    });

  const lines = [
    await claim("open", (f) => finaleOpenNews(f.finalistIds.map((id) => nameOf.get(id) ?? "A player"))),
    await claim("vote", (f) => (f.councilId ? juryVoteNews() : null)),
    await claim("winner", (f) => (f.winnerId ? winnerNews(season, nameOf.get(f.winnerId) ?? "A player") : null)),
  ];
  for (const news of lines) {
    if (news) await postHostLine(db, sender, season, { headline: news.headline, body: news.body, buzz: true }, nowMs);
  }
}
