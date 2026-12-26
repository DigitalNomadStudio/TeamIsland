/**
 * The tribe split on the server. The rules are game core's (`startSeason`,
 * `chooseCaptains`, `makePick`, `convene`); this reads the season, runs one of
 * them in a transaction, and writes what comes back.
 *
 * Captains are players, and players cannot write tribes, so every pick comes
 * through here. The transaction is what stops two quick taps both landing.
 *
 * When a change finishes the split, the host says the reveal line once, it is
 * kept on the season for the reveal screen, posted to the host channel, and the
 * tribe chats open.
 *
 * Server only. Takes the database as an argument so the emulator test can drive it.
 */
import type { Firestore } from "firebase-admin/firestore";
import {
  digIsOver,
  endDig,
  openShell,
  revealFacts,
  type Player,
  type Season,
  type ShellDeal,
  type SplitAnswer,
  type SplitWorld,
  type Tribe,
} from "@/modules/game-core";
import { getChallenge } from "@/modules/challenge-engine";
import { getHost, speak } from "@/modules/host";
import { paths } from "./collections";
import { postHostLine, syncRooms } from "./chats-server";
import type { PushSender } from "./notify-server";

export interface SplitResult {
  ok: boolean;
  message: string;
}

/** Run one split rule against the season as it stands, and write the result. */
export async function runSplit(
  db: Firestore,
  sender: PushSender | null,
  seasonId: string,
  rule: (world: SplitWorld) => SplitAnswer,
  nowMs: number,
): Promise<SplitResult> {
  const answer = await db.runTransaction(async (tx) => {
    const seasonSnap = await tx.get(db.doc(paths.season(seasonId)));
    if (!seasonSnap.exists) return { ok: false as const, message: "That season is not there." };
    const season = { ...(seasonSnap.data() as Season), id: seasonId };
    const players = (await tx.get(db.collection(paths.players(seasonId)))).docs.map((d) => d.data() as Player);
    const tribes = (await tx.get(db.collection(paths.tribes(seasonId)))).docs.map((d) => d.data() as Tribe);

    const dealt = season.split?.stage === "digging" ? await tx.get(db.doc(paths.shellDeal(seasonId))) : null;

    const result = rule({ season, players, tribes, deal: dealt?.data() as ShellDeal | undefined });
    if (!result.ok) return result;

    const split = result.season.split;
    tx.set(
      db.doc(paths.season(seasonId)),
      { status: result.season.status, updatedAt: result.season.updatedAt, ...(split ? { split } : {}) },
      { merge: true },
    );
    // Only the two fields the split owns, so a rename landing at the same
    // moment is not undone.
    for (const p of result.players) {
      tx.set(db.doc(paths.player(seasonId, p.id)), { tribeId: p.tribeId, status: p.status }, { merge: true });
    }
    if (result.deal) tx.set(db.doc(paths.shellDeal(seasonId)), result.deal);
    for (const t of result.tribes) tx.set(db.doc(`${paths.tribes(seasonId)}/${t.id}`), t);
    return result;
  });

  if (!answer.ok) return { ok: false, message: answer.message };
  if (answer.deal) {
    const drop = getChallenge("A108")?.copy.drop ?? "";
    await syncRooms(db, seasonId, nowMs);
    await postHostLine(db, sender, answer.season, { id: "shell-dig", body: drop, buzz: true }, nowMs);
  }
  if (answer.revealed) await reveal(db, sender, answer.season, nowMs);
  return { ok: true, message: answer.revealed ? "The tribes are set." : "Done." };
}

/** What somebody finds when their own shell opens: their tribe, and nobody else's. */
export async function openShellFor(
  db: Firestore,
  sender: PushSender | null,
  uid: string,
  seasonId: string,
  nowMs: number,
): Promise<SplitResult & { colour?: string }> {
  let colour: string | undefined;
  const answer = await runSplit(
    db,
    sender,
    seasonId,
    (world) => {
      colour = world.tribes.find((t) => t.id === world.deal?.[uid])?.colour;
      return openShell(world, uid, new Date(nowMs).toISOString());
    },
    nowMs,
  );
  if (answer.ok && colour) return { ...answer, colour };
  // The digging finished while they were at it, so the tribes are already out.
  const tribe = (await db.collection(paths.tribes(seasonId)).where("memberIds", "array-contains", uid).get()).docs[0];
  return tribe ? { ok: true, message: "", colour: (tribe.data() as Tribe).colour } : answer;
}

/** The clock's side of it: nobody waits more than a day on somebody who never digs. */
export async function endDigWhenDue(db: Firestore, sender: PushSender | null, seasonId: string, nowMs: number): Promise<void> {
  const season = (await db.doc(paths.season(seasonId)).get()).data() as Season | undefined;
  if (!season || season.status !== "running" || !digIsOver(season, nowMs)) return;
  await runSplit(db, sender, seasonId, (w) => endDig(w, new Date(nowMs).toISOString()), nowMs);
}

/** The host says the reveal, once. */
async function reveal(db: Firestore, sender: PushSender | null, season: Season, nowMs: number): Promise<void> {
  const [playerSnap, tribeSnap] = await Promise.all([
    db.collection(paths.players(season.id)).get(),
    db.collection(paths.tribes(season.id)).get(),
  ]);
  const players = playerSnap.docs.map((d) => d.data() as Player);
  const tribes = tribeSnap.docs.map((d) => d.data() as Tribe);
  // A narration duty: the host's own written line, through the guardrails.
  const said = await speak({
    host: getHost(season.setup?.hostId ?? ""),
    duty: "tribes-revealed",
    key: `${season.id}:tribes-revealed`,
    facts: revealFacts(tribes, players),
  });
  await db.doc(paths.season(season.id)).set({ split: { hostLine: said.line } }, { merge: true });
  await syncRooms(db, season.id, nowMs);
  await postHostLine(db, sender, season, { body: said.line, buzz: true }, nowMs);
}
