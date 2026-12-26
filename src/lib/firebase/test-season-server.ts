/**
 * A test season on the server: made in one go, its computer players kept up to date,
 * and moved along by one button.
 *
 * Nothing here is a rule of the game. The computer players enter and vote through the
 * same functions a phone's request ends up in, and the button runs the same steps
 * whoever runs a season has: start it, "run the next thing", and the finale's own
 * buttons, in the order they come.
 *
 * Server only. Takes the database as an argument so the emulator test can drive it.
 */
import { FieldValue, type Firestore } from "firebase-admin/firestore";
import {
  NIGHT_SETTLE_MS,
  createInvite,
  createSeason,
  defaultSetup,
  firstCouncilAt,
  openDoor,
  endDig,
  startSeason,
  stillDigging,
  takeSpot,
  type Invite,
  type Membership,
  type Player,
  type DoorAnswer,
  type DoorWorld,
  type Season,
  type SeasonSetup,
} from "@/modules/game-core";
import {
  DIGS_EACH,
  diggersOn,
  entriesInside,
  everybodyIn,
  fenceFor,
  getChallenge,
  groupStage,
  groupTodo,
  huntColour,
  isOpen,
  ladderFor,
  scoredTogether,
  takeEntry,
  CHALLENGE_PACKS,
  type ChallengeInstance,
  type Entry,
} from "@/modules/challenge-engine";
import { twistChoices } from "@/modules/exile";
import { finaleReadiness, finaleStage, type Finale } from "@/modules/finale-sponsors";
import { ISLANDS, getIsland } from "@/modules/island";
import { HOSTS } from "@/modules/host";
import { needsAdvance, votingOpen, type Ballot, type LiveCouncil } from "@/modules/voting";
import {
  FINAL_WORDS,
  beatsThePuzzle,
  computerDig,
  computerWords,
  councilVote,
  groupGo,
  isComputer,
  juryVote,
  keepApart,
  nextComputers,
  playsItsIdol,
  pretendPhoto,
  soloGo,
  testSeasonSize,
  wrongColour,
} from "@/modules/test-season";
import type { getLineWriter } from "@/lib/host/writer-server";
import { backFor, voteFor, type StoredCase } from "./bunker-server";
import { enterFor, entryDoc, instanceEntries, proofDoc, stillToDo } from "./challenges-server";
import { runNextThingFor, whatIsNextFor } from "./clock-server";
import { COLLECTIONS, paths } from "./collections";
import { castVoteFor } from "./councils-server";
import { changeDoor } from "./door-server";
import { exilePaths, type ExileDoc } from "./exile-docs";
import { chooseTwistFor } from "./exile-server";
import { castJuryVoteFor, openFinaleFor, openJuryVoteFor, readVotesNowFor, sayToJuryFor } from "./finale-server";
import { idolAtCouncilFor, idolOfferFor, offerWaiting, playIdolFor, pretendPuzzleFor } from "./idols-server";
import type { PushSender } from "./notify-server";
import { runsSeason } from "./roster-server";
import { tickOneSeason } from "./season-tick";
import { digFor, digScenes, sayFromMap } from "./treasure-server";
import { runSplit } from "./split-server";

type Writer = ReturnType<typeof getLineWriter>;
type Answer = { ok: true } | { ok: false; message: string };

const iso = (ms: number) => new Date(ms).toISOString();

// ---------------------------------------------------------------------------
// Making one
// ---------------------------------------------------------------------------

export interface MadeTestSeason {
  ok: boolean;
  message?: string;
  seasonId?: string;
  code?: string;
}

/**
 * What setup may choose about a test season. A phone sent it, so each piece is checked and
 * the rest is ours: nobody pays, the tribes are drawn, and Next keeps the time.
 */
function chosen(raw: Partial<SeasonSetup>): Partial<SeasonSetup> {
  const words = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 200) : "");
  const packs = CHALLENGE_PACKS.filter((p) => p.available && Array.isArray(raw.packIds) && raw.packIds.includes(p.id));
  return {
    name: words(raw.name) || "Test season",
    prize: words(raw.prize),
    sponsor: words(raw.sponsor),
    ...(raw.finalistCount === 2 || raw.finalistCount === 3 ? { finalistCount: raw.finalistCount } : {}),
    ...([0, 1, 2].includes(raw.exileReturns ?? -1) ? { exileReturns: raw.exileReturns } : {}),
    ...(ISLANDS.some((i) => i.available && i.id === raw.islandId) ? { islandId: raw.islandId } : {}),
    ...(HOSTS.some((h) => h.available && h.id === raw.hostId) ? { hostId: raw.hostId } : {}),
    ...(packs.length > 0 ? { packIds: packs.map((p) => p.id) } : {}),
    ...(raw.finaleMode === "in-person" || raw.finaleMode === "remote" ? { finaleMode: raw.finaleMode } : {}),
  };
}

