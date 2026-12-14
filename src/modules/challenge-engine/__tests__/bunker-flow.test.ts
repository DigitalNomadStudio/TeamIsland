/**
 * The bunker as a season runs it: one player asks, a teammate backs it, the
 * host checks the stamp, and the panel has a day. The rules underneath are in
 * bunker.test.ts; this is the order they happen in.
 */
import { describe, expect, it } from "vitest";
import {
  BUNKER_GROUNDS,
  PANEL_HOURS,
  applyHostCall,
  askBunker,
  backRequest,
  bunkerAllowance,
  bunkerClosesAt,
  bunkerStage,
  caseRole,
  castPanelVote,
  checkAsk,
  hostCallFor,
  panelShouldRule,
  rulePanel,
  settleWithoutPanel,
  verdictSummary,
  withdrawRequest,
  type AskArgs,
} from "../bunker";
import type { BunkerRequest, Entry } from "../types";
import { anEntry, anInstance } from "./fixtures";

const entry = (overrides: Partial<Entry> = {}): Entry =>
  anEntry("zoe", 9, { id: "entry-1", tribeId: "tribe-2", ...overrides });

const IN_PLAY = [
  { id: "ana", tribeId: "tribe-1" },
  { id: "bo", tribeId: "tribe-1" },
  { id: "cas", tribeId: "tribe-2" },
  { id: "zoe", tribeId: "tribe-2" },
];

const ASKED_AT = "2027-02-08T09:00:00.000Z";
const BACKED_AT = "2027-02-08T10:00:00.000Z";
const COUNCIL = "2027-02-10T09:00:00.000Z";
const PANEL = ["xi", "yan", "uma"];

const askArgs = (overrides: Partial<AskArgs> = {}): AskArgs => ({
  id: "req-1",
  seasonId: "season-1",
  entry: entry(),
  period: 3,
  raisedById: "ana",
  ground: "twist",
  grounds: "No three fingers anywhere in it.",
  raisedAt: ASKED_AT,
  inPlay: IN_PLAY,
  merged: false,
  closesAt: COUNCIL,
  ...overrides,
});

function asked(overrides: Partial<AskArgs> = {}): BunkerRequest {
  const { request } = askBunker(askArgs(overrides));
  if (!request) throw new Error("expected the ask to go up");
  return request;
}

const back = (request: BunkerRequest, backerId: string, overrides: Partial<Parameters<typeof backRequest>[1]> = {}) =>
  backRequest(request, {
    backerId,
    entry: entry(),
    inPlay: IN_PLAY,
    merged: false,
    existing: [request],
    backedAt: BACKED_AT,
    closesAt: COUNCIL,
    ...overrides,
  });

describe("the rules a request can name", () => {
  it("has a label and the rule as written for every ground", () => {
    for (const ground of Object.values(BUNKER_GROUNDS)) {
      expect(ground.label.length).toBeGreaterThan(5);
      expect(ground.rule.length).toBeGreaterThan(10);
    }
  });
});

describe("asking", () => {
  it("lets one player ask, and waits for somebody to back it", () => {
    const request = asked();
    expect(request.status).toBe("awaiting-backer");
    expect(request.secondedById).toBeUndefined();
    expect(request.tribeId).toBe("tribe-1");
    expect(request.ground).toBe("twist");
  });

  it("checks everything bar the seconder when the ask goes up", () => {
    expect(checkAsk(askArgs()).ok).toBe(true);
    expect(checkAsk(askArgs({ raisedById: "zoe" })).reason).toBe("own-entry");
    expect(checkAsk(askArgs({ raisedById: "cas" })).reason).toBe("own-tribe-entry");
  });

  it("refuses an ask once council has started", () => {
    const check = checkAsk(askArgs({ raisedAt: "2027-02-10T09:01:00.000Z" }));
    expect(check.reason).toBe("too-late");
    expect(check.message).toMatch(/council/i);
  });

  it("refuses an ask when the team has none left", () => {
    const spent: BunkerRequest[] = [1, 2, 3].map((n) => ({
      ...asked({ id: `old-${n}` }),
      entryId: `old-entry-${n}`,
      status: "settled",
      verdict: "stands",
      upheld: false,
    }));
    expect(checkAsk(askArgs({ existing: spent })).reason).toBe("none-left");
  });

  it("does not spend a request until somebody backs it", () => {
    expect(bunkerAllowance([asked()]).left).toBe(3);
  });

  it("refuses a second ask against an entry already waiting", () => {
    expect(checkAsk(askArgs({ id: "req-2", existing: [asked()] })).reason).toBe("already-raised");
  });
});

