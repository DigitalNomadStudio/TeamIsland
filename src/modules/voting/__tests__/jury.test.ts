import { describe, expect, it } from "vitest";
import { castBallot, checkBallot, settleCouncil, throwDice } from "../council";
import { diceWords, juryIsOdd, jurySeats, juryTieOptions, jurySummary, juryWarning, openJuryCouncil, settleJury } from "../jury";
import type { Council, JurySeat } from "../types";

const AT = "2027-03-24T20:00:00.000Z";
const CAST = "2027-03-24T20:30:00.000Z";

/**
 * A Classic season as the PRD describes it: twenty players, torches out in
 * weeks one to seven. Weeks 1-4 go to Exile Island and compete, weeks 5-7 judge.
 */
function classicSeason() {
  const players: { id: string; status: string; leftAtPeriod?: number }[] = [];
  let n = 0;
  // Weeks 1-4: three a week in the early weeks, all to Exile.
  for (const period of [1, 1, 1, 2, 2, 2, 3, 3, 4, 4]) {
    players.push({ id: `p${++n}`, status: "exile", leftAtPeriod: period });
  }
  // Weeks 5-7: two a week, all to the jury.
  for (const period of [5, 5, 6, 6, 7, 7]) {
    players.push({ id: `p${++n}`, status: "jury", leftAtPeriod: period });
  }
  // The last three standing.
  const finalistIds = ["p17", "p18", "p19"];
  for (const id of finalistIds) players.push({ id, status: "finalist" });
  players.push({ id: "p20", status: "evacuated", leftAtPeriod: 3 });
  return { players, finalistIds, exileChampionId: "p1" };
}

const seat = (playerId: string, leftAtPeriod?: number, isExileChampion = false): JurySeat => ({
  playerId,
  leftAtPeriod,
  isExileChampion,
});

function castAll(council: Council, votes: Record<string, string>): Council {
  let out = council;
  for (const [voter, candidate] of Object.entries(votes)) {
    out = castBallot(out, voter, candidate, CAST).council;
  }
  return out;
}

describe("jurySeats", () => {
  it("seats the late exits and nobody else", () => {
    const { players, exileChampionId } = classicSeason();
    const seats = jurySeats({ players, exileChampionId });
    expect(seats.filter((s) => !s.isExileChampion).map((s) => s.playerId)).toEqual([
      "p11",
      "p12",
      "p13",
      "p14",
      "p15",
      "p16",
    ]);
  });

  it("leaves out an evacuated player, who gets no jury seat", () => {
    const { players, exileChampionId } = classicSeason();
    const seats = jurySeats({ players, exileChampionId });
    expect(seats.some((s) => s.playerId === "p20")).toBe(false);
  });

  it("leaves out the Exile players still competing", () => {
    const { players } = classicSeason();
    const seats = jurySeats({ players });
    expect(seats.some((s) => s.playerId === "p5")).toBe(false);
  });

  it("orders them by the week their torch went out", () => {
    const seats = jurySeats({
      players: [
        { id: "late", status: "jury", leftAtPeriod: 7 },
        { id: "early", status: "jury", leftAtPeriod: 5 },
        { id: "middle", status: "jury", leftAtPeriod: 6 },
      ],
    });
    expect(seats.map((s) => s.playerId)).toEqual(["early", "middle", "late"]);
  });

  it("gives the Exile champion the last seat, and flags it", () => {
    const { players, exileChampionId } = classicSeason();
    const seats = jurySeats({ players, exileChampionId });
    expect(seats[seats.length - 1]).toEqual({ playerId: "p1", isExileChampion: true });
    expect(seats.filter((s) => s.isExileChampion)).toHaveLength(1);
  });

  it("does not seat the champion twice if they were already a juror", () => {
    const seats = jurySeats({
      players: [{ id: "dual", status: "jury", leftAtPeriod: 6 }],
      exileChampionId: "dual",
    });
    expect(seats).toHaveLength(1);
  });

  it("makes a Classic jury seven, which is the whole point of the extra seat", () => {
    const { players, exileChampionId } = classicSeason();
    const seats = jurySeats({ players, exileChampionId });
    expect(seats).toHaveLength(7);
    expect(juryIsOdd(seats)).toBe(true);
  });

  it("is even without the champion, which is the tie the extra seat removes", () => {
    const { players } = classicSeason();
    expect(juryIsOdd(jurySeats({ players }))).toBe(false);
  });
});