/** Spots with nobody in them. Somebody who gave theirs back is still on the list. */
const emptySpots = (setup: SeasonSetup, players: Player[]) =>
  setup.playerCount - players.filter((p) => p.status !== "withdrawn").length;

/** Give the next computer players a spot each. */
function seatComputers(world: DoorWorld, code: string, howMany: number, nowMs: number): DoorAnswer {
  let answer: DoorAnswer = { ok: true, world, message: "" };
  for (const p of nextComputers(world.players, howMany)) {
    if (!answer.ok) break;
    answer = takeSpot(answer.world, code, { userId: p.id, displayName: p.displayName, photoConsent: true }, nowMs);
  }
  return answer;
}

const asTestAccounts = (answer: DoorAnswer): DoorAnswer =>
  answer.ok
    ? { ...answer, world: { ...answer.world, players: answer.world.players.map((p) => ({ ...p, isTestAccount: true })) } }
    : answer;

/**
 * The computer takes every spot still empty, so a season can start without somebody who
 * never turned up. The plan was made for a full season.
 */
export async function fillEmptySpots(db: Firestore, seasonId: string, nowMs: number): Promise<void> {
  const season = (await db.doc(paths.season(seasonId)).get()).data() as Season | undefined;
  if (!season?.testSeason || !season.inviteCode || !["draft", "inviting"].includes(season.status)) return;
  const code = season.inviteCode;
  const filled = await changeDoor(db, null, seasonId, nowMs, (world) =>
    asTestAccounts(seatComputers(world, code, emptySpots(season.setup, world.players), nowMs)),
  );
  if (!filled.ok) console.error("The computer could not take the empty spots.", filled.message);
}

/**
 * A season with whoever asked for it running it and playing in it, as many computer
 * players as they asked for in their spots, and the rest left for people.
 */
export async function makeTestSeason(
  db: Firestore,
  uid: string,
  who: { name: string; photoConsent: boolean; startDate: string; setup?: Partial<SeasonSetup>; computers?: number },
  nowMs: number,
): Promise<MadeTestSeason> {
  const name = who.name.trim();
  if (name.length < 2) return { ok: false, message: "Put your name in first." };

  const size = testSeasonSize(who.setup?.playerCount, who.computers);
  const setup = defaultSetup({
    ...chosen(who.setup ?? {}),
    playerCount: size.players,
    startDate: who.startDate,
    tribeSplit: "shell-dig",
    // Everybody counts as paid the moment they are in, so there is nothing to tick off.
    paymentMode: "one-payment",
    inviteTime: "until-full",
  });
  const now = new Date(nowMs);
  const seasonRef = db.collection(COLLECTIONS.seasons).doc();
  const season: Season = { ...createSeason(setup, uid, { id: seasonRef.id, now }), status: "inviting", testSeason: true };
  const joinBy = firstCouncilAt(season.plan);
  const invite: Invite = { ...createInvite(season.id, setup, uid, { now }), ...(joinBy ? { joinBy } : {}) };
  season.inviteCode = invite.code;
  const membership: Membership = { seasonId: season.id, seasonName: setup.name, role: "organiser", joinedAt: iso(nowMs) };

  const batch = db.batch();
  batch.create(seasonRef, season);
  batch.create(db.doc(paths.invite(invite.code)), invite);
  batch.set(db.doc(`${COLLECTIONS.users}/${uid}/memberships/${season.id}`), membership);
  await batch.commit();

  const seated = await changeDoor(db, null, season.id, nowMs, (world) => {
    let answer = takeSpot(world, invite.code, { userId: uid, displayName: name, photoConsent: who.photoConsent }, nowMs);
    if (answer.ok) answer = openDoor(answer.world, undefined, nowMs);
    if (answer.ok) answer = seatComputers(answer.world, invite.code, size.computers, nowMs);
    return asTestAccounts(answer);
  });
  if (!seated.ok) return { ok: false, message: seated.message };
  return { ok: true, seasonId: season.id, code: invite.code };
}

// ---------------------------------------------------------------------------
// Stopping them
// ---------------------------------------------------------------------------

