"use server";

/**
 * The case queue's questions to the server. Who may see a case is worked out
 * here from the sign-in token, never from anything the phone says about itself:
 * a case holds somebody's private message.
 */
import { nowMs } from "@/modules/game-core";
import type { CaseOutcome } from "@/modules/admin";
import { chatSettings, type ChatOversight } from "@/modules/messaging";
import type { Season } from "@/modules/game-core";
import { paths } from "@/lib/firebase/collections";
import { getAdminAuth, getAdminDb, getAdminMessaging } from "@/lib/firebase/admin";
import { casesFor, decideCase, reviewerFor, type CaseView } from "@/lib/firebase/chats-server";
import { serviceSender } from "@/lib/firebase/notify-server";

const OUTCOMES: CaseOutcome[] = ["warned", "removed", "evacuated", "no-action"];

type Asker = { db: NonNullable<ReturnType<typeof getAdminDb>>; uid: string } | { error: string };

async function whoIsAsking(idToken: string): Promise<Asker> {
  const db = getAdminDb();
  const auth = getAdminAuth();
  if (!db || !auth) return { error: "The case queue is not running on this build yet." };
  try {
    return { db, uid: (await auth.verifyIdToken(idToken)).uid };
  } catch {
    return { error: "Your sign-in has run out. Sign in again." };
  }
}

export interface CaseList {
  ok: boolean;
  message?: string;
  /** False when this person looks after nothing in this season. */
  reviewer: boolean;
  /** Whether the organiser reads the chats, which decides whose queue a case lands in. */
  oversight: ChatOversight;
  /** True when the person asking is on the TeamIsland team. */
  platform: boolean;
  cases: CaseView[];
}

export async function listCases(idToken: string, seasonId: string): Promise<CaseList> {
  const who = await whoIsAsking(idToken);
  if ("error" in who) {
    return { ok: false, message: who.error, reviewer: false, oversight: "nobody", platform: false, cases: [] };
  }
  const reviewer = await reviewerFor(who.db, who.uid, seasonId);
  const season = await who.db.doc(paths.season(seasonId)).get();
  return {
    ok: true,
    reviewer: reviewer.organiser || reviewer.platform,
    oversight: season.exists ? chatSettings(season.data() as Season).oversight : "nobody",
    platform: reviewer.platform,
    cases: await casesFor(who.db, reviewer, seasonId),
  };
}

export async function decide(
  idToken: string,
  seasonId: string,
  caseId: string,
  outcome: CaseOutcome,
): Promise<{ ok: boolean; message: string }> {
  if (!OUTCOMES.includes(outcome)) return { ok: false, message: "That is not one of the choices." };
  const who = await whoIsAsking(idToken);
  if ("error" in who) return { ok: false, message: who.error };
  const reviewer = await reviewerFor(who.db, who.uid, seasonId);
  const messaging = getAdminMessaging();
  const sender = messaging && !process.env.FIRESTORE_EMULATOR_HOST ? serviceSender(messaging) : null;
  return decideCase(who.db, sender, reviewer, seasonId, caseId, outcome, nowMs());
}
