"use server";

/**
 * A live season's challenges, asked for from a phone. Who is asking comes from
 * the sign-in token; the entry is stamped with the server's clock.
 */
import { nowMs, type Player, type Season } from "@/modules/game-core";
import {
  captionsFor,
  digsWaiting,
  entriesInside,
  everybodyIn,
  fenceFor,
  getChallenge,
  groupStage,
  groupTodo,
  groundsFor,
  huntColour,
  insideFence,
  isFenced,
  isPastDeadline,
  ladderFor,
  quizFor,
  rankEntries,
  revealTogether,
  roomList,
  roomQuestion,
  scoreTogether,
  scoredTogether,
  takenQuestions,
  type BunkerCheck,
  type BunkerGround,
  type CaptionShown,
  type ChallengeInstance,
  type Entry,
  type GroupFormat,
  type GroupReveal,
  type QuizShown,
} from "@/modules/challenge-engine";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { isInSeason } from "@/lib/firebase/councils-server";
import type { Firestore } from "firebase-admin/firestore";
import { paths } from "@/lib/firebase/collections";
import {
  enterFor,
  entryPhotoFor,
  instanceEntries,
  openDueChallenges,
  seasonInstances,
  type EntryInput,
} from "@/lib/firebase/challenges-server";
import { askChecksFor } from "@/lib/firebase/bunker-server";
import { farReveal, forgetPlaces, myFar, type FarReveal, type MyFar } from "@/lib/firebase/far-server";
import { treasureRevealFor, type TreasureReveal } from "@/lib/firebase/treasure-server";
import { challengeNews, playingForWhat } from "@/lib/firebase/week-server";
import { wonNews, type PlayingFor, type WeekNews, type WonNews } from "@/modules/host";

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
  /** Before the merge: tribe against tribe, or played inside each tribe. */
  perTribe: boolean;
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
  const nowIso = new Date(now).toISOString();
  const byInstance = new Map(mine.docs.map((d) => [(d.data() as Entry).instanceId, d.data() as Entry]));
  // Part two of a challenge in two parts is a go of its own, so the list shows it as still to do.
  const done = (i: ChallengeInstance) => {
    const answer = byInstance.get(i.id)?.answer;
    if (!byInstance.has(i.id)) return false;
    // Buried Treasure is still to do whenever there is a dig to use.
    if (i.digsAt) return digsWaiting(i, byInstance.get(i.id), who.uid, nowIso) === 0;
    if (groupStage(i, nowIso) !== "two") return true;
    if (answer?.kind === "caption") return !!answer.picks;
    if (answer?.kind === "said") return !!answer.guesses;
    return true;
  };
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
        entered: done(i),
        yours: ladderFor(i, who.uid) !== null,
        exile: ladderFor(i, who.uid) === "exile",
        perTribe: i.scope === "per-tribe",
      }))
      .reverse(),
  };
}

export interface LadderLine {
  entryId?: string;
  playerId: string;
  playerName: string;
  rank: number;
  value: number | null;
  /** How long they took, for a challenge where that splits a tie. */
  tookMs?: number;
  /** The Long Word: the word they found. */
  word?: string;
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
  /** Which tribe is going to council, or who is safe, when this one decided it. */
  news?: WeekNews;
  /** You won it, or it made you safe. Only ever sent to the winner's own phone. */
  won?: WonNews;
  /** Played inside each tribe, so everything here is your own tribe's and nobody else's. */
  inside?: { tribe: string };
  /** They won the go at the secret puzzle. Only ever sent to them. */
  puzzle?: boolean;
  /** What winning this one gets you, before you play it. */
  playingFor?: PlayingFor;
  /** Who has had their go and who hasn't, while it is open. Never how they went. */
  field?: { done: string[]; waiting: string[] };
  /** What can be said against an entry in this challenge. None where the app kept the score. */
  grounds?: BunkerGround[];
  /** Entries here have a photo to look at, and this is the colour that was asked for. */
  photos?: { colour: string; swatch: string };
  /** Your ladder is Exile Island's. */
  exile?: boolean;
  /** Who did best on the other ladder of the same challenge. */
  otherBest?: { playerName: string; value: number | null };
  allowance?: { total: number; spent: number; left: number };
  /** Faraway Friends, while it is open: your link, and what has come back. */
  far?: MyFar;
  /** Faraway Friends, once it has closed: what the host reads out. */
  reveal?: FarReveal;
  /** Buried Treasure, once it is over: both maps. */
  treasure?: TreasureReveal;
  /** A challenge scored on everybody's answers: what this phone needs for the part that is on. */
  group?: GroupView;
  /** The same, once it has closed: what everybody put. */
  groupReveal?: GroupReveal;
}