/** A season the island's clock, or its door, could still do something with. */
const GOING: Season["status"][] = ["draft", "inviting", "running", "final"];

/**
 * Stop every test season this person runs, for good. The island's clock leaves an
 * abandoned season alone, so nothing more happens in it and no phone hears from it.
 * Real seasons are never touched.
 */
export async function stopTestSeasonsFor(db: Firestore, uid: string, nowMs: number): Promise<number> {
  const mine = await db.collection(COLLECTIONS.seasons).where("organiserId", "==", uid).get();
  const stopped = await Promise.all(
    mine.docs.map((d) =>
      db.runTransaction(async (tx) => {
        const season = (await tx.get(d.ref)).data() as Season | undefined;
        if (!season?.testSeason || season.organiserId !== uid || !GOING.includes(season.status)) return false;
        const inviteRef = season.inviteCode ? db.doc(paths.invite(season.inviteCode)) : null;
        const invite = inviteRef ? await tx.get(inviteRef) : null;
        tx.update(d.ref, { status: "abandoned", updatedAt: iso(nowMs) });
        // The door has a clock of its own.
        if (inviteRef && invite?.exists) tx.update(inviteRef, { nextDue: FieldValue.delete() });
        return true;
      }),
    ),
  );
  return stopped.filter(Boolean).length;
}

// ---------------------------------------------------------------------------
// The season as it stands
// ---------------------------------------------------------------------------

interface World {
  season: Season;
  players: Player[];
  instances: ChallengeInstance[];
  /** Entries for whatever is open, by instance. */
  entries: Map<string, Entry[]>;
  councils: LiveCouncil[];
  finale: Finale | null;
}

async function load(db: Firestore, seasonId: string, nowMs: number): Promise<World | null> {
  const seasonSnap = await db.doc(paths.season(seasonId)).get();
  const season = seasonSnap.data() as Season | undefined;
  if (!season?.testSeason) return null;
  const [players, instances, councils, finale] = await Promise.all([
    db.collection(paths.players(seasonId)).get(),
    db.collection(paths.challenges(seasonId)).get(),
    db.collection(paths.councils(seasonId)).get(),
    db.doc(paths.finale(seasonId)).get(),
  ]);
  const all = instances.docs.map((d) => d.data() as ChallengeInstance);
  const open = all.filter((i) => isOpen(i, iso(nowMs)));
  const entries = new Map(
    await Promise.all(open.map(async (i) => [i.id, await instanceEntries(db, seasonId, i.id)] as const)),
  );
  return {
    season: { ...season, id: seasonId },
    players: players.docs.map((d) => d.data() as Player),
    instances: all,
    entries,
    councils: councils.docs.map((d) => d.data() as LiveCouncil),
    finale: finale.exists ? (finale.data() as Finale) : null,
  };
}

const openInstances = (w: World) => w.instances.filter((i) => w.entries.has(i.id));

/** Who can vote in a council this round. */
function votersIn(live: LiveCouncil): string[] {
  const tied = live.council.status === "revote" ? (live.council.revoteCandidateIds ?? []) : [];
  return live.council.voterIds.filter((id) => !tied.includes(id));
}

async function votedIn(db: Firestore, seasonId: string, live: LiveCouncil): Promise<Set<string>> {
  const snap = await db
    .collection(paths.votes(seasonId, live.council.id))
    .where("round", "==", live.council.revoteRound)
    .get();
  return new Set(snap.docs.map((d) => (d.data() as Ballot).voterId));
}

// ---------------------------------------------------------------------------
// The computer players
// ---------------------------------------------------------------------------

/**
 * Every computer player does whatever is in front of it: open challenges, votes, the
 * bunker, Exile Island's twist, the finale. Safe to run as often as anybody likes. A
 * player who has had a go is refused a second, the same as a person.
 */
