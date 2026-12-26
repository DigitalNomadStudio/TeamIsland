/**
 * Camp on the server: reads the season as it stands and hands one player what their
 * Camp may show. The camp module says how it reads; the challenge engine, voting and
 * idols modules say what is going on.
 *
 * Everything that comes out of here is for one pair of eyes. A fenced quick-fire is
 * counted and reported from inside the player's own tribe, and a return duel is left out
 * altogether for anybody who isn't on Exile Island.
 *
 * Server only. Takes the database as an argument so the emulator test can drive it.
 */
import type { Firestore } from "firebase-admin/firestore";
import type { Player, Season, Tribe } from "@/modules/game-core";
import {
  getChallenge,
  groupStage,
  insideFence,
  isOpen,
  isPastDeadline,
  ladderFor,
  type ChallengeInstance,
} from "@/modules/challenge-engine";
import {
  OPENING_MS,
  bigNews,
  campCards,
  campNews,
  campNext,
  campSide,
  campStage,
  campTribes,
  homeRoom,
  isHere,
  councilNews,
  maySee,
  type CampChallenge,
  type CampCouncil,
  type CampFire,
  type CampNews,
  type CampSide,
  type CampView,
} from "@/modules/camp";
import { finaleReadiness, type Finale } from "@/modules/finale-sponsors";
import { chatSettings, periodAt, whoCanRead } from "@/modules/messaging";
import { votingOpen, type LiveCouncil } from "@/modules/voting";
import { instanceEntries, openDueChallenges, stillToDo } from "./challenges-server";
import { chatPaths, type MemberDoc } from "./chat-docs";
import { eventsOf } from "./clock-server";
import { paths } from "./collections";
import { myVoteFor, weekResultFor } from "./councils-server";
import { idolOfferFor, offerWaiting } from "./idols-server";
import { challengeNews, playingForWhat } from "./week-server";

/** The phone asks every few seconds. The database is told less often. */
const SIT_AGAIN_MS = 30_000;

const iso = (ms: number) => new Date(ms).toISOString();

/** A challenge has come due and nobody has opened it yet. */
function somethingDue(season: Season, instances: ChallengeInstance[], nowMs: number): boolean {
  const opened = new Set(instances.map((i) => i.id));
  return season.plan.periods.some((p) =>
    p.challenges.some(
      (c, slot) =>
        Date.parse(c.opensAt) <= nowMs && nowMs < Date.parse(c.deadlineAt) && !opened.has(`p${p.index}-${slot}`),
    ),
  );
}

async function openChallenge(
  db: Firestore,
  season: Season,
  i: ChallengeInstance,
  uid: string,
  nowMs: number,
): Promise<CampChallenge> {
  const mine = ladderFor(i, uid) !== null;
  const entries = mine ? await instanceEntries(db, season.id, i.id) : [];
  const side = mine ? insideFence(i, uid) : [];
  const yourTurn = stillToDo(i, entries, uid, nowMs);
  const exile = ladderFor(i, uid) === "exile";
  const playing = yourTurn && !exile ? ((await playingForWhat(db, season, i, uid, nowMs)) ?? undefined) : undefined;
  const part = groupStage(i, iso(nowMs));
  const partOne = part === "one" && !!i.partTwoAt;
  return {
    id: i.id,
    name: getChallenge(i.challengeId)?.name ?? "A challenge",
    kind: i.kind,
    perTribe: i.scope === "per-tribe",
    exile,
    opensAt: i.opensAt,
    closesAt: partOne && i.partTwoAt ? i.partTwoAt : i.deadlineAt,
    yourTurn,
    partTwo: part === "two",
    partOne,
    field: mine ? { done: side.filter((id) => !stillToDo(i, entries, id, nowMs)).length, of: side.length } : undefined,
    prize: playing && `${playing.heading}.${i.kind === "immunity" ? " The tribe that loses goes to council." : ""}`,
  };
}

async function councilNow(
  db: Firestore,
  season: Season,
  live: LiveCouncil,
  tribes: Tribe[],
  uid: string,
  nowMs: number,
): Promise<CampCouncil> {
  const { council } = live;
  const revote = council.status === "revote";
  const canVote = council.voterIds.includes(uid) && !(revote && council.revoteCandidateIds?.includes(uid));
  return {
    tribe: tribes.find((t) => t.id === council.tribeId)?.name,
    stage: votingOpen(live, nowMs) ? "voting" : "reading",
    revote,
    closesAt: live.closesAt,
    canVote,
    voted: canVote && (await myVoteFor(db, uid, season.id, council.id)) !== null,
  };
}

