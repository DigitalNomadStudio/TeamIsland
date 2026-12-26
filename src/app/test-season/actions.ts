"use server";

/**
 * Make a test season, or stop the ones you run. Where it is up to, and Next, are at /api/test-season/[id].
 * Who is asking comes from the sign-in token, never from the phone.
 */
import { nowMs, type SeasonSetup } from "@/modules/game-core";
import { whoIsAsking } from "@/lib/firebase/caller-server";
import { makeTestSeason, stopTestSeasonsFor, type MadeTestSeason } from "@/lib/firebase/test-season-server";

export async function startTestSeason(
  idToken: string,
  who: { name: string; photoConsent: boolean; startDate: string; setup: Partial<SeasonSetup>; computers: number },
): Promise<MadeTestSeason> {
  const caller = await whoIsAsking(idToken);
  if (!caller.ok) return caller;
  const startDate = String(who.startDate);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return { ok: false, message: "That did not come through. Try again." };
  return makeTestSeason(
    caller.db,
    caller.uid,
    { name: String(who.name), photoConsent: who.photoConsent === true, startDate, setup: who.setup ?? {}, computers: Number(who.computers) },
    nowMs(),
  );
}

/** Stop every test season the caller runs. Says how many there were. */
export async function stopTestSeasons(
  idToken: string,
): Promise<{ ok: true; stopped: number } | { ok: false; message: string }> {
  const caller = await whoIsAsking(idToken);
  if (!caller.ok) return caller;
  return { ok: true, stopped: await stopTestSeasonsFor(caller.db, caller.uid, nowMs()) };
}
