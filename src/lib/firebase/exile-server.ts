/**
 * Exile Island on the server: the merge night, the two Exile tribes, their
 * week, the twist they choose, the return duel, the one message in, and the
 * title. What the screen shows is in exile-view.ts.
 *
 * Thin, like council on the server. Game core owns the merge and the way back,
 * the Exile module owns everything Exile Island plays for, Messaging owns the
 * message. This file works out which of them is due, reads what they need,
 * and writes what comes back. Every step claims itself in a transaction, so two
 * clocks firing together do it once.
 *
 * Nothing here waits on anybody. The ladder is worked out from the entries each
 * time it is asked for, so there is no running total to go wrong.
 *
 * Server only. Takes the database as an argument so the emulator test can drive it.
 */
import { FieldValue, type Firestore } from "firebase-admin/firestore";
import {
  activePlayers,
  bandanaName,
  comeBack,
  exilePlayers,
  mergePeriod,
  mergeTribes,
  nightOver,
  type CouncilNight,
  type Player,
  type Season,
  type Tribe,
} from "@/modules/game-core";
import { scoreClosed, type ChallengeInstance, type Entry } from "@/modules/challenge-engine";
import {
  chooseTwist,
  closeEarly,
  decideDuel,
  exileChampion,
  exileResults,
  exileTribesOf,
  joinExileTribe,
  leaveExileTribe,
  shouldSplit,
  splitExile,
  twistChoices,
  twistIsDue,
  twistLanded,
  weekIsIn,
  weekWinner,
  type ExileResult,
} from "@/modules/exile";
import { getHost, speak, type HostDutyId } from "@/modules/host";
import { getIsland } from "@/modules/island";
import { MAX_EXILE_MESSAGE_LENGTH, deliverExileMessage, exileMessageCheck, findRoom, roomId } from "@/modules/messaging";
import { openCase } from "@/modules/admin";
import type { LiveCouncil } from "@/modules/voting";
import { chatPaths } from "./chat-docs";
import { exileMessageLine, loadChat, postHostLine, syncRooms } from "./chats-server";
import { paths } from "./collections";
import { exilePaths, type ExileDoc, type ExileMessageDoc, type ExileReturnDoc, type ExileWeekDoc } from "./exile-docs";
import { sendToPlayers, type PushSender } from "./notify-server";

const iso = (ms: number) => new Date(ms).toISOString();
const RUNNING = ["running", "final"];

export interface ExileWorld {
  season: Season;
  players: Player[];
  tribes: Tribe[];
  nights: CouncilNight[];
  docs: ExileDoc[];
}

export async function loadExileWorld(db: Firestore, seasonId: string): Promise<ExileWorld | null> {
  const [seasonSnap, playerSnap, tribeSnap, councilSnap, exileSnap] = await Promise.all([
    db.doc(paths.season(seasonId)).get(),
    db.collection(paths.players(seasonId)).get(),
    db.collection(paths.tribes(seasonId)).get(),
    db.collection(paths.councils(seasonId)).get(),
    db.collection(exilePaths.all(seasonId)).get(),
  ]);
  if (!seasonSnap.exists) return null;
  return {
    season: { ...(seasonSnap.data() as Season), id: seasonId },
    players: playerSnap.docs.map((d) => d.data() as Player),
    tribes: tribeSnap.docs.map((d) => d.data() as Tribe),
    nights: councilSnap.docs.map((d) => {
      const live = d.data() as LiveCouncil;
      return { period: live.council.period, settled: live.council.status === "settled", settledAt: live.settledAt };
    }),
    docs: exileSnap.docs.map((d) => d.data() as ExileDoc),
  };
}

/** The scores, read only when something needs them: a season holds hundreds of entries. */
export async function loadExileResults(
  db: Firestore,
  seasonId: string,
  nowMs: number,
): Promise<{ results: ExileResult[]; instances: ChallengeInstance[]; entries: Entry[] }> {
  const [instanceSnap, entrySnap] = await Promise.all([
    db.collection(paths.challenges(seasonId)).get(),
    db.collection(paths.entries(seasonId)).get(),
  ]);
  const instances = instanceSnap.docs.map((d) => d.data() as ChallengeInstance);
  const entries = scoreClosed(
    entrySnap.docs.map((d) => d.data() as Entry),
    instances,
    new Date(nowMs).toISOString(),
  );
  return { results: exileResults(instances, entries, nowMs), instances, entries };
}

