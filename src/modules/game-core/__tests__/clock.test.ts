import { describe, expect, it } from "vitest";
import { pickChallenges, planAsDealt } from "@/modules/challenge-engine";
import {
  afterNext,
  calendarEvents,
  createSeason,
  defaultSetup,
  eventWords,
  nextOnCalendar,
  pullFor,
  pullIso,
  pullPlanForward,
} from "..";

const season = createSeason(defaultSetup({ name: "Test", startDate: "2027-02-01" }), "org", { id: "s" });
const { plan } = season;
const events = calendarEvents(plan);
const ms = (iso: string) => Date.parse(iso);

describe("the calendar", () => {
  it("lists every challenge opening and closing and every council, in order", () => {
    const challenges = plan.periods.flatMap((p) => p.challenges).length;
    const councils = plan.periods.filter((p) => p.council && p.council.eliminations > 0).length;
    expect(events).toHaveLength(challenges * 2 + councils);
    for (let i = 1; i < events.length; i++) expect(ms(events[i].at)).toBeGreaterThanOrEqual(ms(events[i - 1].at));
    expect(events[0].kind).toBe("opens");
  });

  it("says what is next, and what comes after it", () => {
    const before = ms(events[0].at) - 60_000;
    const next = nextOnCalendar(events, before);
    expect(next[0]).toEqual(events[0]);
    expect(eventWords(next[0])).toMatch(/opens$/);
    const after = afterNext(events, before);
    expect(ms(after[0].at)).toBeGreaterThan(ms(next[0].at));
    // Something due right now is not "next": it is already happening.
    expect(nextOnCalendar(events, ms(events[0].at))[0]).not.toEqual(events[0]);
  });

  it("has nothing next once the calendar is done", () => {
    const end = ms(events.at(-1)!.at);
    expect(nextOnCalendar(events, end)).toEqual([]);
    expect(pullFor(events, end)).toBe(0);
  });
});

describe("pulling the calendar forward", () => {
  const now = ms(events[0].at) - 3 * 24 * 60 * 60_000;
  const by = pullFor(events, now);
  const pulled = pullPlanForward(plan, now, by);
  const pulledEvents = calendarEvents(pulled);

  it("brings the next thing to now", () => {
    expect(ms(pulledEvents[0].at)).toBe(now);
  });

  it("moves everything after it by the same amount, so the order and the gaps stay", () => {
    expect(pulledEvents.map((e) => e.kind)).toEqual(events.map((e) => e.kind));
    events.forEach((e, i) => expect(ms(e.at) - ms(pulledEvents[i].at)).toBe(by));
  });

  it("never touches anything that has already happened", () => {
    const mid = ms(events[5].at);
    const later = pullPlanForward(plan, mid, pullFor(events, mid));
    const laterEvents = calendarEvents(later);
    for (let i = 0; i <= 5; i++) expect(laterEvents[i].at).toBe(events[i].at);
    expect(ms(laterEvents[6].at)).toBe(mid);
  });

  it("never pulls a time to before now", () => {
    const at = "2027-03-01T10:00:00.000Z";
    expect(pullIso(at, ms(at) - 1_000, 60_000)).toBe(new Date(ms(at) - 1_000).toISOString());
    expect(pullIso(at, ms(at), 60_000)).toBe(at); // already due
    expect(pullIso(at, ms(at) - 1_000, 0)).toBe(at);
  });

  it("deals the same challenges after the pull, and their deadlines move with it", () => {
    const args = { packIds: season.setup.packIds, playerCount: 20, unit: plan.unit, photoConsentComplete: true, pairsPossible: true, seed: "s" };
    const before = pickChallenges({ ...args, plan }).picks;
    const after = pickChallenges({ ...args, plan: pulled }).picks;
    expect(after.map((p) => p.challengeId)).toEqual(before.map((p) => p.challengeId));
    const dealtBefore = calendarEvents(planAsDealt(plan, before));
    const dealtAfter = calendarEvents(planAsDealt(pulled, after));
    dealtBefore.forEach((e, i) => expect(ms(e.at) - ms(dealtAfter[i].at)).toBe(by));
  });
});
