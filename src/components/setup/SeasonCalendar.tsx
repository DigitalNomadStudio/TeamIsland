"use client";

/**
 * The whole season on a calendar, opened from the setup screen. It is drawn from
 * the same plan as the breakdown beside it, so whatever length, players or
 * council night the organiser picks is what they see.
 *
 * A row of a weekly season ends on council night, whichever night that is, so
 * each row is one week of the game and not one week of the wall calendar.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  FALLBACK_START_DATE,
  seasonCalendar,
  type CalendarDay,
  type CalendarDayKind,
  type SeasonPlan,
} from "@/modules/game-core";

const LOOK: Record<CalendarDayKind, string> = {
  start: "bg-gold text-ink",
  challenge: "bg-[#0f6f88] text-white",
  strategy: "bg-sand text-ink",
  council: "bg-fire text-ink",
  finale: "bg-gold text-ink",
};

const SHORT: Record<CalendarDayKind, string> = {
  start: "Start",
  challenge: "",
  strategy: "Strategy",
  council: "Council",
  finale: "Finale",
};

const weekday = (d: Date) => d.toLocaleDateString("en-AU", { weekday: "short" });
const shortDate = (d: Date) => d.toLocaleDateString("en-AU", { day: "numeric", month: "short" });
const fullDate = (d: Date) => d.toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" });

/** One small picture for each kind of day, so a phone can do without the words. */
function Mark({ kind }: { kind: CalendarDayKind }) {
  const line = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
      {kind === "council" && (
        <>
          <path d="M12 2c4 4 5 6 5 8a5 5 0 0 1-10 0c0-2 1-4 5-8Z" fill="currentColor" />
          <path d="M12 16v6" {...line} strokeWidth={3} />
        </>
      )}
      {kind === "challenge" && <path d="M7 21V4l-5 3 5 3M17 21V4l5 3-5 3" {...line} />}
      {kind === "strategy" && <path d="M3 5h18v11H11l-5 4v-4H3Z" {...line} />}
      {kind === "start" && <path d="M12 21V9M12 9c-2-4-6-4-9-1M12 9c2-4 6-4 9-1M12 9c-3-1-6 1-7 5M12 9c3-1 6 1 7 5" {...line} />}
      {kind === "finale" && <path d="M3 8l4 4 5-8 5 8 4-4-2 11H5Z" fill="currentColor" />}
    </svg>
  );
}

/** The island at dusk across the top, with a torch for each side. */
function Dusk() {
  return (
    <svg viewBox="0 0 800 220" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="cal-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b1630" />
          <stop offset=".55" stopColor="#b8461c" />
          <stop offset="1" stopColor="#ffb347" />
        </linearGradient>
        <g id="cal-palm" fill="#17110c">
          <path d="M0 0C5-30 12-60 24-88L30-86C20-58 13-30 10 0Z" />
          <path d="M27-88C5-100-20-92-34-76C-12-88 8-86 27-88ZM27-88C48-102 74-94 88-78C66-90 46-88 27-88ZM27-88C18-108-4-120-20-118C0-108 14-98 27-88ZM27-88C38-108 60-116 76-112C56-104 42-98 27-88Z" />
        </g>
      </defs>
      <rect width="800" height="220" fill="url(#cal-sky)" />
      <circle cx="560" cy="150" r="42" fill="#ffd36b" />
      <rect y="156" width="800" height="64" fill="#7a3a22" />
      <path d="M440 160C500 116 560 112 610 134C650 118 710 124 750 160Z" fill="#241a14" />
      <use href="#cal-palm" transform="translate(600 138) scale(.6)" />
      <use href="#cal-palm" transform="translate(690 142) scale(-.5 .5)" />
      <path d="M0 220V186C160 168 300 176 420 196C560 214 700 206 800 190V220Z" fill="#120f0b" />
    </svg>
  );
}

interface Row {
  key: number;
  title: string;
  left: string;
  days: CalendarDay[];
}

/** Seven to a row: a week of the game, or seven nights of a nightly one. */
function rowsOf(plan: SeasonPlan, days: CalendarDay[]): Row[] {
  if (plan.unit === "week") {
    return plan.periods.map((p) => ({
      key: p.index,
      title: p.index === plan.finalePeriod ? "Finale weekend" : p.label,
      left: `${p.playersRemaining} left`,
      days: days.filter((d) => d.period === p.index),
    }));
  }
  return Array.from({ length: Math.ceil(days.length / 7) }, (_, i) => {
    const row = days.slice(i * 7, i * 7 + 7);
    const last = row[row.length - 1];
    return {
      key: i,
      title: row.length > 1 ? `Nights ${row[0].number} to ${last.number}` : `Night ${last.number}`,
      left: `${plan.periods[last.period - 1].playersRemaining} left`,
      days: row,
    };
  });
}

