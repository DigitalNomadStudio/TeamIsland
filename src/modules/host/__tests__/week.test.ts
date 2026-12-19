import { describe, expect, it } from "vitest";
import { defaultSetup, planSeason, type SeasonPeriod } from "@/modules/game-core";
import { advanceLive, councilsTonight, openLive, type LiveCouncil } from "@/modules/voting";
import {
  checkHostLine,
  dueHostBeats,
  getDuty,
  getHost,
  hostBeats,
  hostCouncilFrom,
  speak,
  type HostDutyId,
  type HostPrompt,
  type HostWeekInput,
  type LineWriter,
} from "@/modules/host";

const MINUTE = 60_000;

/** A Classic season for ten, starting on a Monday. Week 2: tribes, both challenges, one council. */
const plan = planSeason(defaultSetup({ name: "Friday Island", playerCount: 10, startDate: "2027-02-01" }));
const week = plan.periods.find((p) => p.index === 2) as SeasonPeriod;

const players = ["Ana", "Ben", "Cat", "Dan", "Eve", "Fin", "Gus", "Hal", "Ivy", "Jo"].map((name) => ({
  id: name.toLowerCase(),
  name,
  status: "in" as const,
}));

/** A stand-in model. Says something clean, and remembers what it was asked. */
function fakeWriter(say = "Immunity is settled and the votes will tell the rest. The island is keeping score.") {
  const asked: HostPrompt[] = [];
  const writer: LineWriter = async (prompt) => {
    asked.push(prompt);
    return say;
  };
  return { writer, asked };
}

const SEVEN: HostDutyId[] = [
  "challenge-drop",
  "deadline-warning",
  "immunity-result",
  "recap",
  "council-open",
  "vote-reveal",
  "torch-out",
];

/**
 * Walk the week a minute at a time. Each tick does what `/api/tick` does: open
 * the council when the plan says, move it along, then speak whatever host beat
 * is due and record it. Nobody votes and nobody types.
 */
async function walkWeek(writer?: LineWriter) {
  const immunityIndex = week.challenges.findIndex((c) => c.awardsImmunity);
  const immunity = week.challenges[immunityIndex];
  const refOf = (i: number) => `p${week.index}-c${i}`;
  const input = (councils: LiveCouncil[]): HostWeekInput => ({
    period: week,
    players,
    // Half the island got their proof in early; the rest are nudged.
    submitted: Object.fromEntries(week.challenges.map((_, i) => [refOf(i), ["ana", "ben", "cat", "dan", "eve"]])),
    results: {
      [refOf(immunityIndex)]: {
        name: "Longest chain of paper clips",
        scoringRule: "Longest chain in the photo wins",
        scoredAt: new Date(Date.parse(immunity.deadlineAt) + 12 * 60 * MINUTE).toISOString(),
        entries: [
          { playerId: "ana", score: 42, stampOk: true },
          { playerId: "ben", score: 30, stampOk: true },
          { playerId: "cat", score: 12, stampOk: false },
        ],
        immuneIds: ["ana"],
        best: ["Ana's chain went round the meeting room twice"],
      },
    },
    councils: councils.map((live) => hostCouncilFrom(live, "Exile Island")),
  });

  const council = week.council;
  if (!council) throw new Error("Week 2 has a council");
  const start = Date.parse(week.challenges[0].opensAt) - 60 * MINUTE;
  const end = Date.parse(council.at) + 6 * 60 * MINUTE;

  let councils: LiveCouncil[] = [];
  const spoken: { key: string; duty: HostDutyId; at: string; heardAt: number; line: string; from: string; surface: string }[] = [];
  const said = new Set<string>();

  for (let now = start; now <= end; now += MINUTE) {
    if (councils.length === 0 && now >= Date.parse(council.at)) {
      councils = councilsTonight({
        seasonId: "s1",
        period: week.index,
        at: council.at,
        eliminations: council.eliminations,
        losingTribeId: council.losingTribeOnly ? "t1" : undefined,
        players: players.map((p) => ({ id: p.id, tribeId: p.id < "f" ? "t1" : "t2" })),
        immuneIds: ["ana"],
      }).map((c, i) => openLive({ council: c, openedAtMs: Date.parse(council.at), seed: 7 + i }));
    }
    // No ballots: the council runs on the clock and its own tie-break.
    councils = councils.map((live) => advanceLive(live, [], now, { players: players.map((p, i) => ({ id: p.id, reputation: i })) }).live);

    for (const beat of dueHostBeats(input(councils), now)) {
      if (said.has(beat.key)) continue;
      said.add(beat.key);
      const host = getHost("vela");
      const { line, from } = await speak({ host, duty: beat.duty, key: beat.key, facts: beat.facts, writer });
      spoken.push({ key: beat.key, duty: beat.duty, at: beat.at, heardAt: now, line, from, surface: beat.surface });
    }
  }
  return { spoken, councils, input: input(councils) };
}

/** Each walk is a few thousand ticks, so walk once with a model and once without. */
const modelWalk = (() => {
  const fake = fakeWriter();
  let walked: ReturnType<typeof walkWeek> | undefined;
  return async () => ({ ...(await (walked ??= walkWeek(fake.writer))), asked: fake.asked });
})();
const writtenWalk = (() => {
  let walked: ReturnType<typeof walkWeek> | undefined;
  return () => (walked ??= walkWeek());
})();

