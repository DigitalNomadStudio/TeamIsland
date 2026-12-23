/**
 * The bunker on the server: asks, backing, the host's first call, the panel's
 * votes and the verdict.
 *
 * Every rule is the challenge engine's (`askBunker`, `backRequest`,
 * `hostCallFor`, `castPanelVote`, `rulePanel`); the host's words are the host
 * module's (`speak`). This file reads the case, the entry and who is out,
 * hands them over with the time, writes back what it gets, and puts the
 * host's line in the host channel so both sides hear it.
 *
 * Panel votes never leave this file. A case goes to a phone as a `BunkerCaseView`,
 * which carries how many have ruled and the viewer's own vote, and nobody
 * else's until the ruling, when only the count goes out.
 */
import type { Firestore, Transaction } from "firebase-admin/firestore";
import type { Player, Season } from "@/modules/game-core";
import {
  BUNKER_GROUNDS,
  applyHostCall,
  askBunker,
  backRequest,
  bunkerAllowance,
  bunkerClosesAt,
  bunkerStage,
  caseRole,
  castPanelVote,
  checkAsk,
  getChallenge,
  groundsFor,
  hostCallFor,
  insideFence,
  isFenced,
  ladderFor,
  panelIsOpen,
  panelMembers,
  panelShouldRule,
  rulePanel,
  settleWithoutPanel,
  strikeEntry,
  verdictSummary,
  withdrawRequest,
  type AutoCheck,
  type BunkerCheck,
  type BunkerGround,
  type BunkerRequest,
  type BunkerVerdict,
  type CaseRole,
  type ChallengeInstance,
  type Entry,
  type HostCall,
} from "@/modules/challenge-engine";
import { getHost, speak, type LineWriter } from "@/modules/host";
import { postHostLine } from "./chats-server";
import { entryDoc, inPlayWithTribes, instanceDoc, proofDoc } from "./challenges-server";
import { paths } from "./collections";
import type { PushSender } from "./notify-server";

/** A stored case: the request, plus what the host said about it. */
export interface StoredCase extends BunkerRequest {
  firstCallLine?: string;
  verdictLine?: string;
}

const disputes = (db: Firestore, seasonId: string) => db.collection(`${paths.season(seasonId)}/disputes`);
const caseDoc = (db: Firestore, seasonId: string, caseId: string) => disputes(db, seasonId).doc(caseId);

const GROUNDS = Object.keys(BUNKER_GROUNDS) as BunkerGround[];
const MAX_GROUNDS_CHARS = 280;

const HOST_CALL_WORDS: Record<HostCall, string> = {
  stands: "The stamp checks out. The entry stands.",
  struck: "The stamp does not check out. The entry does not count.",
  unclear: "The stamp checks out, but it cannot settle this. It goes to the panel.",
};

interface Loaded {
  season: Season;
  players: Player[];
  inPlay: { id: string; tribeId?: string }[];
  panel: string[];
  cases: StoredCase[];
}

async function load(db: Firestore, seasonId: string): Promise<Loaded | null> {
  const [seasonSnap, people, caseSnap] = await Promise.all([
    db.doc(paths.season(seasonId)).get(),
    inPlayWithTribes(db, seasonId),
    disputes(db, seasonId).get(),
  ]);
  if (!seasonSnap.exists) return null;
  const season = { ...(seasonSnap.data() as Season), id: seasonId };
  return {
    season,
    players: people.players,
    inPlay: people.inPlay,
    panel: panelMembers(people.players),
    cases: caseSnap.docs.map((d) => d.data() as StoredCase),
  };
}

/** The team a player raises for: their tribe before the merge, everybody after it. */
function teamCases(cases: StoredCase[], tribeId: string | undefined, merged: boolean): StoredCase[] {
  return merged ? cases.filter((c) => !c.tribeId) : cases.filter((c) => c.tribeId === tribeId);
}

const iso = (ms: number) => new Date(ms).toISOString();

// ---------------------------------------------------------------------------
// Asking, backing, withdrawing
// ---------------------------------------------------------------------------

