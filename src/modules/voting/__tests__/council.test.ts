import { describe, expect, it } from "vitest";
import {
  ballotsForRound,
  castBallot,
  checkBallot,
  closeCouncil,
  DEFAULT_TIE_BREAK,
  openCouncil,
  openRevote,
  revealOrder,
  revealSteps,
  settleCouncil,
  standingCandidates,
  tally,
  type OpenCouncilArgs,
} from "../council";
import type { Council } from "../types";

const AT = "2027-02-10T20:00:00.000Z";
const CAST = "2027-02-10T20:05:00.000Z";

const makeCouncil = (overrides: Partial<OpenCouncilArgs> = {}): Council =>
  openCouncil({
    id: "council-1",
    seasonId: "season-1",
    period: 3,
    at: AT,
    voterIds: ["ana", "bo", "cas", "dev", "eli"],
    ...overrides,
  });

/** Cast a whole room's votes at once: { voter: candidate }. */
function castAll(council: Council, votes: Record<string, string>): Council {
  let out = council;
  for (const [voter, candidate] of Object.entries(votes)) {
    out = castBallot(out, voter, candidate, CAST).council;
  }
  return out;
}

const players = (reputations: Record<string, number>) =>
  Object.entries(reputations).map(([id, reputation]) => ({ id, reputation }));

describe("openCouncil", () => {
  it("defaults the candidates to the voters and one torch out", () => {
    const c = makeCouncil();
    expect(c.candidateIds).toEqual(c.voterIds);
    expect(c.eliminations).toBe(1);
    expect(c.status).toBe("open");
    expect(c.revoteRound).toBe(0);
    expect(c.ballots).toEqual([]);
  });

  it("dedupes the lists, because a roster can hand us the same player twice", () => {
    const c = makeCouncil({ voterIds: ["ana", "ana", "bo"], immuneIds: ["bo", "bo"] });
    expect(c.voterIds).toEqual(["ana", "bo"]);
    expect(c.immuneIds).toEqual(["bo"]);
  });

  it("never opens a council that sends nobody out", () => {
    expect(makeCouncil({ eliminations: 0 }).eliminations).toBe(1);
    expect(makeCouncil({ eliminations: -4 }).eliminations).toBe(1);
  });

  it("keeps the tribe on it pre-merge and leaves it off after", () => {
    expect(makeCouncil({ tribeId: "tribe-1" }).tribeId).toBe("tribe-1");
    expect(makeCouncil().tribeId).toBeUndefined();
  });
});

describe("standingCandidates", () => {
  it("drops whoever holds immunity", () => {
    const c = makeCouncil({ immuneIds: ["cas"] });
    expect(standingCandidates(c)).toEqual(["ana", "bo", "dev", "eli"]);
  });
});

describe("checkBallot", () => {
  it("lets an ordinary vote through", () => {
    expect(checkBallot(makeCouncil(), "ana", "bo")).toEqual({ ok: true });
  });

  it("refuses a vote once council has settled", () => {
    const c = closeCouncil(makeCouncil());
    expect(checkBallot(c, "ana", "bo").reason).toBe("council-closed");
  });

  it("refuses somebody who is not voting here", () => {
    expect(checkBallot(makeCouncil(), "stranger", "bo").reason).toBe("not-a-voter");
  });

  it("refuses a player who is not at this council", () => {
    expect(checkBallot(makeCouncil(), "ana", "stranger").reason).toBe("not-a-candidate");
  });

  it("refuses a vote against immunity", () => {
    const c = makeCouncil({ immuneIds: ["bo"] });
    expect(checkBallot(c, "ana", "bo").reason).toBe("candidate-immune");
  });

  it("refuses a self-vote", () => {
    expect(checkBallot(makeCouncil(), "ana", "ana").reason).toBe("self-vote");
  });

  it("carries a message a player can read, and never names another vote", () => {
    const check = checkBallot(makeCouncil({ immuneIds: ["bo"] }), "ana", "bo");
    expect(check.message).toBe("They hold immunity tonight. Pick somebody else.");
  });
});

