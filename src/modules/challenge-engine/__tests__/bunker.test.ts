import { describe, expect, it } from "vitest";
import {
  applyHostCall,
  bunkerAllowance,
  castPanelVote,
  checkRequest,
  DEFAULT_REQUESTS_PER_TEAM,
  hostFirstCall,
  PANEL_OPENS_AT,
  panelIsOpen,
  panelMembers,
  raiseRequest,
  rulePanel,
  verdictSummary,
} from "../bunker";
import type { RaiseArgs } from "../bunker";
import type { BunkerRequest, Challenge, Entry } from "../types";

const OPENS = "2027-02-05T09:00:00.000Z";
const DEADLINE = "2027-02-08T08:00:00.000Z";

const challenge = (overrides: Partial<Challenge> = {}): Challenge => ({
  id: "ch-1",
  seasonId: "season-1",
  packId: "around-town",
  type: "scavenger",
  name: "Something red",
  brief: "Photograph something red.",
  stakes: ["immunity"],
  opensAt: OPENS,
  deadlineAt: DEADLINE,
  perTribe: true,
  ...overrides,
});

const entry = (overrides: Partial<Entry> = {}): Entry => {
  const playerId = overrides.playerId ?? "zoe";
  return {
    id: "entry-1",
    seasonId: "season-1",
    challengeId: "ch-1",
    playerId,
    tribeId: "tribe-2",
    source: "in-app-camera",
    stamp: {
      seasonId: "season-1",
      challengeId: "ch-1",
      playerId,
      date: "2027-02-06",
      time: "14:30",
      takenAt: "2027-02-06T14:30:00.000Z",
      gps: { lat: -32.9, lng: 151.7 },
    },
    status: "scored",
    score: 9,
    partial: false,
    submittedAt: "2027-02-06T14:31:00.000Z",
    ...overrides,
  };
};

const IN_PLAY = [
  { id: "ana", tribeId: "tribe-1" },
  { id: "bo", tribeId: "tribe-1" },
  { id: "cas", tribeId: "tribe-2" },
  { id: "zoe", tribeId: "tribe-2" },
];

const raiseArgs = (overrides: Partial<RaiseArgs> = {}): RaiseArgs => ({
  id: "req-1",
  seasonId: "season-1",
  entry: entry(),
  period: 3,
  raisedById: "ana",
  secondedById: "bo",
  grounds: "The stamp is twenty minutes after the deadline.",
  raisedAt: "2027-02-08T09:00:00.000Z",
  inPlay: IN_PLAY,
  merged: false,
  ...overrides,
});

const settled = (overrides: Partial<BunkerRequest> = {}): BunkerRequest => ({
  id: "req-x",
  seasonId: "season-1",
  entryId: "entry-x",
  period: 3,
  raisedById: "ana",
  secondedById: "bo",
  tribeId: "tribe-1",
  grounds: "grounds",
  status: "settled",
  votes: [],
  raisedAt: "2027-02-08T09:00:00.000Z",
  ...overrides,
});

describe("the panel", () => {
  it("is everybody out of the season, Exile and jury alike", () => {
    const players = [
      { id: "a", status: "in" },
      { id: "b", status: "exile" },
      { id: "c", status: "jury" },
      { id: "d", status: "evacuated" },
      { id: "e", status: "finalist" },
    ];
    expect(panelMembers(players)).toEqual(["b", "c"]);
  });

  it("leaves out an evacuated player, who has no job on the panel", () => {
    expect(panelMembers([{ id: "d", status: "evacuated" }])).toEqual([]);
  });

  it("opens once three are out, and not before", () => {
    const out = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ id: `p${i}`, status: "exile" }));
    expect(PANEL_OPENS_AT).toBe(3);
    expect(panelIsOpen(out(2))).toBe(false);
    expect(panelIsOpen(out(3))).toBe(true);
  });
});

