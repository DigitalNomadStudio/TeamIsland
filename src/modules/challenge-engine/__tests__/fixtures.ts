/**
 * Shared fixtures. Not a test file: a `Challenge` is a wide template and
 * repeating it in four suites would mean four places to update when it grows.
 */
import { openInstance } from "../entries";
import type { Challenge, ChallengeInstance, Entry } from "../types";

export const SEASON = "season-1";
export const OPENS = "2027-02-05T09:00:00.000Z";
export const DEADLINE = "2027-02-08T08:00:00.000Z";
export const TAKEN = "2027-02-06T14:30:00.000Z";
export const SUBMITTED = "2027-02-06T14:31:00.000Z";

export function aChallenge(overrides: Partial<Challenge> = {}): Challenge {
  return {
    id: "ch-coin-stack",
    packIds: ["core", "club-ground"],
    familyId: "stacking",
    name: "Coin stack",
    type: "skill",
    kinds: ["immunity"],
    format: "hold",
    scoring: "highest",
    normalise: "raw",
    judging: "auto",
    result: "score",
    media: "none",
    needsLocation: false,
    scope: "individual",
    attempts: "best-of-many",
    minutes: { typical: 5 },
    players: { min: 2 },
    units: ["week", "night"],
    twists: [],
    copy: {
      drop: "Coins out. Sixty seconds.",
      brief: "Stack as many coins as you can in sixty seconds.",
      proof: "A photo of the stack, taken in the app.",
      recap: "Some towers, some rubble.",
    },
    ...overrides,
  };
}

export function anInstance(
  overrides: Partial<ChallengeInstance> = {},
  challenge: Challenge = aChallenge(),
): ChallengeInstance {
  const base = openInstance({
    id: "inst-1",
    seasonId: SEASON,
    challenge,
    periodIndex: 3,
    kind: "immunity",
    awardsImmunity: true,
    opensAt: OPENS,
    deadlineAt: DEADLINE,
    scope: "per-tribe",
    tribeIds: ["tribe-1", "tribe-2"],
    eligiblePlayerIds: ["ana", "bo", "cas", "dev"],
    seed: "seed-1",
  });
  return { ...base, ...overrides };
}

/** A scored entry, which is what the ladder cares about. */
export function anEntry(
  playerId: string,
  score: number | null,
  overrides: Partial<Entry> = {},
): Entry {
  return {
    id: `entry-${playerId}`,
    seasonId: SEASON,
    instanceId: "inst-1",
    playerId,
    tribeId: "tribe-1",
    source: "in-app-camera",
    stamp: {
      seasonId: SEASON,
      instanceId: "inst-1",
      playerId,
      date: "2027-02-06",
      time: "14:30",
      takenAt: TAKEN,
      gps: { lat: -32.9, lng: 151.7 },
    },
    status: score === null ? "submitted" : "scored",
    score,
    secondary: null,
    partial: false,
    attempt: 1,
    submittedAt: SUBMITTED,
    ...overrides,
  };
}
