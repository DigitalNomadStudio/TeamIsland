/**
 * "Run the next thing" end to end against the local emulators: a real season,
 * walked forward one press at a time, with the real server code.
 *
 * Skipped unless the emulators are running. To run it:
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
 *     GCLOUD_PROJECT=demo-teamisland npx vitest run clock.emulator
 */
import { beforeAll, describe, expect, it } from "vitest";
import { createSeason, defaultSetup, type Player, type Season } from "@/modules/game-core";
import type { ChallengeInstance } from "@/modules/challenge-engine";
import type { LiveCouncil } from "@/modules/voting";
import { getAdminDb } from "../admin";
import { runNextThingFor, whatIsNextFor } from "../clock-server";
import { paths } from "../collections";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
const SEASON = `clock-${Date.now()}`;
const PEOPLE = ["ana", "ben", "cal", "dee", "eli", "fay", "gus", "hal"];
/** A fortnight before the season starts. */
const NOW = Date.parse("2027-01-18T00:00:00.000Z");

function player(id: string): Player {
  return {
    id,
    seasonId: SEASON,
    displayName: id[0].toUpperCase() + id.slice(1),
    role: "player",
    status: "in",
    reputation: 50,
    flagsLeft: 2,
    photoConsent: true,
    paid: true,
    isTestAccount: true,
  };
}

const seasonOf = async () => (await getAdminDb()!.doc(paths.season(SEASON)).get()).data() as Season;
const instances = async () =>
  (await getAdminDb()!.collection(paths.challenges(SEASON)).get()).docs.map((d) => d.data() as ChallengeInstance);
const councils = async () =>
  (await getAdminDb()!.collection(paths.councils(SEASON)).get()).docs.map((d) => d.data() as LiveCouncil);

describe.skipIf(!RUN)("running the next thing against the emulators", { timeout: 120_000 }, () => {
  beforeAll(async () => {
    const db = getAdminDb()!;
    const made = createSeason(
      defaultSetup({ name: "Clock island", startDate: "2027-02-01", playerCount: PEOPLE.length, formatId: "mini" }),
      "org",
      { id: SEASON },
    );
    await db.doc(paths.season(SEASON)).set({ ...made, status: "running", merged: true });
    await Promise.all(PEOPLE.map((id) => db.doc(paths.player(SEASON, id)).set(player(id))));
  });

  it("says what is next, for whoever runs the season", async () => {
    const what = await whatIsNextFor(getAdminDb()!, SEASON, NOW);
    expect(what.canRun).toBe(true);
    expect(what.next[0].words).toMatch(/opens$/);
    expect(what.after.length).toBeGreaterThan(0);
  });

  it("refuses anybody who does not run the season, and a press somebody already made", async () => {
    const db = getAdminDb()!;
    expect((await runNextThingFor(db, null, null, "ana", SEASON, NOW)).ok).toBe(false);
    expect((await runNextThingFor(db, null, null, "org", SEASON, NOW, "2000-01-01T00:00:00.000Z")).ok).toBe(false);
    expect(await instances()).toHaveLength(0);
  });

  it("opens the first challenge now, and moves everything after it up to match", async () => {
    const db = getAdminDb()!;
    const before = await seasonOf();
    const what = await whatIsNextFor(db, SEASON, NOW);
    const by = Date.parse(what.next[0].at) - NOW;

    const ran = await runNextThingFor(db, null, null, "org", SEASON, NOW, what.next[0].at);
    expect(ran.ok).toBe(true);

    const opened = await instances();
    expect(opened.length).toBeGreaterThan(0);
    expect(Date.parse(opened[0].opensAt)).toBe(NOW);

    const after = await seasonOf();
    const council = (s: Season) => s.plan.periods.find((p) => p.council)!.council!.at;
    expect(Date.parse(council(before)) - Date.parse(council(after))).toBe(by);
  });

  it("walks the season on, press by press, to the first council, and then closes its vote", async () => {
    const db = getAdminDb()!;
    let now = NOW + 60_000;
    const firstOpened = (await instances())[0].opensAt;
    for (let i = 0; i < 12 && (await councils()).length === 0; i++) {
      const what = await whatIsNextFor(db, SEASON, now);
      expect(what.canRun).toBe(true);
      expect((await runNextThingFor(db, null, null, "org", SEASON, now, what.next[0].at)).ok).toBe(true);
      now += 60_000;
    }
    const [live] = await councils();
    expect(live?.council.status).toBe("open");
    // Nothing that has happened is rewritten.
    expect((await instances())[0].opensAt).toBe(firstOpened);
    // Every challenge before the council has closed.
    const due = (await instances()).filter((i) => i.periodIndex <= live.council.period);
    for (const i of due) expect(Date.parse(i.deadlineAt)).toBeLessThan(now);

    const what = await whatIsNextFor(db, SEASON, now);
    expect(what.next[0].words).toBe("Council voting closes and the votes are read");
    expect((await runNextThingFor(db, null, null, "org", SEASON, now, what.next[0].at)).ok).toBe(true);
    const [closing] = await councils();
    expect(Date.parse(closing.closesAt)).toBe(now);
    expect(closing.reveal).toBeDefined();
  });

  it("stands aside once the finale is on", async () => {
    const db = getAdminDb()!;
    await db.doc(paths.season(SEASON)).set({ status: "final" }, { merge: true });
    const what = await whatIsNextFor(db, SEASON, NOW);
    expect(what.canRun).toBe(false);
    expect(what.reason).toMatch(/finale/);
    expect((await runNextThingFor(db, null, null, "org", SEASON, NOW)).ok).toBe(false);
  });
});
