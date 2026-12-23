/**
 * Running a season without the calendar.
 *
 * A trial game runs one thing after the next, with nobody waiting on Wednesday
 * night. Rather than teach every part of the game a second way to move, the
 * calendar is pulled forward: the next thing on it is brought to now, and
 * everything after it moves up by the same amount, so the order and the gaps
 * between things stay as they were. Every part of the game that already runs on
 * the calendar then does what it would have done anyway, a little sooner.
 *
 * Pure. The caller passes the time in.
 */
import type { ChallengeKind, SeasonPlan } from "./types";

export type CalendarEventKind =
  /** A challenge opens. */
  | "opens"
  /** A challenge closes. */
  | "closes"
  /** Tribal council opens. */
  | "council"
  /** Voting at an open council closes and the votes are read. */
  | "vote-closes"
  /** The second part of a challenge in two parts opens: the voting on Best Caption, the guessing on Who Said What. */
  | "part-two"
  /** Another round of digs lands in Buried Treasure. */
  | "more-digs";

export interface CalendarEvent {
  at: string;
  kind: CalendarEventKind;
  periodIndex: number;
  periodLabel: string;
  challengeKind?: ChallengeKind;
  perTribe?: boolean;
  /** The challenge's own name, where the event belongs to one. */
  challengeName?: string;
}

const CHALLENGE_NAMES: Record<ChallengeKind, string> = {
  immunity: "The immunity challenge",
  "quick-fire": "The quick-fire",
  exile: "Exile Island's challenge",
  "return-duel": "The return duel",
};

/** Every timed thing in a plan, earliest first. The finale has no time, so it is not here. */
export function calendarEvents(plan: SeasonPlan): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  for (const p of plan.periods) {
    for (const c of p.challenges) {
      const base = { periodIndex: p.index, periodLabel: p.label, challengeKind: c.kind, perTribe: c.perTribe };
      events.push({ ...base, at: c.opensAt, kind: "opens" });
      events.push({ ...base, at: c.deadlineAt, kind: "closes" });
    }
    if (p.council && p.council.eliminations > 0) {
      events.push({ at: p.council.at, kind: "council", periodIndex: p.index, periodLabel: p.label });
    }
  }
  return events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/**
 * The next things due: everything at the earliest time still to come. Usually one
 * thing; two when a challenge closes the moment another opens.
 */
export function nextOnCalendar(events: CalendarEvent[], nowMs: number): CalendarEvent[] {
  const ahead = events.filter((e) => Date.parse(e.at) > nowMs).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  if (ahead.length === 0) return [];
  const first = Date.parse(ahead[0].at);
  return ahead.filter((e) => Date.parse(e.at) === first);
}

/** And the time after that, so whoever runs it can see what pressing again does. */
export function afterNext(events: CalendarEvent[], nowMs: number): CalendarEvent[] {
  const next = nextOnCalendar(events, nowMs);
  return next.length ? nextOnCalendar(events, Date.parse(next[0].at)) : [];
}

/** How far to pull the calendar so the next thing lands now. Zero if nothing is ahead. */
export function pullFor(events: CalendarEvent[], nowMs: number): number {
  const next = nextOnCalendar(events, nowMs);
  return next.length ? Date.parse(next[0].at) - nowMs : 0;
}

/**
 * A time pulled forward. Only times still to come move, and none moves to before
 * `fromMs`, so nothing that has happened is rewritten and nothing jumps the queue.
 */
export function pullIso(iso: string, fromMs: number, byMs: number): string {
  const at = Date.parse(iso);
  if (!(at > fromMs) || byMs <= 0) return iso;
  return new Date(Math.max(fromMs, at - byMs)).toISOString();
}

/** The plan with everything still to come pulled forward. */
export function pullPlanForward(plan: SeasonPlan, fromMs: number, byMs: number): SeasonPlan {
  const pull = (iso: string) => pullIso(iso, fromMs, byMs);
  return {
    ...plan,
    ...(plan.finaleAt ? { finaleAt: pull(plan.finaleAt) } : {}),
    periods: plan.periods.map((p) => ({
      ...p,
      challenges: p.challenges.map((c) => ({ ...c, opensAt: pull(c.opensAt), deadlineAt: pull(c.deadlineAt) })),
      ...(p.council ? { council: { ...p.council, at: pull(p.council.at) } } : {}),
    })),
  };
}

/** What a calendar event is, in words for the screen. */
export function eventWords(e: CalendarEvent): string {
  if (e.kind === "council") return "Tribal council opens";
  if (e.kind === "vote-closes") return "Council voting closes and the votes are read";
  if (e.kind === "part-two") return `Part two of ${e.challengeName ?? "the challenge"} opens`;
  if (e.kind === "more-digs") return `More digs land in ${e.challengeName ?? "the challenge"}`;
  const name =
    e.challengeKind === "immunity" && e.perTribe
      ? "The tribe challenge"
      : CHALLENGE_NAMES[e.challengeKind ?? "immunity"];
  return `${name} ${e.kind === "opens" ? "opens" : "closes"}`;
}