export async function playTheComputers(
  db: Firestore,
  sender: PushSender | null,
  writer: Writer,
  seasonId: string,
  nowMs: number,
  /** Next has been pressed, so nobody holds back for a person. */
  hurry = false,
): Promise<number> {
  const world = await load(db, seasonId, nowMs);
  if (!world || !["running", "final"].includes(world.season.status)) return 0;
  let did = 0;
  for (const i of openInstances(world)) did += await playChallenge(db, world, i, nowMs, hurry);

  for (const live of world.councils.filter((c) => votingOpen(c, nowMs))) {
    const voted = await votedIn(db, seasonId, live);
    const waiting = votersIn(live).filter((id) => isComputer(id) && !voted.has(id));
    const jury = live.council.kind === "jury";
    if (!jury && live.council.revoteRound === 0) {
      for (const id of waiting.filter((p) => playsItsIdol(seasonId, live.council.id, p))) {
        if ((await idolAtCouncilFor(db, id, seasonId, live.council.id)).held === 0) continue;
        if ((await playIdolFor(db, id, seasonId, live.council.id, nowMs)).ok) did += 1;
      }
    }
    const votes = waiting.flatMap((id) => {
      const pick = jury ? juryVote(live, id) : councilVote(live, id);
      return pick ? [{ id, pick }] : [];
    });
    did += votes.length;
    // The jury's votes are counted on one document, so they go in one at a time.
    if (jury) for (const v of votes) await castJuryVoteFor(db, v.id, seasonId, v.pick, nowMs);
    else await Promise.all(votes.map((v) => castVoteFor(db, v.id, seasonId, live.council.id, v.pick, nowMs)));
  }

  const offer = await offerNow(db, world, nowMs);
  if (offer && !offer.chance && isComputer(offer.playerId)) {
    await pretendPuzzleFor(db, offer.playerId, seasonId, beatsThePuzzle(seasonId, offer.period, offer.playerId), nowMs);
    did += 1;
  }

  const { finale } = world;
  if (finale && !finale.councilId) {
    for (const [n, id] of finale.finalistIds.entries()) {
      if (!isComputer(id) || finale.words.some((w) => w.playerId === id)) continue;
      await sayToJuryFor(db, id, seasonId, FINAL_WORDS[n % FINAL_WORDS.length], nowMs);
      did += 1;
    }
  }
  did += await sitOnTheBunker(db, sender, writer, world, nowMs);
  did += await chooseTwists(db, world, nowMs);
  return did;
}

/** Who has the secret puzzle this week. Only looked for in the gap where there can be one. */
async function offerNow(db: Firestore, world: World, nowMs: number) {
  if (world.season.status !== "running" || openInstances(world).length > 0) return null;
  return idolOfferFor(db, world.season.id, nowMs, world);
}

/**
 * Buried Treasure: one dig on each map each time round, so a person watching sees it happen,
 * or all of them when Next is pressed. They tell the tribe the way in the tribe's own chat.
 */
async function digForComputers(db: Firestore, i: ChallengeInstance, nowMs: number, hurry: boolean): Promise<number> {
  let did = 0;
  // Never more rounds than there are digs, so nothing can keep it going.
  for (let round = 0; round < DIGS_EACH * everybodyIn(i).length; round++) {
    // A moment apart, so what they say in the chat stays in order.
    const at = nowMs + round;
    const goes = (await digScenes(db, i, at)).flatMap((s) => {
      const go = computerDig({ ...s, players: diggersOn(i, s.side), hurry, seed: `${i.id}:${i.seed ?? ""}:${s.side}` });
      return go ? [{ ...go, map: s.map }] : [];
    });
    const dug = await Promise.all(
      goes.map(async (go) => {
        const answer = await digFor(db, go.who, i.seasonId, i.id, go.square, at);
        if (!answer.ok) return null;
        await sayFromMap(db, null, go.who, i.seasonId, i.id, go.square, computerWords(go.map, answer.dig), at);
        return answer;
      }),
    );
    did += dug.filter((a) => a !== null).length;
    if (!hurry || dug.length === 0 || dug.some((a) => a === null || a.over)) break;
  }
  return did;
}

