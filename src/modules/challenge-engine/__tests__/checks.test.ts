import { describe, expect, it } from "vitest";
import { anyFailed, anyPending, checksSummary, runAutoChecks, twistOf } from "../checks";
import type { AutoCheck, AutoCheckName } from "../types";
import { aChallenge, anEntry, anInstance } from "./fixtures";

const PHOTO = aChallenge({
  media: "photo",
  twists: [{ id: "t-blue", kind: "media", text: "Include something blue", check: "a blue object" }],
});

const verdictOf = (checks: AutoCheck[], name: AutoCheckName) =>
  checks.find((c) => c.name === name)?.verdict;

const run = (over: Parameters<typeof runAutoChecks>[0]) => runAutoChecks(over);

describe("runAutoChecks", () => {
  it("passes a clean photo entry and leaves the twist running", () => {
    const instance = anInstance({}, PHOTO);
    const checks = run({ entry: anEntry("ana", 2), instance, challenge: PHOTO });

    expect(verdictOf(checks, "stamp")).toBe("pass");
    expect(verdictOf(checks, "in-app-camera")).toBe("pass");
    expect(verdictOf(checks, "inside-deadline")).toBe("pass");
    expect(anyFailed(checks)).toBe(false);
    // The vision model has not answered yet, and the check says so rather than
    // guessing a pass.
    expect(verdictOf(checks, "twist")).toBe("pending");
    expect(anyPending(checks)).toBe(true);
  });

  it("fails anything that did not come from the app's camera", () => {
    const instance = anInstance({}, PHOTO);
    const checks = run({
      entry: anEntry("ana", 2, { source: "gallery" }),
      instance,
      challenge: PHOTO,
    });
    expect(verdictOf(checks, "in-app-camera")).toBe("fail");
    expect(anyFailed(checks)).toBe(true);
  });

  it("does not ask about the camera on a challenge with no photo", () => {
    const instance = anInstance();
    const checks = run({
      entry: anEntry("ana", 2, { source: "unknown" }),
      instance,
      challenge: aChallenge(),
    });
    expect(verdictOf(checks, "in-app-camera")).toBe("not-applicable");
    expect(anyFailed(checks)).toBe(false);
  });

  it("fails a stamp from another entry", () => {
    const instance = anInstance({}, PHOTO);
    const entry = anEntry("ana", 2);
    entry.stamp = { ...entry.stamp, instanceId: "inst-9" };
    expect(verdictOf(run({ entry, instance, challenge: PHOTO }), "stamp")).toBe("fail");
  });

  it("fails an entry taken outside the window", () => {
    const instance = anInstance({}, PHOTO);
    const entry = anEntry("ana", 2);
    entry.stamp = { ...entry.stamp, takenAt: "2027-03-01T10:00:00.000Z" };
    expect(verdictOf(run({ entry, instance, challenge: PHOTO }), "inside-deadline")).toBe("fail");
  });

  it("leaves location alone unless the challenge is tied to a place", () => {
    const instance = anInstance({}, PHOTO);
    expect(verdictOf(run({ entry: anEntry("ana", 2), instance, challenge: PHOTO }), "location")).toBe(
      "not-applicable",
    );
  });

  it("waits on the zone rather than deciding it, because the client cannot be trusted with it", () => {
    const rally = aChallenge({ needsLocation: true, media: "photo" });
    const instance = anInstance({}, rally);
    const checks = run({ entry: anEntry("ana", 2), instance, challenge: rally });
    expect(verdictOf(checks, "location")).toBe("pending");

    const inside = run({ entry: anEntry("ana", 2), instance, challenge: rally, insideZone: true });
    expect(verdictOf(inside, "location")).toBe("pass");

    const outside = run({ entry: anEntry("ana", 2), instance, challenge: rally, insideZone: false });
    expect(verdictOf(outside, "location")).toBe("fail");
  });

  it("fails a place-tied entry with no location on it at all", () => {
    const rally = aChallenge({ needsLocation: true, media: "photo" });
    const instance = anInstance({}, rally);
    const entry = anEntry("ana", 2);
    entry.stamp = { ...entry.stamp, gps: undefined };
    expect(verdictOf(run({ entry, instance, challenge: rally }), "location")).toBe("fail");
  });

  it("will not claim a rule twist, because nothing in a photo proves it", () => {
    const ruleTwist = aChallenge({
      media: "photo",
      twists: [{ id: "t-count", kind: "rule", text: "Count to three out loud" }],
    });
    const instance = anInstance({}, ruleTwist);
    const checks = run({ entry: anEntry("ana", 2), instance, challenge: ruleTwist });
    expect(verdictOf(checks, "twist")).toBe("not-applicable");
    expect(checks.find((c) => c.name === "twist")?.note).toContain("panel");
  });

  it("names what the vision check is looking for", () => {
    const instance = anInstance({}, PHOTO);
    const checks = run({ entry: anEntry("ana", 2), instance, challenge: PHOTO });
    expect(checks.find((c) => c.name === "twist")?.note).toContain("a blue object");
  });

  it("gives every check a note a player can read", () => {
    const instance = anInstance({}, PHOTO);
    for (const check of run({ entry: anEntry("ana", 2), instance, challenge: PHOTO })) {
      expect(check.note, check.name).toBeTruthy();
      expect(check.note, check.name).not.toMatch(/undefined|null|\[object/);
    }
  });
});

describe("twistOf", () => {
  it("finds the twist the instance drew", () => {
    const instance = anInstance({}, PHOTO);
    expect(twistOf(instance, PHOTO)?.id).toBe("t-blue");
  });

  it("falls back to the shared pool for a challenge with none of its own", () => {
    const plain = aChallenge();
    const instance = anInstance({}, plain);
    expect(twistOf(instance, plain)).toBeDefined();
  });
});

describe("checksSummary", () => {
  it("leads with what failed", () => {
    const checks: AutoCheck[] = [
      { name: "stamp", verdict: "pass", note: "Stamped." },
      { name: "in-app-camera", verdict: "fail", note: "This did not come from the app's camera." },
    ];
    expect(checksSummary(checks)).toBe("This did not come from the app's camera.");
  });

  it("says plainly when something is still running", () => {
    const checks: AutoCheck[] = [
      { name: "stamp", verdict: "pass", note: "Stamped." },
      { name: "twist", verdict: "pending", note: "Looking." },
    ];
    expect(checksSummary(checks)).toContain("still running");
  });

  it("says so when everything is fine", () => {
    expect(checksSummary([{ name: "stamp", verdict: "pass", note: "Stamped." }])).toBe(
      "Everything checks out.",
    );
  });
});