describe("bunkerAllowance", () => {
  it("starts a team on the default", () => {
    expect(bunkerAllowance([])).toEqual({ total: 3, spent: 0, left: 3 });
    expect(DEFAULT_REQUESTS_PER_TEAM).toBe(3);
  });

  it("gives an upheld request back, so good judgement costs nothing", () => {
    const requests = [settled({ verdict: "struck", upheld: true })];
    expect(bunkerAllowance(requests)).toEqual({ total: 3, spent: 0, left: 3 });
  });

  it("keeps one that was not upheld, so a fishing expedition runs the team dry", () => {
    const requests = [
      settled({ verdict: "stands", upheld: false }),
      settled({ verdict: "stands", upheld: false }),
    ];
    expect(bunkerAllowance(requests).left).toBe(1);
  });

  it("counts one still open, because it is already committed", () => {
    expect(bunkerAllowance([settled({ status: "open" })]).left).toBe(2);
  });

  it("does not count a withdrawn one", () => {
    expect(bunkerAllowance([settled({ status: "closed" })]).left).toBe(3);
  });

  it("never goes below nothing", () => {
    const spent = Array.from({ length: 9 }, () => settled({ upheld: false }));
    expect(bunkerAllowance(spent).left).toBe(0);
  });
});

describe("checkRequest", () => {
  it("accepts a request a team raised properly", () => {
    expect(checkRequest(raiseArgs())).toEqual({ ok: true });
  });

  it("refuses one player on their own", () => {
    expect(checkRequest(raiseArgs({ secondedById: undefined })).reason).toBe("no-seconder");
    expect(checkRequest(raiseArgs({ secondedById: "ana" })).reason).toBe("seconder-is-raiser");
  });

  it("carries a message that says why it needs two", () => {
    expect(checkRequest(raiseArgs({ secondedById: undefined })).message).toContain(
      "not one player's",
    );
  });

  it("refuses a seconder from the other tribe before the merge", () => {
    expect(checkRequest(raiseArgs({ secondedById: "cas" })).reason).toBe("not-the-same-team");
  });

  it("takes any two of the remaining players after the merge", () => {
    const merged = raiseArgs({
      merged: true,
      secondedById: "cas",
      entry: entry({ playerId: "zoe", tribeId: undefined }),
    });
    expect(checkRequest(merged)).toEqual({ ok: true });
  });

  it("refuses somebody who is out of the season", () => {
    expect(checkRequest(raiseArgs({ raisedById: "gone" })).reason).toBe("raiser-not-in-play");
    expect(checkRequest(raiseArgs({ secondedById: "gone" })).reason).toBe("seconder-not-in-play");
  });

  it("refuses sending up your own entry", () => {
    expect(checkRequest(raiseArgs({ entry: entry({ playerId: "ana" }) })).reason).toBe("own-entry");
    expect(checkRequest(raiseArgs({ entry: entry({ playerId: "bo" }) })).reason).toBe("own-entry");
  });

  it("refuses sending up your own tribe's entry before the merge", () => {
    const ownTribe = raiseArgs({ entry: entry({ playerId: "other", tribeId: "tribe-1" }) });
    expect(checkRequest(ownTribe).reason).toBe("own-tribe-entry");
  });

  it("refuses an entry that is not standing anyway", () => {
    expect(checkRequest(raiseArgs({ entry: entry({ status: "struck" }) })).reason).toBe(
      "entry-not-scorable",
    );
    expect(checkRequest(raiseArgs({ entry: entry({ status: "missed" }) })).reason).toBe(
      "entry-not-scorable",
    );
  });

  it("refuses a second request against the same entry", () => {
    const existing = [settled({ entryId: "entry-1", status: "with-panel" })];
    expect(checkRequest(raiseArgs({ existing })).reason).toBe("already-raised");
  });

  it("allows one again once the first was withdrawn", () => {
    const existing = [settled({ entryId: "entry-1", status: "closed" })];
    expect(checkRequest(raiseArgs({ existing }))).toEqual({ ok: true });
  });

  it("refuses a team that has none left", () => {
    const existing = Array.from({ length: 3 }, () => settled({ upheld: false }));
    expect(checkRequest(raiseArgs({ existing })).reason).toBe("none-left");
  });
});

