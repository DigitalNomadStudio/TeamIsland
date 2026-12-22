import { describe, expect, it } from "vitest";
import { defaultSetup } from "../lifecycle";
import { distributeEliminations, finaleNight, planSeason, SEASON_FORMATS, summarisePlan } from "../season";

describe("distributeEliminations", () => {
  it("puts the remainder on the last councils, so a losing tribe is not emptied early", () => {
    expect(distributeEliminations(18, 7)).toEqual([2, 2, 2, 3, 3, 3, 3]);
  });

  it("keeps an even number going to the jury, so the Exile champion makes it odd", () => {
    expect(distributeEliminations(18, 7, 5)).toEqual([2, 2, 3, 3, 3, 3, 2]);
    for (let players = 8; players <= 20; players++) {
      for (const finalists of [2, 3]) {
        const total = players - finalists + 1;
        const out = distributeEliminations(total, 7, 5);
        expect(out.reduce((n, v) => n + v, 0)).toBe(total);
        if (total > 7) expect((out[4] + out[5] + out[6]) % 2, `${players} down to ${finalists}`).toBe(0);
      }
    }
  });

  it("handles nothing to distribute", () => {
    expect(distributeEliminations(0, 5)).toEqual([0, 0, 0, 0, 0]);
    expect(distributeEliminations(5, 0)).toEqual([]);
  });
});