export function SeasonCalendar({
  plan,
  startDate,
  name,
  sponsor,
  onClose,
}: {
  plan: SeasonPlan;
  /** "YYYY-MM-DD", or empty until the organiser picks one. */
  startDate: string;
  name: string;
  sponsor: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState(1);
  const days = useMemo(() => seasonCalendar(plan, startDate || FALLBACK_START_DATE), [plan, startDate]);
  const rows = useMemo(() => rowsOf(plan, days), [plan, days]);
  const weekly = plan.unit === "week";
  const dated = Boolean(startDate);

  useEffect(() => {
    const box = dialog.current;
    box?.showModal();
    return () => box?.close();
  }, []);

  const tally = (["challenge", "strategy", "council"] as const).map((kind) => ({
    kind,
    many: days.filter((d) => d.kind === kind).length,
  }));
  // A nightly season has a challenge every day, but every day is a council night too.
  const shown = tally.filter((t) => t.many > 0);
  const words = { challenge: ["challenge day", "challenge days"], strategy: ["strategy day", "strategy days"], council: ["council night", "council nights"] };
  const firstRow = weekly ? rows[0].days : [];
  // The seven days up to a council night. The first row and the last can both be short.
  const council = days.findLastIndex((d) => d.kind === "council");
  const heads = weekly
    ? Array.from({ length: 7 }, (_, i) => {
        const { date } = days[council];
        return new Date(date.getFullYear(), date.getMonth(), date.getDate() - 6 + i, 12);
      })
    : rows[0].days.map((d) => d.date);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="season-calendar"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="season-calendar m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-night p-0 text-txt sm:m-auto sm:h-auto sm:max-h-[92dvh] sm:max-w-4xl sm:rounded-2xl sm:border sm:border-edge"
    >
      {/* Stays put while a long season scrolls under it. */}
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-edge bg-night py-1.5 pr-2 pl-4 sm:pr-5 sm:pl-7">
        <span className="font-display text-xl text-sand">TeamIsland</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the calendar"
          className="press flex h-11 w-11 items-center justify-center rounded-full text-sand hover:text-gold"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <header className="relative flex min-h-40 flex-col justify-end overflow-hidden px-4 pt-14 pb-4 sm:min-h-48 sm:px-7">
        <Dusk />
        <div className="absolute inset-0 bg-linear-to-t from-night via-night/70 via-40% to-transparent" />
        <h2 id="season-calendar" className="relative text-4xl wrap-anywhere text-sand sm:text-5xl">
          {name.trim() || "Season planner"}
        </h2>
        <p className="relative mt-1.5 text-gold">
          {plan.totals.periods} {weekly ? "weeks" : "nights"}
          {dated && ` · ${shortDate(days[0].date)} to ${shortDate(days[days.length - 1].date)}`}
          {sponsor.trim() && ` · with ${sponsor.trim()}`}
        </p>
      </header>

      <div className="px-3 pb-10 sm:px-7">
        <ul className="flex flex-wrap gap-2 py-3">
          {!weekly && (
            <li className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${LOOK.challenge}`}>
              <Mark kind="challenge" />
              {plan.totals.challenges} {plan.totals.challenges === 1 ? "challenge" : "challenges"}
            </li>
          )}
          {shown.map(({ kind, many }) => (
            <li key={kind} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${LOOK[kind]}`}>
              <Mark kind={kind} />
              {many} {words[kind][many === 1 ? 0 : 1]}
            </li>
          ))}
        </ul>
        {!dated && (
          <p className="pb-2 text-sm text-mute">Pick a first day and the real dates go in. Until then this one starts on a Monday.</p>
        )}

        <div aria-hidden="true" className="grid grid-cols-7 gap-1 pt-1 text-center text-[13px] font-semibold text-mute sm:gap-1.5">
          {heads.map((d) => (
            <span key={d.getTime()}>{weekday(d)}</span>
          ))}
        </div>

        {rows.map((row) => {
          const open = row.days.find((d) => d.number === picked);
          return (
            <section key={row.key} aria-label={row.title} className="pt-3">
              <div className="flex items-baseline justify-between gap-3 pb-1.5">
                <h3 className="text-lg text-sand">{row.title}</h3>
                <span className="text-sm text-mute">{row.left}</span>
              </div>
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {row.days.map((d, i) => {
                  const newMonth = d.number === 1 || d.date.getDate() === 1;
                  const lead = row.days === firstRow && i === 0 ? 8 - row.days.length : undefined;
                  return (
                    <button
                      key={d.number}
                      type="button"
                      onClick={() => setPicked(d.number)}
                      aria-pressed={d.number === picked}
                      aria-label={`Day ${d.number}, ${dated ? fullDate(d.date) : weekday(d.date)}: ${d.title}`}
                      style={{ gridColumnStart: lead }}
                      className={`press flex min-h-15 min-w-0 flex-col items-start justify-between rounded-lg p-1.5 text-left sm:min-h-20 sm:p-2 ${LOOK[d.kind]} ${
                        d.number === picked ? "outline-3 outline-offset-1 outline-txt" : ""
                      }`}
                    >
                      <span className="flex w-full items-baseline justify-between gap-1 text-lg leading-none font-bold">
                        {dated ? d.date.getDate() : d.number}
                        {dated && newMonth && (
                          <span className="text-[11px] font-semibold">{d.date.toLocaleDateString("en-AU", { month: "short" })}</span>
                        )}
                      </span>
                      <span className="flex items-center gap-1.5 text-[13px] leading-tight font-semibold">
                        <Mark kind={d.kind} />
                        <span className="hidden sm:inline">{SHORT[d.kind] || d.title}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              {open && (
                <div role="status" className="mt-2 rounded-xl border border-edge bg-night-2 p-4">
                  <p className="text-sm text-gold">
                    Day {open.number}
                    {dated && ` · ${fullDate(open.date)}`}
                  </p>
                  <p className="mt-0.5 font-display text-2xl text-sand">{open.title}</p>
                  <ul className="mt-2 space-y-1.5">
                    {open.lines.map((l) => (
                      <li key={l.text} className="flex gap-3 leading-snug">
                        {l.at && <span className="w-16 shrink-0 font-semibold text-gold">{l.at}</span>}
                        <span>{l.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </dialog>
  );
}

export function CalendarButton({ onClick, className = "" }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`press inline-flex items-center justify-center gap-2 rounded-full border border-gold px-4 py-2 font-semibold text-gold hover:bg-gold hover:text-night ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        <path d="M4 6h16v14H4ZM4 11h16M8 3v5M16 3v5" />
      </svg>
      See the calendar
    </button>
  );
}
