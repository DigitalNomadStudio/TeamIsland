/**
 * Season planning. Pure functions, no Firebase, so the setup screen can show a
 * live breakdown as the organiser changes options, and so it is cheap to test.
 *
 * Decision (5 Dec 2026): season length and challenge frequency are organiser
 * choices, not fixed rules. Picking a format shows the breakdown before the
 * organiser confirms.
 */
import type {
  SeasonSetup,
  PeriodUnit,
  PlannedChallenge,
  PlannedCouncil,
  SeasonFormat,
  SeasonFormatId,
  SeasonPeriod,
  SeasonPlan,
} from "./types";

/** Challenges ready for the pilot. Used to warn when a format needs more than we have. */
export const LAUNCH_LIBRARY_SIZE = 24;

export const SEASON_FORMATS: Record<SeasonFormatId, SeasonFormat> = {
  classic: {
    id: "classic",
    name: "Classic",
    tagline: "Six weeks, the full experience. One tribal council a week, and a finale on the weekend.",
    unit: "week",
    periods: 6,
    quickFires: true,
  },
  traditional: {
    id: "traditional",
    name: "Traditional",
    tagline: "Eight weeks, the long game. More time to make friends and break promises.",
    unit: "week",
    periods: 8,
    quickFires: true,
  },
  blitz: {
    id: "blitz",
    name: "Blitz",
    tagline: "Eight nights straight. A torch goes out every night.",
    unit: "night",
    periods: 8,
    quickFires: false,
  },
  mini: {
    id: "mini",
    name: "Mini",
    tagline: "Three weeks. Quick, brutal, good for a first go.",
    unit: "week",
    periods: 3,
    quickFires: true,
  },
  custom: {
    id: "custom",
    name: "Custom",
    tagline: "Set your own length and frequency.",
    unit: "week",
    periods: 6,
    quickFires: true,
  },
};

export function resolveFormat(setup: SeasonSetup): SeasonFormat {
  const base = SEASON_FORMATS[setup.formatId] ?? SEASON_FORMATS.classic;
  if (setup.formatId !== "custom") return base;
  return {
    ...base,
    periods: clamp(setup.customPeriods ?? base.periods, 2, 26),
    unit: setup.customUnit ?? base.unit,
    quickFires: setup.customQuickFires ?? base.quickFires,
  };
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(n)));
}

function periodLabel(unit: PeriodUnit, index: number, isFinale: boolean) {
  if (isFinale) return "Finale";
  return unit === "week" ? `Week ${index}` : `Night ${index}`;
}

function parseTime(time: string): [number, number] {
  const [h, m] = time.split(":").map((v) => Number.parseInt(v, 10));
  return [Number.isFinite(h) ? h : 20, Number.isFinite(m) ? m : 0];
}

/**
 * Stand-in start date, used until the setup screen fills in the real one after
 * mount. A Monday, so a weekly season reads sensibly either way.
 */
export const FALLBACK_START_DATE = "2027-01-04";

/** Local-time date from "YYYY-MM-DD" so a season never slips a day across zones. */
function parseDate(iso: string): Date {
  const [y, m, d] = (iso || FALLBACK_START_DATE).split("-").map((v) => Number.parseInt(v, 10));
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return parseDate(FALLBACK_START_DATE);
  }
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

function atTime(day: Date, time: string): Date {
  const [h, m] = parseTime(time);
  const out = new Date(day);
  out.setHours(h, m, 0, 0);
  return out;
}

function addDays(date: Date, days: number): Date {
  const out = new Date(date);
  out.setDate(out.getDate() + days);
  return out;
}

/** First council night on or after the start date, on the chosen weekday. */
function firstCouncil(setup: SeasonSetup, unit: PeriodUnit): Date {
  const start = parseDate(setup.startDate);
  if (unit === "night") return atTime(start, setup.councilTime);
  const shift = (setup.councilDay - start.getDay() + 7) % 7;
  return atTime(addDays(start, shift), setup.councilTime);
}