export const weekDoc = (docs: ExileDoc[], period: number) =>
  docs.find((d): d is ExileWeekDoc => d.kind === "week" && d.period === period);
export const returnDoc = (docs: ExileDoc[], period: number) =>
  docs.find((d): d is ExileReturnDoc => d.kind === "return" && d.period === period);

/** Who lost the most recent week that had a winner. The next arrival goes to them. */
function lastLoser(docs: ExileDoc[]): string | undefined {
  return docs
    .filter((d): d is ExileWeekDoc => d.kind === "week" && d.win !== null)
    .sort((a, b) => b.period - a.period)[0]?.win?.loserTribeId;
}

/** The host says one of its own lines, with the news beside it. */
async function announce(
  db: Firestore,
  sender: PushSender | null,
  season: Season,
  duty: HostDutyId,
  key: string,
  news: { headline?: string; after?: string; facts: Record<string, string> },
  nowMs: number,
): Promise<void> {
  const said = await speak({ host: getHost(season.setup?.hostId ?? ""), duty, key, facts: news.facts });
  const body = news.after ? `${said.line} ${news.after}` : said.line;
  await postHostLine(db, sender, season, { body, headline: news.headline, buzz: true }, nowMs);
}

// ---------------------------------------------------------------------------
// The clock
// ---------------------------------------------------------------------------

/**
 * Do whatever is due on Exile Island, in the order it happens. Called on every
 * tick after the council has moved and the host has spoken, so a torch going
 * out is always heard before the merge or the way back.
 */
export async function settleExile(
  db: Firestore,
  sender: PushSender | null,
  seasonId: string,
  nowMs: number,
): Promise<string[]> {
  const did: string[] = [];
  let world = await loadExileWorld(db, seasonId);
  if (!world || !RUNNING.includes(world.season.status) || !world.season.plan) return did;
  const { plan } = world.season;
  let changed = false;

  // 1. The merge, and Exile Island dividing the same night.
  const crossover = mergePeriod(plan);
  if (!world.season.merged && nightOver(plan, crossover, world.nights, nowMs)) {
    if (await crossOver(db, sender, seasonId, crossover, nowMs)) {
      did.push("merge");
      changed = true;
      world = (await loadExileWorld(db, seasonId)) ?? world;
    }
  }

  // 2. The way back, once that night's torches are out.
  for (const period of plan.exileReturnPeriods) {
    if (returnDoc(world.docs, period) || !nightOver(plan, period, world.nights, nowMs)) continue;
    if (await bringBack(db, sender, seasonId, period, nowMs)) {
      did.push(`return-${period}`);
      changed = true;
      world = (await loadExileWorld(db, seasonId)) ?? world;
    }
  }

  // 3. Anybody who has landed on Exile Island since it split.
  if (await findTribes(db, world)) {
    did.push("joined");
    changed = true;
  }
  if (changed) await syncRooms(db, seasonId, nowMs);

  // 4. Each week the two Exile tribes have played, and who chooses.
  for (const p of plan.periods) {
    if (p.index <= crossover || exileTribesOf(world.tribes).length < 2) continue;
    if (weekDoc(world.docs, p.index) || !weekIsIn(plan, p.index, nowMs)) continue;
    if (await settleWeek(db, sender, world, p.index, nowMs)) did.push(`week-${p.index}`);
  }

  // 5. A twist lands.
  for (const d of world.docs) {
    if (d.kind !== "week" || d.saidAt || !twistIsDue(d.twist, nowMs)) continue;
    if (await landTwist(db, sender, world, d, nowMs)) did.push(`twist-${d.period}`);
  }

  // 6. The last council is over, so the ladder has closed and somebody has won it.
  if (!world.season.exileChampionId && nightOver(plan, plan.finalePeriod - 1, world.nights, nowMs)) {
    const { docs } = world;
    const exileIds = exilePlayers(world.players).map((p) => p.id);
    const duelsDone = plan.exileReturnPeriods.every((p) => returnDoc(docs, p));
    if (duelsDone && exileIds.length > 0) {
      const { results } = await loadExileResults(db, seasonId, nowMs);
      const champion = exileChampion(results, exileIds, seasonId);
      if (champion) {
        await db.doc(paths.season(seasonId)).set({ exileChampionId: champion }, { merge: true });
        did.push("champion");
      }
    }
  }
  return did;
}

