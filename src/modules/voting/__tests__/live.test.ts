import { describe, expect, it } from "vitest";
import {
  advanceLive,
  ballotKey,
  castLiveBallot,
  councilsTonight,
  idolRefusal,
  openLive,
  needsAdvance,
  votesDue,
  votingOpen,
  type Ballot,
  type LiveCouncil,
} from "@/modules/voting";

const OPEN_AT = Date.parse("2027-02-10T09:00:00.000Z");
const TIMING = { votingMs: 60_000, revoteMs: 30_000, revealEveryMs: 1_000 };
const CLOSE = OPEN_AT + TIMING.votingMs;

function council(voters: string[], immune: string[] = [], eliminations = 1) {
  const [made] = councilsTonight({
    seasonId: "s1",
    period: 3,
    at: new Date(OPEN_AT).toISOString(),
    eliminations,
    players: voters.map((id) => ({ id })),
    immuneIds: immune,
  });
  return openLive({ council: made, openedAtMs: OPEN_AT, seed: 11, timing: TIMING });
}

/** Cast every vote through the module, as the server would, keyed so a change overwrites. */
function cast(live: LiveCouncil, votes: [string, string][], at = OPEN_AT + 1_000): Ballot[] {
  const store = new Map<string, Ballot>();
  for (const [voter, candidate] of votes) {
    const { ballot, check } = castLiveBallot(live, voter, candidate, at);
    expect(check.ok, `${voter} → ${candidate}: ${check.message}`).toBe(true);
    store.set(ballotKey(ballot!), ballot!);
  }
  return [...store.values()];
}

/** Run the clock forward a second at a time until the council stops changing state. */
function runTo(live: LiveCouncil, ballots: Ballot[], untilMs: number) {
  let current = live;
  let out: string[] | undefined;
  for (let t = OPEN_AT; t <= untilMs; t += 500) {
    const r = advanceLive(current, ballots, t);
    current = r.live;
    out = r.settledOutIds ?? out;
  }
  return { live: current, out };
}

const FIVE = ["ana", "ben", "cal", "dee", "eli"];

