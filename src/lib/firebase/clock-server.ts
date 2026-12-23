/**
 * "Run the next thing": a season moved on by whoever runs it, not by the calendar.
 *
 * The calendar is pulled forward so the next thing on it is now, and everything
 * still to come moves up by the same amount (see game-core's clock). Then the
 * island's clock runs once for this season, so the thing happens straight away.
 * Nothing that has happened is touched.
 *
 * What moves, besides the plan, is every copy of a time still to come that the
 * plan was copied into: a challenge already open, a council still voting, an
 * Exile twist waiting to land, and a Faraway Friends link. Everything else works
 * its times out from the plan when it needs them.
 *
 * Server only. Takes the database as an argument so the emulator test can drive it.
 */
import type { Firestore } from "firebase-admin/firestore";
import {
  afterNext,
  calendarEvents,
  eventWords,
  nextOnCalendar,
  pullFor,
  pullIso,
  pullPlanForward,
  type CalendarEvent,
  type Player,
  type Season,
} from "@/modules/game-core";
import { getChallenge, type ChallengeInstance } from "@/modules/challenge-engine";
import type { LiveCouncil } from "@/modules/voting";
import { dealtPlan, openedPlan } from "./challenges-server";
import { paths } from "./collections";
import { exilePaths, type ExileDoc } from "./exile-docs";
import { runsSeason } from "./roster-server";
import { tickOneSeason } from "./season-tick";
import type { PushSender } from "./notify-server";
import type { getLineWriter } from "@/lib/host/writer-server";

type Writer = ReturnType<typeof getLineWriter>;

export interface NextThing {
  at: string;
  label: string;
  words: string;
}

export interface WhatIsNext {
  /** Whether the season can be moved on at all, and why not. */
  canRun: boolean;
  reason?: string;
  next: NextThing[];
  after: NextThing[];
}

const said = (e: CalendarEvent): NextThing => ({ at: e.at, label: e.periodLabel, words: eventWords(e) });

/** A council still taking votes, as a calendar event of its own. */
function votingEvents(councils: LiveCouncil[], season: Season): CalendarEvent[] {
  return councils
    .filter((c) => c.council.kind === "tribal" && (c.council.status === "open" || c.council.status === "revote") && !c.reveal)
    .map((c) => ({
      at: c.closesAt,
      kind: "vote-closes" as const,
      periodIndex: c.council.period,
      periodLabel: season.plan.periods.find((p) => p.index === c.council.period)?.label ?? `Week ${c.council.period}`,
    }));
}

/** The middle of a challenge in two parts, as a calendar event of its own. */
function partTwoEvents(instances: ChallengeInstance[], season: Season): CalendarEvent[] {
  return instances.flatMap((i) =>
    i.partTwoAt
      ? [
          {
            at: i.partTwoAt,
            kind: "part-two" as const,
            periodIndex: i.periodIndex,
            periodLabel: season.plan.periods.find((p) => p.index === i.periodIndex)?.label ?? `Week ${i.periodIndex}`,
            challengeName: getChallenge(i.challengeId)?.name,
          },
        ]
      : [],
  );
}

/** Every round of digs still to land in Buried Treasure, each a calendar event of its own. */
function digEvents(instances: ChallengeInstance[], season: Season): CalendarEvent[] {
  return instances.flatMap((i) =>
    (i.digsAt ?? [])
      // A tribe that has found the lot closes it early, and nothing lands after that.
      .filter((at) => at > i.opensAt && at < i.deadlineAt)
      .map((at) => ({
        at,
        kind: "more-digs" as const,
        periodIndex: i.periodIndex,
        periodLabel: season.plan.periods.find((p) => p.index === i.periodIndex)?.label ?? `Week ${i.periodIndex}`,
        challengeName: getChallenge(i.challengeId)?.name,
      })),
  );
}

/** The season's calendar as it stands: deadlines as dealt and as opened, any council voting, any part two and any digs. */
export function eventsOf(season: Season, players: Player[], instances: ChallengeInstance[], councils: LiveCouncil[]) {
  const plan = openedPlan(dealtPlan(season, season.id, players), instances);
  return [...calendarEvents(plan), ...votingEvents(councils, season), ...partTwoEvents(instances, season), ...digEvents(instances, season)].sort(
    (a, b) => Date.parse(a.at) - Date.parse(b.at),
  );
}

function refusal(season: Season | undefined): string | null {
  if (!season) return "That season is not there.";
  if (season.status === "final" || season.status === "complete") return "The finale is on. It has buttons of its own.";
  if (season.status !== "running") return "The season has not started yet.";
  return null;
}

