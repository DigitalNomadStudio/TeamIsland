/**
 * The season one day at a time, for the calendar an organiser can open while
 * they set it up. Everything here is read off the plan, so it always matches
 * what the season will really do.
 *
 * Decision (22 December 2026): a day with nothing on is a strategy day. Les's
 * call. It is not a gap, it is when the talking gets done. Challenges are never
 * named either: it is Tribe v Tribe until the merge, and a Tribe challenge after.
 *
 * Pure, and in the same wall-clock time the planner works in.
 */
import { mergePeriod } from "./merge";
import type { PlannedChallenge, SeasonPeriod, SeasonPlan } from "./types";

export type CalendarDayKind = "start" | "challenge" | "strategy" | "council" | "finale";

export interface CalendarDay {
  /** 1 is the first day of the season. */
  number: number;
  /** Midday on the day, so no clock change can push it onto the one before. */
  date: Date;
  period: number;
  kind: CalendarDayKind;
  title: string;
  lines: { at?: string; text: string }[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

function midday(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
}

function daysOn(d: Date, days: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, 12);
}

const daysBetween = (a: Date, b: Date) => Math.round((midday(b).getTime() - midday(a).getTime()) / DAY_MS);

/** "8pm", "7:30pm". */
function clock(d: Date): string {
  const h = d.getHours();
  const m = d.getMinutes();
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
}

interface Beat {
  when: Date | null;
  text: string;
}

function challengeBeats(c: PlannedChallenge, day: Date): Beat[] {
  const opens = new Date(c.opensAt);
  const closes = new Date(c.deadlineAt);
  const sinceOpen = daysBetween(opens, day);
  const toClose = daysBetween(day, closes);
  if (sinceOpen < 0 || toClose < 0) return [];

  if (c.kind === "return-duel") {
    return sinceOpen === 0 ? [{ when: opens, text: "Exile Island plays for a way back into the game." }] : [];
  }

  const name = c.kind === "quick-fire" ? "The short challenge" : "The big challenge";
  const after = c.perTribe
    ? c.kind === "quick-fire"
      ? " One player in the losing tribe is safe."
      : " One tribe is going to council."
    : c.awardsImmunity
      ? " Somebody has immunity."
      : "";
  const beats: Beat[] = [];
  if (sinceOpen === 0) beats.push({ when: opens, text: `${name} opens.` });
  if (toClose === 0) beats.push({ when: closes, text: `${name} closes.${after}` });
  if (beats.length === 0) beats.push({ when: null, text: `${name} is still open.` });
  return beats;
}

function councilBeats(plan: SeasonPlan, period: SeasonPeriod): Beat[] {
  const council = period.council;
  if (!council) return [];
  const { eliminations: out, losingTribeOnly } = council;
  const torches = out === 0 ? "No torch goes out" : out === 1 ? "One torch goes out" : `${out} torches go out`;
  const beats: Beat[] = [
    { when: new Date(council.at), text: `${losingTribeOnly ? "The losing tribe votes" : "Everybody votes"}. ${torches}.` },
  ];
  if (period.index === mergePeriod(plan)) beats.push({ when: null, text: "Then the two tribes become one." });
  if (plan.exileReturnPeriods.includes(period.index)) {
    beats.push({ when: null, text: "Then somebody comes back from Exile Island." });
  }
  return beats;
}

/** What people do with a day that has nothing on it. */
function strategyText(period: SeasonPeriod, isFinale: boolean, toCouncil: number): string {
  if (isFinale) return "Nothing on. The finalists win over the jury.";
  if (toCouncil === 1) return "Nothing on. The vote is tomorrow, so do your deals today.";
  if (period.index === 1) return "Nothing on. Get to know each other.";
  return "Nothing on. Work out who you can still trust.";
}

/**
 * Every day from the first to the finale. The finale has no date of its own in
 * the plan, so it goes where the next council night would have been.
 */
export function seasonCalendar(plan: SeasonPlan, startDate: string): CalendarDay[] {
  const [y, m, d] = startDate.split("-").map(Number);
  const first = new Date(y, m - 1, d, 12);
  const step = plan.unit === "week" ? 7 : 1;
  const council1 = new Date(plan.periods[0].council!.at);
  const lastDays = plan.periods.map((p) => daysOn(council1, (p.index - 1) * step));
  const challenges = plan.periods.flatMap((p) => p.challenges);

  return Array.from({ length: daysBetween(first, lastDays[lastDays.length - 1]) + 1 }, (_, i) => {
    const date = daysOn(first, i);
    const at = lastDays.findIndex((last) => daysBetween(date, last) >= 0);
    const period = plan.periods[at];
    const toCouncil = daysBetween(date, lastDays[at]);
    const isFinalePeriod = period.index === plan.finalePeriod;

    const on = challenges.filter((c) => challengeBeats(c, date).length > 0);
    const timed = on.flatMap((c) => challengeBeats(c, date));
    if (i === 0) timed.unshift({ when: null, text: "The season opens and the host says hello." });
    timed.sort((a, b) => (a.when?.getTime() ?? 0) - (b.when?.getTime() ?? 0));
    const beats = toCouncil === 0 ? [...timed, ...councilBeats(plan, period)] : timed;

    const challenge = on.some((c) => c.perTribe) ? "Tribe v Tribe" : "Tribe challenge";
    const [kind, title]: [CalendarDayKind, string] =
      toCouncil === 0 && isFinalePeriod
        ? ["finale", "The finale"]
        : toCouncil === 0
          ? // A nightly season plays and votes on the same day.
            ["council", on.length > 0 ? `${challenge}, then council` : "Tribal council"]
          : i === 0
            ? ["start", "The season starts"]
            : on.length > 0
              ? ["challenge", challenge]
              : ["strategy", "Strategy day"];
    if (kind === "finale") beats.push({ when: null, text: "The jury votes and the winner is named." });
    if (kind === "strategy") beats.push({ when: null, text: strategyText(period, isFinalePeriod, toCouncil) });

    return {
      number: i + 1,
      date,
      period: period.index,
      kind,
      title,
      lines: beats.map(({ when, text }) => (when ? { at: clock(when), text } : { text })),
    };
  });
}