describe("a live council on the clock", () => {
  it("takes votes until the close, and refuses them after", () => {
    const live = council(FIVE);
    expect(votingOpen(live, CLOSE - 1)).toBe(true);
    expect(votingOpen(live, CLOSE)).toBe(false);
    expect(castLiveBallot(live, "ana", "ben", CLOSE - 1).check.ok).toBe(true);
    const late = castLiveBallot(live, "ana", "ben", CLOSE);
    expect(late.check.reason).toBe("council-closed");
    expect(late.ballot).toBeUndefined();
  });

  it("still refuses what a council on one phone refuses", () => {
    const live = council(FIVE, ["cal"]);
    expect(castLiveBallot(live, "ana", "ana", OPEN_AT).check.reason).toBe("self-vote");
    expect(castLiveBallot(live, "ana", "cal", OPEN_AT).check.reason).toBe("candidate-immune");
    expect(castLiveBallot(live, "zed", "ben", OPEN_AT).check.reason).toBe("not-a-voter");
  });

  it("keys a changed vote onto the same document", () => {
    const live = council(FIVE);
    const first = castLiveBallot(live, "ana", "ben", OPEN_AT).ballot!;
    const second = castLiveBallot(live, "ana", "cal", OPEN_AT + 5).ballot!;
    expect(ballotKey(first)).toBe(ballotKey(second));
  });

  it("does nothing before the close", () => {
    const live = council(FIVE);
    const ballots = cast(live, [["ana", "ben"]]);
    const r = advanceLive(live, ballots, CLOSE - 1);
    expect(r.changed).toBe(false);
    expect(r.live).toBe(live);
  });

  it("reads one vote a beat, starting a beat after the close", () => {
    const live = council(FIVE);
    const ballots = cast(live, [["ana", "ben"], ["ben", "cal"], ["cal", "ben"], ["dee", "ben"], ["eli", "cal"]]);
    const atClose = advanceLive(live, ballots, CLOSE).live;
    expect(atClose.reveal?.total).toBe(5);
    expect(atClose.reveal?.revealed).toHaveLength(0);
    expect(advanceLive(live, ballots, CLOSE + 999).live.reveal?.revealed).toHaveLength(0);
    expect(advanceLive(live, ballots, CLOSE + 1_000).live.reveal?.revealed).toHaveLength(1);
    expect(advanceLive(live, ballots, CLOSE + 3_500).live.reveal?.revealed).toHaveLength(3);
    expect(votesDue(atClose.reveal!, 1_000, CLOSE + 60_000)).toBe(5);
  });

  it("lands in the same place whether it is ticked every half second or once, late", () => {
    const live = council(FIVE);
    const ballots = cast(live, [["ana", "ben"], ["ben", "cal"], ["cal", "ben"], ["dee", "ben"], ["eli", "cal"]]);
    const at = CLOSE + 3_200;
    const stepped = runTo(live, ballots, at).live;
    const jumped = advanceLive(live, ballots, at).live;
    expect(jumped).toEqual(stepped);
  });

  it("changes nothing when asked twice at the same moment", () => {
    const live = council(FIVE);
    const ballots = cast(live, [["ana", "ben"], ["ben", "cal"], ["cal", "ben"]]);
    const once = advanceLive(live, ballots, CLOSE + 2_000);
    const twice = advanceLive(once.live, ballots, CLOSE + 2_000);
    expect(twice.changed).toBe(false);
    expect(twice.live).toBe(once.live);
  });

  it("settles a beat after the last vote and names who goes", () => {
    const live = council(FIVE);
    const ballots = cast(live, [["ana", "ben"], ["ben", "cal"], ["cal", "ben"], ["dee", "ben"], ["eli", "cal"]]);
    const beforeBeat = advanceLive(live, ballots, CLOSE + 5_999);
    expect(beforeBeat.live.council.status).toBe("open");
    const settled = advanceLive(live, ballots, CLOSE + 6_000);
    expect(settled.settledOutIds).toEqual(["ben"]);
    expect(settled.live.council.status).toBe("settled");
    expect(settled.live.outcome?.outIds).toEqual(["ben"]);
    expect(settled.live.reveal).toBeUndefined();
    expect(settled.live.rounds).toHaveLength(1);
    // Settled stays settled.
    expect(advanceLive(settled.live, ballots, CLOSE + 99_000).changed).toBe(false);
  });

  it("runs a revote on a level count and keeps whoever the first count sent out", () => {
    // Two go tonight. Ben is clear on three; Cal and Eli are level on one each.
    const live = council(["ana", "ben", "cal", "dee", "eli"], [], 2);
    const ballots = cast(live, [["ana", "ben"], ["cal", "ben"], ["eli", "ben"], ["ben", "cal"], ["dee", "eli"]]);
    const first = runTo(live, ballots, CLOSE + 7_000);
    expect(first.live.council.status).toBe("revote");
    expect(first.out).toBeUndefined();
    expect(first.live.council.settledOutIds).toEqual(["ben"]);
    expect(first.live.rounds[0].outcome.needsRevote).toBe(true);
    const tied = first.live.council.revoteCandidateIds!;
    expect(tied).toEqual(expect.arrayContaining(["cal", "eli"]));

    // The untied vote again, and only for the tied.
    const reopened = Date.parse(first.live.closesAt);
    const voters = first.live.council.voterIds.filter((v) => !tied.includes(v));
    expect(castLiveBallot(first.live, tied[0], tied[1], reopened - 10).check.reason).toBe(
      "sitting-out-revote",
    );
    const revoteBallots = voters.map(
      (v) => castLiveBallot(first.live, v, "eli", reopened - 10).ballot!,
    );
    let current = first.live;
    let out: string[] | undefined;
    for (let t = reopened; t <= reopened + 60_000; t += 500) {
      const r = advanceLive(current, [...ballots, ...revoteBallots], t);
      current = r.live;
      out = r.settledOutIds ?? out;
    }
    expect(current.council.status).toBe("settled");
    expect(out).toEqual(["ben", "eli"]);
    expect(current.rounds).toHaveLength(2);
  });

  it("settles a council nobody voted at without jamming", () => {
    const live = council(FIVE);
    let current = live;
    for (let t = CLOSE; t < CLOSE + 10 * 60_000; t += 500) current = advanceLive(current, [], t).live;
    expect(current.council.status).toBe("settled");
    expect(current.outcome?.outIds).toHaveLength(1);
  });

  it("never puts a voter's name in the readable document", () => {
    const live = council(FIVE);
    const ballots = cast(live, [["ana", "ben"], ["ben", "cal"], ["cal", "ben"], ["dee", "ben"], ["eli", "cal"]]);
    const snapshots = [CLOSE, CLOSE + 2_000, CLOSE + 6_000].map(
      (t) => advanceLive(live, ballots, t).live,
    );
    for (const doc of snapshots) {
      const text = JSON.stringify(doc);
      // voterIds, the list of who is at council, is fine. A ballot's voter is not.
      expect(text).not.toContain('"voterId"');
      expect(text).not.toContain('"ballots"');
      expect(text).not.toContain('"castAt"');
      expect(text).not.toContain("abstainedIds");
    }
  });

  it("says it needs a tick exactly when a tick would change something", () => {
    const live = council(FIVE, [], 2);
    const ballots = cast(live, [["ana", "ben"], ["ben", "cal"], ["cal", "ben"], ["dee", "eli"], ["eli", "cal"]]);
    let current = live;
    for (let t = OPEN_AT; t < CLOSE + 5 * 60_000; t += 250) {
      const r = advanceLive(current, ballots, t);
      expect(needsAdvance(current, t), `at +${t - OPEN_AT}ms`).toBe(r.changed);
      current = r.live;
    }
  });

  it("never shows a vote before its beat", () => {
    const live = council(FIVE);
    const ballots = cast(live, [["ana", "ben"], ["ben", "cal"], ["cal", "ben"], ["dee", "ben"], ["eli", "cal"]]);
    const doc = advanceLive(live, ballots, CLOSE + 2_500).live;
    expect(doc.reveal?.revealed).toHaveLength(2);
    expect(doc.outcome).toBeUndefined();
  });
});