export async function whatIsNextFor(db: Firestore, seasonId: string, nowMs: number): Promise<WhatIsNext> {
  const [seasonSnap, playersSnap, instancesSnap, councilsSnap] = await Promise.all([
    db.doc(paths.season(seasonId)).get(),
    db.collection(paths.players(seasonId)).get(),
    db.collection(paths.challenges(seasonId)).get(),
    db.collection(paths.councils(seasonId)).get(),
  ]);
  const season = seasonSnap.data() as Season | undefined;
  const no = refusal(season);
  if (no || !season) return { canRun: false, reason: no ?? undefined, next: [], after: [] };
  const events = eventsOf(
    season,
    playersSnap.docs.map((d) => d.data() as Player),
    instancesSnap.docs.map((d) => d.data() as ChallengeInstance),
    councilsSnap.docs.map((d) => d.data() as LiveCouncil),
  );
  const next = nextOnCalendar(events, nowMs).map(said);
  if (next.length === 0) {
    return { canRun: false, reason: "Nothing left on the calendar. The finale is next.", next: [], after: [] };
  }
  return { canRun: true, next, after: afterNext(events, nowMs).map(said) };
}

export type RunAnswer = { ok: true; did: NextThing[] } | { ok: false; message: string };

/**
 * Bring the next thing to now, and run the clock. `expectAt` is the time of the next
 * thing as the screen showed it: if somebody else has already moved the season on,
 * nothing happens twice.
 */
export async function runNextThingFor(
  db: Firestore,
  sender: PushSender | null,
  writer: Writer,
  uid: string,
  seasonId: string,
  nowMs: number,
  expectAt?: string,
): Promise<RunAnswer> {
  if (!(await runsSeason(db, uid, seasonId))) return { ok: false, message: "Only whoever runs the season can do that." };

  const answer = await db.runTransaction(async (tx): Promise<RunAnswer> => {
    const seasonRef = db.doc(paths.season(seasonId));
    const [seasonSnap, playersSnap, instancesSnap, councilsSnap, exileSnap, linksSnap] = await Promise.all([
      tx.get(seasonRef),
      tx.get(db.collection(paths.players(seasonId))),
      tx.get(db.collection(paths.challenges(seasonId))),
      tx.get(db.collection(paths.councils(seasonId))),
      tx.get(db.collection(exilePaths.all(seasonId))),
      tx.get(db.collection("cameraLinks").where("seasonId", "==", seasonId)),
    ]);
    const season = seasonSnap.data() as Season | undefined;
    const no = refusal(season);
    if (no || !season) return { ok: false, message: no ?? "That season is not there." };

    const instances = instancesSnap.docs.map((d) => d.data() as ChallengeInstance);
    const councils = councilsSnap.docs.map((d) => d.data() as LiveCouncil);
    const events = eventsOf(season, playersSnap.docs.map((d) => d.data() as Player), instances, councils);
    const next = nextOnCalendar(events, nowMs);
    if (next.length === 0) return { ok: false, message: "Nothing left on the calendar. The finale is next." };
    if (expectAt && next[0].at !== expectAt) {
      return { ok: false, message: "Somebody has already moved the season on. Here is what is next now." };
    }

    const by = pullFor(events, nowMs);
    const pull = (iso: string) => pullIso(iso, nowMs, by);

    tx.set(
      seasonRef,
      { plan: pullPlanForward(season.plan, nowMs, by), updatedAt: new Date(nowMs).toISOString() },
      { merge: true },
    );
    for (const doc of instancesSnap.docs) {
      const i = doc.data() as ChallengeInstance;
      const moved = {
        opensAt: pull(i.opensAt),
        deadlineAt: pull(i.deadlineAt),
        ...(i.partTwoAt ? { partTwoAt: pull(i.partTwoAt) } : {}),
        ...(i.digsAt ? { digsAt: i.digsAt.map(pull) } : {}),
      };
      if (moved.opensAt !== i.opensAt || moved.deadlineAt !== i.deadlineAt || moved.partTwoAt !== i.partTwoAt || String(moved.digsAt) !== String(i.digsAt)) {
        tx.set(doc.ref, moved, { merge: true });
      }
    }
    for (const doc of councilsSnap.docs) {
      const c = doc.data() as LiveCouncil;
      const voting = c.council.kind === "tribal" && (c.council.status === "open" || c.council.status === "revote") && !c.reveal;
      if (voting && pull(c.closesAt) !== c.closesAt) tx.set(doc.ref, { closesAt: pull(c.closesAt) }, { merge: true });
    }
    for (const doc of exileSnap.docs) {
      const d = doc.data() as ExileDoc;
      if (d.kind !== "week" || !d.twist || d.saidAt) continue;
      const twist = { ...d.twist, hitsAt: pull(d.twist.hitsAt), chooseBy: pull(d.twist.chooseBy) };
      if (twist.hitsAt !== d.twist.hitsAt || twist.chooseBy !== d.twist.chooseBy) tx.set(doc.ref, { twist }, { merge: true });
    }
    for (const doc of linksSnap.docs) {
      const expiresAt = doc.get("expiresAt") as string | undefined;
      if (expiresAt && pull(expiresAt) !== expiresAt) tx.set(doc.ref, { expiresAt: pull(expiresAt) }, { merge: true });
    }
    return { ok: true, did: next.map(said) };
  });

  // A moment after now, so whatever was brought to now counts as due everywhere.
  if (answer.ok) await tickOneSeason(db, sender, seasonId, nowMs + 1_000, writer);
  return answer;
}