export async function askFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  entryId: string,
  ground: BunkerGround,
  grounds: string,
  nowMs: number,
): Promise<BunkerCheck & { caseId?: string }> {
  if (!GROUNDS.includes(ground)) return { ok: false, message: "Pick the rule it breaks." };
  const words = grounds.trim().slice(0, MAX_GROUNDS_CHARS);
  const loaded = await load(db, seasonId);
  if (!loaded) return { ok: false, message: "That season is not running." };
  const { season, inPlay, cases } = loaded;
  const me = inPlay.find((p) => p.id === uid);

  const ref = disputes(db, seasonId).doc();
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(entryDoc(db, seasonId, entryId));
    if (!snap.exists) return { ok: false, message: "That entry is not there." };
    const entry = snap.data() as Entry;
    const instance = (await tx.get(instanceDoc(db, seasonId, entry.instanceId))).data() as ChallengeInstance;
    if (ladderFor(instance, entry.playerId) === "exile") {
      return { ok: false, message: "Exile Island keeps its own ladder. The bunker is for the main game." };
    }
    if (!groundsFor(getChallenge(instance.challengeId)?.format).includes(ground)) {
      return { ok: false, message: "That isn't something you can question in this challenge." };
    }
    const { request, check } = askBunker({
      id: ref.id,
      seasonId,
      entry,
      period: instance.periodIndex,
      raisedById: uid,
      ground,
      grounds: words,
      raisedAt: iso(nowMs),
      inPlay,
      merged: season.merged,
      existing: teamCases(cases, me?.tribeId, season.merged),
      closesAt: bunkerClosesAt(season.plan.periods, instance.periodIndex),
      insideTribe: isFenced(instance),
    });
    if (!request) return check;
    tx.set(ref, request);
    return { ...check, caseId: ref.id };
  });
}

export async function withdrawFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  caseId: string,
): Promise<{ ok: boolean; message?: string }> {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(caseDoc(db, seasonId, caseId));
    if (!snap.exists) return { ok: false, message: "That case is not there." };
    const { request, ok } = withdrawRequest(snap.data() as StoredCase, uid);
    if (!ok) return { ok: false, message: "Only whoever asked can take it back, and only before it is backed." };
    tx.set(snap.ref, request);
    return { ok: true };
  });
}

/**
 * A second player backs it. In the same step the host checks the stamp and
 * makes the first call, so a case never sits backed and unlooked-at. Anything
 * the stamp cannot settle goes to the panel, or stands if there is no panel yet.
 */
export async function backFor(
  db: Firestore,
  sender: PushSender | null,
  uid: string,
  seasonId: string,
  caseId: string,
  nowMs: number,
  writer: LineWriter | null,
): Promise<BunkerCheck> {
  const loaded = await load(db, seasonId);
  if (!loaded) return { ok: false, message: "That season is not running." };
  const { season, inPlay, players, cases } = loaded;
  const at = iso(nowMs);

  const outcome = await db.runTransaction(async (tx) => {
    const snap = await tx.get(caseDoc(db, seasonId, caseId));
    if (!snap.exists) return { check: { ok: false, message: "That case is not there." } as BunkerCheck };
    const asked = snap.data() as StoredCase;
    const entrySnap = await tx.get(entryDoc(db, seasonId, asked.entryId));
    const entry = entrySnap.data() as Entry;
    const instance = (await tx.get(instanceDoc(db, seasonId, entry.instanceId))).data() as ChallengeInstance;

    const { request, check } = backRequest(asked, {
      backerId: uid,
      entry,
      inPlay,
      merged: season.merged,
      existing: teamCases(cases, asked.tribeId, season.merged),
      backedAt: at,
      closesAt: bunkerClosesAt(season.plan.periods, instance.periodIndex),
      insideTribe: isFenced(instance),
    });
    if (!request) return { check };

    const call = hostCallFor(request, entry, instance, {
      gpsExpected: getChallenge(instance.challengeId)?.needsLocation,
    });
    let next: StoredCase = applyHostCall(request, call, at);
    if (next.status === "with-panel" && !panelIsOpen(players)) next = settleWithoutPanel(next, at);
    tx.set(snap.ref, next);
    if (next.status === "settled" && next.verdict === "struck") tx.set(entrySnap.ref, strikeEntry(entry));
    return { check, settled: next, instance, entry };
  });

  if (!outcome.settled) return outcome.check;
  await announce(db, sender, season, outcome.settled, "bunker-first-call", nowMs, writer, {
    challenge: getChallenge(outcome.instance.challengeId)?.name ?? "the challenge",
    twist: outcome.instance.twist ?? "none",
    stamp: `${outcome.entry.stamp.date} at ${outcome.entry.stamp.time}`,
    rule: BUNKER_GROUNDS[outcome.settled.ground ?? "stamp"].rule,
    firstCall: HOST_CALL_WORDS[outcome.settled.hostCall ?? "unclear"],
  });
  if (outcome.settled.status === "settled") {
    await announce(db, sender, season, outcome.settled, "bunker-verdict", nowMs, writer, {});
  }
  return outcome.check;
}