/** Two tribes become one, and Exile Island becomes two. One night, one announcement. */
async function crossOver(
  db: Firestore,
  sender: PushSender | null,
  seasonId: string,
  period: number,
  nowMs: number,
): Promise<boolean> {
  const { results } = await loadExileResults(db, seasonId, nowMs);
  const seasonRef = db.doc(paths.season(seasonId));
  const done = await db.runTransaction(async (tx) => {
    const season = { ...((await tx.get(seasonRef)).data() as Season), id: seasonId };
    if (season.merged) return null;
    const players = (await tx.get(db.collection(paths.players(seasonId)))).docs.map((d) => d.data() as Player);
    const merged = mergeTribes(season, players);
    const exileIds = exilePlayers(players).map((p) => p.id);
    const exileTribes = shouldSplit(season.plan, period, exileIds.length)
      ? splitExile({ seasonId, island: getIsland(season.setup?.islandId ?? ""), exileIds, results })
      : [];
    tx.set(seasonRef, { merged: true, updatedAt: iso(nowMs) }, { merge: true });
    for (const p of merged.players) {
      tx.set(db.doc(paths.player(seasonId, p.id)), { tribeId: p.tribeId }, { merge: true });
    }
    for (const t of [merged.tribe, ...exileTribes]) tx.set(db.doc(`${paths.tribes(seasonId)}/${t.id}`), t);
    return { season, merged: merged.tribe, exileTribes, left: activePlayers(players) };
  });
  if (!done) return false;

  const bandana = (t: Tribe) => `${t.name} in ${bandanaName(t.colour)}`;
  const split =
    done.exileTribes.length === 2
      ? ` And on Exile Island, one group has become two: ${done.exileTribes.map(bandana).join(" and ")}.`
      : "";
  await syncRooms(db, seasonId, nowMs);
  await announce(
    db,
    sender,
    done.season,
    "merge",
    `${seasonId}:merge`,
    {
      after: `You are all ${done.merged.name} now, in ${bandanaName(done.merged.colour)}.${split}`,
      facts: {
        "The new tribe": bandana(done.merged),
        "Who is left": done.left.map((p) => p.displayName).join(", "),
      },
    },
    nowMs,
  );
  return true;
}

/** Decide the duel, put the winner back in the game, and let the host spring it. */
async function bringBack(
  db: Firestore,
  sender: PushSender | null,
  seasonId: string,
  period: number,
  nowMs: number,
): Promise<boolean> {
  const { results, instances } = await loadExileResults(db, seasonId, nowMs);
  const duel = instances.find((i) => i.kind === "return-duel" && i.periodIndex === period);
  const ref = db.doc(exilePaths.comeback(seasonId, period));
  const done = await db.runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) return null;
    const season = { ...((await tx.get(db.doc(paths.season(seasonId)))).data() as Season), id: seasonId };
    const players = (await tx.get(db.collection(paths.players(seasonId)))).docs.map((d) => d.data() as Player);
    const tribes = (await tx.get(db.collection(paths.tribes(seasonId)))).docs.map((d) => d.data() as Tribe);
    const exileIds = exilePlayers(players).map((p) => p.id);
    const { rows, winnerId } = decideDuel({ results, duelId: duel?.id, period, exileIds, seed: `${seasonId}/${period}` });
    const record: ExileReturnDoc = { kind: "return", period, decidedAt: iso(nowMs), winnerId, rows };
    tx.set(ref, record);
    const winner = players.find((p) => p.id === winnerId);
    if (!winner) return { season, winner: undefined, tribe: undefined };

    const back = comeBack(winner, period, tribes, players);
    tx.set(
      db.doc(paths.player(seasonId, winner.id)),
      {
        status: back.player.status,
        returnedAtPeriod: period,
        leftAtPeriod: FieldValue.delete(),
        ...(back.player.tribeId ? { tribeId: back.player.tribeId } : {}),
      },
      { merge: true },
    );
    const left = leaveExileTribe(tribes, winner.id);
    for (const t of [back.tribe, left]) if (t) tx.set(db.doc(`${paths.tribes(seasonId)}/${t.id}`), t);
    return { season, winner, tribe: back.tribe };
  });
  if (!done) return false;
  if (done.winner) {
    await syncRooms(db, seasonId, nowMs);
    await announce(
      db,
      sender,
      done.season,
      "exile-return",
      `${seasonId}:return-${period}`,
      {
        headline: `${done.winner.displayName} is back in the game.`,
        after: done.tribe ? `They join ${done.tribe.name} tonight.` : undefined,
        facts: { "Who won the duel": done.winner.displayName, "Which tribe": done.tribe?.name ?? "" },
      },
      nowMs,
    );
  }
  return true;
}

