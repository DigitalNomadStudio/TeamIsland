/**
 * Notifications end to end against the local database emulator: the real
 * sender code, with a stand-in for the notification service, which has no
 * emulator of its own.
 *
 * Skipped unless the emulator is running. To run it:
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
 *     GCLOUD_PROJECT=demo-teamisland npx vitest run notify.emulator
 */
import { beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_LIVE_TIMING, openLive, councilsTonight } from "@/modules/voting";
import type { Player, Season } from "@/modules/game-core";
import { getAdminDb } from "../admin";
import { notifySeason, type PushMessage, type PushSender } from "../notify-server";
import { paths } from "../collections";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const SEASON = `n-${Date.now()}`;
const OPENS = Date.parse("2027-03-01T09:00:00.000Z");
const COUNCIL = Date.parse("2027-03-03T09:00:00.000Z");

/** Remembers every send, and says one phone is dead. */
function fakeSender(dead: string[] = []) {
  const sent: { tokens: string[]; message: PushMessage }[] = [];
  const sender: PushSender = {
    async send(tokens, message) {
      sent.push({ tokens, message });
      const deadTokens = tokens.filter((t) => dead.includes(t));
      return { delivered: tokens.length - deadTokens.length, deadTokens, errors: [] };
    },
  };
  return { sender, sent };
}

function player(id: string, status: Player["status"]): Player {
  return { id, seasonId: SEASON, displayName: id, role: "player", status, reputation: 50, flagsLeft: 2, photoConsent: true, paid: true, isTestAccount: true };
}

describe.skipIf(!RUN)("notifications on the server", () => {
  const db = getAdminDb()!;

  beforeAll(async () => {
    const season = {
      id: SEASON,
      status: "running",
      organiserId: "ana",
      merged: false,
      setup: { name: "Test Island", hostId: "hollis" },
      plan: {
        exileReturnPeriods: [],
        periods: [
          { index: 1, label: "Week 1", notes: [], playersRemaining: 3,
            challenges: [{ kind: "immunity", opensAt: new Date(OPENS).toISOString(), deadlineAt: new Date(OPENS + 86_400_000).toISOString(), awardsImmunity: true }] },
        ],
      },
    } as unknown as Season;
    await db.doc(paths.season(SEASON)).set(season);
    for (const p of [player("ana", "in"), player("ben", "in"), player("cat", "exile")]) {
      await db.doc(paths.player(SEASON, p.id)).set(p);
    }
    await db.doc("users/ana/devices/a1").set({ token: "tok-ana-phone" });
    await db.doc("users/ana/devices/a2").set({ token: "tok-ana-old" });
    await db.doc("users/ben/devices/b1").set({ token: "tok-ben" });
    await db.doc("users/cat/devices/c1").set({ token: "tok-cat" });
  });

  it("sends a challenge drop to everybody playing, Exile Island included, once, however many times the clock asks", async () => {
    const { sender, sent } = fakeSender(["tok-ana-old"]);
    const first = await notifySeason(db, sender, SEASON, OPENS + 60_000);
    const again = await notifySeason(db, sender, SEASON, OPENS + 120_000);
    expect(first.notices).toEqual(["drop-p1-c0"]);
    expect(first.phones).toBe(3);
    expect(again.notices).toEqual([]);
    expect(sent).toHaveLength(1);
    expect(sent[0].tokens.sort()).toEqual(["tok-ana-old", "tok-ana-phone", "tok-ben", "tok-cat"]);
    expect(sent[0].message.title).toBe("Test Island");
  });

  it("forgets a phone the service says is dead", async () => {
    expect((await db.doc("users/ana/devices/a2").get()).exists).toBe(false);
    expect((await db.doc("users/ana/devices/a1").get()).exists).toBe(true);
  });

  it("sends once when two clocks fire at the same moment", async () => {
    const [c] = councilsTonight({ seasonId: SEASON, period: 1, at: new Date(COUNCIL).toISOString(), eliminations: 1, perTribe: false,
      players: [{ id: "ana" }, { id: "ben" }] });
    await db.doc(`${paths.councils(SEASON)}/${c.id}`).set(openLive({ council: c, openedAtMs: COUNCIL, seed: 1, timing: DEFAULT_LIVE_TIMING }));
    const { sender, sent } = fakeSender();
    const results = await Promise.all([1, 2, 3].map(() => notifySeason(db, sender, SEASON, COUNCIL + 30_000)));
    expect(results.flatMap((r) => r.notices)).toEqual(["council-p1"]);
    expect(sent).toHaveLength(1);
    expect(sent[0].message.url).toBe(`/season/${SEASON}/council`);
    expect(sent[0].tokens.sort()).toEqual(["tok-ana-phone", "tok-ben"]);
  });

  it("warns everybody following five minutes before the reading, Exile Island included", async () => {
    const { sender, sent } = fakeSender();
    const fiveOut = COUNCIL + DEFAULT_LIVE_TIMING.votingMs - 5 * 60_000;
    const r = await notifySeason(db, sender, SEASON, fiveOut + 1_000);
    expect(r.notices).toEqual(["reading-p1-r0"]);
    expect(sent[0].tokens.sort()).toEqual(["tok-ana-phone", "tok-ben", "tok-cat"]);
  });
});