// ---------------------------------------------------------------------------
// The panel
// ---------------------------------------------------------------------------

export async function voteFor(
  db: Firestore,
  sender: PushSender | null,
  uid: string,
  seasonId: string,
  caseId: string,
  verdict: BunkerVerdict,
  nowMs: number,
  writer: LineWriter | null,
): Promise<{ ok: boolean; message?: string }> {
  if (verdict !== "stands" && verdict !== "struck") return { ok: false, message: "That is not one of the choices." };
  const loaded = await load(db, seasonId);
  if (!loaded) return { ok: false, message: "That season is not running." };
  const { season, panel } = loaded;

  const outcome = await db.runTransaction(async (tx) => {
    const snap = await tx.get(caseDoc(db, seasonId, caseId));
    if (!snap.exists) return { ok: false, message: "That case is not there." };
    const voted = castPanelVote(snap.data() as StoredCase, uid, verdict, iso(nowMs), panel);
    if (!voted.ok) return { ok: false, message: "Only the panel rules, and only while the case is with it." };
    const closesAt = bunkerClosesAt(season.plan.periods, voted.request.period);
    if (!panelShouldRule(voted.request, panel, nowMs, closesAt)) {
      tx.set(snap.ref, voted.request);
      return { ok: true };
    }
    const ruled = await ruleInside(db, tx, seasonId, voted.request, nowMs);
    tx.set(snap.ref, ruled);
    return { ok: true, ruled };
  });

  if ("ruled" in outcome && outcome.ruled) {
    await announce(db, sender, season, outcome.ruled, "bunker-verdict", nowMs, writer, {});
  }
  return { ok: outcome.ok, message: outcome.message };
}

/** Rule a case inside a transaction, striking the entry when the panel says so. */
async function ruleInside(
  db: Firestore,
  tx: Transaction,
  seasonId: string,
  request: StoredCase,
  nowMs: number,
): Promise<StoredCase> {
  const ruled: StoredCase = rulePanel(request, iso(nowMs));
  if (ruled.verdict === "struck") {
    const entrySnap = await tx.get(entryDoc(db, seasonId, request.entryId));
    if (entrySnap.exists) tx.set(entrySnap.ref, strikeEntry(entrySnap.data() as Entry));
  }
  return ruled;
}

/** On the clock: rule every case whose panel day is up, or whose council has come. */
export async function settleDueCases(
  db: Firestore,
  sender: PushSender | null,
  seasonId: string,
  nowMs: number,
  writer: LineWriter | null,
): Promise<string[]> {
  const loaded = await load(db, seasonId);
  if (!loaded) return [];
  const { season, panel } = loaded;
  const ruled: string[] = [];
  for (const c of loaded.cases.filter((x) => x.status === "with-panel")) {
    const closesAt = bunkerClosesAt(season.plan.periods, c.period);
    if (!panelShouldRule(c, panel, nowMs, closesAt)) continue;
    const done = await db.runTransaction(async (tx) => {
      const snap = await tx.get(caseDoc(db, seasonId, c.id));
      const fresh = snap.data() as StoredCase;
      if (!panelShouldRule(fresh, panel, nowMs, closesAt)) return null;
      const out = await ruleInside(db, tx, seasonId, fresh, nowMs);
      tx.set(snap.ref, out);
      return out;
    });
    if (!done) continue;
    await announce(db, sender, season, done, "bunker-verdict", nowMs, writer, {});
    ruled.push(c.id);
  }
  return ruled;
}

/**
 * The host says it, in the host channel, and the line is kept on the case so
 * the screen shows the same words. The host presents; the verdict is already
 * decided by the time this runs.
 */
