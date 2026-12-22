import { describe, expect, it } from "vitest";
import { seasonCalendar } from "../calendar";
import { defaultSetup } from "../lifecycle";
import { planSeason } from "../season";
import type { SeasonSetup } from "../types";

function days(over: Partial<SeasonSetup> = {}) {
  const setup = defaultSetup({ startDate: "2027-02-04", ...over });
  const plan = planSeason(setup);
  return { plan, days: seasonCalendar(plan, setup.startDate) };
}
const weeks = (customPeriods: number, over: Partial<SeasonSetup> = {}) =>
  days({ formatId: "custom", customUnit: "week", customPeriods, customQuickFires: true, ...over });
const count = (list: { kind: string }[], kind: string) => list.filter((d) => d.kind === kind).length;

describe("seasonCalendar", () => {
  it("is as long as the season that was picked", () => {
    for (const n of [2, 3, 4, 6, 8, 26]) expect(weeks(n).days).toHaveLength((n - 1) * 7 + 3);
    expect(days({ formatId: "blitz" }).days).toHaveLength(8);
  });

  it("walks a six-week season", () => {
    const { days: six } = weeks(6);
    expect([count(six, "challenge"), count(six, "council"), count(six, "strategy")]).toEqual([23, 5, 8]);
    expect(six[0].kind).toBe("start");
    expect(six[37]).toMatchObject({ kind: "finale", number: 38, period: 6 });
    expect(six[37].date.getDay()).toBe(6);
  });

  it("puts every council on its own night, and nothing after the finale", () => {
    for (const formatId of ["classic", "traditional", "blitz", "mini"] as const) {
      for (const startDate of ["2027-02-01", "2027-02-03", "2027-02-04", "2027-03-29"]) {
        const { plan, days: all } = days({ formatId, startDate });
        const nights = all.filter((d) => d.kind === "council").map((d) => d.date.toDateString());
        expect(nights, `${formatId} ${startDate}`).toEqual(
          plan.periods.flatMap((p) => (p.council ? [new Date(p.council.at).toDateString()] : [])),
        );
        expect(count(all, "finale")).toBe(1);
        expect(all[all.length - 1].kind).toBe("finale");
        expect(all.every((d) => d.lines.length > 0)).toBe(true);
      }
    }
  });

  it("is Tribe v Tribe until the merge, and never names a challenge", () => {
    const { plan, days: all } = weeks(6);
    for (const d of all.filter((x) => x.kind === "challenge")) {
      expect(d.title).toBe(d.period < plan.mergeAtPeriod ? "Tribe v Tribe" : "Tribe challenge");
    }
  });

  it("calls a day a strategy day only when no challenge is open", () => {
    const { plan, days: all } = weeks(6);
    const open = plan.periods.flatMap((p) => p.challenges);
    for (const d of all.filter((x) => x.kind === "strategy")) {
      const from = new Date(d.date).setHours(0, 0, 0, 0);
      const to = new Date(d.date).setHours(23, 59, 59, 0);
      expect(open.some((c) => Date.parse(c.opensAt) <= to && Date.parse(c.deadlineAt) >= from), `day ${d.number}`).toBe(false);
    }
  });

  it("says a nightly season plays and votes on the same day", () => {
    const { days: all } = days({ formatId: "blitz" });
    expect(all[0].title).toBe("Tribe v Tribe, then council");
    expect(all[6].title).toBe("Tribe challenge, then council");
  });

  it("reads the council time the organiser set", () => {
    const { days: all } = weeks(4, { councilTime: "19:30" });
    expect(all.find((d) => d.kind === "council")?.lines.some((l) => l.at === "7:30pm")).toBe(true);
  });
});
