/**
 * The island's clock. A scheduler calls this every minute; it moves every
 * running season's council along, moves the chat rooms with any torch that
 * went out, sends whatever notifications are due, has the host say
 * whatever beat of the week has come round, runs the merge and Exile Island,
 * opens the challenges that are due, rules any bunker case whose panel day is up, and moves on any spot
 * whose time has run out. It also throws away what we promised not to keep.
 *
 * Without it a council only moves while somebody has it open, and nothing ever
 * reaches a phone that is in a pocket.
 *
 * Guarded by a shared secret in the Authorization header, set as TICK_SECRET
 * on the hosting. No secret configured means the clock is off and this says so.
 */
import { connection, NextResponse } from "next/server";
import { nowMs } from "@/modules/game-core";
import { getAdminDb, getAdminMessaging } from "@/lib/firebase/admin";
import { tickSeason } from "@/lib/firebase/councils-server";
import { notifySeason, serviceSender } from "@/lib/firebase/notify-server";
import { syncRooms } from "@/lib/firebase/chats-server";
import { hostSeason } from "@/lib/firebase/host-server";
import { openDueChallenges } from "@/lib/firebase/challenges-server";
import { announceWeek } from "@/lib/firebase/week-server";
import { settleDueCases } from "@/lib/firebase/bunker-server";
import { settleDueDoors } from "@/lib/firebase/door-server";
import { settleExile } from "@/lib/firebase/exile-server";
import { announceFinale } from "@/lib/firebase/finale-server";
import { deleteOldPhotos, forgetPlaces } from "@/lib/firebase/far-server";
import { deleteOldTests } from "@/lib/firebase/far-test-server";
import { getLineWriter } from "@/lib/host/writer-server";
import { timingSafeEqual } from "node:crypto";

/** Seasons the clock looks after. A finished or abandoned one has nothing due. */
const TICKING = ["running", "final"];

function allowed(request: Request): boolean {
  const secret = process.env.TICK_SECRET;
  if (!secret) return false;
  const given = request.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  return given.length === want.length && timingSafeEqual(Buffer.from(given), Buffer.from(want));
}

async function tick(request: Request) {
  // Always at request time, never worked out once at build.
  await connection();
  if (!process.env.TICK_SECRET) {
    return NextResponse.json({ ok: false, error: "The clock is not switched on for this build." }, { status: 503 });
  }
  if (!allowed(request)) return NextResponse.json({ ok: false }, { status: 401 });

  const db = getAdminDb();
  const messaging = getAdminMessaging();
  if (!db || !messaging) {
    return NextResponse.json({ ok: false, error: "No database behind this build." }, { status: 503 });
  }

  const now = nowMs();
  const sender = serviceSender(messaging);
  // Null with no model configured: the host says its written lines.
  const writer = getLineWriter();
  const seasons = await db.collection("seasons").where("status", "in", TICKING).get();
  const report: {
    season: string;
    notices: string[];
    phones: number;
    errors: string[];
    host?: string[];
    opened?: string[];
    ruled?: string[];
    exile?: string[];
    error?: string;
  }[] = [];

  // One season's trouble must not stop the rest of the island's clock.
  for (const doc of seasons.docs) {
    try {
      const { torchesOut } = await tickSeason(db, doc.id, now, () => settleDueCases(db, sender, doc.id, now, writer));
      // A torch going out changes who is in which room, at once.
      if (torchesOut.length > 0) await syncRooms(db, doc.id, now);
      const sent = await notifySeason(db, sender, doc.id, now);
      const host = await hostSeason(db, sender, doc.id, now, writer);
      // After the host, so a torch going out is heard before the merge or a return.
      await announceWeek(db, sender, doc.id, now);
      const exile = await settleExile(db, sender, doc.id, now);
      const opened = await openDueChallenges(db, doc.id, now);
      const ruled = await settleDueCases(db, sender, doc.id, now, writer);
      // The finale moves on buttons, not the clock, but the jury vote settles on a beat.
      await announceFinale(db, sender, doc.id, now);
      report.push({ season: doc.id, ...sent, host: host.spoken, exile, opened, ruled });
    } catch (error) {
      report.push({ season: doc.id, notices: [], phones: 0, errors: [], error: String(error) });
    }
  }

  // Held spots, standby offers and unpaid spots, in seasons still filling up as
  // well as ones under way. Apart from the rest, so neither can stop the other.
  let doors: { season: string; error?: string }[] = [];
  try {
    doors = await settleDueDoors(db, sender, now);
  } catch (error) {
    doors = [{ season: "all", error: String(error) }];
  }
  // Where players were, the moment their challenge closes, and photos whose date has come.
  let forgotten: { places?: number; photos?: number; tests?: number; error?: string };
  try {
    forgotten = { places: await forgetPlaces(db, now), photos: await deleteOldPhotos(db, now), tests: await deleteOldTests(db, now) };
  } catch (error) {
    forgotten = { error: String(error) };
  }
  return NextResponse.json({ ok: true, at: new Date(now).toISOString(), seasons: report, doors, forgotten });
}

export const POST = tick;
export const GET = tick;