/** Put late arrivals into an Exile tribe, by the joining rule. */
async function findTribes(db: Firestore, world: ExileWorld): Promise<boolean> {
  const seasonId = world.season.id;
  const wanting = (players: Player[], tribes: Tribe[]) =>
    joinExileTribe(exileTribesOf(tribes), exilePlayers(players).map((p) => p.id), lastLoser(world.docs));
  if (wanting(world.players, world.tribes).length === 0) return false;
  return db.runTransaction(async (tx) => {
    const players = (await tx.get(db.collection(paths.players(seasonId)))).docs.map((d) => d.data() as Player);
    const tribes = (await tx.get(db.collection(paths.tribes(seasonId)))).docs.map((d) => d.data() as Tribe);
    const changed = wanting(players, tribes);
    for (const t of changed) tx.set(db.doc(`${paths.tribes(seasonId)}/${t.id}`), t);
    return changed.length > 0;
  });
}

async function settleWeek(
  db: Firestore,
  sender: PushSender | null,
  world: ExileWorld,
  period: number,
  nowMs: number,
): Promise<boolean> {
  const { season } = world;
  const { results } = await loadExileResults(db, season.id, nowMs);
  const win = weekWinner({ seasonId: season.id, period, exileTribes: exileTribesOf(world.tribes), results });
  const record: ExileWeekDoc = { kind: "week", period, settledAt: iso(nowMs), win };
  const ref = db.doc(exilePaths.week(season.id, period));
  const created = await db.runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) return false;
    tx.set(ref, record);
    return true;
  });
  const choices = twistChoices(getIsland(season.setup?.islandId ?? ""), season.plan, period, nowMs);
  if (created && win && sender && choices.length > 0) {
    // Only the one who chooses hears it here. The rest see it on the Exile screen.
    await sendToPlayers(db, sender, [win.chooserId], {
      key: `exile-week-${period}`,
      title: season.setup?.name || "TeamIsland",
      body: "Your Exile tribe won the week, and you topped it. You choose what hits the main game.",
      url: `/season/${season.id}/exile`,
    });
  }
  return created;
}

async function landTwist(
  db: Firestore,
  sender: PushSender | null,
  world: ExileWorld,
  week: ExileWeekDoc,
  nowMs: number,
): Promise<boolean> {
  const ref = db.doc(exilePaths.week(world.season.id, week.period));
  const claimed = await db.runTransaction(async (tx) => {
    const now = (await tx.get(ref)).data() as ExileWeekDoc | undefined;
    if (!now?.twist || now.saidAt) return false;
    tx.set(ref, { saidAt: iso(nowMs) }, { merge: true });
    return true;
  });
  if (!claimed || !week.twist) return false;
  const tribe = world.tribes.find((t) => t.id === week.win?.winnerTribeId)?.name;
  await announce(
    db,
    sender,
    world.season,
    "twist",
    `${world.season.id}:twist-${week.period}`,
    {
      headline: week.twist.name,
      after: `${twistLanded(week.twist)}${tribe ? ` ${tribe} chose it, on Exile Island.` : ""}`,
      facts: { "The twist": week.twist.name, "What it does": twistLanded(week.twist) },
    },
    nowMs,
  );
  return true;
}

