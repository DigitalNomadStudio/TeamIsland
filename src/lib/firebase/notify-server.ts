/**
 * Sending notifications from the server.
 *
 * Thin, like council on the server: the notifications module decides what is
 * due and what it says; this file looks up the phones, records each notice so
 * it goes once, and hands the rest to a sender.
 *
 * The sender is passed in. The real one goes through the notification service;
 * the emulator test passes one that just remembers what it was asked to send,
 * because the service has no local stand-in.
 *
 * Server only.
 */
import type { Firestore } from "firebase-admin/firestore";
import type { Messaging } from "firebase-admin/messaging";
import type { Player, Season } from "@/modules/game-core";
import {
  captionsShutAt,
  getChallenge,
  isPastDeadline,
  type ChallengeInstance,
  type Entry,
} from "@/modules/challenge-engine";
import { dueNotices, type CouncilMoment, type Notice } from "@/modules/notifications";
import type { LiveCouncil } from "@/modules/voting";
import { paths } from "./collections";

export interface PushMessage {
  key: string;
  title: string;
  body: string;
  url: string;
}

export interface PushSender {
  /**
   * Send to these phones. Says how many the service accepted, and which
   * addresses it says are dead for good.
   */
  send(tokens: string[], message: PushMessage): Promise<{ delivered: number; deadTokens: string[]; errors: string[] }>;
}

/** The service caps one request at 500 phones. */
const BATCH = 500;

const DEAD = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
  "messaging/invalid-argument",
]);

/** The real sender. Data only, so the app's own worker decides how it looks. */
export function serviceSender(messaging: Messaging): PushSender {
  return {
    async send(tokens, message) {
      const deadTokens: string[] = [];
      const errors = new Set<string>();
      let delivered = 0;
      for (let i = 0; i < tokens.length; i += BATCH) {
        const chunk = tokens.slice(i, i + BATCH);
        const result = await messaging.sendEachForMulticast({
          tokens: chunk,
          data: { key: message.key, title: message.title, body: message.body, url: message.url },
          webpush: {
            headers: { Urgency: "high", TTL: String(30 * 60) },
            fcmOptions: { link: message.url },
          },
        });
        delivered += result.successCount;
        result.responses.forEach((r, j) => {
          if (r.success || !r.error) return;
          if (DEAD.has(r.error.code)) deadTokens.push(chunk[j]);
          else errors.add(r.error.code);
        });
      }
      return { delivered, deadTokens, errors: [...errors] };
    },
  };
}

const devicesOf = (db: Firestore, uid: string) => db.collection(`users/${uid}/devices`);
const sentDoc = (db: Firestore, seasonId: string, key: string) =>
  db.doc(`${paths.season(seasonId)}/notices/${key}`);

/** A council document as the notifications see it: when, and who. Never a ballot. */
export function councilMoment(live: LiveCouncil): CouncilMoment | null {
  const c = live.council;
  if (c.status !== "open" && c.status !== "revote") return null;
  const round = c.revoteRound;
  const lasts = round === 0 ? live.timing.votingMs : live.timing.revoteMs;
  const tied = round > 0 ? (c.revoteCandidateIds ?? []) : [];
  return {
    id: c.id,
    period: c.period,
    round,
    openedAt: new Date(Date.parse(live.closesAt) - lasts).toISOString(),
    closesAt: live.closesAt,
    voterIds: c.voterIds.filter((id) => !tied.includes(id)),
  };
}

/** Caption challenges being ranked now, and who wrote one and has not ranked the rest. */
async function captionMoments(db: Firestore, seasonId: string, nowMs: number) {
  const at = new Date(nowMs).toISOString();
  const instances = (await db.collection(paths.challenges(seasonId)).get()).docs
    .map((d) => d.data() as ChallengeInstance)
    .filter((i) => getChallenge(i.challengeId)?.format === "caption" && !isPastDeadline(i, at) && captionsShutAt(i) <= at);
  return Promise.all(
    instances.map(async (i) => {
      const entries = await db.collection(paths.entries(seasonId)).where("instanceId", "==", i.id).get();
      const written = entries.docs.map((d) => d.data() as Entry).filter((e) => e.answer?.kind === "caption");
      const owing = written.filter((e) => e.answer?.kind === "caption" && !e.answer.ranking);
      return {
        instanceId: i.id,
        shutAt: captionsShutAt(i),
        // Nobody is called back to rank a pile of one.
        writerIds: written.length > 1 ? owing.map((e) => e.playerId) : [],
      };
    }),
  );
}