async function announce(
  db: Firestore,
  sender: PushSender | null,
  season: Season,
  request: StoredCase,
  duty: "bunker-first-call" | "bunker-verdict",
  nowMs: number,
  writer: LineWriter | null,
  facts: Record<string, string>,
): Promise<void> {
  const host = getHost(season.setup?.hostId ?? "");
  const said = await speak({ host, duty, key: `${request.id}/${duty}`, facts, writer });
  const summary = duty === "bunker-verdict" ? verdictSummary(request) : HOST_CALL_WORDS[request.hostCall ?? "unclear"];
  const body = `${said.line} ${summary}`;
  await caseDoc(db, season.id, request.id).set(
    duty === "bunker-verdict" ? { verdictLine: said.line } : { firstCallLine: said.line },
    { merge: true },
  );
  // About a challenge played inside one tribe, only that tribe hears it.
  const entry = (await entryDoc(db, season.id, request.entryId).get()).data() as Entry | undefined;
  const instance = entry && ((await instanceDoc(db, season.id, entry.instanceId).get()).data() as ChallengeInstance);
  const tribeId = instance && isFenced(instance) ? instance.tribeOf?.[entry.playerId] : undefined;
  await postHostLine(db, sender, season, { body, subject: "The bunker", tribeId, buzz: duty === "bunker-verdict" }, nowMs);
}

// ---------------------------------------------------------------------------
// What a phone sees
// ---------------------------------------------------------------------------

export interface BunkerCaseView {
  id: string;
  status: BunkerRequest["status"];
  stage: string;
  role: CaseRole;
  ruleLabel: string;
  rule: string;
  grounds: string;
  /** Who is raising it, as a team. A name only for the raising side, who need to know who asked. */
  raisedBy: string;
  askedByName?: string;
  entry: {
    playerName: string;
    challengeName: string;
    week: string;
    score: number | null;
    scoring: string;
    /** What kind of challenge it was, so a score is said the right way. */
    format?: string;
    status: Entry["status"];
    stampDate: string;
    stampTime: string;
    twist?: string;
    checks: AutoCheck[];
    photo?: string;
    /** Faraway Friends: the town the photo came from. */
    town?: string;
  };
  hostCall?: string;
  firstCallLine?: string;
  verdict?: BunkerVerdict;
  verdictLine?: string;
  /** How many have ruled, never which way, until it is settled. */
  votesIn: number;
  panelSize: number;
  myVote?: BunkerVerdict;
  canBack: boolean;
  canWithdraw: boolean;
  canVote: boolean;
  raisedAt: string;
}

export interface BunkerBoard {
  ok: boolean;
  message?: string;
  cases: BunkerCaseView[];
  /** What the viewer's team has left, or undefined for somebody out of the season. */
  allowance?: { total: number; spent: number; left: number };
  panelOpen: boolean;
  panelSize: number;
  onPanel: boolean;
}