describe("juryWarning", () => {
  it("says nothing when the jury is sound", () => {
    const { players, exileChampionId } = classicSeason();
    expect(juryWarning(jurySeats({ players, exileChampionId }), 3)).toBeNull();
  });

  it("warns when there is nobody on it yet", () => {
    expect(juryWarning([], 3)).toBe("There is nobody on the jury yet.");
  });

  it("warns when the Exile title is undecided, because that is the odd seat", () => {
    const { players } = classicSeason();
    expect(juryWarning(jurySeats({ players }), 3)).toBe(
      "The Exile Island champion has no seat yet, so the jury can tie.",
    );
  });

  it("warns when an evacuation has made it even", () => {
    const seats = [seat("a", 5), seat("b", 6), seat("c", 7), seat("x", undefined, true)];
    expect(juryWarning(seats, 3)).toBe(
      "The jury is even, so the vote can tie. Usually an evacuation did this.",
    );
  });

  it("warns when there are fewer jurors than finalists", () => {
    const seats = [seat("a", 7), seat("x", undefined, true)];
    expect(juryWarning(seats, 3)).toBe(
      "There are fewer jurors than finalists, so the vote may not separate them.",
    );
  });
});

describe("openJuryCouncil", () => {
  const open = () => {
    const { players, finalistIds, exileChampionId } = classicSeason();
    return openJuryCouncil({
      id: "jury-1",
      seasonId: "season-1",
      period: 8,
      at: AT,
      seats: jurySeats({ players, exileChampionId }),
      finalistIds,
    });
  };

  it("has the jurors voting and the finalists voted for", () => {
    const c = open();
    expect(c.kind).toBe("jury");
    expect(c.voterIds).toHaveLength(7);
    expect(c.candidateIds).toEqual(["p17", "p18", "p19"]);
    expect(c.immuneIds).toEqual([]);
  });

  it("keeps the two lists apart, so a self-vote is not even possible", () => {
    const c = open();
    expect(c.voterIds.some((id) => c.candidateIds.includes(id))).toBe(false);
  });

  it("drops a finalist who somehow turned up with a seat", () => {
    const c = openJuryCouncil({
      id: "jury-1",
      seasonId: "season-1",
      period: 8,
      at: AT,
      seats: [seat("p17", 7), seat("juror", 6)],
      finalistIds: ["p17", "p18"],
    });
    expect(c.voterIds).toEqual(["juror"]);
  });

  it("refuses a vote for somebody who is not a finalist", () => {
    const c = open();
    expect(checkBallot(c, "p11", "p12").reason).toBe("not-a-candidate");
  });

  it("refuses a finalist trying to vote for themselves", () => {
    const c = open();
    expect(checkBallot(c, "p17", "p18").reason).toBe("not-a-voter");
  });

  it("lets a juror name a finalist", () => {
    expect(checkBallot(open(), "p11", "p17")).toEqual({ ok: true });
  });
});