export interface NotifyResult {
  /** Notices that were due and had not gone yet. */
  notices: string[];
  /** Phones the service accepted a notification for. */
  phones: number;
  /** Why any other sends failed, by the service's own codes. */
  errors: string[];
}

/**
 * Send whatever is due for one season. Each notice is claimed in a
 * transaction before it is sent, so two timers firing together send it once.
 * A notice that was claimed but whose send failed is not retried: a late buzz
 * is worse than none, and the screen is always there.
 */
export async function notifySeason(
  db: Firestore,
  sender: PushSender,
  seasonId: string,
  nowMs: number,
): Promise<NotifyResult> {
  const seasonSnap = await db.doc(paths.season(seasonId)).get();
  if (!seasonSnap.exists) return { notices: [], phones: 0, errors: [] };
  const season = seasonSnap.data() as Season;

  const [playerSnap, councilSnap] = await Promise.all([
    db.collection(paths.players(seasonId)).get(),
    db.collection(paths.councils(seasonId)).get(),
  ]);
  const players = playerSnap.docs.map((d) => d.data() as Player);
  const councils = councilSnap.docs
    .map((d) => councilMoment(d.data() as LiveCouncil))
    .filter((m): m is CouncilMoment => m !== null);

  const notices = dueNotices({
    seasonId,
    seasonName: season.setup?.name ?? "",
    hostId: season.setup?.hostId ?? "",
    plan: season.plan,
    players: players.map((p) => ({ id: p.id, status: p.status })),
    councils,
    // Entries are not saved anywhere the server can read yet, so no deadline
    // warnings. See the notifications README.
    submitted: undefined,
    captions: await captionMoments(db, seasonId, nowMs),
    nowMs,
  });

  const result: NotifyResult = { notices: [], phones: 0, errors: [] };
  for (const notice of notices) {
    if (!(await claim(db, seasonId, notice, nowMs))) continue;
    result.notices.push(notice.key);
    const sent = await sendToPlayers(db, sender, notice.toIds, notice);
    result.phones += sent.delivered;
    for (const e of sent.errors) if (!result.errors.includes(e)) result.errors.push(e);
  }
  return result;
}

async function claim(db: Firestore, seasonId: string, notice: Notice, nowMs: number): Promise<boolean> {
  const ref = sentDoc(db, seasonId, notice.key);
  return db.runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) return false;
    tx.set(ref, {
      key: notice.key,
      kind: notice.kind,
      to: notice.toIds.length,
      sentAt: new Date(nowMs).toISOString(),
    });
    return true;
  });
}

/**
 * Send one message to every phone these players have turned notifications on
 * for. Shared by the season's notices and the chat alerts.
 */
export async function sendToPlayers(
  db: Firestore,
  sender: PushSender,
  uids: string[],
  message: PushMessage,
): Promise<{ delivered: number; errors: string[] }> {
  const owners = new Map<string, string>();
  const snaps = await Promise.all(uids.map((uid) => devicesOf(db, uid).get()));
  snaps.forEach((snap, i) =>
    snap.docs.forEach((d) => {
      const token = (d.data() as { token?: string }).token;
      if (token) owners.set(token, `users/${uids[i]}/devices/${d.id}`);
    }),
  );
  const tokens = [...owners.keys()];
  if (tokens.length === 0) return { delivered: 0, errors: [] };

  const { delivered, deadTokens, errors } = await sender.send(tokens, {
    key: message.key,
    title: message.title,
    body: message.body,
    url: message.url,
  });
  // A phone that has uninstalled the app or switched notifications off stays
  // dead. Forget it, so the next notice does not try it again.
  await Promise.all(deadTokens.map((t) => db.doc(owners.get(t) as string).delete()));
  return { delivered, errors };
}