describe("castBallot", () => {
  it("records a good ballot", () => {
    const { council, check } = castBallot(makeCouncil(), "ana", "bo", CAST);
    expect(check.ok).toBe(true);
    expect(council.ballots).toEqual([
      { councilId: "council-1", voterId: "ana", candidateId: "bo", castAt: CAST, round: 0 },
    ]);
  });

  it("changes your mind rather than stacking a second vote", () => {
    let c = makeCouncil();
    c = castBallot(c, "ana", "bo", CAST).council;
    c = castBallot(c, "ana", "cas", CAST).council;
    expect(c.ballots).toHaveLength(1);
    expect(c.ballots[0].candidateId).toBe("cas");
  });

  it("leaves the council untouched when the ballot is refused", () => {
    const before = makeCouncil();
    const { council, check } = castBallot(before, "ana", "ana", CAST);
    expect(check.ok).toBe(false);
    expect(council).toBe(before);
  });
});

describe("tally", () => {
  it("shows every candidate, including the ones nobody named", () => {
    const c = castAll(makeCouncil(), { ana: "dev", bo: "dev" });
    const lines = tally(ballotsForRound(c), standingCandidates(c));
    expect(lines[0]).toEqual({ candidateId: "dev", votes: 2 });
    expect(lines.map((l) => l.candidateId).sort()).toEqual(["ana", "bo", "cas", "dev", "eli"]);
    expect(lines.filter((l) => l.votes === 0)).toHaveLength(4);
  });

  it("breaks an equal count by id, so the order never wobbles between runs", () => {
    const c = castAll(makeCouncil(), { ana: "dev", bo: "cas" });
    const once = tally(ballotsForRound(c), standingCandidates(c));
    const twice = tally([...ballotsForRound(c)].reverse(), standingCandidates(c));
    expect(once).toEqual(twice);
  });
});

describe("the reveal", () => {
  it("reads the same order every time for a seed, and a different one for another", () => {
    const c = castAll(makeCouncil(), { ana: "dev", bo: "dev", cas: "dev", dev: "ana", eli: "ana" });
    const ballots = ballotsForRound(c);
    expect(revealOrder(ballots, 7).map((b) => b.voterId)).toEqual(
      revealOrder(ballots, 7).map((b) => b.voterId),
    );
    expect(revealOrder(ballots, 7)).not.toEqual(revealOrder(ballots, 99));
  });

  it("does not drop or invent a ballot while shuffling", () => {
    const c = castAll(makeCouncil(), { ana: "dev", bo: "dev", cas: "dev", dev: "ana", eli: "ana" });
    const ballots = ballotsForRound(c);
    expect(revealOrder(ballots, 42).map((b) => b.voterId).sort()).toEqual(
      ballots.map((b) => b.voterId).sort(),
    );
  });

  it("builds a step per ballot with the count as it stands", () => {
    const c = castAll(makeCouncil(), { ana: "dev", bo: "dev", cas: "dev", dev: "ana", eli: "ana" });
    const steps = revealSteps(c, 7);
    expect(steps).toHaveLength(5);
    expect(steps.map((s) => s.index)).toEqual([1, 2, 3, 4, 5]);
    const last = steps[4].runningTally;
    expect(last[0]).toEqual({ candidateId: "dev", votes: 3 });
    expect(last.find((l) => l.candidateId === "ana")?.votes).toBe(2);
  });

  it("never calls it decisive on the first ballot of five", () => {
    const c = castAll(makeCouncil(), { ana: "dev", bo: "dev", cas: "dev", dev: "ana", eli: "ana" });
    expect(revealSteps(c, 7)[0].decisive).toBe(false);
  });

  it("calls it decisive once nothing unread can change who goes", () => {
    const c = castAll(makeCouncil(), { ana: "dev", bo: "dev", cas: "dev", dev: "ana", eli: "ana" });
    const steps = revealSteps(c, 7);
    expect(steps[steps.length - 1].decisive).toBe(true);
  });

  it("stays undecided to the last ballot when the count is level", () => {
    const c = castAll(makeCouncil(), { ana: "dev", bo: "dev", cas: "ana", dev: "ana" });
    expect(revealSteps(c, 7).every((s) => !s.decisive)).toBe(true);
  });
});

