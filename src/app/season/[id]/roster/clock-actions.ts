"use server";

/**
 * "Run the next thing": whoever runs the season moves it on instead of waiting for
 * the calendar. Who is asking comes from the sign-in token, never from the phone.
 */
import { nowMs } from "@/modules/game-core";
import { whoIsAsking } from "@/lib/firebase/caller-server";
import { runsSeason } from "@/lib/firebase/roster-server";
import { runNextThingFor, whatIsNextFor, type RunAnswer, type WhatIsNext } from "@/lib/firebase/clock-server";
import { getLineWriter } from "@/lib/host/writer-server";

const NOBODY: WhatIsNext = { canRun: false, next: [], after: [] };

export async function whatIsNext(idToken: string, seasonId: string): Promise<WhatIsNext> {
  const caller = await whoIsAsking(idToken);
  if (!caller.ok) return { ...NOBODY, reason: caller.message };
  if (!(await runsSeason(caller.db, caller.uid, seasonId))) return NOBODY;
  return whatIsNextFor(caller.db, seasonId, nowMs());
}

export async function runNextThing(idToken: string, seasonId: string, expectAt?: string): Promise<RunAnswer> {
  const caller = await whoIsAsking(idToken);
  if (!caller.ok) return caller;
  // No notification service on the emulators.
  const sender = process.env.FIRESTORE_EMULATOR_HOST ? null : caller.sender;
  return runNextThingFor(caller.db, sender, getLineWriter(), caller.uid, seasonId, nowMs(), expectAt);
}
