"use server";

/**
 * The tribe split's questions to the server: start the season, name the
 * captains, make a pick, place the teams. Who is asking comes from the
 * sign-in token, never from the phone.
 */
import {
  chooseCaptains,
  convene,
  endDig,
  makePick,
  nowISO,
  nowMs,
  startSeason,
  type SplitAnswer,
  type SplitWorld,
} from "@/modules/game-core";
import { fillEmptySpots } from "@/lib/firebase/test-season-server";
import { keepApart } from "@/modules/test-season";
import { getAdminAuth, getAdminDb, getAdminMessaging } from "@/lib/firebase/admin";
import { runsSeason } from "@/lib/firebase/roster-server";
import { openShellFor, runSplit, type SplitResult } from "@/lib/firebase/split-server";
import { serviceSender } from "@/lib/firebase/notify-server";

const NOT_RUNNING: SplitResult = { ok: false, message: "Picking tribes is not running on this build yet." };

/** Who is asking, and whether they run the season. */
async function asker(idToken: string, seasonId: string) {
  const db = getAdminDb();
  const auth = getAdminAuth();
  if (!db || !auth) return null;
  let uid: string;
  try {
    uid = (await auth.verifyIdToken(idToken)).uid;
  } catch {
    return { db, uid: null, runs: false };
  }
  return { db, uid, runs: await runsSeason(db, uid, seasonId) };
}

async function run(
  idToken: string,
  seasonId: string,
  needsToRun: boolean,
  rule: (world: SplitWorld, uid: string, runs: boolean) => SplitAnswer,
): Promise<SplitResult> {
  const who = await asker(idToken, seasonId);
  if (!who) return NOT_RUNNING;
  if (!who.uid) return { ok: false, message: "Your sign-in has run out. Sign in again." };
  if (needsToRun && !who.runs) return { ok: false, message: "Only the people running the season can do that." };
  const messaging = getAdminMessaging();
  const uid = who.uid;
  return runSplit(
    who.db,
    messaging ? serviceSender(messaging) : null,
    seasonId,
    (world) => rule(world, uid, who.runs),
    nowMs(),
  );
}

export async function startTheSeason(idToken: string, seasonId: string): Promise<SplitResult> {
  // In a test season the computer takes any spot still empty, first.
  const who = await asker(idToken, seasonId);
  if (who?.uid && who.runs) await fillEmptySpots(who.db, seasonId, nowMs());
  return run(idToken, seasonId, true, (world) => {
    const started = startSeason(world, nowISO());
    return world.season.testSeason ? keepApart(started) : started;
  });
}

export async function nameCaptains(idToken: string, seasonId: string, captainIds: string[]): Promise<SplitResult> {
  return run(idToken, seasonId, true, (world) => chooseCaptains(world, captainIds, nowISO()));
}

export async function pickPlayer(idToken: string, seasonId: string, playerId: string): Promise<SplitResult> {
  return run(idToken, seasonId, false, (world, uid, runs) => makePick(world, { by: uid, playerId, runsSeason: runs }, nowISO()));
}

export async function placeTeams(
  idToken: string,
  seasonId: string,
  placements: Record<string, string>,
): Promise<SplitResult> {
  return run(idToken, seasonId, true, (world) => convene(world, placements, nowISO()));
}

/** Their own shell is open: which bandana was in it. */
export async function openMyShell(idToken: string, seasonId: string): Promise<SplitResult & { colour?: string }> {
  const who = await asker(idToken, seasonId);
  if (!who) return NOT_RUNNING;
  if (!who.uid) return { ok: false, message: "Your sign-in has run out. Sign in again." };
  const messaging = getAdminMessaging();
  return openShellFor(who.db, messaging ? serviceSender(messaging) : null, who.uid, seasonId, nowMs());
}

/** Whoever runs the season has waited long enough. */
export async function showTheTribes(idToken: string, seasonId: string): Promise<SplitResult> {
  return run(idToken, seasonId, true, (world) => endDig(world, nowISO()));
}
