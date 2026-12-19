/**
 * The host on the server: says whatever beat of the week is due, on the
 * island's own clock, with nobody typing.
 *
 * Thin, like notifications on the server. The host module decides which duty
 * is due and what it says (`dueHostBeats`, `speak`); this file reads the
 * season, claims each beat so it is said once, and writes the line.
 *
 * Each beat has one home, so nothing is said twice:
 *
 * - Host-channel beats are posted here. The challenge drop and council opening
 *   already buzz phones as notifications, so those two go in quietly; the
 *   immunity result, the recap and the torch going out buzz the channel.
 * - The deadline nudge is private and goes as a notification, which already
 *   uses the host's line. It waits on the saved entries being read in here.
 * - The votes are read on the council screen, from the same council clock.
 *
 * Server only. Takes the database and the model writer as arguments, so the
 * emulator tests can drive it with neither a real service nor a paid call.
 */
import type { Firestore } from "firebase-admin/firestore";
import type { Player, Season } from "@/modules/game-core";
import { dueHostBeats, getHost, hostCouncilFrom, speak, type HostBeat, type LineWriter } from "@/modules/host";
import type { LiveCouncil } from "@/modules/voting";
import { dealtPlan } from "./challenges-server";
import { postHostLine } from "./chats-server";
import { paths } from "./collections";
import type { PushSender } from "./notify-server";

/** Already a notification on the phones. The host channel takes the line quietly. */
const ALREADY_BUZZED: HostBeat["duty"][] = ["challenge-drop", "council-open"];

export interface HostResult {
  /** Beats said on this tick. */
  spoken: string[];
  /** How many of them were the model's line. */
  fromModel: number;
}

const beatDoc = (db: Firestore, seasonId: string, key: string) =>
  db.doc(`${paths.season(seasonId)}/hostBeats/${key}`);

/** Claimed before it is said, so two clocks firing together say it once. */
async function claim(db: Firestore, seasonId: string, beat: HostBeat, nowMs: number): Promise<boolean> {
  const ref = beatDoc(db, seasonId, beat.key);
  return db.runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) return false;
    tx.set(ref, { key: beat.key, duty: beat.duty, at: beat.at, spokenAt: new Date(nowMs).toISOString() });
    return true;
  });
}

export async function hostSeason(
  db: Firestore,
  sender: PushSender | null,
  seasonId: string,
  nowMs: number,
  writer: LineWriter | null,
): Promise<HostResult> {
  const result: HostResult = { spoken: [], fromModel: 0 };
  const seasonSnap = await db.doc(paths.season(seasonId)).get();
  if (!seasonSnap.exists) return result;
  const season = seasonSnap.data() as Season;
  const host = getHost(season.setup?.hostId ?? "");

  const [playerSnap, councilSnap] = await Promise.all([
    db.collection(paths.players(seasonId)).get(),
    db.collection(paths.councils(seasonId)).get(),
  ]);
  const everybody = playerSnap.docs.map((d) => d.data() as Player);
  const players = everybody.map((p) => ({ id: p.id, name: p.displayName, status: p.status }));
  const lives = councilSnap.docs.map((d) => d.data() as LiveCouncil);

  for (const period of dealtPlan(season, seasonId, everybody).periods) {
    const exileStillOpen = season.plan.exileReturnPeriods.some((r) => r > period.index);
    const last = lives.find((l) => l.council.period === period.index - 1 && l.outcome);
    const beats = dueHostBeats(
      {
        period,
        players,
        // Entries are saved now (challenges-server), but nothing reads them
        // into the host's week yet, so no nudge and no immunity result.
        submitted: undefined,
        results: undefined,
        councils: lives
          .filter((l) => l.council.period === period.index)
          .map((l) => hostCouncilFrom(l, exileStillOpen ? "Exile Island" : "the jury")),
        lastCouncil: last?.outcome?.summary,
      },
      nowMs,
    );

    for (const beat of beats) {
      if (beat.surface !== "host-channel") continue;
      if (!(await claim(db, seasonId, beat, nowMs))) continue;
      const said = await speak({
        host,
        duty: beat.duty,
        key: beat.key,
        facts: beat.facts,
        writer,
        exileClosed: !exileStillOpen,
      });
      await postHostLine(
        db,
        sender,
        season,
        { body: said.line, subject: beat.subject, buzz: !ALREADY_BUZZED.includes(beat.duty) },
        nowMs,
      );
      result.spoken.push(beat.key);
      if (said.from === "model") result.fromModel += 1;
    }
  }
  return result;
}