/** What a closed challenge decided, as far as this player may know. */
async function closedNews(
  db: Firestore,
  season: Season,
  i: ChallengeInstance,
  tribes: Tribe[],
  uid: string,
  nowMs: number,
): Promise<CampNews> {
  const name = getChallenge(i.challengeId)?.name ?? "The challenge";
  const base = { id: i.id, at: i.deadlineAt, path: `/challenges/${i.id}` };
  const closed = { ...base, headline: `${name} has closed` };
  if (i.kind === "return-duel") return { ...closed, body: "Who won comes out after council." };
  if (ladderFor(i, uid) === "exile") return { ...closed, body: "See how Exile Island went." };

  // The challenge's own news goes on to say who is safe, and that is the losing tribe's
  // business. So this one says who lost, and nothing more.
  if (i.kind === "immunity" && i.scope === "per-tribe") {
    const week = await weekResultFor(db, season, i.periodIndex, nowMs);
    const tribeName = (id?: string) => tribes.find((t) => t.id === id)?.name;
    const [winner, loser] = [tribeName(week.winningTribeId), tribeName(week.losingTribeId)];
    return winner && loser ? { ...base, ...bigNews({ challenge: name, winner, loser }) } : closed;
  }
  const decided = await challengeNews(db, season, i, nowMs);
  if (decided?.safe(uid) === "self") return { ...base, headline: "You're safe", body: "You can't be voted out at the next council." };
  if (decided?.inside(uid)?.puzzle) return { ...base, headline: "You won the secret puzzle", body: `You had the best score in your tribe in ${name}.` };
  return { ...closed, ...(decided?.news(uid) ?? { body: "The results are in." }) };
}

/**
 * Who is round this player's fire. Read from the room itself, so it is only ever the
 * people who can already talk to each other there.
 */
async function fireFor(
  db: Firestore,
  season: Season,
  players: Player[],
  uid: string,
  nowMs: number,
): Promise<CampFire | undefined> {
  const members = db.collection(chatPaths.members(season.id));
  const mine = (await members.where("playerId", "==", uid).get()).docs.map((d) => d.data() as MemberDoc);
  const home = homeRoom(mine);
  if (!home) return undefined;
  const all = (await members.where("roomId", "==", home.roomId).get()).docs.map((d) => d.data() as MemberDoc);
  return {
    roomId: home.roomId,
    readBy: whoCanRead(home, chatSettings(season).oversight),
    people: all
      .filter((m) => m.access === "write")
      .flatMap((m) => {
        const player = players.find((p) => p.id === m.playerId);
        return player ? [{ id: player.id, name: player.displayName, here: player.id === uid || isHere(m.atCampAt, nowMs) }] : [];
      })
      // Whoever is there sits closest.
      .sort((a, b) => Number(b.here) - Number(a.here) || a.name.localeCompare(b.name)),
  };
}

/** This player has Camp open. Kept on their own membership, so it goes when the room does. */
export async function sitAtFire(db: Firestore, uid: string, seasonId: string, roomId: string, nowMs: number) {
  const ref = db.doc(chatPaths.member(seasonId, `${roomId}_${uid}`));
  const was = ((await ref.get()).data() as MemberDoc | undefined)?.atCampAt;
  if (was && nowMs - Date.parse(was) < SIT_AGAIN_MS) return;
  // Taken off them in the meantime means there is nothing to mark.
  await ref.update({ atCampAt: iso(nowMs) }).catch(() => undefined);
}