describe("settleCouncil", () => {
  it("sends out the player the room named", () => {
    const c = castAll(makeCouncil(), { ana: "dev", bo: "dev", cas: "dev", dev: "ana", eli: "ana" });
    const outcome = settleCouncil(c);
    expect(outcome.outIds).toEqual(["dev"]);
    expect(outcome.needsRevote).toBe(false);
    expect(outcome.tiedIds).toEqual([]);
    expect(outcome.tieBreak).toBeUndefined();
  });

  it("counts whoever did not vote, because a no-show is not a vote", () => {
    const c = castAll(makeCouncil(), { ana: "dev", bo: "dev" });
    expect(settleCouncil(c).abstainedIds).toEqual(["cas", "dev", "eli"]);
  });

  it("sends two out on a double elimination", () => {
    const c = makeCouncil({ voterIds: ["ana", "bo", "cas", "dev", "eli", "fin"], eliminations: 2 });
    const voted = castAll(c, { ana: "eli", bo: "eli", cas: "eli", dev: "fin", eli: "fin", fin: "ana" });
    const outcome = settleCouncil(voted);
    expect(outcome.outIds).toEqual(["eli", "fin"]);
    expect(outcome.needsRevote).toBe(false);
  });

  it("never sends out a player holding immunity, even if the room tries", () => {
    const c = makeCouncil({ immuneIds: ["dev"] });
    const voted = castAll(c, { ana: "dev", bo: "dev", cas: "bo" });
    const outcome = settleCouncil(voted);
    expect(outcome.outIds).toEqual(["bo"]);
    expect(outcome.tally.some((l) => l.candidateId === "dev")).toBe(false);
  });

  it("calls a revote when the count is level", () => {
    const c = castAll(makeCouncil(), { ana: "dev", bo: "dev", cas: "ana", dev: "ana" });
    const outcome = settleCouncil(c);
    expect(outcome.needsRevote).toBe(true);
    expect(outcome.tieBreak).toBe("revote");
    expect(outcome.tiedIds.sort()).toEqual(["ana", "dev"]);
    expect(outcome.outIds).toEqual([]);
  });

  it("keeps a torch that was clearly out when only the last place is level", () => {
    const c = makeCouncil({ voterIds: ["ana", "bo", "cas", "dev", "eli", "fin"], eliminations: 2 });
    // eli on three, bo and fin on one each: the second place cannot be separated.
    const voted = castAll(c, { ana: "eli", bo: "eli", cas: "eli", dev: "bo", eli: "fin" });
    const outcome = settleCouncil(voted);
    expect(outcome.outIds).toEqual(["eli"]);
    expect(outcome.needsRevote).toBe(true);
    expect(outcome.tiedIds.sort()).toEqual(["bo", "fin"]);
  });

  it("runs the vote again when nobody cast a ballot at all", () => {
    const outcome = settleCouncil(makeCouncil());
    expect(outcome.needsRevote).toBe(true);
    expect(outcome.summary).toBe("No ballots were cast. The vote runs again.");
    expect(outcome.abstainedIds).toHaveLength(5);
  });

  it("defaults to a revote before anything else", () => {
    expect(DEFAULT_TIE_BREAK).toBe("revote-then-reputation");
  });

  it("skips the revote and uses the ladder when the season asks it to", () => {
    const c = castAll(makeCouncil(), { ana: "dev", bo: "dev", cas: "ana", dev: "ana" });
    const outcome = settleCouncil(c, {
      rule: "reputation",
      players: players({ ana: 12, bo: 4, cas: 9, dev: 3, eli: 7 }),
    });
    expect(outcome.outIds).toEqual(["dev"]);
    expect(outcome.tieBreak).toBe("reputation");
    expect(outcome.needsRevote).toBe(false);
    expect(outcome.summary).toContain("the ladder settled it");
  });

  it("falls to a seeded draw when the ladder is level too", () => {
    const c = castAll(makeCouncil(), { ana: "dev", bo: "dev", cas: "ana", dev: "ana" });
    const opts = { rule: "reputation" as const, players: players({ ana: 5, dev: 5 }), seed: 3 };
    const outcome = settleCouncil(c, opts);
    expect(outcome.tieBreak).toBe("draw");
    expect(outcome.outIds).toHaveLength(1);
    expect(["ana", "dev"]).toContain(outcome.outIds[0]);
    expect(settleCouncil(c, opts).outIds).toEqual(outcome.outIds);
    expect(outcome.summary).toContain("went to a draw");
  });

  it("falls to a draw when nobody has a score on the ladder yet", () => {
    const c = castAll(makeCouncil(), { ana: "dev", bo: "dev", cas: "ana", dev: "ana" });
    const outcome = settleCouncil(c, { rule: "reputation", seed: 11 });
    expect(outcome.tieBreak).toBe("draw");
    expect(outcome.outIds).toHaveLength(1);
  });
});