// Two seconds alone and about five with every other file running, which is the usual limit.
describe("the host runs a week by itself", { timeout: 30_000 }, () => {
  it("fires every duty of the week, once each, in order, on the island's clock", async () => {
    const { spoken, councils, input } = await modelWalk();

    // Every one of the seven duties spoke.
    expect(new Set(spoken.map((s) => s.duty))).toEqual(new Set(SEVEN));

    // Once for each thing it is about, and never twice.
    const hostChallenges = week.challenges.filter((c) => c.kind === "immunity" || c.kind === "quick-fire");
    const count = (d: HostDutyId) => spoken.filter((s) => s.duty === d).length;
    expect(count("challenge-drop")).toBe(hostChallenges.length);
    expect(count("deadline-warning")).toBe(hostChallenges.length);
    expect(count("immunity-result")).toBe(1);
    expect(count("recap")).toBe(1);
    expect(count("council-open")).toBe(1);
    expect(count("vote-reveal")).toBe(councils.length);
    expect(count("torch-out")).toBe(councils.length);
    expect(new Set(spoken.map((s) => s.key)).size).toBe(spoken.length);
    expect(spoken).toHaveLength(hostBeats(input).length);

    // Each heard on the tick its moment came, not later.
    for (const s of spoken) expect(s.heardAt - Date.parse(s.at)).toBeLessThan(MINUTE);

    // The order a week actually runs in.
    const first = (d: HostDutyId) => Math.min(...spoken.filter((s) => s.duty === d).map((s) => s.heardAt));
    const order = SEVEN.map(first);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("gets a torch out with nobody voting at all", async () => {
    const { councils } = await writtenWalk();
    expect(councils.length).toBeGreaterThan(0);
    for (const live of councils) {
      expect(live.council.status).toBe("settled");
      expect(live.outcome?.outIds.length).toBeGreaterThan(0);
      // The immune player is never the one going.
      expect(live.outcome?.outIds).not.toContain("ana");
    }
  });

  it("passes the guardrails on every line it says, model or written", async () => {
    for (const walk of [modelWalk, writtenWalk]) {
      const { spoken } = await walk();
      for (const s of spoken) {
        const check = checkHostLine(s.line);
        expect(check.ok, s.line).toBe(true);
        expect(check.hits, s.line).toHaveLength(0);
      }
    }
  });

  it("asks the model only for the judgement duties", async () => {
    const { spoken, asked } = await modelWalk();
    expect(new Set(asked.map((p) => p.duty))).toEqual(new Set(["immunity-result", "recap"]));
    for (const s of spoken) {
      expect(s.from).toBe(getDuty(s.duty)?.needs === "judgement" ? "model" : "written");
    }
  });

  it("runs the whole week on written lines when no model is configured", async () => {
    const { spoken } = await writtenWalk();
    expect(new Set(spoken.map((s) => s.duty))).toEqual(new Set(SEVEN));
    expect(spoken.every((s) => s.from === "written")).toBe(true);
  });

  it("opens the reading on the first vote", async () => {
    const { spoken } = await writtenWalk();
    expect(spoken.find((s) => s.duty === "vote-reveal")?.line).toBe("First vote.");
  });

  it("keeps the nudge private and reads the votes on the council screen", async () => {
    const { spoken } = await writtenWalk();
    for (const s of spoken) {
      if (s.duty === "deadline-warning") expect(s.surface).toBe("private");
      else if (s.duty === "vote-reveal") expect(s.surface).toBe("council-screen");
      else expect(s.surface).toBe("host-channel");
    }
  });
});

describe("what the host is handed", () => {
  const base: HostWeekInput = { period: week, players, councils: [] };

  it("does not nudge anybody when it cannot know who has entered", () => {
    expect(hostBeats(base).some((b) => b.duty === "deadline-warning")).toBe(false);
  });

  it("nudges only the players whose proof is not in", () => {
    const ref = `p${week.index}-c0`;
    const nudge = hostBeats({ ...base, submitted: { [ref]: ["ana", "ben"] } }).find((b) => b.key === `host-nudge-${ref}`);
    expect(nudge?.toIds).not.toContain("ana");
    expect(nudge?.toIds).toContain("cat");
  });

  it("announces no immunity until a challenge is scored", () => {
    expect(hostBeats(base).some((b) => b.duty === "immunity-result")).toBe(false);
  });

  it("never names a slow player in the host channel", () => {
    const beats = hostBeats({ ...base, submitted: { [`p${week.index}-c0`]: [] } });
    for (const b of beats.filter((x) => x.surface === "host-channel")) {
      expect(JSON.stringify(b.facts)).not.toMatch(/entered/i);
    }
  });

  it("lets a beat go stale rather than say old news", () => {
    const drop = hostBeats(base)[0];
    const at = Date.parse(drop.at);
    expect(dueHostBeats(base, at - 1).some((b) => b.key === drop.key)).toBe(false);
    expect(dueHostBeats(base, at).some((b) => b.key === drop.key)).toBe(true);
    expect(dueHostBeats(base, at + 3 * 60 * MINUTE).some((b) => b.key === drop.key)).toBe(false);
  });
});
