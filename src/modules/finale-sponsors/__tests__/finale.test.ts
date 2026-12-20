import { describe, expect, it } from "vitest";
import { createSeason, defaultSetup, newPlayer, type Player, type Season } from "@/modules/game-core";
import { advanceLive, ballotKey, castLiveBallot, type Ballot, type LiveCouncil } from "@/modules/voting";
import { checkHostLine } from "@/modules/host";
import {
  FINALE_COUNCIL_ID,
  crown,
  everyJurorIn,
  finaleOpenNews,
  finaleReadiness,
  finaleStage,
  juryVoteNews,
  openFinale,
  openJuryVote,
  prizeLine,
  readVotesNow,
  sayToJury,
  winnerNews,
  type Finale,
} from "..";

const NOW = Date.parse("2027-04-01T09:00:00.000Z");

function season(partial: Partial<Season> = {}, setup: Parameters<typeof defaultSetup>[0] = {}): Season {
  const made = createSeason(
    defaultSetup({ name: "Test", startDate: "2027-02-01", finalistCount: 3, prize: "a weekend away", ...setup }),
    "org",
    { id: "s" },
  );
  return { ...made, status: "running", exileChampionId: "x1", ...partial };
}

const player = (id: string, partial: Partial<Player> = {}): Player =>
  newPlayer("s", id, { id, displayName: id.toUpperCase(), status: "in", ...partial });

/** Three left, four on the jury, an Exile champion: a jury of five. */
function island(): Player[] {
  return [
    player("a", { reputation: 10 }),
    player("b", { reputation: 30 }),
    player("c", { reputation: 20 }),
    player("j1", { status: "jury", leftAtPeriod: 6 }),
    player("j2", { status: "jury", leftAtPeriod: 6 }),
    player("j3", { status: "jury", leftAtPeriod: 7 }),
    player("j4", { status: "jury", leftAtPeriod: 7 }),
    player("x1", { status: "exile", leftAtPeriod: 2 }),
    player("x2", { status: "exile", leftAtPeriod: 3 }),
    player("gone", { status: "evacuated" }),
  ];
}

function opened(s = season(), players = island()): Finale {
  const result = openFinale({ season: s, players, councils: [], by: "org", nowMs: NOW });
  if (!result.ok) throw new Error(result.message);
  return result.finale;
}

function votingOn(finale = opened(), s = season()) {
  const result = openJuryVote({ finale, season: s, nowMs: NOW + 60_000, seed: 5 });
  if (!result.ok) throw new Error(result.message);
  return result;
}

function cast(live: LiveCouncil, votes: [string, string][], at: number): Ballot[] {
  const store = new Map<string, Ballot>();
  for (const [voter, candidate] of votes) {
    const { ballot, check } = castLiveBallot(live, voter, candidate, at);
    expect(check.ok, `${voter} → ${candidate}: ${check.message}`).toBe(true);
    store.set(ballotKey(ballot!), ballot!);
  }
  return [...store.values()];
}

/** Read every vote and settle, the way the server's beat would, one step at a time. */
function readToTheEnd(live: LiveCouncil, ballots: Ballot[], from: number, players = island()) {
  let current = live;
  let at = from;
  for (let i = 0; i < 200; i++) {
    const step = advanceLive(current, ballots, at, {
      players: players.map((p) => ({ id: p.id, reputation: p.reputation })),
    });
    current = step.live;
    const wentToRevote = current.council.revoteRound > live.council.revoteRound;
    if (step.settledOutIds || wentToRevote) return { live: current, winners: step.settledOutIds };
    at += 4_000;
  }
  throw new Error("never settled");
}