describe("backing", () => {
  it("goes up once a teammate backs it", () => {
    const { request, check } = back(asked(), "bo");
    expect(check.ok).toBe(true);
    expect(request?.status).toBe("open");
    expect(request?.secondedById).toBe("bo");
    expect(request?.backedAt).toBe(BACKED_AT);
  });

  it("spends the request once it is backed", () => {
    const { request } = back(asked(), "bo");
    expect(bunkerAllowance([request as BunkerRequest]).left).toBe(2);
  });

  it("will not let the player who asked back their own", () => {
    expect(back(asked(), "ana").check.reason).toBe("seconder-is-raiser");
  });

  it("will not take a backer from the other tribe before the merge", () => {
    expect(back(asked(), "cas").check.reason).toBe("not-the-same-team");
  });

  it("takes any second player after the merge", () => {
    const merged = asked({ merged: true });
    const { check } = back(merged, "cas", { merged: true, entry: entry() });
    // Cas is on the entry's old tribe, which no longer means anything.
    expect(check.ok).toBe(true);
  });

  it("will not back one that is already backed", () => {
    const { request } = back(asked(), "bo");
    expect(back(request as BunkerRequest, "bo").check.reason).toBe("not-waiting");
  });

  it("will not back one after council has started", () => {
    expect(back(asked(), "bo", { backedAt: "2027-02-10T10:00:00.000Z" }).check.reason).toBe("too-late");
  });
});

describe("withdrawing", () => {
  it("lets whoever asked take it back while it waits", () => {
    const { request, ok } = withdrawRequest(asked(), "ana");
    expect(ok).toBe(true);
    expect(request.status).toBe("closed");
  });

  it("does not let anybody else take it back, or take it back once backed", () => {
    expect(withdrawRequest(asked(), "bo").ok).toBe(false);
    const { request } = back(asked(), "bo");
    expect(withdrawRequest(request as BunkerRequest, "ana").ok).toBe(false);
  });
});

describe("the panel's day", () => {
  const withPanel = () =>
    applyHostCall(back(asked(), "bo").request as BunkerRequest, "unclear", BACKED_AT);

  it("dates when the case went to the panel", () => {
    expect(withPanel().sentToPanelAt).toBe(BACKED_AT);
  });

  it("rules once every panel member has voted", () => {
    let request = withPanel();
    expect(panelShouldRule(request, PANEL, Date.parse(BACKED_AT))).toBe(false);
    for (const id of PANEL) request = castPanelVote(request, id, "struck", BACKED_AT, PANEL).request;
    expect(panelShouldRule(request, PANEL, Date.parse(BACKED_AT))).toBe(true);
  });

  it("rules after a full day, whoever has voted", () => {
    const day = Date.parse(BACKED_AT) + PANEL_HOURS * 3_600_000;
    expect(panelShouldRule(withPanel(), PANEL, day - 1)).toBe(false);
    expect(panelShouldRule(withPanel(), PANEL, day)).toBe(true);
  });

  it("rules at council if council comes first, so it is settled before the vote", () => {
    const council = Date.parse(BACKED_AT) + 3_600_000;
    expect(panelShouldRule(withPanel(), PANEL, council, new Date(council).toISOString())).toBe(true);
  });

  it("dates the ruling", () => {
    expect(rulePanel(withPanel(), "2027-02-09T10:00:00.000Z").settledAt).toBe("2027-02-09T10:00:00.000Z");
  });
});

describe("no panel yet", () => {
  it("stands the entry when the stamp cannot settle it and nobody is out to rule", () => {
    const sent = applyHostCall(back(asked(), "bo").request as BunkerRequest, "unclear", BACKED_AT);
    const settled = settleWithoutPanel(sent, BACKED_AT);
    expect(settled.status).toBe("settled");
    expect(settled.verdict).toBe("stands");
    expect(settled.upheld).toBe(false);
    expect(settled.noPanel).toBe(true);
    expect(verdictSummary(settled)).toMatch(/no panel yet/i);
  });
});