async function playChallenge(db: Firestore, world: World, i: ChallengeInstance, nowMs: number, hurry: boolean): Promise<number> {
  const challenge = getChallenge(i.challengeId);
  if (!challenge) return 0;
  if (challenge.format === "treasure-dig") return digForComputers(db, i, nowMs, hurry);
  const seasonId = world.season.id;
  const entries = [...(world.entries.get(i.id) ?? [])];
  const waiting = everybodyIn(i).filter((id) => isComputer(id) && stillToDo(i, entries, id, nowMs));

  if (scoredTogether(challenge.format)) {
    // One at a time: what is left for the next player depends on what this one took.
    let did = 0;
    for (const id of waiting) {
      const inside = fenceFor(i, id);
      const theirs = entriesInside(i, entries, id);
      const todo = groupTodo(challenge.format, inside, theirs, id, iso(nowMs));
      const go = groupGo(challenge, inside, theirs, id, todo);
      if (!go) continue;
      const answer = await enterFor(db, id, seasonId, i.id, go, nowMs);
      if (!answer.ok || !answer.entry) {
        console.error(`A computer player's go at ${challenge.name} was refused.`, answer.message);
        continue;
      }
      const at = entries.findIndex((e) => e.playerId === id);
      if (at === -1) entries.push(answer.entry);
      else entries[at] = answer.entry;
      did += 1;
    }
    return did;
  }

  const goes = waiting.flatMap((id) => {
    const go = soloGo(challenge, i, id);
    return go ? [{ id, go }] : [];
  });
  await Promise.all(
    goes.map(async ({ id, go }) => {
      if (challenge.format === "far-photo") return bankFar(db, world, i, id, go.score, nowMs);
      const answer = await enterFor(db, id, seasonId, i.id, go, nowMs);
      if (!answer.ok) console.error(`A computer player's go at ${challenge.name} was refused.`, answer.message);
      if (answer.entry && challenge.format === "photo-brief") {
        const seed = i.seed ?? i.id;
        const image = pretendPhoto({
          seed,
          me: id,
          name: world.players.find((p) => p.id === id)?.displayName ?? "",
          colour: huntColour(seed, i.twistId),
          wrong: wrongColour(i, id),
        });
        await proofDoc(db, seasonId, answer.entry.id).set({ entryId: answer.entry.id, image });
      }
    }),
  );
  return goes.length;
}

/** Faraway Friends takes kilometres from a real photo and nowhere else, so a computer player's go in here, with no photo. */
async function bankFar(db: Firestore, world: World, i: ChallengeInstance, id: string, km: number, nowMs: number) {
  const challenge = getChallenge(i.challengeId);
  if (!challenge) return;
  const tribeId = i.tribeOf?.[id] ?? world.players.find((p) => p.id === id)?.tribeId;
  const { entry } = takeEntry({ instance: i, challenge, playerId: id, tribeId, takenAt: iso(nowMs), score: km });
  if (entry) await entryDoc(db, world.season.id, entry.id).set(entry);
}

/** Back a person's request, so it does not wait on a teammate who isn't there, and sit on the panel. */
async function sitOnTheBunker(
  db: Firestore,
  sender: PushSender | null,
  writer: Writer,
  world: World,
  nowMs: number,
): Promise<number> {
  const seasonId = world.season.id;
  const cases = (await db.collection(`${paths.season(seasonId)}/disputes`).get()).docs.map((d) => d.data() as StoredCase);
  let did = 0;
  for (const c of cases) {
    if (c.status === "awaiting-backer") {
      const backer = world.players.find(
        (p) => isComputer(p.id) && p.status === "in" && (!c.tribeId || p.tribeId === c.tribeId) && !c.entryId.endsWith(p.id),
      );
      if (backer && (await backFor(db, sender, backer.id, seasonId, c.id, nowMs, writer)).ok) did += 1;
    }
    if (c.status === "with-panel") {
      const panel = world.players.filter(
        (p) => isComputer(p.id) && (p.status === "exile" || p.status === "jury") && !c.votes.some((v) => v.voterId === p.id),
      );
      for (const p of panel) {
        // Harder to convince than not: two in three let the entry stand.
        const verdict = (c.id.charCodeAt(0) + Number(p.id.replace(/\D/g, ""))) % 3 === 0 ? "struck" : "stands";
        if ((await voteFor(db, sender, p.id, seasonId, c.id, verdict, nowMs, writer)).ok) did += 1;
      }
    }
  }
  return did;
}

async function chooseTwists(db: Firestore, world: World, nowMs: number): Promise<number> {
  const { season } = world;
  const docs = (await db.collection(exilePaths.all(season.id)).get()).docs.map((d) => d.data() as ExileDoc);
  let did = 0;
  for (const d of docs) {
    if (d.kind !== "week" || !d.win || d.twist || !isComputer(d.win.chooserId)) continue;
    if (world.players.find((p) => p.id === d.win?.chooserId)?.status !== "exile") continue;
    const choices = twistChoices(getIsland(season.setup.islandId), season.plan, d.period, nowMs);
    if (choices.length === 0) continue;
    const { effect } = choices[d.period % choices.length];
    if ((await chooseTwistFor(db, d.win.chooserId, season.id, d.period, effect, nowMs)).ok) did += 1;
  }
  return did;
}

// ---------------------------------------------------------------------------
// Where it is up to, and what Next does
// ---------------------------------------------------------------------------