/**
 * Spread the eliminations the maths demands across the council nights, heaviest
 * last. Before the merge every torch comes out of the one losing tribe, so the early
 * nights stay light and a tribe that keeps losing still has people in it.
 *
 * `juryFrom` is the first council whose torches go to the jury. The Exile champion
 * votes with them, so an even number out from there on makes a jury that cannot
 * split down the middle, and one torch moves across if it has to.
 */
export function distributeEliminations(total: number, councils: number, juryFrom?: number): number[] {
  if (councils <= 0) return [];
  const base = Math.floor(total / councils);
  const extra = total % councils;
  const out = Array.from({ length: councils }, (_, i) => base + (i >= councils - extra ? 1 : 0));

  if (!juryFrom || juryFrom < 2 || juryFrom > councils) return out;
  const jurors = out.slice(juryFrom - 1).reduce((n, v) => n + v, 0);
  if (jurors % 2 === 0) return out;
  const early = out.slice(0, juryFrom - 1);
  const last = councils - 1;
  if (out[last] >= 2) {
    out[early.lastIndexOf(Math.min(...early))] += 1;
    out[last] -= 1;
  } else if (Math.max(...early) >= 2) {
    out[early.lastIndexOf(Math.max(...early))] -= 1;
    out[last] += 1;
  }
  return out;
}

/**
 * The finale night. A weekly season finishes on the weekend after its last
 * council, so everybody can get together for it, with at least one clear day in
 * between for the finalists to win over the jury. Les's call, 22 December 2026:
 * a whole week of strategy days was too long to wait. A nightly season carries
 * straight on to the next night.
 */
export function finaleNight(lastCouncil: Date, unit: PeriodUnit): Date {
  if (unit === "night") return addDays(lastCouncil, 1);
  let night = addDays(lastCouncil, 2);
  while (night.getDay() !== 6 && night.getDay() !== 0) night = addDays(night, 1);
  return night;
}

/** A tribe has to have this many left after a council, or the two vote together. */
const SMALLEST_TRIBE = 2;