describe("which councils a night opens", () => {
  const players = [
    { id: "a1", tribeId: "sun" },
    { id: "a2", tribeId: "sun" },
    { id: "a3", tribeId: "sun" },
    { id: "b1", tribeId: "moon" },
    { id: "b2", tribeId: "moon" },
  ];
  const base = { seasonId: "s1", period: 2, at: "2027-02-03T09:00:00.000Z", players };

  it("opens one council for the whole season once the tribes are one", () => {
    const made = councilsTonight({ ...base, eliminations: 1 });
    expect(made).toHaveLength(1);
    expect(made[0]).toMatchObject({ id: "p2", tribeId: undefined });
    expect(made[0].voterIds).toHaveLength(5);
  });

  it("opens only the losing tribe's council before that", () => {
    const made = councilsTonight({ ...base, eliminations: 1, losingTribeId: "sun" });
    expect(made).toHaveLength(1);
    expect(made[0]).toMatchObject({ id: "p2-sun", tribeId: "sun", voterIds: ["a1", "a2", "a3"], candidateIds: ["a1", "a2", "a3"] });
  });

  it("brings the other tribe in when the losers are too few to vote alone", () => {
    const [made] = councilsTonight({ ...base, eliminations: 1, losingTribeId: "moon" });
    expect(made.id).toBe("p2");
    expect(made.voterIds).toHaveLength(5);
  });

  it("passes immunity through", () => {
    const [made] = councilsTonight({ ...base, eliminations: 1, immuneIds: ["a2"] });
    expect(made.immuneIds).toEqual(["a2"]);
  });
});

describe("a hidden idol at council", () => {
  /** The same clock, with the idols that were played. */
  function run(live: LiveCouncil, ballots: Ballot[], idols: string[], untilMs: number) {
    let current = live;
    let out: string[] | undefined;
    for (let t = OPEN_AT; t <= untilMs; t += 500) {
      const r = advanceLive(current, ballots, t, {}, idols);
      current = r.live;
      out = r.settledOutIds ?? out;
    }
    return { live: current, out };
  }

  it("cancels every vote against its owner, and the next one down goes", () => {
    const live = council(FIVE);
    const ballots = cast(live, [["ana", "ben"], ["cal", "ben"], ["dee", "ben"], ["ben", "cal"], ["eli", "cal"]]);
    const got = run(live, ballots, ["ben"], CLOSE + 60_000);
    expect(got.out).toEqual(["cal"]);
    expect(got.live.idols).toEqual([{ playerId: "ben", votes: 3 }]);
    expect(got.live.rounds[0].revealed.map((v) => v.candidateId)).toEqual(["cal", "cal"]);
    expect(got.live.outcome?.abstained).toBe(0);
  });

  it("says nothing at all until voting closes", () => {
    const live = council(FIVE);
    expect(advanceLive(live, [], CLOSE - 1, {}, ["ben"]).live).toEqual(live);
  });

  it("votes again when the idol cancelled everything", () => {
    const live = council(FIVE);
    const ballots = cast(live, [["ana", "ben"], ["cal", "ben"]]);
    const got = run(live, ballots, ["ben"], CLOSE + 3_000);
    expect(got.live.council.status).toBe("revote");
    expect(got.live.council.revoteCandidateIds).not.toContain("ben");
    expect(got.live.rounds[0].outcome.summary).toContain("cancelled every vote");
  });

  it("can only be played while the first vote is open, by somebody who needs it", () => {
    const live = council(FIVE, ["cal"], 2);
    expect(idolRefusal(live, "ben", [], OPEN_AT)).toBeNull();
    expect(idolRefusal(live, "ben", [], CLOSE)).toContain("too late");
    expect(idolRefusal(live, "cal", [], OPEN_AT)).toContain("already safe");
    expect(idolRefusal(live, "ben", ["ben"], OPEN_AT)).toContain("already played");
    expect(idolRefusal(live, "zed", [], OPEN_AT)).toContain("not at this council");
    // Two torches to go out: once only two people are left who can go, nobody else gets to hide.
    expect(idolRefusal(live, "ben", ["ana", "dee"], OPEN_AT)).toContain("aren't enough people");
  });
});