describe("settleJury", () => {
  const open = () => {
    const { players, finalistIds, exileChampionId } = classicSeason();
    return openJuryCouncil({
      id: "jury-1",
      seasonId: "season-1",
      period: 8,
      at: AT,
      seats: jurySeats({ players, exileChampionId }),
      finalistIds,
    });
  };

  it("crowns whoever the jury named most", () => {
    const voted = castAll(open(), {
      p11: "p17",
      p12: "p17",
      p13: "p17",
      p14: "p17",
      p15: "p18",
      p16: "p18",
      p1: "p19",
    });
    const outcome = settleJury(voted);
    expect(outcome.winnerId).toBe("p17");
    expect(outcome.tally[0]).toEqual({ candidateId: "p17", votes: 4 });
    expect(outcome.tiedIds).toEqual([]);
    expect(outcome.summary).toBe("4 votes to 2. The season belongs to them.");
  });

  it("lets the Exile champion's vote decide it, which is the whole idea", () => {
    const votes = { p11: "p17", p12: "p17", p13: "p17", p14: "p18", p15: "p18", p16: "p18" };
    expect(settleJury(castAll(open(), votes)).winnerId).toBeUndefined();
    expect(settleJury(castAll(open(), { ...votes, p1: "p18" })).winnerId).toBe("p18");
  });

  it("shows every finalist in the count, including one nobody named", () => {
    const voted = castAll(open(), { p11: "p17", p12: "p17", p13: "p18" });
    const outcome = settleJury(voted);
    expect(outcome.tally).toHaveLength(3);
    expect(outcome.tally.find((l) => l.candidateId === "p19")?.votes).toBe(0);
  });

  it("names the jurors who did not vote", () => {
    const voted = castAll(open(), { p11: "p17", p12: "p17" });
    expect(settleJury(voted).abstainedIds).toEqual(["p13", "p14", "p15", "p16", "p1"]);
  });

  it("reports a tie rather than shuffling for a winner", () => {
    const voted = castAll(open(), { p11: "p17", p12: "p18" });
    const outcome = settleJury(voted);
    expect(outcome.winnerId).toBeUndefined();
    expect(outcome.tiedIds).toEqual(["p17", "p18"]);
    expect(outcome.summary).toBe("The jury is split and the count cannot separate them.");
  });

  it("has no winner when the jury cast nothing at all", () => {
    const outcome = settleJury(open());
    expect(outcome.winnerId).toBeUndefined();
    expect(outcome.tiedIds).toEqual(["p17", "p18", "p19"]);
  });

  it("cannot tie on a seven-seat jury when the finalists are two", () => {
    const { players, finalistIds, exileChampionId } = classicSeason();
    const seats = jurySeats({ players, exileChampionId });
    const jurors = seats.map((s) => s.playerId);

    // The PRD's reasoning — an odd jury cannot tie — holds for a head to head.
    for (let split = 0; split <= 7; split++) {
      const votes: Record<string, string> = {};
      jurors.forEach((j, i) => {
        votes[j] = i < split ? finalistIds[0] : finalistIds[1];
      });
      const council = openJuryCouncil({
        id: "jury-1",
        seasonId: "season-1",
        period: 8,
        at: AT,
        seats,
        finalistIds,
      });
      const outcome = settleJury(castAll(council, votes));
      expect(outcome.winnerId, `split ${split}`).toBeDefined();
      expect(outcome.tiedIds, `split ${split}`).toEqual([]);
    }
  });
});

/**
 * The PRD says the jury cannot tie because it is odd. That is true of a head to
 * head and not true of three finalists: seven votes split 3-3-1 ties, and
 * `finalistCount` is a setup choice of 2 or 3.
 *
 * These tests pin the real behaviour rather than the claim. The rule itself is
 * Les's to make and is listed in the module README as still open.
 */
describe("three finalists reopen the tie the odd seat was meant to close", () => {
  const sevenSeatJury = () => {
    const { players, finalistIds, exileChampionId } = classicSeason();
    return {
      finalistIds,
      council: openJuryCouncil({
        id: "jury-1",
        seasonId: "season-1",
        period: 8,
        at: AT,
        seats: jurySeats({ players, exileChampionId }),
        finalistIds,
      }),
    };
  };

  it("ties three all with one to spare, on a jury that is correctly odd", () => {
    const { council } = sevenSeatJury();
    const voted = castAll(council, {
      p11: "p17",
      p12: "p17",
      p13: "p17",
      p14: "p18",
      p15: "p18",
      p16: "p18",
      p1: "p19",
    });
    const outcome = settleJury(voted);
    expect(council.voterIds).toHaveLength(7);
    expect(outcome.winnerId).toBeUndefined();
    expect(outcome.tiedIds).toEqual(["p17", "p18"]);
  });

  it("separates them whenever one finalist is clear, which is the usual case", () => {
    const { council } = sevenSeatJury();
    const voted = castAll(council, {
      p11: "p17",
      p12: "p17",
      p13: "p17",
      p14: "p17",
      p15: "p18",
      p16: "p18",
      p1: "p19",
    });
    expect(settleJury(voted).winnerId).toBe("p17");
  });

  it("warns nobody about it yet, which is the gap", () => {
    const { players, exileChampionId } = classicSeason();
    expect(juryWarning(jurySeats({ players, exileChampionId }), 3)).toBeNull();
  });
});