export async function bunkerBoardFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  nowMs: number,
): Promise<BunkerBoard> {
  const loaded = await load(db, seasonId);
  if (!loaded) return { ok: false, message: "That season is not running.", cases: [], panelOpen: false, panelSize: 0, onPanel: false };
  const { season, players, inPlay, panel, cases } = loaded;
  const me = inPlay.find((p) => p.id === uid);
  const nameOf = (id: string) => players.find((p) => p.id === id)?.displayName ?? "A player";
  const tribeNames = new Map(
    (await db.collection(paths.tribes(seasonId)).get()).docs.map((d) => {
      const t = d.data() as { id: string; name: string };
      return [t.id, t.name] as const;
    }),
  );

  const shown = cases
    .filter((c) => c.status !== "closed")
    .sort((a, b) => b.raisedAt.localeCompare(a.raisedAt));

  const views: BunkerCaseView[] = [];
  for (const c of shown) {
    const [entrySnap, proofSnap] = await Promise.all([
      entryDoc(db, seasonId, c.entryId).get(),
      proofDoc(db, seasonId, c.entryId).get(),
    ]);
    if (!entrySnap.exists) continue;
    const entry = entrySnap.data() as Entry;
    const instanceSnap = await instanceDoc(db, seasonId, entry.instanceId).get();
    const instance = instanceSnap.data() as ChallengeInstance | undefined;
    const challenge = instance ? getChallenge(instance.challengeId) : undefined;
    // The panel sees everything. Somebody still playing sees nothing over the fence.
    const inside = instance !== undefined && isFenced(instance);
    if (inside && !panel.includes(uid) && !insideFence(instance, uid).includes(entry.playerId)) continue;
    const period = season.plan.periods.find((p) => p.index === c.period);
    const role = me
      ? caseRole(c, entry, me, panel)
      : panel.includes(uid)
        ? "panel"
        : "onlooker";
    const closesAt = bunkerClosesAt(season.plan.periods, c.period);
    const backCheck =
      c.status === "awaiting-backer" && me && me.id !== c.raisedById
        ? backRequest(c, {
            backerId: uid,
            entry,
            inPlay,
            merged: season.merged,
            existing: teamCases(cases, c.tribeId, season.merged),
            backedAt: iso(nowMs),
            closesAt,
            insideTribe: inside,
          }).check
        : undefined;
    const ground = BUNKER_GROUNDS[c.ground ?? "stamp"];

    views.push({
      id: c.id,
      status: c.status,
      stage: bunkerStage(c, panel.length),
      role,
      ruleLabel: ground.label,
      rule: ground.rule,
      grounds: c.grounds,
      raisedBy: inside ? `Somebody in ${tribeNames.get(c.tribeId ?? "") ?? "their own tribe"}` : c.tribeId ? (tribeNames.get(c.tribeId) ?? "The other tribe") : "Two players",
      askedByName: role !== "raising" ? undefined : c.raisedById === uid ? "you" : nameOf(c.raisedById),
      entry: {
        playerName: nameOf(entry.playerId),
        challengeName: challenge?.name ?? "A challenge",
        week: period?.label ?? "",
        score: entry.score,
        scoring: challenge?.scoring ?? "highest",
        status: entry.status,
        stampDate: entry.stamp.date,
        stampTime: entry.stamp.time,
        twist: entry.stamp.twist ?? instance?.twist,
        checks: (entry.autoChecks ?? []).filter((x) => x.verdict !== "not-applicable"),
        format: challenge?.format,
        town: proofSnap.get("town") as string | undefined,
        // One still waiting on whoever runs the season is for nobody else's eyes.
        photo: proofSnap.get("held") ? undefined : (proofSnap.get("image") as string | undefined),
      },
      hostCall: c.hostCall ? HOST_CALL_WORDS[c.hostCall] : undefined,
      firstCallLine: c.firstCallLine,
      verdict: c.status === "settled" ? c.verdict : undefined,
      verdictLine: c.verdictLine,
      votesIn: c.votes.length,
      panelSize: panel.length,
      myVote: c.votes.find((v) => v.voterId === uid)?.verdict,
      canBack: backCheck?.ok === true,
      canWithdraw: c.status === "awaiting-backer" && c.raisedById === uid,
      canVote: c.status === "with-panel" && panel.includes(uid),
      raisedAt: c.raisedAt,
    });
  }

  return {
    ok: true,
    cases: views,
    allowance: me ? bunkerAllowance(teamCases(cases, me.tribeId, season.merged)) : undefined,
    panelOpen: panelIsOpen(players),
    panelSize: panel.length,
    onPanel: panel.includes(uid),
  };
}

/**
 * For the results screen: whether this player can ask about each entry, and
 * why not in plain words when they cannot.
 */
export async function askChecksFor(
  db: Firestore,
  uid: string,
  seasonId: string,
  entries: Entry[],
  instance: ChallengeInstance,
  nowMs: number,
): Promise<{ checks: Record<string, BunkerCheck>; allowance?: { total: number; spent: number; left: number } }> {
  const loaded = await load(db, seasonId);
  if (!loaded) return { checks: {} };
  const { season, inPlay, cases } = loaded;
  const me = inPlay.find((p) => p.id === uid);
  if (!me) return { checks: {} };
  const existing = teamCases(cases, me.tribeId, season.merged);
  const checks: Record<string, BunkerCheck> = {};
  // Nothing to argue about where the app kept the score.
  if (groundsFor(getChallenge(instance.challengeId)?.format).length === 0) return { checks };
  for (const entry of entries) {
    checks[entry.id] = checkAsk({
      id: "preview",
      seasonId,
      entry,
      period: instance.periodIndex,
      raisedById: uid,
      ground: "stamp",
      grounds: "",
      raisedAt: iso(nowMs),
      inPlay,
      merged: season.merged,
      existing,
      closesAt: bunkerClosesAt(season.plan.periods, instance.periodIndex),
      insideTribe: isFenced(instance),
    });
  }
  return { checks, allowance: bunkerAllowance(existing) };
}