describe("when the finale can open", () => {
  it("opens once the last council has settled and three are left", () => {
    const r = finaleReadiness({ season: season(), players: island(), councils: [] });
    expect(r.ready).toBe(true);
    expect(r.finalistIds).toEqual(["a", "b", "c"]);
    // The late exits in the order they went, then the Exile champion. Exile players
    // who are not the champion and the evacuated have no seat.
    expect(r.jury.map((s) => s.playerId)).toEqual(["j1", "j2", "j3", "j4", "x1"]);
    expect(r.warning).toBeUndefined();
  });

  it("waits while a tribal council is still running", () => {
    const councils = [{ council: { kind: "tribal", status: "open" } }] as Pick<LiveCouncil, "council">[];
    const r = finaleReadiness({ season: season(), players: island(), councils });
    expect(r.ready).toBe(false);
    expect(r.reason).toMatch(/still running/);
  });

  it("waits while more than three are in", () => {
    const players = [...island(), player("d")];
    expect(finaleReadiness({ season: season(), players, councils: [] }).reason).toMatch(/4 players are still in/);
  });

  it("needs a jury", () => {
    const players = island().filter((p) => p.status !== "jury");
    const r = finaleReadiness({ season: season({ exileChampionId: undefined }), players, councils: [] });
    expect(r.reason).toMatch(/nobody on the jury/);
  });

  it("goes on who is left, and says so when that is not the count the season was set for", () => {
    const players = island().filter((p) => p.id !== "c");
    const r = finaleReadiness({ season: season(), players, councils: [] });
    expect(r.ready).toBe(true);
    expect(r.warning).toMatch(/set for a final 3, and 2 are left/);
  });

  it("warns when the jury is even, and says what happens if it ties", () => {
    const r = finaleReadiness({ season: season({ exileChampionId: undefined }), players: island(), councils: [] });
    expect(r.ready).toBe(true);
    expect(r.warning).toMatch(/vote again between the tied/);
  });

  it("does not open twice, or on a season that is over", () => {
    const first = opened();
    expect(openFinale({ season: season(), players: island(), councils: [], by: "org", nowMs: NOW, existing: first }).ok).toBe(false);
    expect(finaleReadiness({ season: season({ status: "complete" }), players: island(), councils: [] }).ready).toBe(false);
  });
});

describe("a word to the jury", () => {
  it("is for the finalists only, and saying it again replaces it", () => {
    let finale = opened();
    const first = sayToJury(finale, "a", "  I played it straight.  ", NOW);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    finale = first.finale;
    expect(finale.words).toEqual([{ playerId: "a", body: "I played it straight.", at: new Date(NOW).toISOString() }]);

    const again = sayToJury(finale, "a", "Mostly straight.", NOW + 1);
    expect(again.ok && again.finale.words.map((w) => w.body)).toEqual(["Mostly straight."]);

    expect(sayToJury(finale, "j1", "Vote for a", NOW).ok).toBe(false);
  });

  it("refuses an empty word, a long one, and anything once the vote is open", () => {
    const finale = opened();
    expect(sayToJury(finale, "a", "   ", NOW).ok).toBe(false);
    expect(sayToJury(finale, "a", "x".repeat(401), NOW).ok).toBe(false);
    const { finale: voting } = votingOn(finale);
    expect(sayToJury(voting, "a", "One more thing", NOW).ok).toBe(false);
  });
});