describe("the dice, for a jury level after its revote", () => {
  it("only the tied throw, the larger number wins, and level throws go again", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { picked, throws } = throwDice(["c", "a", "b"], 1, seed);
      expect(picked).toHaveLength(1);
      expect(throws.length).toBeGreaterThan(0);
      for (const r of throws.flatMap((t) => t.rolls)) {
        expect(r.roll).toBeGreaterThanOrEqual(1);
        expect(r.roll).toBeLessThanOrEqual(6);
      }
      // Each throw after the first is only those level at the top of the one before.
      throws.slice(1).forEach((t, i) => {
        const before = throws[i].rolls;
        const top = Math.max(...before.map((r) => r.roll));
        expect(t.rolls.map((r) => r.playerId)).toEqual(before.filter((r) => r.roll === top).map((r) => r.playerId));
      });
      const last = throws.at(-1)!.rolls;
      const top = Math.max(...last.map((r) => r.roll));
      expect(last.filter((r) => r.roll === top).map((r) => r.playerId)).toEqual(picked);
    }
  });

  it("throws the same way every time from the same council, so it can be checked", () => {
    expect(throwDice(["a", "b"], 1, 42)).toEqual(throwDice(["b", "a"], 1, 42));
  });

  it("goes again at least sometimes, and nobody wins more than their share", () => {
    const wins = { a: 0, b: 0 };
    let again = 0;
    for (let seed = 1; seed <= 600; seed++) {
      const { picked, throws } = throwDice(["a", "b"], 1, seed);
      wins[picked[0] as "a" | "b"]++;
      if (throws.length > 1) again++;
    }
    expect(again).toBeGreaterThan(50);
    expect(wins.a).toBeGreaterThan(220);
    expect(wins.b).toBeGreaterThan(220);
  });

  it("settles a jury revote that is still level, and says so", () => {
    const council: Council = {
      ...openJuryCouncil({ id: "finale", seasonId: "s", period: 9, at: "2027-04-01T09:00:00.000Z", finalistIds: ["a", "b"], seats: [{ playerId: "j1" }, { playerId: "j2" }] as JurySeat[] }),
      status: "revote",
      revoteRound: 1,
      revoteCandidateIds: ["a", "b"],
      revoteSlots: 1,
      settledOutIds: [],
      ballots: [
        { councilId: "finale", voterId: "j1", candidateId: "a", round: 1, castAt: "2027-04-01T09:01:00.000Z" },
        { councilId: "finale", voterId: "j2", candidateId: "b", round: 1, castAt: "2027-04-01T09:01:00.000Z" },
      ],
    };
    const outcome = settleCouncil(council, juryTieOptions({ seed: 5 }));
    expect(outcome.tieBreak).toBe("dice");
    expect(outcome.outIds).toHaveLength(1);
    expect(jurySummary(outcome)).toMatch(/threw the dice/);
    expect(diceWords([{ rolls: [{ playerId: "a", roll: 4 }, { playerId: "b", roll: 4 }] }, { rolls: [{ playerId: "a", roll: 2 }, { playerId: "b", roll: 5 }] }], (id) => id.toUpperCase())).toBe(
      "A 4, B 4. Again: A 2, B 5.",
    );
  });
});