export function planSeason(setup: SeasonSetup): SeasonPlan {
  const format = resolveFormat(setup);
  const unit = format.unit;
  const totalPeriods = Math.max(2, format.periods);
  const finalePeriod = totalPeriods;
  const councilCount = totalPeriods - 1; // the finale is a jury vote, not a council
  const warnings: string[] = [];

  const playerCount = Math.max(3, Math.round(setup.playerCount));
  const finalists = setup.finalistCount;
  // A way back needs a council to send somebody to Exile Island, then another to
  // come back after. Two periods have one council, so nobody can return.
  const returns = totalPeriods < 3 ? 0 : Math.max(0, Math.min(setup.exileReturns, 3));

  // Every player bar the finalists has to be voted off, and a returning player
  // has to be voted off twice.
  const eliminationsNeeded = Math.max(0, playerCount - finalists + returns);

  const mergeAtPeriod = Math.max(2, Math.ceil(totalPeriods / 2));
  const exileReturnPeriods: number[] = [];
  for (let i = 0; i < returns; i++) {
    const target = Math.round(totalPeriods * (0.65 + i * 0.15));
    const period = clamp(target, mergeAtPeriod + 1, finalePeriod - 1);
    if (!exileReturnPeriods.includes(period)) exileReturnPeriods.push(period);
  }

  const perCouncil = distributeEliminations(
    eliminationsNeeded,
    councilCount,
    exileReturnPeriods.length > 0 ? Math.max(...exileReturnPeriods) : undefined,
  );

  const council0 = firstCouncil(setup, unit);
  const step = unit === "week" ? 7 : 1;

  // Nothing may open before the season does. The first council is the first
  // council night on or after the first day, so with a Monday start and a
  // Wednesday council the week-one challenge would otherwise open on the
  // Friday before — three days before the season exists.
  const seasonStart = atTime(parseDate(setup.startDate), "09:00");
  const notBeforeStart = (d: Date) => (d < seasonStart ? new Date(seasonStart) : d);
  const atLeastAfter = (deadline: Date, opens: Date) =>
    deadline.getTime() <= opens.getTime() ? new Date(opens.getTime() + 2 * 60 * 60 * 1000) : deadline;

  let remaining = playerCount;
  /** How small a tribe is by now if it has lost every week. */
  let unluckiest = Math.floor(playerCount / 2);
  let immunityChallenges = 0;
  let quickFires = 0;
  let returnDuels = 0;
  let councils = 0;
  let eliminations = 0;

  const periods: SeasonPeriod[] = [];

  for (let index = 1; index <= totalPeriods; index++) {
    const isFinale = index === finalePeriod;
    const councilAt = addDays(council0, (index - 1) * step);
    const notes: string[] = [];
    const challenges: PlannedChallenge[] = [];
    const count = isFinale ? 0 : (perCouncil[index - 1] ?? 0);
    // Tribe against tribe until the merge, and only the losers vote. Les's call, 17
    // December 2026. A season too short for that has everybody voting together.
    const perTribe = index < mergeAtPeriod && unluckiest - count >= SMALLEST_TRIBE;
    if (index < mergeAtPeriod) unluckiest -= count;

    if (!isFinale) {
      // The weekly shape, settled 7 December 2026. With a Wednesday council:
      // Thursday is the fallout and has nothing in it on purpose, the challenge
      // opens Friday, the immunity deadline is Monday, Tuesday is scoring and the
      // bunker, and Wednesday is the scramble. The quick-fire is on Tuesday while
      // there are two tribes, and fills Saturday and Sunday after the merge. The deadline moved off Tuesday because a bunker panel of
      // eliminated players and a twenty-player scramble cannot both fit between
      // a Tuesday night deadline and an 8pm Wednesday council.
      const rawOpens = unit === "week" ? addDays(councilAt, -5) : atTime(councilAt, "09:00");
      const rawDeadline = unit === "week" ? addDays(councilAt, -2) : addDays(councilAt, 0);
      if (unit === "night") rawDeadline.setHours(councilAt.getHours() - 1, 0, 0, 0);
      const opens = notBeforeStart(rawOpens);
      const deadline = atLeastAfter(notBeforeStart(rawDeadline), opens);
      challenges.push({
        kind: "immunity",
        opensAt: opens.toISOString(),
        deadlineAt: deadline.toISOString(),
        // Tribe against tribe, the small game is what keeps one person safe. With no
        // small game, the losing tribe's best in this one is.
        awardsImmunity: !perTribe || !format.quickFires,
        perTribe,
      });
      immunityChallenges++;

      if (format.quickFires) {
        // With two tribes it is the day before council, once everybody knows who
        // lost: noon to ten at night, so nobody misses it for being at work. After
        // the merge it is Saturday to Sunday, which keeps the flattest part of the
        // week warm and leaves Monday to the immunity deadline on its own.
        const dayBefore = addDays(councilAt, -1);
        const [qFrom, qTo] =
          unit === "night"
            ? [rawOpens, rawDeadline]
            : perTribe
              ? [atTime(dayBefore, "12:00"), atTime(dayBefore, "22:00")]
              : [addDays(councilAt, -4), addDays(councilAt, -3)];
        const qOpens = notBeforeStart(qFrom);
        const qDeadline = atLeastAfter(notBeforeStart(qTo), qOpens);
        challenges.push({
          kind: "quick-fire",
          opensAt: qOpens.toISOString(),
          deadlineAt: qDeadline.toISOString(),
          awardsImmunity: perTribe,
          perTribe,
        });
        quickFires++;
      }

      // The return duel, for Exile Island alone. It fills the day the main game
      // spends on scoring and the bunker and closes an hour before council, so
      // the way back can be read out once that night's torches are out. Always
      // last in the period: a challenge's slot number is part of its id.
      if (exileReturnPeriods.includes(index)) {
        const dOpens = notBeforeStart(unit === "week" ? addDays(councilAt, -1) : atTime(councilAt, "09:00"));
        const dDeadline = new Date(councilAt);
        dDeadline.setHours(councilAt.getHours() - 1);
        challenges.push({
          kind: "return-duel",
          opensAt: dOpens.toISOString(),
          deadlineAt: atLeastAfter(dDeadline, dOpens).toISOString(),
          awardsImmunity: false,
        });
        returnDuels++;
      }
    }

    let council: PlannedCouncil | undefined;
    if (!isFinale) {
      council = { at: councilAt.toISOString(), eliminations: count, losingTribeOnly: perTribe };
      councils++;
      eliminations += count;
      remaining -= count;
      if (perTribe && count > 0) {
        notes.push(`Tribe against tribe. The losing tribe votes ${count === 1 ? "one" : count} out`);
      } else if (count === 2) notes.push("Double elimination: two torches go out");
      else if (count > 2) notes.push(`${count} torches go out`);
    }

    if (index === 1) notes.unshift(`${playerCount} players, first challenge, first vote`);
    if (index === mergeAtPeriod) notes.unshift("Tribes merge. New name, new bandana, individual challenges");
    if (exileReturnPeriods.includes(index)) {
      remaining += 1;
      notes.push("An Exile Island player wins the return duel and re-enters");
    }
    if (isFinale) {
      notes.push(
        setup.finaleMode === "in-person"
          ? `The last ${finalists} face the jury in person, run from the app`
          : `The last ${finalists} face the jury live in the app`,
      );
    }

    periods.push({
      index,
      label: periodLabel(unit, index, isFinale),
      challenges,
      council,
      notes,
      playersRemaining: Math.max(0, remaining),
    });
  }

  // Sanity checks the organiser should see before they confirm.
  const heaviest = Math.max(0, ...perCouncil);
  // Four is a big night and a full Classic season has three of them. Five is too many.
  if (heaviest > 4) {
    warnings.push(
      `${playerCount} players in ${councilCount} councils means up to ${heaviest} eliminations a night. Add length or start with fewer players.`,
    );
  }
  const endRemaining = periods[periods.length - 1]?.playersRemaining ?? 0;
  if (endRemaining !== finalists) {
    warnings.push(
      `The maths lands on ${endRemaining} players at the finale, not ${finalists}. Check player count and Exile returns.`,
    );
  }
  if (unit === "week" && setup.startDate) {
    const daysToFirstCouncil = Math.round(
      (council0.getTime() - seasonStart.getTime()) / (24 * 60 * 60 * 1000),
    );
    if (daysToFirstCouncil < 3) {
      warnings.push(
        `Week one is only ${daysToFirstCouncil === 0 ? "a few hours" : `${daysToFirstCouncil} day${daysToFirstCouncil === 1 ? "" : "s"}`} long: the first council falls that soon after the first day. Start earlier in the week for a full run at the first challenge.`,
      );
    }
  }
  const totalChallenges = immunityChallenges + quickFires + returnDuels;
  if (totalChallenges > LAUNCH_LIBRARY_SIZE) {
    warnings.push(
      `Needs ${totalChallenges} challenges. The launch library has ${LAUNCH_LIBRARY_SIZE}, so some would repeat.`,
    );
  }
  if (playerCount < finalists + 2) {
    warnings.push(`Too few players for a final ${finalists}.`);
  }
  if (unit === "night" && format.quickFires) {
    warnings.push("Quick-fires on a nightly season stack up fast. Most groups turn them off.");
  }

  return {
    formatId: setup.formatId,
    unit,
    periods,
    totals: {
      periods: totalPeriods,
      immunityChallenges,
      quickFires,
      returnDuels,
      challenges: totalChallenges,
      councils,
      eliminations,
    },
    mergeAtPeriod,
    exileReturnPeriods,
    finalePeriod,
    finaleAt: finaleNight(addDays(council0, (councilCount - 1) * step), unit).toISOString(),
    warnings,
  };
}

/**
 * "1 council", "7 councils". A twenty-player season is plural everywhere, so
 * this only shows up on the small ones, which is exactly where somebody is
 * trying the app out for the first time.
 */
function count(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** One-line summary for the format cards on the setup screen. */
export function summarisePlan(plan: SeasonPlan): string {
  const quick =
    plan.totals.quickFires > 0 ? ` and ${count(plan.totals.quickFires, "quick-fire")}` : "";
  return [
    count(plan.totals.periods, plan.unit),
    `${count(plan.totals.immunityChallenges, "immunity challenge")}${quick}`,
    `${count(plan.totals.eliminations, "elimination")} across ${count(plan.totals.councils, "council")}.`,
  ].join(", ");
}
