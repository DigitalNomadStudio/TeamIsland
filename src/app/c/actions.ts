"use server";

/**
 * What somebody holding a camera link can ask for. They have no account, so the link is
 * the only thing that says who they are helping, and every answer is checked for anything
 * they shouldn't be told: no names but the sender's first, and never the distance.
 */
import type { Firestore } from "firebase-admin/firestore";
import { after } from "next/server";
import { nowMs } from "@/modules/game-core";
import { getAdminDb, getAdminMessaging } from "@/lib/firebase/admin";
import {
  openCameraLink,
  removeByReceipt,
  takeContactPhoto,
  type LinkView,
  type PhotoInput,
} from "@/lib/firebase/far-server";
import { openTestLink, removeTestByReceipt, takeTestPhoto } from "@/lib/firebase/far-test-server";
import { sendToPlayers, serviceSender } from "@/lib/firebase/notify-server";

type No = { ok: false; message: string };
const NOT_RUNNING: No = { ok: false, message: "Camera links aren't running on this build yet." };

export async function openLink(token: string): Promise<{ ok: true; link: LinkView } | No> {
  const db = getAdminDb();
  if (!db) return NOT_RUNNING;
  return (await openTestLink(db, token, nowMs())) ?? openCameraLink(db, token, nowMs());
}

export async function sendLinkPhoto(
  token: string,
  input: PhotoInput,
): Promise<{ ok: true; kept: boolean; receipt?: string } | No> {
  const db = getAdminDb();
  if (!db) return NOT_RUNNING;
  const test = await takeTestPhoto(db, token, input, nowMs());
  if (test) {
    if (!test.ok) return test;
    if (test.kept) buzz(db, test.uid, "far-test", "/try/A104");
    // Nothing about whose it is goes back to the phone that sent it.
    return { ok: true, kept: test.kept, receipt: test.receipt };
  }
  const answer = await takeContactPhoto(db, token, input, nowMs());
  if (!answer.ok) return answer;

  const { playerId, seasonId, instanceId } = answer;
  if (answer.kept) buzz(db, playerId, `far-${instanceId}`, `/season/${seasonId}/challenges/${instanceId}`);
  return { ok: true, kept: answer.kept, receipt: answer.receipt };
}

/** Never worth making the contact wait for, and never worth failing over. */
function buzz(db: Firestore, uid: string, key: string, url: string): void {
  const messaging = getAdminMessaging();
  if (!messaging || process.env.FIRESTORE_EMULATOR_HOST) return;
  after(() =>
    sendToPlayers(db, serviceSender(messaging), [uid], {
      key,
      title: "Your photo has landed",
      body: "Have a look at how far it came.",
      url,
      // Friends are in other time zones, so it can land while the phone is off for the night.
      keepForSeconds: 24 * 60 * 60,
    }).catch(() => {}),
  );
}

export async function deleteMyPhoto(receipt: string): Promise<{ ok: boolean }> {
  const db = getAdminDb();
  if (!db) return { ok: false };
  if (!(await removeTestByReceipt(db, receipt))) await removeByReceipt(db, receipt);
  return { ok: true };
}
