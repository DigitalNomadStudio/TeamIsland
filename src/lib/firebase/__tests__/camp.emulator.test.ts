/**
 * Camp through a whole test season: what each phone is told, and above all what it isn't.
 *
 * Skipped unless the emulators are running. See test-season.emulator.test.ts.
 */
import { describe, expect, it } from "vitest";
import { takeSpot, type Player, type Season } from "@/modules/game-core";
import { getChallenge, isFenced, isOpen, isPastDeadline, ladderFor } from "@/modules/challenge-engine";
import { getAdminDb } from "../admin";
import { campFor, sitAtFire } from "../camp-server";
import { seasonInstances } from "../challenges-server";
import { paths } from "../collections";
import { weekResultFor } from "../councils-server";
import { changeDoor } from "../door-server";
import { makeTestSeason, nextInTestSeason, testSeasonStatusFor } from "../test-season-server";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);

describe.skipIf(!RUN)("Camp through a season", { timeout: 300_000 }, () => {
  it("keeps the fence, the duel and the puzzle to the people they belong to", async () => {
    const db = getAdminDb()!;
    let now = Date.parse("2026-12-23T03:00:00.000Z");
    const made = await makeTestSeason(db, "camp-ipad", { name: "Ipad", photoConsent: true, startDate: "2026-12-28" }, now);
    const id = made.seasonId!;
    expect((await campFor(db, "camp-ipad", id, now))?.stage).toBe("lounge");
    expect(await campFor(db, "stranger", id, now)).toBeNull();
    await changeDoor(db, null, id, now, (w) =>
      takeSpot(w, made.code!, { userId: "camp-phone", displayName: "Phone", photoConsent: true }, now),
    );

    const seen = { announced: 0, fenced: 0, fencedClosed: 0, fire: 0, duel: 0, council: 0, over: 0 };
    for (let turn = 0; turn < 160; turn++) {
      now += 60_000;
      const at = (await testSeasonStatusFor(db, null, null, "camp-ipad", id, now))!;
      const season = { ...((await db.doc(paths.season(id)).get()).data() as Season), id };
      const players = (await db.collection(paths.players(id)).get()).docs.map((d) => d.data() as Player);
      const instances = await seasonInstances(db, id);
      const open = instances.filter((i) => isOpen(i, new Date(now).toISOString()));
      const duel = instances.find((i) => i.kind === "return-duel");
      if (duel && open.includes(duel)) seen.duel += 1;

      const last = season.merged ? undefined : instances.filter((i) => isFenced(i)).at(-1);
      const period = last && season.plan.periods.find((p) => p.index === last.periodIndex);
      const decided = last && isPastDeadline(last, new Date(now).toISOString()) && now < Date.parse(period!.council!.at);
      const week = decided ? await weekResultFor(db, season, last.periodIndex, now) : null;

      const camps = await Promise.all(players.map((p) => campFor(db, p.id, id, now)));
      for (const [n, p] of players.entries()) {
        const camp = camps[n]!;
        const words = JSON.stringify({ ...camp, tribes: [] });
        // Round the fire: the player's own tribe, and nobody from anywhere else.
        const tribeOf = (x: Player) => camp.tribes.find((t) => t.in.some((m) => m.id === x.id))?.id;
        if (camp.fire && p.status === "in") {
          expect(camp.fire.people.map((x) => x.id)).toContain(p.id);
          for (const x of camp.fire.people) {
            const them = players.find((y) => y.id === x.id)!;
            expect(them.status).toBe("in");
            expect(tribeOf(them)).toBe(tribeOf(p));
          }
          seen.fire += 1;
        }
        if (camp.stage === "running" && p.status === "in") expect(camp.tribes.some((t) => t.mine)).toBe(true);

        if (duel && ladderFor(duel, p.id) === null && p.status !== "exile") {
          expect(words).not.toMatch(/return.duel/i);
          expect(words).not.toContain(`/challenges/${duel.id}"`);
        }
        for (const i of open.filter((x) => ladderFor(x, p.id) !== null)) {
          const card = camp.cards.find((c) => c.id === i.id)!;
          expect(card.title).toContain(getChallenge(i.challengeId)!.name);
          if (card.yourTurn) seen.announced += 1;
          if (!isFenced(i) || card.yourTurn || p.status !== "in") continue;
          // Counted from inside the tribe, and never out of everybody.
          const tribe = players.filter((x) => i.tribeOf?.[x.id] === i.tribeOf?.[p.id] && i.eligiblePlayerIds.includes(x.id));
          expect(card.body).toContain(`of ${tribe.length} `);
          seen.fenced += 1;
        }
        // Once both quick-fires are in, nobody hears who won the other tribe's.
        if (week && p.status !== "exile") {
          for (const winner of [...week.immuneIds, ...week.clueIds]) {
            const w = players.find((x) => x.id === winner)!;
            if (w.id !== p.id && w.tribeId !== p.tribeId) expect(words).not.toContain(w.displayName);
          }
          seen.fencedClosed += 1;
        }
        if (camp.cards.some((c) => c.id === "puzzle")) expect(week?.clueIds).toContain(p.id);
        if (camp.cards.some((c) => c.id === "council")) seen.council += 1;
      }
      const sat = camps[0]?.fire && camps[0].fire.people.find((x) => x.id !== players[0].id);
      if (sat && camps[0]?.fire && seen.fire < 40) {
        await sitAtFire(db, sat.id, id, camps[0].fire.roomId, now);
        const here = async (at: number) => (await campFor(db, players[0].id, id, at))!.fire!.people.find((x) => x.id === sat.id)!.here;
        expect([await here(now + 1_000), await here(now + 61_000)]).toEqual([true, false]);
      }
      if (season.status === "complete") {
        const camp = (await campFor(db, "camp-ipad", id, now))!;
        expect(camp.cards[0].title).toMatch(/won the season$/);
        seen.over += 1;
        break;
      }
      if (at.next) await nextInTestSeason(db, null, null, "camp-ipad", id, at.step, now);
    }
    for (const [what, times] of Object.entries(seen)) expect(times, what).toBeGreaterThan(0);
  });
});
