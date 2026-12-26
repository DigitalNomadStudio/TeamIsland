/**
 * Everything the island's clock does for one season, in order. The regular tick
 * runs it for every season under way; "run the next thing" runs it for one season
 * straight after pulling its calendar forward, so the thing happens at once rather
 * than at the next tick.
 *
 * Server only. Takes the database as an argument so the emulator test can drive it.
 */
import type { Firestore } from "firebase-admin/firestore";
import { endDigWhenDue } from "./split-server";
import { tickSeason } from "./councils-server";
import { notifySeason } from "./notify-server";
import { syncRooms } from "./chats-server";
import { hostSeason } from "./host-server";
import { openDueChallenges } from "./challenges-server";
import { announceWeek } from "./week-server";
import { settleDueCases } from "./bunker-server";
import { settleExile } from "./exile-server";
import { announceFinale } from "./finale-server";
import type { PushSender } from "./notify-server";
import type { getLineWriter } from "@/lib/host/writer-server";

type Writer = ReturnType<typeof getLineWriter>;

export interface SeasonTickReport {
  notices: string[];
  phones: number;
  errors: string[];
  host?: string[];
  opened?: string[];
  ruled?: string[];
  exile?: string[];
}

export async function tickOneSeason(
  db: Firestore,
  /** Null where there is no notification service, as on the emulators. */
  sender: PushSender | null,
  seasonId: string,
  now: number,
  writer: Writer,
): Promise<SeasonTickReport> {
  await endDigWhenDue(db, sender, seasonId, now);
  const { torchesOut } = await tickSeason(db, seasonId, now, () => settleDueCases(db, sender, seasonId, now, writer));
  // A torch going out changes who is in which room, at once.
  if (torchesOut.length > 0) await syncRooms(db, seasonId, now);
  const sent = sender ? await notifySeason(db, sender, seasonId, now) : { notices: [], phones: 0, errors: [] };
  const host = await hostSeason(db, sender, seasonId, now, writer);
  // After the host, so a torch going out is heard before the merge or a return.
  await announceWeek(db, sender, seasonId, now);
  const exile = await settleExile(db, sender, seasonId, now);
  const opened = await openDueChallenges(db, seasonId, now);
  const ruled = await settleDueCases(db, sender, seasonId, now, writer);
  // The finale moves on buttons, not the clock, but the jury vote settles on a beat.
  await announceFinale(db, sender, seasonId, now);
  return { ...sent, host: host.spoken, exile, opened, ruled };
}
