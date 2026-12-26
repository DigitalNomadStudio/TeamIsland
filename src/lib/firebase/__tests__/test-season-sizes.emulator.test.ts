/**
 * Test seasons of every size setup allows, played to a winner on Next alone.
 * Skipped unless the emulators are running, the same as test-season.emulator.
 */
import { describe, expect, it } from "vitest";
import { takeSpot, type Player, type Season, type SeasonSetup, type Tribe } from "@/modules/game-core";
import { isComputer } from "@/modules/test-season";
import { getAdminDb } from "../admin";
import { paths } from "../collections";
import { changeDoor } from "../door-server";
import { makeTestSeason, nextInTestSeason, testSeasonStatusFor } from "../test-season-server";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
const START = Date.parse("2026-12-26T03:00:00.000Z");

/** How many play, how many the computer plays, how many people turn up, and what else setup picked. */
const CASES: [number, number, number, Partial<SeasonSetup>][] = [
  [8, 7, 0, { exileReturns: 0, finalistCount: 2 }],
  [8, 6, 1, { exileReturns: 2, finalistCount: 3 }],
  [11, 6, 2, { exileReturns: 1, finalistCount: 2 }],
  [14, 12, 0, {}],
  [20, 19, 0, { exileReturns: 0, finalistCount: 3 }],
  [20, 14, 5, { exileReturns: 2, finalistCount: 2 }],
];

describe.skipIf(!RUN)("a test season of any size", { timeout: 200_000 }, () => {
  it.concurrent.each(CASES)("%i players, %i by the computer, %i more turn up", async (playerCount, computers, turnUp, over) => {
    const db = getAdminDb()!;
    const me = `size-${playerCount}-${computers}-${Math.random().toString(36).slice(2, 7)}`;
    let now = START;
    const made = await makeTestSeason(
      db, me,
      { name: "Mia", photoConsent: true, startDate: "2026-12-28", computers, setup: { name: "Sizes", playerCount, ...over } },
      now,
    );
    expect(made.message).toBeUndefined();
    const id = made.seasonId!;
    const players = async () => (await db.collection(paths.players(id)).get()).docs.map((d) => d.data() as Player);
    const season = async () => (await db.doc(paths.season(id)).get()).data() as Season;
    expect((await players()).filter((p) => isComputer(p.id))).toHaveLength(computers);
    expect((await season()).setup).toMatchObject({ name: "Sizes", playerCount, tribeSplit: "shell-dig", ...over });
    for (let n = 0; n < turnUp; n++) {
      const joined = await changeDoor(db, null, id, now, (w) =>
        takeSpot(w, made.code!, { userId: `${me}-${n}`, displayName: `Friend ${n}`, photoConsent: true }, now),
      );
      expect(joined.ok).toBe(true);
    }

    for (let turn = 0; turn < 90 && (await season()).status !== "complete"; turn++) {
      now += 60_000;
      const at = (await testSeasonStatusFor(db, null, null, me, id, now))!;
      if (!at.next) continue;
      const pressed = await nextInTestSeason(db, null, null, me, id, at.step, now);
      expect(pressed, `${at.now} -> ${at.next}`).toEqual({ ok: true });
      if (turn === 0) expect((await season()).split?.stage).toBe("digging");
      if (turn === 1) {
        // Every spot is full, and the people are shared out.
        expect(await players()).toHaveLength(playerCount);
        const tribes = (await db.collection(paths.tribes(id)).get()).docs.map((d) => d.data() as Tribe);
        const people = tribes.map((t) => t.memberIds.filter((p) => !isComputer(p)).length);
        expect(Math.abs(people[0] - people[1])).toBeLessThanOrEqual(1);
        expect(people[0] + people[1]).toBe(turnUp + 1);
      }
    }
    expect((await season()).status).toBe("complete");
    expect((await players()).filter((p) => p.status === "winner")).toHaveLength(1);
  });
});