describe("raiseRequest", () => {
  it("builds it open, with the tribe on it before the merge", () => {
    const { request } = raiseRequest(raiseArgs());
    expect(request?.status).toBe("open");
    expect(request?.tribeId).toBe("tribe-1");
    expect(request?.votes).toEqual([]);
    expect(request?.verdict).toBeUndefined();
  });

  it("leaves the tribe off after the merge", () => {
    const { request } = raiseRequest(
      raiseArgs({ merged: true, secondedById: "cas", entry: entry({ tribeId: undefined }) }),
    );
    expect(request?.tribeId).toBeUndefined();
  });

  it("gives nothing back when it is refused", () => {
    const { request, check } = raiseRequest(raiseArgs({ secondedById: undefined }));
    expect(request).toBeUndefined();
    expect(check.ok).toBe(false);
  });
});

describe("hostFirstCall", () => {
  it("stands a clean entry", () => {
    expect(hostFirstCall(entry(), challenge())).toBe("stands");
  });

  it("strikes anything that did not come from the app's camera", () => {
    expect(hostFirstCall(entry({ source: "gallery" }), challenge())).toBe("struck");
  });

  it("strikes an entry stamped after the deadline", () => {
    const late = entry();
    late.stamp = { ...late.stamp, takenAt: "2027-02-08T08:30:00.000Z" };
    expect(hostFirstCall(late, challenge())).toBe("struck");
  });

  it("strikes an entry stamped before it opened", () => {
    const early = entry();
    early.stamp = { ...early.stamp, takenAt: "2027-02-01T08:30:00.000Z" };
    expect(hostFirstCall(early, challenge())).toBe("struck");
  });

  it("strikes a stamp belonging to another challenge or player", () => {
    const wrongChallenge = entry();
    wrongChallenge.stamp = { ...wrongChallenge.stamp, challengeId: "ch-9" };
    const wrongPlayer = entry();
    wrongPlayer.stamp = { ...wrongPlayer.stamp, playerId: "someone-else" };
    expect(hostFirstCall(wrongChallenge, challenge())).toBe("struck");
    expect(hostFirstCall(wrongPlayer, challenge())).toBe("struck");
  });

  it("strikes a rally entry with no location on it", () => {
    const noGps = entry();
    noGps.stamp = { ...noGps.stamp, gps: undefined };
    expect(hostFirstCall(noGps, challenge({ type: "rally" }), { gpsExpected: true })).toBe("struck");
    expect(hostFirstCall(noGps, challenge())).toBe("stands");
  });

  it("strikes an entry that plainly missed the twist", () => {
    const ch = challenge({ twist: "Include something blue" });
    expect(hostFirstCall(entry(), ch, { twistMet: false })).toBe("struck");
  });

  it("sends a twist it cannot judge to the panel rather than guessing", () => {
    const ch = challenge({ twist: "Include something blue" });
    expect(hostFirstCall(entry(), ch)).toBe("unclear");
    expect(hostFirstCall(entry(), ch, { twistMet: true })).toBe("stands");
  });
});

describe("applyHostCall", () => {
  it("settles a clear strike and gives the request back to the team", () => {
    const { request } = raiseRequest(raiseArgs());
    const after = applyHostCall(request as BunkerRequest, "struck");
    expect(after.status).toBe("settled");
    expect(after.verdict).toBe("struck");
    expect(after.upheld).toBe(true);
  });

  it("settles a clear stand and spends the request", () => {
    const { request } = raiseRequest(raiseArgs());
    const after = applyHostCall(request as BunkerRequest, "stands");
    expect(after.verdict).toBe("stands");
    expect(after.upheld).toBe(false);
    expect(bunkerAllowance([after]).left).toBe(2);
  });

  it("hands anything unclear to the panel, because the host never decides it", () => {
    const { request } = raiseRequest(raiseArgs());
    const after = applyHostCall(request as BunkerRequest, "unclear");
    expect(after.status).toBe("with-panel");
    expect(after.verdict).toBeUndefined();
  });
});

