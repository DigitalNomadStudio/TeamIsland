import { describe, expect, it } from "vitest";
import { HOSTS, GUIDE } from "../hosts";
import {
  HOST_DUTIES,
  bigScreenDuties,
  blockedDuties,
  getDuty,
  judgementDuties,
  type DutyAudience,
} from "../duties";
import { checkHostLine } from "../guardrails";

describe("the duty list", () => {
  it("has no duplicate ids", () => {
    const ids = HOST_DUTIES.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("tells every duty what it is handed, what it produces and what it must never say", () => {
    for (const duty of HOST_DUTIES) {
      expect(duty.handed.length, duty.id).toBeGreaterThan(0);
      expect(duty.produces.length, duty.id).toBeGreaterThan(0);
      expect(duty.mustNever.length, duty.id).toBeGreaterThan(0);
    }
  });

  it("gives every duty a fallback, so no duty can stall a season", () => {
    for (const duty of HOST_DUTIES) {
      expect(duty.fallback.trim().length, duty.id).toBeGreaterThan(0);
    }
  });

  it("names the open question behind every blocked duty", () => {
    for (const duty of blockedDuties()) {
      expect(duty.blockedBy, duty.id).toBeTruthy();
    }
  });

  it("is blocked only on the question still open in the PRD", () => {
    // The recap came off this list on 7 Dec 2026 when chat safety left the host,
    // and the jury vote on 21 Dec 2026 when Les settled a tied jury.
    expect(blockedDuties().map((d) => d.id).sort()).toEqual(["immunity-result"]);
  });

  it("finds a duty by id", () => {
    expect(getDuty("torch-out")?.name).toBe("The torch goes out");
    expect(getDuty("welcome")?.audience).toBe("one-player");
  });
});

describe("our own written content keeps the house rules", () => {
  it("every fallback line passes the guardrails clean", () => {
    for (const duty of HOST_DUTIES) {
      expect(checkHostLine(duty.fallback).hits, `${duty.id}: ${duty.fallback}`).toHaveLength(0);
    }
  });

  it("every host catchphrase passes the guardrails clean", () => {
    for (const host of HOSTS) {
      expect(checkHostLine(host.catchphrase).hits, host.id).toHaveLength(0);
    }
  });

  it("the Guide's catchphrase passes too", () => {
    expect(checkHostLine(GUIDE.catchphrase).hits).toHaveLength(0);
  });
});

describe("the duties that carry a decision", () => {
  it("lets the host make the bunker first call but never the verdict", () => {
    expect(getDuty("bunker-first-call")?.needs).toBe("judgement");
    expect(getDuty("bunker-verdict")?.needs).toBe("narration");
  });

  it("has no duty addressed to whoever runs the season", () => {
    // Settled 7 Dec 2026: chat safety left the host, so nothing it says is for
    // the organiser. The type carries this rather than the data — "organiser" is
    // not in DutyAudience at all, so a duty cannot be addressed to them even by
    // mistake. Put it back in the union and this stops compiling, which is the
    // point: the host becoming a moderator again should break the build.
    type NoOrganiser = Extract<DutyAudience, "organiser"> extends never ? true : false;
    const noOrganiser: NoOrganiser = true;
    expect(noOrganiser).toBe(true);
  });

  it("keeps a secret advantage secret", () => {
    const idol = getDuty("idol-clue");
    expect(idol?.audience).toBe("one-player");
    expect(idol?.bigScreen).toBe(false);
  });

  it("keeps a deadline nudge private", () => {
    expect(getDuty("deadline-warning")?.audience).toBe("one-player");
  });

  it("costs a season on the judgement duties alone", () => {
    expect(judgementDuties().map((d) => d.id).sort()).toEqual([
      "bunker-first-call",
      "immunity-result",
      "recap",
    ]);
  });

  it("plays the shared moments big and keeps the private ones off the screen", () => {
    const big = bigScreenDuties().map((d) => d.id);
    expect(big).toContain("vote-reveal");
    expect(big).toContain("torch-out");
    expect(big).toContain("winner-reveal");
    expect(big).not.toContain("idol-clue");
    expect(big).not.toContain("deadline-warning");
  });
});