/**
 * What a phone is shown of a group challenge. Never anything that gives away
 * whose answer is whose before the deadline.
 */
export interface GroupView {
  format: GroupFormat;
  stage: "one" | "two";
  /** What this player can do now. Null when they have done it, or are waiting for part two. */
  todo: "one" | "two" | null;
  /** Display names, for the players this phone shows. */
  names: Record<string, string>;
  /** Read the Room. */
  question?: string;
  list?: string[];
  /** Who Said What, part one: questions somebody already has. */
  taken?: string[];
  /** Who Said What, part two. */
  quiz?: QuizShown[];
  /** Best Caption, part two: everybody's but yours. */
  captions?: CaptionShown[];
}

function groupView(
  format: GroupFormat,
  instance: ChallengeInstance,
  entries: Entry[],
  me: string,
  now: string,
  nameOf: (id: string) => string,
): GroupView | undefined {
  const stage = groupStage(instance, now);
  if (stage === "over") return undefined;
  const seed = instance.seed ?? instance.id;
  const todo = groupTodo(format, instance, entries, me, now);
  const view: GroupView = { format, stage, todo, names: {} };
  const name = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, nameOf(id)]));
  if (format === "ordering") {
    view.question = roomQuestion(seed);
    view.list = roomList(seed, everybodyIn(instance), me, instance.twistId === "A87-t1");
    view.names = name(view.list);
  }
  if (format === "peer-quiz" && stage === "one") view.taken = takenQuestions(entries, me);
  if (format === "peer-quiz" && stage === "two" && todo === "two") {
    view.quiz = quizFor(entries, seed, me);
    view.names = name([...new Set(view.quiz.flatMap((q) => q.optionIds))]);
  }
  if (format === "caption" && stage === "two" && todo === "two") view.captions = captionsFor(entries, seed, me);
  return view;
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
  const whole = instanceSnap.data() as ChallengeInstance;
  // Inside a fence, from here on the other tribe was never in it.
  const instance = fenceFor(whole, who.uid);
  const challenge = getChallenge(instance.challengeId);
  if (!challenge) return { ok: false, message: "That challenge has not opened." };
  const players = playerSnap.docs.map((d) => d.data() as Player);
  const nameOf = (id: string) => players.find((p) => p.id === id)?.displayName ?? "A player";
  const duel = instance.kind === "return-duel";
  const ladderSide = ladderFor(instance, who.uid);
  if (duel && ladderSide === null) return { ok: false, message: "That challenge has not opened." };
  // Two ladders off one challenge. Anybody on neither is shown the main game's.
  const exile = ladderSide === "exile";
  const mainIds = duel ? [] : instance.eligiblePlayerIds;
  const exileIds = duel ? instance.eligiblePlayerIds : (instance.exilePlayerIds ?? []);
  const week = (seasonSnap.data() as Season).plan.periods.find((p) => p.index === instance.periodIndex)?.label;

  const nowIso = new Date(now).toISOString();
  const pastDeadline = isPastDeadline(instance, nowIso);
  const together = scoredTogether(challenge.format) ? challenge.format : null;
  const raw = entriesInside(whole, await instanceEntries(who.db, seasonId, instanceId), who.uid);
  // A group challenge's scores only exist once the deadline has gone.
  const entries = together && pastDeadline ? scoreTogether(raw, challenge, instance) : raw;
  const found = entries.find((e) => e.playerId === who.uid);
  // A caption vote is kept against the writer's name, so the answer never goes back to the phone.
  const mine = found && { ...found, answer: undefined };
  const season = { ...(seasonSnap.data() as Season), id: seasonId };
  const fenced = isFenced(whole);
  const side = insideFence(whole, who.uid);
  const had = new Set(entries.map((e) => e.playerId));
  const colour =
    challenge.format === "photo-brief" ? huntColour(instance.seed ?? instance.id, instance.twistId) : undefined;
  const base = {
    ok: true,
    // Which tribe everybody is in is nobody's business but the server's.
    instance: { ...instance, tribeOf: undefined },
    week,
    playerName: nameOf(who.uid),
    mine,
    pastDeadline,
    exile,
    group: together && !pastDeadline ? groupView(together, instance, entries, who.uid, nowIso, nameOf) : undefined,
  };
  // Nobody sees anybody's number until the deadline, and then all at once. That
  // is also when an entry can go to the bunker: the week's politics start there.
  const farPhoto = challenge.format === "far-photo";
  if (!pastDeadline) {
    const open = {
      ...base,
      playingFor: (await playingForWhat(who.db, season, whole, who.uid, now)) ?? undefined,
      field: {
        done: side.filter((id) => had.has(id)).map(nameOf),
        waiting: side.filter((id) => !had.has(id)).map(nameOf),
      },
    };
    return farPhoto ? { ...open, far: await myFar(who.db, who.uid, seasonId, instanceId) } : open;
  }
  // The clock does this too. Whoever looks first does it if the clock hasn't got there.
  if (farPhoto) await forgetPlaces(who.db, now);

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
  // Nobody looks over the fence, Exile Island included.
  const best = fenced ? undefined : (exile ? rank(mainIds, false) : rank(exileIds, true)).find((s) => s.state === "scored");
  // The bunker is for the main game's ladder. Exile Island keeps its own.
  const mainEntries = exile ? [] : entries.filter((e) => mainIds.includes(e.playerId));
  const { checks, allowance } = await askChecksFor(who.db, who.uid, seasonId, mainEntries, whole, now);
  const decided = await challengeNews(who.db, season, whole, now);
  const news = decided?.news(who.uid);
  const inside = exile ? undefined : decided?.inside(who.uid);
  const myLine = standings.find((s) => s.playerId === who.uid);
  const safe = exile ? null : (decided?.safe(who.uid) ?? null);
  // Who won a duel is kept back until after council, so nothing here gives it away.
  const won = duel
    ? null
    : wonNews({
        challenge: challenge.name,
        // Buried Treasure is won by a tribe. Whoever dug the most bags has not won anything.
        top: challenge.format !== "treasure-dig" && myLine?.rank === 1 && myLine.state === "scored" && (!found?.partial || safe === "self"),
        safe,
        inside,
      });
  return {
    ...base,
    inside: fenced && !exile ? await myTribe(who.db, seasonId, whole.tribeOf?.[who.uid]) : undefined,
    puzzle: inside?.puzzle || undefined,
    grounds: groundsFor(challenge.format),
    photos: colour && { colour: colour.name, swatch: colour.swatch },
    allowance,
    won: won ?? undefined,
    reveal: farPhoto ? ((await farReveal(who.db, who.uid, seasonId, whole, now)) ?? undefined) : undefined,
    treasure: (await treasureRevealFor(who.db, who.uid, seasonId, whole, now)) ?? undefined,
    groupReveal: together ? (revealTogether(entries, challenge, instance, nameOf, who.uid) ?? undefined) : undefined,
    news: exile || !news ? undefined : news,
    otherBest: best && { playerName: nameOf(best.playerId), value: best.value },
    ladder: standings.map((s) => {
      const entry = entries.find((e) => e.playerId === s.playerId);
      return {
        entryId: entry?.id,
        playerId: s.playerId,
        playerName: nameOf(s.playerId),
        rank: s.rank,
        value: s.value,
        tookMs: challenge.format === "pattern" ? (entry?.secondary ?? undefined) : undefined,
        word: entry?.word,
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

/** One entry's photo, for the ladder. Fetched one at a time, because they are big. */
export async function loadEntryPhoto(idToken: string, seasonId: string, entryId: string): Promise<string | null> {
  const who = await whoIsAsking(idToken, seasonId);
  return "error" in who ? null : entryPhotoFor(who.db, who.uid, seasonId, entryId, nowMs());
}

/** The tribe a fenced ladder belongs to. Asked for by itself, so it still says so once council is over. */
async function myTribe(db: Firestore, seasonId: string, tribeId?: string): Promise<{ tribe: string } | undefined> {
  if (!tribeId) return undefined;
  const name = (await db.doc(`${paths.tribes(seasonId)}/${tribeId}`).get()).data()?.name as string | undefined;
  return name ? { tribe: name } : undefined;
}