describe("planSeason", () => {
  it("lands on the chosen number of finalists", () => {
    for (const formatId of ["classic", "traditional", "blitz", "mini"] as const) {
      for (const finalistCount of [2, 3] as const) {
        const plan = planSeason(defaultSetup({ formatId, finalistCount, playerCount: 20 }));
        const last = plan.periods[plan.periods.length - 1];
        expect(last.playersRemaining, `${formatId} final ${finalistCount}`).toBe(finalistCount);
      }
    }
  });

  it("accounts for a returning Exile player needing to be voted off twice", () => {
    const none = planSeason(defaultSetup({ exileReturns: 0 }));
    const one = planSeason(defaultSetup({ exileReturns: 1 }));
    expect(one.totals.eliminations).toBe(none.totals.eliminations + 1);
    expect(one.exileReturnPeriods.length).toBe(1);
  });

  it("puts the return after the merge and before the finale", () => {
    const plan = planSeason(defaultSetup({ exileReturns: 1 }));
    const period = plan.exileReturnPeriods[0];
    expect(period).toBeGreaterThan(plan.mergeAtPeriod);
    expect(period).toBeLessThan(plan.finalePeriod);
  });

  it("gives every period but the finale an immunity challenge and a council", () => {
    const plan = planSeason(defaultSetup({ formatId: "classic" }));
    expect(plan.totals.periods).toBe(6);
    expect(plan.totals.immunityChallenges).toBe(5);
    expect(plan.totals.councils).toBe(5);
    expect(plan.periods[5].council).toBeUndefined();
    expect(plan.periods[5].label).toBe("Finale");
  });

  it("keeps the eight-week season as Traditional", () => {
    const plan = planSeason(defaultSetup({ formatId: "traditional" }));
    expect(plan.totals).toMatchObject({ periods: 8, councils: 7, immunityChallenges: 7, quickFires: 7 });
    expect(plan.mergeAtPeriod).toBe(4);
    expect(plan.exileReturnPeriods).toEqual([5]);
    expect(plan.warnings).toEqual([]);
  });

  it("does not grumble about the standard season with a full twenty", () => {
    const plan = planSeason(defaultSetup());
    expect(plan.periods.flatMap((p) => p.council?.eliminations ?? [])).toEqual([3, 3, 4, 4, 4]);
    expect(plan.warnings).toEqual([]);
  });

  it("counts quick-fires only when the format has them", () => {
    expect(planSeason(defaultSetup({ formatId: "classic" })).totals.quickFires).toBe(5);
    expect(planSeason(defaultSetup({ formatId: "blitz" })).totals.quickFires).toBe(0);
  });

  it("warns when the player count cannot fit the length", () => {
    const plan = planSeason(defaultSetup({ formatId: "mini", playerCount: 20 }));
    expect(plan.warnings.join(" ")).toMatch(/eliminations a night|Add length/);
  });

  it("warns when a season needs more challenges than the library holds", () => {
    const plan = planSeason(
      defaultSetup({ formatId: "custom", customPeriods: 16, customUnit: "week", customQuickFires: true }),
    );
    expect(plan.warnings.join(" ")).toMatch(/launch library/);
  });

  it("holds the first council on the chosen weekday", () => {
    // 7 Dec 2026 is a Monday. Council day 3 is Wednesday, so the 9th.
    const plan = planSeason(defaultSetup({ startDate: "2026-12-07", councilDay: 3, councilTime: "20:00" }));
    const first = new Date(plan.periods[0].council!.at);
    expect(first.getDay()).toBe(3);
    expect(first.getDate()).toBe(9);
    expect(first.getHours()).toBe(20);
  });

  it("runs a nightly season one period a day", () => {
    const plan = planSeason(defaultSetup({ formatId: "blitz", startDate: "2026-12-07" }));
    const first = new Date(plan.periods[0].council!.at);
    const second = new Date(plan.periods[1].council!.at);
    expect(second.getTime() - first.getTime()).toBe(24 * 60 * 60 * 1000);
    expect(plan.unit).toBe("night");
  });

  it("is tribe against tribe until the merge, and only the losers go to council", () => {
    const plan = planSeason(defaultSetup({ playerCount: 20 }));
    expect(plan.periods.filter((p) => p.council?.losingTribeOnly).map((p) => p.index)).toEqual([1, 2]);
    for (const period of plan.periods.filter((p) => p.council)) {
      const tribal = period.council!.losingTribeOnly;
      const [big, small] = period.challenges;
      expect([big.perTribe, small.perTribe]).toEqual([tribal, tribal]);
      // Exactly one of them keeps somebody safe, every week.
      expect([big.awardsImmunity, small.awardsImmunity]).toEqual([!tribal, tribal]);
    }
    expect(plan.periods[0].notes.join(" ")).toContain("The losing tribe votes 3 out");
  });

  it("lets the big challenge keep somebody safe when there is no small one", () => {
    const [big, small] = planSeason(defaultSetup({ formatId: "blitz" })).periods[0].challenges;
    expect(big).toMatchObject({ perTribe: true, awardsImmunity: true });
    expect(small).toBeUndefined();
  });

  it("never plans a tribe down to nobody, however often it loses", () => {
    for (const formatId of ["classic", "traditional", "blitz", "mini"] as const) {
      for (let playerCount = 6; playerCount <= 20; playerCount++) {
        const plan = planSeason(defaultSetup({ formatId, playerCount }));
        const lost = plan.periods.filter((p) => p.council?.losingTribeOnly).reduce((n, p) => n + p.council!.eliminations, 0);
        if (lost > 0) expect(Math.floor(playerCount / 2) - lost, `${formatId} of ${playerCount}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("plays the small game the day before council while there are two tribes", () => {
    const plan = planSeason(defaultSetup({ startDate: "2027-02-01", councilDay: 3, councilTime: "20:00" }));
    const small = plan.periods[1].challenges.find((c) => c.kind === "quick-fire")!;
    const big = plan.periods[1].challenges.find((c) => c.kind === "immunity")!;
    expect([new Date(small.opensAt).getDay(), new Date(small.opensAt).getHours()]).toEqual([2, 12]);
    expect([new Date(small.deadlineAt).getDay(), new Date(small.deadlineAt).getHours()]).toEqual([2, 22]);
    expect(Date.parse(small.opensAt)).toBeGreaterThan(Date.parse(big.deadlineAt));
  });

  it("lays the week out so Tuesday is free for the bunker and Wednesday for the scramble", () => {
    // Settled 7 Dec 2026. Monday start, Wednesday 8pm council. Week 5 is a
    // steady-state week after the merge.
    const plan = planSeason(
      defaultSetup({ startDate: "2027-02-01", councilDay: 3, councilTime: "20:00" }),
    );
    const week5 = plan.periods[4];
    const immunity = week5.challenges.find((c) => c.kind === "immunity")!;
    const quickFire = week5.challenges.find((c) => c.kind === "quick-fire")!;

    const day = (iso: string) => new Date(iso).getDay(); // Sunday is 0
    const hour = (iso: string) => new Date(iso).getHours();

    expect(day(immunity.opensAt)).toBe(5); // Friday
    expect(day(immunity.deadlineAt)).toBe(1); // Monday, not Tuesday
    expect(day(quickFire.opensAt)).toBe(6); // Saturday, the flattest day
    expect(day(quickFire.deadlineAt)).toBe(0); // Sunday
    expect(day(week5.council!.at)).toBe(3); // Wednesday

    for (const iso of [immunity.opensAt, immunity.deadlineAt, week5.council!.at]) {
      expect(hour(iso)).toBe(20);
    }

    // A clear day either side of the deadline: scoring and the bunker on the
    // Tuesday, the scramble on the Wednesday.
    const oneDay = 24 * 60 * 60 * 1000;
    expect(new Date(week5.council!.at).getTime() - new Date(immunity.deadlineAt).getTime()).toBe(
      2 * oneDay,
    );
  });

  it("opens the immunity challenge before its deadline, and the deadline before council", () => {
    const plan = planSeason(defaultSetup());
    for (const period of plan.periods.filter((p) => p.council)) {
      const immunity = period.challenges.find((c) => c.kind === "immunity")!;
      expect(new Date(immunity.opensAt).getTime()).toBeLessThan(new Date(immunity.deadlineAt).getTime());
      expect(new Date(immunity.deadlineAt).getTime()).toBeLessThanOrEqual(
        new Date(period.council!.at).getTime(),
      );
    }
  });

  it("marks the merge about halfway and notes it", () => {
    const plan = planSeason(defaultSetup({ formatId: "classic" }));
    expect(plan.mergeAtPeriod).toBe(3);
    expect(plan.periods[2].notes.join(" ")).toMatch(/merge/i);
  });

  it("describes the finale in the organiser's chosen mode", () => {
    const remote = planSeason(defaultSetup({ finaleMode: "remote" }));
    expect(remote.periods.at(-1)!.notes.join(" ")).toMatch(/live in the app/);
    const inPerson = planSeason(defaultSetup({ finaleMode: "in-person" }));
    expect(inPerson.periods.at(-1)!.notes.join(" ")).toMatch(/in person/);
  });

  it("summarises a plan in one line", () => {
    const plan = planSeason(defaultSetup({ formatId: "classic" }));
    expect(summarisePlan(plan)).toMatch(/6 weeks, 5 immunity challenges and 5 quick-fires/);
  });

  it("counts in singular when there is only one of something", () => {
    // A two-player season is what somebody builds to try the app out, and it
    // used to read "1 eliminations across 7 councils".
    const plan = planSeason(
      defaultSetup({ formatId: "classic", playerCount: 2, finalistCount: 2, exileReturns: 0 }),
    );
    const line = summarisePlan(plan);
    expect(line).toContain("1 elimination across");
    expect(line).not.toContain("1 eliminations");
  });

  it("counts a one-period season in singular too", () => {
    const plan = planSeason(
      defaultSetup({ formatId: "custom", customPeriods: 2, customQuickFires: false }),
    );
    expect(summarisePlan(plan)).toMatch(/^2 weeks, 1 immunity challenge, /);
    expect(summarisePlan(plan)).toContain("across 1 council.");
  });

  it("keeps every preset format sane", () => {
    for (const id of Object.keys(SEASON_FORMATS) as (keyof typeof SEASON_FORMATS)[]) {
      const plan = planSeason(defaultSetup({ formatId: id }));
      expect(plan.totals.councils).toBe(plan.totals.periods - 1);
      expect(plan.periods).toHaveLength(plan.totals.periods);
    }
  });
});

describe("start date fallback", () => {
  it("plans a sane season before the real date is known", () => {
    const plan = planSeason(defaultSetup({ startDate: "" }));
    expect(plan.periods).toHaveLength(6);
    for (const period of plan.periods) {
      for (const challenge of period.challenges) {
        expect(Number.isNaN(new Date(challenge.opensAt).getTime())).toBe(false);
      }
    }
  });

  it("ignores a malformed date rather than throwing", () => {
    expect(() => planSeason(defaultSetup({ startDate: "not-a-date" }))).not.toThrow();
  });
});

describe("the first day is the first day", () => {
  it("never opens a challenge before the season starts", () => {
    // Monday start, Wednesday council: the week-one challenge used to open on
    // the Friday before, three days before the season existed.
    const plan = planSeason(defaultSetup({ startDate: "2026-12-07", councilDay: 3 }));
    const startOfDay = new Date("2026-12-07T00:00:00").getTime();
    for (const period of plan.periods) {
      for (const challenge of period.challenges) {
        expect(new Date(challenge.opensAt).getTime()).toBeGreaterThanOrEqual(startOfDay);
        expect(new Date(challenge.deadlineAt).getTime()).toBeGreaterThan(
          new Date(challenge.opensAt).getTime(),
        );
      }
    }
  });

  it("warns when council night lands too soon after the first day", () => {
    const plan = planSeason(defaultSetup({ startDate: "2026-12-07", councilDay: 3 }));
    expect(plan.warnings.join(" ")).toContain("Week one is only 2 days long");
  });

  it("says nothing when the first week has room", () => {
    // Thursday start, Wednesday council: six clear days.
    const plan = planSeason(defaultSetup({ startDate: "2026-12-03", councilDay: 3 }));
    expect(plan.warnings.join(" ")).not.toContain("Week one");
  });
});

describe("the finale night", () => {
  it("is on the weekend after the last council, with a clear day in between", () => {
    for (let councilDay = 0; councilDay < 7; councilDay++) {
      const plan = planSeason(defaultSetup({ startDate: "2027-02-04", councilDay }));
      const last = new Date(plan.periods[plan.finalePeriod - 2].council!.at);
      const finale = new Date(plan.finaleAt!);
      const gap = Math.round((finale.getTime() - last.getTime()) / 86_400_000);
      expect([0, 6], `council on ${councilDay}`).toContain(finale.getDay());
      expect(gap).toBeGreaterThanOrEqual(2);
      expect(gap).toBeLessThanOrEqual(7);
      expect(finale.getHours()).toBe(20);
    }
  });

  it("is a Saturday after a Wednesday council", () => {
    expect(finaleNight(new Date(2027, 2, 10, 20), "week").toDateString()).toBe("Sat Mar 13 2027");
  });

  it("is the very next night in a nightly season", () => {
    expect(finaleNight(new Date(2027, 1, 10, 20), "night").toDateString()).toBe("Thu Feb 11 2027");
  });
});