describe("the revote", () => {
  it("narrows the room to the untied voting on the tied", () => {
    const first = castAll(makeCouncil(), { ana: "dev", bo: "dev", cas: "ana", dev: "ana" });
    const revote = openRevote(first, settleCouncil(first));

    expect(revote.status).toBe("revote");
    expect(revote.revoteRound).toBe(1);
    expect(revote.revoteCandidateIds?.sort()).toEqual(["ana", "dev"]);
    expect(checkBallot(revote, "ana", "dev").reason).toBe("sitting-out-revote");
    expect(checkBallot(revote, "bo", "cas").reason).toBe("not-a-candidate");
    expect(checkBallot(revote, "bo", "dev")).toEqual({ ok: true });
  });

  it("keeps the first round's ballots and counts the second on its own", () => {
    const first = castAll(makeCouncil(), { ana: "dev", bo: "dev", cas: "ana", dev: "ana" });
    let revote = openRevote(first, settleCouncil(first));
    revote = castAll(revote, { bo: "dev", cas: "dev", eli: "ana" });

    expect(revote.ballots).toHaveLength(7);
    expect(ballotsForRound(revote, 0)).toHaveLength(4);
    expect(ballotsForRound(revote, 1)).toHaveLength(3);

    const outcome = settleCouncil(revote);
    expect(outcome.outIds).toEqual(["dev"]);
    expect(outcome.needsRevote).toBe(false);
    expect(outcome.summary).toContain("second vote");
  });

  it("only counts the untied as able to abstain on a revote", () => {
    const first = castAll(makeCouncil(), { ana: "dev", bo: "dev", cas: "ana", dev: "ana" });
    const revote = openRevote(first, settleCouncil(first));
    const outcome = settleCouncil(revote);
    expect(outcome.abstainedIds.sort()).toEqual(["bo", "cas", "eli"]);
  });

  it("goes to the ladder rather than a third vote when the revote ties as well", () => {
    const first = castAll(makeCouncil(), { ana: "dev", bo: "dev", cas: "ana", dev: "ana" });
    let revote = openRevote(first, settleCouncil(first));
    revote = castAll(revote, { bo: "dev", cas: "ana" });

    const outcome = settleCouncil(revote, {
      players: players({ ana: 12, bo: 4, cas: 9, dev: 3, eli: 7 }),
    });
    expect(outcome.needsRevote).toBe(false);
    expect(outcome.tieBreak).toBe("reputation");
    expect(outcome.outIds).toEqual(["dev"]);
  });

  it("leaves the already-settled torch out of the revote's places", () => {
    const c = makeCouncil({ voterIds: ["ana", "bo", "cas", "dev", "eli", "fin"], eliminations: 2 });
    const first = castAll(c, { ana: "eli", bo: "eli", cas: "eli", dev: "bo", eli: "fin" });
    const revote = openRevote(first, settleCouncil(first));
    expect(revote.revoteSlots).toBe(1);
    expect(revote.revoteCandidateIds?.sort()).toEqual(["bo", "fin"]);
  });
});