export interface TestSeasonStatus {
  /** Whether whoever is asking has the Next button. */
  runs: boolean;
  /** What is happening now. */
  now: string;
  /** Where to go for it. */
  href: string;
  /** Whether the person asking still has something to do here. */
  yourTurn: boolean;
  /** A map of theirs that is still open. They stay on it between digs, so the bar keeps out of the way. */
  mapAt?: string;
  /** People, not computer players, who still have something to do. */
  waitingFor: string[];
  /** What pressing Next does. Missing when there is nothing to press for. */
  next?: string;
  /** Names this moment, so two presses close together move it on once. */
  step: string;
}

async function statusOf(db: Firestore, world: World, uid: string, nowMs: number): Promise<TestSeasonStatus> {
  const { season, players, councils, finale } = world;
  const base = `/season/${season.id}`;
  const runs = season.organiserId === uid || players.some((p) => p.id === uid && p.role === "offsider");
  const nameOf = (id: string) => players.find((p) => p.id === id)?.displayName ?? "A player";
  const weekOf = (period: number) => season.plan.periods.find((p) => p.index === period)?.label ?? `Week ${period}`;
  const say = (now: string, href: string, step: string, waiting: string[] = [], next?: string): TestSeasonStatus => {
    const people = waiting.filter((id) => !isComputer(id));
    return {
      runs,
      now,
      href: `${base}${href}`,
      yourTurn: people.includes(uid),
      waitingFor: people.filter((id) => id !== uid).map(nameOf),
      next,
      step,
    };
  };

  if (season.status === "abandoned") return say("This test season has been stopped", "", "stopped");

  if (season.status === "inviting" || season.status === "draft") {
    const at = say("The departure lounge", "/departure-lounge", "start", [], "Start the season");
    const empty = emptySpots(season.setup, players);
    if (empty <= 0) return at;
    // The address stays on screen, because the page that first showed it is easy to leave.
    return {
      ...at,
      now: `${empty === 1 ? "One more player joins" : `${empty} more players join`} at /join/${season.inviteCode}`,
      waitingFor: [empty === 1 ? "one more player" : `${empty} more players`],
      next: "Start, and the computer takes the empty spots",
    };
  }

  if (season.split?.stage === "digging") {
    const digging = stillDigging(season, players).map((p) => p.id);
    return say("Shell Dig: dig up your bandana", "/tribes", "digging", digging, "Show the tribes");
  }

  const jury = councils.find((c) => c.council.kind === "jury") ?? null;
  const ready = finaleReadiness({ season, players, councils });
  if (finale || season.status === "complete") {
    const stage = finaleStage(finale, jury, ready.ready);
    const step = `finale-${stage}-${jury?.council.revoteRound ?? 0}`;
    if (stage === "words" && finale) {
      const quiet = finale.finalistIds.filter((id) => !finale.words.some((w) => w.playerId === id));
      return say("The finalists speak to the jury", "/finale", step, quiet, "Open the jury vote");
    }
    // The last juror's vote closes it, and the reading starts a moment after.
    if (stage === "voting" && jury && !votingOpen(jury, nowMs)) {
      return say("The votes are being read", "/finale", `finale-reading-${jury.council.revoteRound}`);
    }
    if (stage === "voting" && jury) {
      const voted = await votedIn(db, season.id, jury);
      return say("The jury is voting", "/finale", step, votersIn(jury).filter((id) => !voted.has(id)), "Read the votes");
    }
    if (stage === "reading") return say("The votes are being read", "/finale", step);
    return say(`${finale?.winnerId ? nameOf(finale.winnerId) : "Somebody"} has won the season`, "/finale", step);
  }

  const running = councils.find((c) => c.council.status === "open" || c.council.status === "revote");
  if (running) {
    const { council } = running;
    const step = `${council.id}-${council.revoteRound}`;
    if (!votingOpen(running, nowMs)) {
      return say(`${weekOf(council.period)}: the votes are being read`, "/council", `${step}-reading`);
    }
    const voted = await votedIn(db, season.id, running);
    const waiting = votersIn(running).filter((id) => !voted.has(id));
    const now = `${weekOf(council.period)}: ${council.status === "revote" ? "a tie, so they vote again" : "tribal council"}`;
    return say(now, "/council", step, waiting, "Read the votes");
  }

  const coming = await whatIsNextFor(db, season.id, nowMs);
  const next = coming.next.map((t) => t.words).join(", and ");
  // Each thing on the calendar has its own time, and it moves only when Next is pressed.
  const step = coming.next[0]?.at ?? "finale-ready";
  const nextWords = coming.canRun ? next : ready.ready ? "Open the finale" : undefined;

  const open = openInstances(world).filter((i) => i.kind !== "return-duel" || ladderFor(i, uid) !== null || runs);
  if (open.length > 0) {
    const waitingIn = (i: ChallengeInstance) =>
      everybodyIn(i).filter((id) => !isComputer(id) && stillToDo(i, world.entries.get(i.id) ?? [], id, nowMs));
    const mine = open.find((i) => waitingIn(i).includes(uid));
    const waiting = [...new Set(open.flatMap(waitingIn))];
    const names = open.map((i) => {
      const part = groupStage(i, iso(nowMs)) === "two" ? ", part two" : "";
      return `${getChallenge(i.challengeId)?.name ?? "A challenge"}${part}`;
    });
    const map = open.find((i) => i.digsAt && ladderFor(i, uid) !== null);
    const at = say(
      `${weekOf(open[0].periodIndex)}: ${names.join(" and ")} ${names.length > 1 ? "are" : "is"} open`,
      mine ? `/challenges/${mine.id}` : "/challenges",
      step,
      waiting,
      nextWords,
    );
    return map ? { ...at, mapAt: `${base}/challenges/${map.id}` } : at;
  }

  const offer = await offerNow(db, world, nowMs);
  const closed = [...world.instances].sort((a, b) => b.deadlineAt.localeCompare(a.deadlineAt))[0];
  if (offerWaiting(offer, nowMs) && !isComputer(offer.playerId)) {
    const mine = offer.playerId === uid;
    const tribeOf = (id: string) => players.find((p) => p.id === id)?.tribeId;
    const name = (closed && getChallenge(closed.challengeId)?.name) ?? "The challenge";
    // The results come first, and the puzzle's own button is on them. Once it is started, straight to it.
    const at = say(
      `${weekOf(offer.period)}: ${mine ? "you have the secret puzzle" : `${name} has closed`}`,
      mine && offer.chance ? "/idol" : closed ? `/challenges/${closed.id}` : "/challenges",
      step,
      [offer.playerId],
      nextWords,
    );
    // Who has it is their own tribe's business. The other tribe only hears that somebody isn't done.
    return mine || tribeOf(offer.playerId) === tribeOf(uid) ? at : { ...at, waitingFor: ["one more player"] };
  }

  // Nothing is on, so say how the last thing went.
  const settled = councils
    .filter((c) => c.settledAt)
    .sort((a, b) => (b.settledAt ?? "").localeCompare(a.settledAt ?? ""))[0];
  if (settled && (!closed || (settled.settledAt ?? "") > closed.deadlineAt)) {
    const out = (settled.outcome?.outIds ?? []).map(nameOf);
    return say(`${weekOf(settled.council.period)}: ${listed(out)} ${out.length === 1 ? "is" : "are"} out`, "/council", step, [], nextWords);
  }
  if (closed) {
    const name = getChallenge(closed.challengeId)?.name ?? "The challenge";
    const seen = closed.kind !== "return-duel" || ladderFor(closed, uid) !== null;
    return say(`${weekOf(closed.periodIndex)}: ${name} has closed`, seen ? `/challenges/${closed.id}` : "/challenges", step, [], nextWords);
  }
  return say("The tribes are set", "/tribes", step, [], nextWords);
}