describe("the panel ruling", () => {
  const PANEL = ["out1", "out2", "out3"];
  const withPanel = () => applyHostCall(raiseRequest(raiseArgs()).request as BunkerRequest, "unclear");

  it("takes a vote from a panel member", () => {
    const { request, ok } = castPanelVote(withPanel(), "out1", "struck", "T", PANEL);
    expect(ok).toBe(true);
    expect(request.votes).toHaveLength(1);
  });

  it("refuses a vote from anybody not on the panel", () => {
    const { ok } = castPanelVote(withPanel(), "ana", "struck", "T", PANEL);
    expect(ok).toBe(false);
  });

  it("refuses a vote before it reaches the panel", () => {
    const open = raiseRequest(raiseArgs()).request as BunkerRequest;
    expect(castPanelVote(open, "out1", "struck", "T", PANEL).ok).toBe(false);
  });

  it("lets a member change their vote rather than stacking two", () => {
    let r = withPanel();
    r = castPanelVote(r, "out1", "struck", "T", PANEL).request;
    r = castPanelVote(r, "out1", "stands", "T", PANEL).request;
    expect(r.votes).toHaveLength(1);
    expect(r.votes[0].verdict).toBe("stands");
  });

  it("strikes the entry on a majority", () => {
    let r = withPanel();
    r = castPanelVote(r, "out1", "struck", "T", PANEL).request;
    r = castPanelVote(r, "out2", "struck", "T", PANEL).request;
    r = castPanelVote(r, "out3", "stands", "T", PANEL).request;
    const ruled = rulePanel(r);
    expect(ruled.verdict).toBe("struck");
    expect(ruled.upheld).toBe(true);
    expect(ruled.status).toBe("settled");
  });

  it("leaves the entry standing on a tie, because the burden is on the team that raised it", () => {
    let r = withPanel();
    r = castPanelVote(r, "out1", "struck", "T", PANEL).request;
    r = castPanelVote(r, "out2", "stands", "T", PANEL).request;
    const ruled = rulePanel(r);
    expect(ruled.verdict).toBe("stands");
    expect(ruled.upheld).toBe(false);
  });

  it("leaves it standing when the panel ruled on nothing at all", () => {
    expect(rulePanel(withPanel()).verdict).toBe("stands");
  });
});

describe("verdictSummary", () => {
  it("says nothing has been ruled while it is still open", () => {
    const { request } = raiseRequest(raiseArgs());
    expect(verdictSummary(request as BunkerRequest)).toBe("The bunker has not ruled yet.");
  });

  it("credits the stamp when the host settled it", () => {
    const { request } = raiseRequest(raiseArgs());
    const after = applyHostCall(request as BunkerRequest, "struck");
    expect(verdictSummary(after)).toBe("The stamp settled it. The entry does not count.");
  });

  it("gives the panel's count when the panel ruled", () => {
    let r = applyHostCall(raiseRequest(raiseArgs()).request as BunkerRequest, "unclear");
    r = castPanelVote(r, "out1", "struck", "T", ["out1", "out2", "out3"]).request;
    r = castPanelVote(r, "out2", "struck", "T", ["out1", "out2", "out3"]).request;
    r = castPanelVote(r, "out3", "stands", "T", ["out1", "out2", "out3"]).request;
    expect(verdictSummary(rulePanel(r))).toBe("The panel ruled 2 to 1. The entry does not count.");
  });

  it("says plainly when the panel never ruled", () => {
    const r = applyHostCall(raiseRequest(raiseArgs()).request as BunkerRequest, "unclear");
    expect(verdictSummary(rulePanel(r))).toBe("The panel did not rule, so the entry stands.");
  });
});

describe("verdictSummary on a level panel", () => {
  it("says it was level rather than reading out a score of one to one", () => {
    let r = applyHostCall(raiseRequest(raiseArgs()).request as BunkerRequest, "unclear");
    r = castPanelVote(r, "out1", "struck", "T", ["out1", "out2"]).request;
    r = castPanelVote(r, "out2", "stands", "T", ["out1", "out2"]).request;
    expect(verdictSummary(rulePanel(r))).toBe("The panel split 1 apiece, so the entry stands.");
  });
});