describe("closeCouncil", () => {
  it("locks it so nothing more can be cast", () => {
    const c = closeCouncil(castAll(makeCouncil(), { ana: "dev" }));
    expect(c.status).toBe("settled");
    expect(castBallot(c, "bo", "dev", CAST).check.reason).toBe("council-closed");
  });
});

/**
 * Found by the end-to-end season walk, which asked a merged council to send
 * three out, got a tie on the last place, and came back from the revote holding
 * only the one the second vote settled. A caller had to stitch the two rounds
 * together itself, which is how a screen ends up sending one torch out instead
 * of three.
 */
describe("a revote still names every torch going out", () => {
  const sixPlayers = () =>
    makeCouncil({ voterIds: ["ana", "bo", "cas", "dev", "eli", "fin"], eliminations: 2 });

  it("carries the torch the first count settled through to the revote's outcome", () => {
    // eli on three and clearly out; bo and fin level on one each for the last place.
    const first = castAll(sixPlayers(), {
      ana: "eli",
      bo: "eli",
      cas: "eli",
      dev: "bo",
      eli: "fin",
    });
    const firstOutcome = settleCouncil(first);
    expect(firstOutcome.outIds).toEqual(["eli"]);
    expect(firstOutcome.needsRevote).toBe(true);

    let revote = openRevote(first, firstOutcome);
    expect(revote.settledOutIds).toEqual(["eli"]);
    expect(revote.revoteSlots).toBe(1);

    revote = castAll(revote, { ana: "fin", cas: "fin", dev: "bo" });
    const outcome = settleCouncil(revote);

    expect(outcome.needsRevote).toBe(false);
    expect(outcome.outIds).toEqual(["eli", "fin"]);
    expect(outcome.outIds).toHaveLength(revote.eliminations);
  });

  it("carries it through a tie-break on the revote as well", () => {
    const first = castAll(sixPlayers(), {
      ana: "eli",
      bo: "eli",
      cas: "eli",
      dev: "bo",
      eli: "fin",
    });
    let revote = openRevote(first, settleCouncil(first));
    revote = castAll(revote, { ana: "fin", cas: "bo" });

    const outcome = settleCouncil(revote, {
      players: players({ bo: 2, fin: 40 }),
    });
    expect(outcome.tieBreak).toBe("reputation");
    expect(outcome.outIds).toEqual(["eli", "bo"]);
  });

  it("carries it through even when the revote draws no ballots at all", () => {
    const first = castAll(sixPlayers(), {
      ana: "eli",
      bo: "eli",
      cas: "eli",
      dev: "bo",
      eli: "fin",
    });
    const revote = openRevote(first, settleCouncil(first));
    const outcome = settleCouncil(revote, { rule: "reputation", players: players({ bo: 1, fin: 9 }) });
    expect(outcome.outIds).toEqual(["eli", "bo"]);
  });

  it("keeps the first count's outcome untouched when there is no revote", () => {
    const clean = castAll(sixPlayers(), {
      ana: "eli",
      bo: "eli",
      cas: "eli",
      dev: "fin",
      eli: "fin",
    });
    expect(settleCouncil(clean).outIds).toEqual(["eli", "fin"]);
  });
});