export async function campFor(db: Firestore, uid: string, seasonId: string, nowMs: number): Promise<CampView | null> {
  const [seasonSnap, playersSnap, tribesSnap, instancesSnap, councilsSnap, finaleSnap] = await Promise.all([
    db.doc(paths.season(seasonId)).get(),
    db.collection(paths.players(seasonId)).get(),
    db.collection(paths.tribes(seasonId)).get(),
    db.collection(paths.challenges(seasonId)).get(),
    db.collection(paths.councils(seasonId)).get(),
    db.doc(paths.finale(seasonId)).get(),
  ]);
  if (!seasonSnap.exists) return null;
  const season = { ...(seasonSnap.data() as Season), id: seasonId };
  const players = playersSnap.docs.map((d) => d.data() as Player);
  const me = players.find((p) => p.id === uid);
  if (!me && season.organiserId !== uid) return null;

  const tribes = tribesSnap.docs.map((d) => d.data() as Tribe).sort((a, b) => a.id.localeCompare(b.id));
  const councils = councilsSnap.docs.map((d) => d.data() as LiveCouncil);
  const finale = finaleSnap.exists ? (finaleSnap.data() as Finale) : null;
  let instances = instancesSnap.docs.map((d) => d.data() as ChallengeInstance);
  const side: CampSide = campSide(me);
  const stage = campStage(season, !!finale);
  const nameOf = (id: string) => players.find((p) => p.id === id)?.displayName ?? "Somebody";
  const base = {
    // Before the tribes are revealed, a fire would give away who is in yours.
    fire: me && stage !== "lounge" && stage !== "tribes" ? await fireFor(db, season, players, uid, nowMs) : undefined,
    stage,
    side,
    seasonName: season.setup?.name ?? "",
    tribes: stage === "lounge" || stage === "tribes" ? [] : campTribes(tribes, players, uid, season.merged),
    exileOpen: players.some((p) => p.status === "exile"),
  };
  const quiet = { stage, side, challenges: [], councils: [], puzzle: false, finaleReady: false, nowMs };
  if (stage !== "running") {
    const cards = campCards({
      ...quiet,
      picking: season.split?.stage === "picking",
      digging: season.split?.stage === "digging",
      winner: finale?.winnerId ? nameOf(finale.winnerId) : undefined,
    });
    return { ...base, cards, next: [], news: [] };
  }

  // A season doesn't wait on the clock: whoever looks first opens what has come due.
  if (somethingDue(season, instances, nowMs) && (await openDueChallenges(db, seasonId, nowMs)).length > 0) {
    instances = (await db.collection(paths.challenges(seasonId)).get()).docs.map((d) => d.data() as ChallengeInstance);
  }
  // From here on, what this player shouldn't know about was never there.
  const known = instances.filter((i) => maySee(i.kind, side) || ladderFor(i, uid) !== null);
  const at = iso(nowMs);

  const tribal = councils.filter((c) => c.council.kind === "tribal");
  const running = tribal.filter((c) => c.council.status === "open" || c.council.status === "revote");
  // If two tribes are at council on the one night, a voter only needs their own.
  const own = running.filter((c) => c.council.voterIds.includes(uid));
  const cardsFor = own.length > 0 ? own : running.slice(0, 1);
  const lateFor = season.plan.periods.find(
    (p) =>
      p.council &&
      p.council.eliminations > 0 &&
      Date.parse(p.council.at) <= nowMs &&
      nowMs - Date.parse(p.council.at) < OPENING_MS &&
      !tribal.some((c) => c.council.period === p.index),
  );
  const opening: CampCouncil[] = lateFor ? [{ stage: "opening", revote: false, canVote: false, voted: false }] : [];

  const lastCouncil = tribal
    .filter((c) => c.settledAt)
    .sort((a, b) => Date.parse(b.settledAt ?? "") - Date.parse(a.settledAt ?? ""))[0];
  const since = lastCouncil?.settledAt ? Date.parse(lastCouncil.settledAt) : 0;
  // Once council has settled, what the week's challenges decided is history.
  const closed = known.filter((i) => isPastDeadline(i, at) && Date.parse(i.deadlineAt) > since);

  const [challenges, councilsNow, offer, closedSaid] = await Promise.all([
    Promise.all(known.filter((i) => isOpen(i, at)).map((i) => openChallenge(db, season, i, uid, nowMs))),
    Promise.all(cardsFor.map((c) => councilNow(db, season, c, tribes, uid, nowMs))),
    side === "in" ? idolOfferFor(db, seasonId, nowMs, { season, instances }) : null,
    Promise.all(closed.map((i) => closedNews(db, season, i, tribes, uid, nowMs))),
  ]);

  const outIds = lastCouncil?.outcome?.outIds ?? [];
  const councilSaid: CampNews[] = lastCouncil?.settledAt
    ? [
        {
          id: lastCouncil.council.id,
          at: lastCouncil.settledAt,
          headline: outIds.includes(uid) ? "Your torch is out" : councilNews(outIds.map(nameOf)),
          path: "/council",
        },
      ]
    : [];

  const events = eventsOf(season, players, known, councils);
  return {
    ...base,
    // A council still going belongs to its own week, though the calendar has moved past it.
    period: season.plan.periods.find((p) => p.index === (running[0]?.council.period ?? periodAt(season.plan, nowMs)))?.label,
    cards: campCards({
      ...quiet,
      challenges,
      councils: [...councilsNow, ...opening],
      puzzle: offerWaiting(offer, nowMs) && offer.playerId === uid,
      finaleReady: finaleReadiness({ season, players, councils }).ready,
    }),
    next: campNext({ events, season, side, nowMs }),
    news: campNews([...closedSaid, ...councilSaid]),
  };
}
