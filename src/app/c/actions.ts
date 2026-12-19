"use server";

/**
 * What somebody holding a camera link can ask for. They have no account, so the link is
 * the only thing that says who they are helping, and every answer is checked for anything
 * they shouldn't be told: no names but the sender's first, and never the distance.
 */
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
  // Nothing about whose it is goes back to the phone that sent it.
  if (test) return test.ok ? { ok: true, kept: test.kept, receipt: test.receipt } : test;
  const answer = await takeContactPhoto(db, token, input, nowMs());
  if (!answer.ok) return answer;

  const messaging = getAdminMessaging();
  if (answer.kept && messaging && !process.env.FIRESTORE_EMULATOR_HOST) {
    const { playerId, seasonId, instanceId } = answer;
    // Never worth making the contact wait for, and never worth failing over.
    after(() =>
      sendToPlayers(db, serviceSender(messaging), [playerId], {
        key: `far-${instanceId}`,
        title: "Your photo has landed",
        body: "Have a look at how far it came.",
        url: `/season/${seasonId}/challenges/${instanceId}`,
      }).catch(() => {}),
    );
  }
  return { ok: true, kept: answer.kept, receipt: answer.receipt };
}

export async function deleteMyPhoto(receipt: string): Promise<{ ok: boolean }> {
  const db = getAdminDb();
  if (!db) return { ok: false };
  if (!(await removeTestByReceipt(db, receipt))) await removeByReceipt(db, receipt);
  return { ok: true };
}
