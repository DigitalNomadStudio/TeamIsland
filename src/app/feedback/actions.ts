"use server";

/** Feedback for Claude: save a note, read them, mark one. Who is asking comes from the sign-in token. */
import { nowMs } from "@/modules/game-core";
import type { FeedbackDraft, FeedbackNote, FeedbackStatus } from "@/modules/feedback";
import { getAdminDb } from "@/lib/firebase/admin";
import { whoIsAsking } from "@/lib/firebase/caller-server";
import { answerFeedbackFor, feedbackFor, saveFeedbackFor, saveGuestFeedbackFor } from "@/lib/firebase/feedback-server";

type Answer = { ok: true } | { ok: false; message: string };

export async function sendFeedback(idToken: string, name: string, draft: FeedbackDraft): Promise<Answer> {
  const caller = await whoIsAsking(idToken);
  if (!caller.ok) return caller;
  return saveFeedbackFor(caller.db, { uid: caller.uid, name: String(name).slice(0, 80) }, draft, nowMs());
}

/** From somebody trying a challenge without signing in. */
export async function sendGuestFeedback(name: string, draft: FeedbackDraft): Promise<Answer> {
  const db = getAdminDb();
  if (!db) return { ok: false, message: "Feedback is not running on this build yet." };
  return saveGuestFeedbackFor(db, name, draft, nowMs());
}

export async function listFeedback(
  idToken: string,
): Promise<{ ok: true; notes: FeedbackNote[] } | { ok: false; message: string }> {
  const caller = await whoIsAsking(idToken);
  if (!caller.ok) return caller;
  return { ok: true, notes: await feedbackFor(caller.db, caller.uid) };
}

export async function answerFeedback(idToken: string, id: string, status: FeedbackStatus, answer: string): Promise<Answer> {
  const caller = await whoIsAsking(idToken);
  if (!caller.ok) return caller;
  return answerFeedbackFor(caller.db, caller.uid, String(id), status, answer, nowMs());
}