function listed(names: string[]): string {
  if (names.length === 0) return "Nobody";
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/**
 * Where the season is up to, for one person. When whoever runs it asks, it also keeps
 * moving: a computer player with something to do does it, and a council that is due to
 * move is moved, so a revote gets its votes. Only then, so two phones asking at once
 * never play the same computer player twice.
 */
export async function testSeasonStatusFor(
  db: Firestore,
  sender: PushSender | null,
  writer: Writer,
  uid: string,
  seasonId: string,
  nowMs: number,
): Promise<TestSeasonStatus | null> {
  let world = await load(db, seasonId, nowMs);
  if (!world) return null;
  if (world.season.organiserId !== uid && !world.players.some((p) => p.id === uid)) return null;
  if (world.season.organiserId !== uid || world.season.status === "abandoned") return statusOf(db, world, uid, nowMs);
  let changed = 0;
  if (world.councils.some((c) => needsAdvance(c, nowMs))) {
    await tickOneSeason(db, sender, seasonId, nowMs, writer);
    changed += 1;
  }
  changed += await playTheComputers(db, sender, writer, seasonId, nowMs);
  if (changed > 0) world = (await load(db, seasonId, nowMs)) ?? world;
  const status = await statusOf(db, world, uid, nowMs);
  // Somebody can still be on the way back from Exile Island after the last council. The
  // finale waits for them, so there is nothing to press until the night is finished.
  const voting = world.councils.some((c) => ["open", "revote"].includes(c.council.status));
  if (status.next || voting || world.finale || world.season.status !== "running") return status;
  await finishTheNight(db, sender, writer, world, nowMs, true);
  world = (await load(db, seasonId, nowMs)) ?? world;
  return statusOf(db, world, uid, nowMs);
}

/**
 * A council night has two quiet minutes after the torch goes out, before the merge or
 * the way back. Nobody is waiting on a season like this one, so they are taken as gone.
 * Without it the next challenge would open for two tribes that should be one.
 */
async function finishTheNight(
  db: Firestore,
  sender: PushSender | null,
  writer: Writer,
  world: World,
  nowMs: number,
  /** Run the clock even when the two minutes have already gone by. */
  always = false,
) {
  const settledBy = iso(nowMs - NIGHT_SETTLE_MS);
  const fresh = world.councils.filter((c) => c.council.kind === "tribal" && c.settledAt && c.settledAt > settledBy);
  if (fresh.length === 0 && !always) return;
  await Promise.all(
    fresh.map((c) =>
      db.doc(`${paths.councils(world.season.id)}/${c.council.id}`).set({ settledAt: settledBy }, { merge: true }),
    ),
  );
  await tickOneSeason(db, sender, world.season.id, nowMs, writer);
}

/** The Next button. `step` is the moment the screen was showing: a second press for the same one does nothing. */
export async function nextInTestSeason(
  db: Firestore,
  sender: PushSender | null,
  writer: Writer,
  uid: string,
  seasonId: string,
  step: string,
  nowMs: number,
): Promise<Answer> {
  if (!(await runsSeason(db, uid, seasonId))) return { ok: false, message: "Only whoever runs the season can do that." };
  const before = await load(db, seasonId, nowMs);
  if (before?.season.status === "abandoned") return { ok: false, message: "This test season has been stopped." };
  const shown = before && (await statusOf(db, before, uid, nowMs)).step === step;
  // Anybody the computer plays goes first, so nothing closes on them.
  await playTheComputers(db, sender, writer, seasonId, nowMs, true);
  const world = await load(db, seasonId, nowMs);
  if (!world) return { ok: false, message: "That is not a test season." };
  const at = await statusOf(db, world, uid, nowMs);
  // The last bag coming up closes Buried Treasure there and then, so that was the next thing.
  if (shown && at.step !== step) return { ok: true };
  if (at.step !== step) return { ok: false, message: "It has already moved on. Here is where it is up to." };
  if (!at.next) return { ok: false, message: "Nothing to move on to just yet." };

  const answer = await move(db, sender, writer, uid, world, nowMs);
  if (answer.ok) await playTheComputers(db, sender, writer, seasonId, nowMs + 1_000);
  return answer;
}

async function move(
  db: Firestore,
  sender: PushSender | null,
  writer: Writer,
  uid: string,
  world: World,
  nowMs: number,
): Promise<Answer> {
  const { season, finale, councils } = world;
  if (season.status === "inviting" || season.status === "draft") {
    await fillEmptySpots(db, season.id, nowMs);
    const started = await runSplit(db, sender, season.id, (w) => keepApart(startSeason(w, iso(nowMs))), nowMs);
    return started.ok ? { ok: true } : { ok: false, message: started.message };
  }
  if (season.split?.stage === "digging") {
    const ended = await runSplit(db, sender, season.id, (w) => endDig(w, iso(nowMs)), nowMs);
    return ended.ok ? { ok: true } : { ok: false, message: ended.message };
  }
  if (finale) {
    return finale.councilId
      ? readVotesNowFor(db, uid, season.id, nowMs)
      : openJuryVoteFor(db, sender, uid, season.id, nowMs);
  }
  await finishTheNight(db, sender, writer, world, nowMs);
  const voting = councils.some((c) => votingOpen(c, nowMs));
  const coming = await whatIsNextFor(db, season.id, nowMs);
  if (!voting && !coming.canRun) return openFinaleFor(db, sender, uid, season.id, nowMs);
  const ran = await runNextThingFor(db, sender, writer, uid, season.id, nowMs);
  return ran.ok ? { ok: true } : ran;
}
