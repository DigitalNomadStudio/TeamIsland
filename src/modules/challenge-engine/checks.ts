/**
 * The automatic checks: what can be decided about an entry without a person
 * looking at it.
 *
 * In a real season these run in a Cloud Function, because the client cannot be
 * trusted with the deadline or the location and the Firestore rules will not
 * let it write an entry anyway. The logic is here, pure, so it is the same
 * logic wherever it runs and so it can be tested without a server.
 *
 * `pending` is a real answer. The twist check needs a vision model looking at
 * the photo, so an entry gets accepted, scored and ranked with that one still
 * outstanding — and the bunker is told it is outstanding rather than being
 * shown a guess.
 */
import { TWISTS } from "./entries";
import { kmWords } from "./far";
import type {
  AutoCheck,
  Challenge,
  ChallengeInstance,
  Entry,
  Twist,
} from "./types";

export interface AutoCheckArgs {
  entry: Entry;
  instance: ChallengeInstance;
  challenge: Challenge;
  /**
   * Whether the entry's location fell inside the challenge's zone. Decided
   * server-side: checked on the client, a rally is a list of coordinates in a
   * network tab.
   */
  insideZone?: boolean;
}

/** The twist this instance drew, so the check knows what kind it is. */
export function twistOf(
  instance: ChallengeInstance,
  challenge: Challenge,
): Twist | undefined {
  if (!instance.twistId) return undefined;
  const pool = challenge.twists.length > 0 ? challenge.twists : TWISTS;
  return pool.find((t) => t.id === instance.twistId);
}

export function runAutoChecks(args: AutoCheckArgs): AutoCheck[] {
  const { entry, instance, challenge } = args;
  const checks: AutoCheck[] = [];
  const stamp = entry.stamp;

  const stampSound =
    Boolean(stamp?.takenAt) &&
    stamp.instanceId === instance.id &&
    stamp.playerId === entry.playerId;
  checks.push({
    name: "stamp",
    verdict: stampSound ? "pass" : "fail",
    note: stampSound
      ? `Stamped ${stamp.date} at ${stamp.time}.`
      : "The stamp is missing or belongs to another entry.",
  });

  const fromCamera = entry.source === "in-app-camera";
  checks.push({
    name: "in-app-camera",
    verdict: challenge.media === "none" ? "not-applicable" : fromCamera ? "pass" : "fail",
    note:
      challenge.media === "none"
        ? "No photo needed for this one."
        : fromCamera
          ? "Taken in the app."
          : "This did not come from the app's camera.",
  });

  const takenAt = Date.parse(stamp?.takenAt ?? "");
  const inWindow =
    Number.isFinite(takenAt) &&
    takenAt >= Date.parse(instance.opensAt) &&
    takenAt <= Date.parse(instance.deadlineAt);
  checks.push({
    name: "inside-deadline",
    verdict: inWindow ? "pass" : "fail",
    note: inWindow
      ? "Taken inside the window. When it finished uploading does not matter."
      : "Taken outside the window.",
  });

  if (challenge.format === "far-photo") {
    checks.push({
      name: "location",
      verdict: "pass",
      note: `Their phone said where they were, and that's ${kmWords(entry.score ?? 0)}. A phone can be made to lie about it, so look at the landmark too.`,
    });
  } else if (!challenge.needsLocation) {
    checks.push({
      name: "location",
      verdict: "not-applicable",
      note: "This one can be done anywhere.",
    });
  } else if (!stamp?.gps) {
    checks.push({
      name: "location",
      verdict: "fail",
      note: "No location on the entry, and this challenge is tied to a place.",
    });
  } else {
    checks.push({
      name: "location",
      verdict: args.insideZone === undefined ? "pending" : args.insideZone ? "pass" : "fail",
      note:
        args.insideZone === undefined
          ? "Waiting on the location check."
          : args.insideZone
            ? "Inside the zone."
            : "Outside the zone.",
    });
  }

  const twist = twistOf(instance, challenge);
  if (!twist) {
    checks.push({ name: "twist", verdict: "not-applicable", note: "No twist on this one." });
  } else if (twist.kind === "rule") {
    // Nothing in a photo proves somebody counted to three out loud. A rule
    // twist is the panel's to judge, so the automatic pass is not claimed.
    checks.push({
      name: "twist",
      verdict: "not-applicable",
      note: "A rule twist is not something a check can see. The panel decides if it is raised.",
    });
  } else {
    checks.push({
      name: "twist",
      verdict: "pending",
      note: `Nobody has checked the photo for ${twist.check ?? "the twist"}. The other players can dispute it.`,
    });
  }

  return checks;
}

/** Did anything fail outright? The bunker's first question. */
export function anyFailed(checks: AutoCheck[]): boolean {
  return checks.some((c) => c.verdict === "fail");
}

/** Is anything still outstanding? */
export function anyPending(checks: AutoCheck[]): boolean {
  return checks.some((c) => c.verdict === "pending");
}

/** One line for the player, and for the host to read out. */
export function checksSummary(checks: AutoCheck[]): string {
  if (anyFailed(checks)) {
    const failed = checks.filter((c) => c.verdict === "fail");
    return failed.length === 1
      ? failed[0].note
      : `${failed.length} checks did not pass. ${failed[0].note}`;
  }
  if (anyPending(checks)) return "Everything the app can check is fine. The rest is still running.";
  return "Everything checks out.";
}