describe("the jury vote", () => {
  it("lets the jurors vote for a finalist, and nobody else vote at all", () => {
    const { live, finale } = votingOn();
    expect(live.council.id).toBe(FINALE_COUNCIL_ID);
    expect(live.council.kind).toBe("jury");
    expect(live.council.voterIds).toEqual(["j1", "j2", "j3", "j4", "x1"]);
    expect(finale.voteOpenedAt).toBeDefined();
    const at = NOW + 61_000;
    expect(castLiveBallot(live, "j1", "a", at).check.ok).toBe(true);
    expect(castLiveBallot(live, "a", "b", at).check.ok).toBe(false); // a finalist
    expect(castLiveBallot(live, "x2", "b", at).check.ok).toBe(false); // Exile, not the champion
    expect(castLiveBallot(live, "j1", "j2", at).check.ok).toBe(false); // not a finalist
  });

  it("does not open twice", () => {
    const { finale } = votingOn();
    expect(openJuryVote({ finale, season: season(), nowMs: NOW, seed: 5 }).ok).toBe(false);
  });

  it("knows when every juror is in, and can be read early", () => {
    const { live } = votingOn();
    expect(everyJurorIn(live, 4)).toBe(false);
    expect(everyJurorIn(live, 5)).toBe(true);
    const early = readVotesNow(live, NOW + 120_000);
    expect(early.closesAt).toBe(new Date(NOW + 120_000).toISOString());
    // Already closed: nothing moves.
    expect(readVotesNow(early, NOW + 200_000)).toBe(early);
  });

  it("crowns whoever has the most votes, read one at a time", () => {
    const { live } = votingOn();
    const at = NOW + 61_000;
    const ballots = cast(live, [["j1", "b"], ["j2", "b"], ["j3", "a"], ["j4", "b"], ["x1", "c"]], at);
    const closed = readVotesNow(live, at + 1_000);
    const { live: done, winners } = readToTheEnd(closed, ballots, at + 1_000);
    expect(winners).toEqual(["b"]);
    expect(done.outcome?.summary).toBe("3 votes to 1. The season belongs to them.");
    expect(done.outcome?.summary).not.toMatch(/torch/);
    expect(done.rounds[0].revealed).toHaveLength(5);
  });

  it("goes to a revote between the tied when three finalists split it", () => {
    const { live } = votingOn();
    const at = NOW + 61_000;
    const ballots = cast(live, [["j1", "a"], ["j2", "a"], ["j3", "b"], ["j4", "b"], ["x1", "c"]], at);
    const { live: revote, winners } = readToTheEnd(readVotesNow(live, at), ballots, at);
    expect(winners).toBeUndefined();
    expect(revote.council.status).toBe("revote");
    expect(revote.council.revoteCandidateIds?.sort()).toEqual(["a", "b"]);
    expect(revote.rounds[0].outcome.summary).toMatch(/vote again, between the tied/);

    // Every juror votes again, and c can no longer be named.
    const again = Date.parse(revote.closesAt) - 60_000;
    expect(castLiveBallot(revote, "x1", "c", again).check.ok).toBe(false);
    const second = cast(revote, [["j1", "a"], ["j2", "a"], ["j3", "b"], ["j4", "b"], ["x1", "a"]], again);
    const { winners: crowned } = readToTheEnd(readVotesNow(revote, again), [...ballots, ...second], again);
    expect(crowned).toEqual(["a"]);
  });

  it("throws the dice for a jury still level after the revote, the highest number winning", () => {
    const { live } = votingOn();
    const at = NOW + 61_000;
    // j4 and x1 never vote, so it is 2 to 2, twice.
    const ballots = cast(live, [["j1", "a"], ["j2", "a"], ["j3", "b"]], at);
    const first = readToTheEnd(readVotesNow(live, at), [...ballots, ...cast(live, [["j4", "b"]], at)], at).live;
    const again = Date.parse(first.closesAt) - 60_000;
    const second = cast(first, [["j1", "a"], ["j2", "a"], ["j3", "b"], ["j4", "b"]], again);
    const { live: done, winners } = readToTheEnd(readVotesNow(first, again), second, again);
    expect(done.outcome?.tieBreak).toBe("dice");
    const throws = done.outcome?.dice ?? [];
    expect(throws.length).toBeGreaterThan(0);
    // Only the two tied finalists throw, and the last throw has one clear highest.
    for (const t of throws) expect(t.rolls.map((r) => r.playerId).sort()).toEqual(["a", "b"]);
    const last = throws.at(-1)!.rolls;
    const top = Math.max(...last.map((r) => r.roll));
    expect(last.filter((r) => r.roll === top).map((r) => r.playerId)).toEqual(winners);
    // Every throw before the last was level.
    for (const t of throws.slice(0, -1)) expect(t.rolls[0].roll).toBe(t.rolls[1].roll);
    expect(done.outcome?.summary).toMatch(/threw the dice/);
    // The ladder plays no part any more.
    expect(done.outcome?.summary).not.toMatch(/ladder/);
  });
});

describe("the stages, and the crown", () => {
  it("moves from ready to crowned", () => {
    expect(finaleStage(null, null, false)).toBe("not-yet");
    expect(finaleStage(null, null, true)).toBe("ready");
    const finale = opened();
    expect(finaleStage(finale, null, true)).toBe("words");
    const { finale: voting, live } = votingOn(finale);
    expect(finaleStage(voting, live, true)).toBe("voting");
    const reading = { ...live, reveal: { round: 0, startedAt: live.closesAt, total: 5, revealed: [] } };
    expect(finaleStage(voting, reading, true)).toBe("reading");
    const { finale: won } = crown(voting, "b", NOW);
    expect(finaleStage(won, live, true)).toBe("crowned");
  });

  it("makes the winner the winner and the others finalists", () => {
    const { statuses, finale } = crown(opened(), "b", NOW);
    expect(finale.winnerId).toBe("b");
    expect(statuses).toEqual([
      { playerId: "a", status: "finalist" },
      { playerId: "b", status: "winner" },
      { playerId: "c", status: "finalist" },
    ]);
  });
});

describe("what the host channel says", () => {
  it("names the finalists, and the prize only as the organiser set it", () => {
    expect(finaleOpenNews(["A", "B", "C"]).body).toMatch(/^The last three are A, B and C\./);
    expect(prizeLine(season())).toBe("The prize is a weekend away.");
    expect(prizeLine(season({}, { prize: "", sponsor: "" }))).toBeNull();
    expect(prizeLine(season({}, { prize: "a trophy", sponsor: "Corner Cafe" }))).toBe(
      "The prize is a trophy, with thanks to Corner Cafe.",
    );
    const won = winnerNews(season(), "B");
    expect(won.headline).toBe("B wins");
    expect(won.body).toMatch(/^B has won the season\./);
    expect(won.body).toMatch(/a weekend away/);
  });

  it("keeps to the house style", () => {
    for (const news of [finaleOpenNews(["A", "B"]), juryVoteNews(), winnerNews(season(), "B")]) {
      expect(checkHostLine(`${news.headline}. ${news.body}`).hits).toEqual([]);
    }
  });
});
