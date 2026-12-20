/**
 * A live season's challenges.
 *
 * `pickChallenges` draws the whole season up front; this turns each pick into
 * an instance on the day it opens, and takes an entry against it on the
 * server. Kept apart from `entries.ts` because these are the rules for a
 * season that is actually running: which ones are due, what an instance is
 * called so two clocks open the same one, and what the server stamps.
 */
import { stampEntry, submitEntry, openInstance } from "./entries";
import { runAutoChecks } from "./checks";
import { scoreEntry } from "./score";
import type { PickedChallenge } from "./pick";
import type { Answer, Challenge, ChallengeInstance, Entry, EntryCheck } from "./types";

/** One name per slot. Two clocks firing together open the same document. */
export function instanceIdFor(pick: { periodIndex: number; slot: number }): string {
  return `p${pick.periodIndex}-${pick.slot}`;
}

/** One entry per player per challenge: the id is the rule. */
export function entryIdFor(instanceId: string, playerId: string): string {
  return `${instanceId}_${playerId}`;
}

/**
 * Picks whose time has come and that are not open yet. One whose deadline has
 * already gone is left shut: opening it late would let nobody in.
 */
export function duePicks(picks: PickedChallenge[], nowMs: number, openedIds: string[]): PickedChallenge[] {
  const opened = new Set(openedIds);
  return picks.filter(
    (p) =>
      Date.parse(p.opensAt) <= nowMs &&
      Date.parse(p.deadlineAt) > nowMs &&
      !opened.has(instanceIdFor(p)),
  );
}

export interface InstanceFromPickArgs {
  pick: PickedChallenge;
  seasonId: string;
  challenge: Challenge;
  /** Who is in the season when it opens, with their tribe. */
  inPlay: { id: string; tribeId?: string }[];
  merged: boolean;
  /** Who is on Exile Island when it opens. They do the same one, on their own ladder. */
  exileIds?: string[];
}

/** Open a pick: the field frozen as it stands, the twist drawn from a seed of its own. */
export function instanceFromPick(args: InstanceFromPickArgs): ChallengeInstance {
  const { pick } = args;
  const duel = pick.kind === "return-duel";
  const exileIds = args.exileIds ?? [];
  const tribeIds = [...new Set(args.inPlay.map((p) => p.tribeId).filter((t): t is string => !!t))].sort();
  return openInstance({
    id: instanceIdFor(pick),
    seasonId: args.seasonId,
    challenge: args.challenge,
    periodIndex: pick.periodIndex,
    kind: pick.kind,
    awardsImmunity: pick.awardsImmunity,
    opensAt: pick.opensAt,
    deadlineAt: pick.deadlineAt,
    scope: args.merged || duel ? "whole-game" : "per-tribe",
    tribeIds: args.merged || duel ? undefined : tribeIds,
    // The duel is Exile Island's alone. Everything else is the main game's, with
    // Exile Island alongside.
    eligiblePlayerIds: duel ? exileIds : args.inPlay.map((p) => p.id),
    exilePlayerIds: duel ? undefined : exileIds,
    seed: `${args.seasonId}/${pick.periodIndex}/${pick.slot}`,
  });
}

export interface TakeEntryArgs {
  instance: ChallengeInstance;
  challenge: Challenge;
  playerId: string;
  tribeId?: string;
  /** The server's clock, never the phone's. */
  takenAt: string;
  /** The phone's own date and time, which is what the player is shown. */
  localDate?: string;
  localTime?: string;
  /** The surface's number. Left out when the challenge is scored together. */
  score?: number;
  /** What the player put, already checked by `readAnswer`. Scored at the deadline. */
  answer?: Answer;
  secondary?: number;
  partial?: boolean;
  twistMet?: boolean;
}

/**
 * Take an entry on the server: stamp it, run the proof rules, score it and run
 * the checks the bunker reads first.
 *
 * The score is the play surface's own number. The app scores what it can; when
 * somebody doubts one, that is what the bunker is for.
 */
export function takeEntry(args: TakeEntryArgs): { entry?: Entry; check: EntryCheck } {
  const { instance, challenge } = args;
  const stamp = stampEntry({
    seasonId: instance.seasonId,
    instanceId: instance.id,
    playerId: args.playerId,
    takenAt: args.takenAt,
    twist: instance.twist,
    localDate: args.localDate,
    localTime: args.localTime,
  });
  const { entry, check } = submitEntry({
    id: entryIdFor(instance.id, args.playerId),
    instance,
    playerId: args.playerId,
    tribeId: args.tribeId,
    source: "in-app-camera",
    stamp,
    submittedAt: args.takenAt,
    twistMet: args.twistMet,
    partial: args.partial,
  });
  if (!entry) return { check };
  const scored: Entry = args.answer
    ? { ...entry, answer: args.answer }
    : args.score === undefined
      ? entry
      : scoreEntry(entry, args.score, args.secondary);
  return { check, entry: { ...scored, autoChecks: runAutoChecks({ entry: scored, instance, challenge }) } };
}