describe("where a case is up to", () => {
  it("says so in plain words at every step", () => {
    const waiting = asked();
    expect(bunkerStage(waiting, 3)).toMatch(/back it/i);
    const open = back(waiting, "bo").request as BunkerRequest;
    expect(bunkerStage(open, 3)).toMatch(/stamp/i);
    let panel = applyHostCall(open, "unclear", BACKED_AT);
    panel = castPanelVote(panel, "xi", "stands", BACKED_AT, PANEL).request;
    expect(bunkerStage(panel, 3)).toBe("With the panel. 1 of 3 have ruled.");
    expect(bunkerStage(rulePanel(panel), 3)).toBe(verdictSummary(rulePanel(panel)));
    expect(bunkerStage(withdrawRequest(waiting, "ana").request, 3)).toMatch(/withdrawn/i);
  });

  it("never says which way a vote went before the ruling", () => {
    let panel = applyHostCall(back(asked(), "bo").request as BunkerRequest, "unclear", BACKED_AT);
    panel = castPanelVote(panel, "xi", "struck", BACKED_AT, PANEL).request;
    expect(bunkerStage(panel, 3)).not.toMatch(/struck|stand/i);
  });
});

describe("whose case it is", () => {
  const request = () => back(asked(), "bo").request as BunkerRequest;

  it("puts the raising tribe on one side and the entry's tribe on the other", () => {
    expect(caseRole(request(), entry(), { id: "bo", tribeId: "tribe-1" }, PANEL)).toBe("raising");
    expect(caseRole(request(), entry(), { id: "cas", tribeId: "tribe-2" }, PANEL)).toBe("answering");
  });

  it("puts whoever is out on the panel", () => {
    expect(caseRole(request(), entry(), { id: "xi", tribeId: "tribe-1" }, PANEL)).toBe("panel");
  });

  it("after the merge, the two who raised it against the player whose entry it is", () => {
    const merged = back(asked({ merged: true }), "cas", { merged: true }).request as BunkerRequest;
    expect(caseRole(merged, entry(), { id: "cas", tribeId: "tribe-2" }, PANEL)).toBe("raising");
    expect(caseRole(merged, entry(), { id: "zoe", tribeId: "tribe-2" }, PANEL)).toBe("answering");
    expect(caseRole(merged, entry(), { id: "bo", tribeId: "tribe-1" }, PANEL)).toBe("onlooker");
  });
});

describe("bunkerClosesAt", () => {
  it("is the council of the period the challenge was in", () => {
    const periods = [
      { index: 2, council: { at: "2027-02-03T09:00:00.000Z" } },
      { index: 3, council: { at: COUNCIL } },
    ];
    expect(bunkerClosesAt(periods, 3)).toBe(COUNCIL);
    expect(bunkerClosesAt(periods, 9)).toBeUndefined();
  });
});

describe("hostCallFor", () => {
  const instance = anInstance({ twist: undefined, twistId: undefined });
  const clean = anEntry("zoe", 9, { id: "entry-1", tribeId: "tribe-2" });

  it("is the stamp check for anything the stamp can show", () => {
    expect(hostCallFor({ ground: "stamp" }, clean, instance)).toBe("stands");
    expect(hostCallFor({ ground: "stamp" }, { ...clean, source: "gallery" }, instance)).toBe("struck");
  });

  it("sends a complaint about the brief to the panel, because no stamp can show it", () => {
    expect(hostCallFor({ ground: "brief" }, clean, instance)).toBe("unclear");
  });

  it("still strikes a broken stamp, whatever the complaint was", () => {
    expect(hostCallFor({ ground: "brief" }, { ...clean, source: "gallery" }, instance)).toBe("struck");
  });

  it("reads the twist from the entry's own check, and leaves one still pending to the panel", () => {
    const twisted = anInstance();
    const withCheck = (verdict: "pass" | "fail" | "pending") => ({
      ...clean,
      autoChecks: [{ name: "twist" as const, verdict, note: "" }],
    });
    expect(hostCallFor({ ground: "twist" }, withCheck("fail"), twisted)).toBe("struck");
    expect(hostCallFor({ ground: "twist" }, withCheck("pending"), twisted)).toBe("unclear");
  });
});