// ---------------------------------------------------------------------------
// What a player on Exile Island does
// ---------------------------------------------------------------------------

export interface ExileAnswer {
  ok: boolean;
  message?: string;
}

/** The winner of the week chooses. An early close moves the plan's deadline there and then. */
export async function chooseTwistFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  period: number,
  effect: string,
  nowMs: number,
): Promise<ExileAnswer> {
  const seasonRef = db.doc(paths.season(seasonId));
  const ref = db.doc(exilePaths.week(seasonId, period));
  return db.runTransaction(async (tx): Promise<ExileAnswer> => {
    const season = (await tx.get(seasonRef)).data() as Season | undefined;
    const week = (await tx.get(ref)).data() as ExileWeekDoc | undefined;
    const me = (await tx.get(db.doc(paths.player(seasonId, uid)))).data() as Player | undefined;
    if (!season || !week?.win) return { ok: false, message: "There is nothing to choose yet." };
    if (me?.status !== "exile") return { ok: false, message: "Only Exile Island chooses the twist." };
    const answer = chooseTwist({
      choices: twistChoices(getIsland(season.setup?.islandId ?? ""), season.plan, period, nowMs),
      effect,
      playerId: uid,
      chooserId: week.win.chooserId,
      already: week.twist,
      at: iso(nowMs),
    });
    if (!answer.ok) return answer;
    tx.set(ref, { twist: answer.twist }, { merge: true });
    if (answer.twist.effect === "early-close") tx.update(seasonRef, { plan: closeEarly(season.plan, period) });
    return { ok: true };
  });
}

/**
 * The one anonymous message a period, from all of Exile Island. The host reads
 * it out to everybody. Who sent it is kept where only the server can read it, so
 * that a person can deal with it if the words turn out to be a problem.
 */
export async function sendExileMessageFor(
  db: Firestore,
  sender: PushSender | null,
  uid: string,
  seasonId: string,
  body: string,
  nowMs: number,
): Promise<ExileAnswer> {
  const words = body.trim();
  if (!words) return { ok: false, message: "There is nothing to send." };
  if (words.length > MAX_EXILE_MESSAGE_LENGTH) {
    return { ok: false, message: `Keep it under ${MAX_EXILE_MESSAGE_LENGTH} characters.` };
  }
  const got = await loadChat(db, seasonId, nowMs);
  if (!got || !RUNNING.includes(got.season.status)) return { ok: false, message: "That season is not running." };
  const { state, season } = got;
  const room = findRoom(state, roomId(seasonId, "host-channel"));
  if (!room) return { ok: false, message: "That season is not running." };
  const ref = db.doc(exilePaths.message(seasonId, state.period));
  const id = db.collection(chatPaths.lines(seasonId, room.id)).doc().id;
  const at = iso(nowMs);
  const { message, flag } = deliverExileMessage({
    id,
    room,
    seasonId,
    body: words,
    sentAt: at,
    oversight: state.oversight,
    junior: state.junior,
    fromPlayerId: uid,
  });
  const held = message.status === "held";

  const check = await db.runTransaction(async (tx) => {
    const sent = (await tx.get(ref)).exists ? 1 : 0;
    const answer = exileMessageCheck(state, uid, sent);
    if (!answer.allowed) return answer;
    const record: ExileMessageDoc = {
      kind: "message",
      period: state.period,
      sentAt: at,
      fromPlayerId: uid,
      lineId: id,
      held,
    };
    tx.set(ref, record);
    if (flag) {
      const author = state.players.find((p) => p.id === uid);
      const c = openCase({
        message: { id, seasonId, roomId: room.id, authorId: uid, body: words, sentAt: at },
        roomKind: room.kind,
        authorName: author?.displayName ?? "A player",
        flag,
        at,
      });
      tx.set(db.doc(chatPaths.case(seasonId, c.id)), c);
    }
    return answer;
  });
  if (!check.allowed) return { ok: false, message: check.reason };
  if (held) {
    return { ok: true, message: "That one did not go out. It has gone to the people who keep the chats safe." };
  }
  await postHostLine(db, sender, season, { ...exileMessageLine(season, id, words), buzz: true }, nowMs);
  return { ok: true, message: "The host has read it out. Nobody knows it was you." };
}
