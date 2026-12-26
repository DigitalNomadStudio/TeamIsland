/**
 * The tribe split end to end against the local database emulator: the real
 * server code, starting a season, captains picking turn about, and the reveal
 * that the host says and the tribe chats open on. Skipped unless the emulator
 * is running. See notify.emulator.test.ts for how to run it.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  chooseCaptains,
  convene,
  makePick,
  startSeason,
  type Player,
  type Season,
  type Tribe,
  type TribeSplitMode,
} from "@/modules/game-core";
import { roomId } from "@/modules/messaging";
import { getAdminDb } from "../admin";
import { endDigWhenDue, openShellFor, runSplit } from "../split-server";
import { chatPaths, type LineDoc } from "../chat-docs";
import { paths } from "../collections";
import type { PushSender } from "../notify-server";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const COUNCIL = Date.parse("2027-03-03T09:00:00.000Z");
const NOW = COUNCIL - 86_400_000;
const AT = new Date(NOW).toISOString();

const quiet: PushSender = { async send() { return { delivered: 0, deadTokens: [], errors: [] }; } };

async function seed(seasonId: string, mode: TribeSplitMode) {
  const db = getAdminDb()!;
  await db.doc(paths.season(seasonId)).set({
    id: seasonId, organiserId: "org", status: "inviting", merged: false, createdAt: AT, updatedAt: AT,
    setup: { name: "Split Island", hostId: "vela", playerCount: 8, tribeSplit: mode, chatOversight: "nobody", junior: false },
    plan: { exileReturnPeriods: [], periods: [{ index: 1, label: "Week 1", challenges: [], notes: [], playersRemaining: 5,
      council: { at: new Date(COUNCIL).toISOString(), eliminations: 1, losingTribeOnly: true } }] },
  } as unknown as Season);
  const names = ["ana", "ben", "cal", "dee", "eli", "fay"];
  for (const id of [...names, "gus"]) {
    const unpaid = id === "gus";
    const p: Player = { id, seasonId, displayName: id[0].toUpperCase() + id.slice(1), role: "player",
      status: unpaid ? "invited" : "paid", reputation: 0, flagsLeft: 2, photoConsent: true, paid: !unpaid, isTestAccount: true };
    await db.doc(paths.player(seasonId, id)).set(p);
  }
}

describe.skipIf(!RUN)("the tribe split on the server", () => {
  const db = getAdminDb()!;
  const season = async (id: string) => (await db.doc(paths.season(id)).get()).data() as Season;
  const player = async (id: string, pid: string) => (await db.doc(paths.player(id, pid)).get()).data() as Player;
  const tribes = async (id: string) =>
    (await db.collection(paths.tribes(id)).get()).docs.map((d) => d.data() as Tribe).sort((a, b) => a.id.localeCompare(b.id));
  const hostLines = async (id: string) =>
    (await db.collection(chatPaths.lines(id, roomId(id, "host-channel"))).get()).docs.map((d) => d.data() as LineDoc);

  describe("by challenge", () => {
    const S = `sc-${Date.now()}`;
    beforeAll(() => seed(S, "by-challenge"));

    it("starts the season with two empty tribes, waiting on the captains", async () => {
      const r = await runSplit(db, quiet, S, (w) => startSeason(w, AT), NOW);
      expect(r.ok).toBe(true);
      const s = await season(S);
      expect(s.status).toBe("running");
      expect(s.split?.stage).toBe("captains");
      expect((await tribes(S)).map((t) => [t.name, t.memberIds.length])).toEqual([["Ember", 0], ["Tide", 0]]);
    });

    it("refuses to start twice", async () => {
      expect((await runSplit(db, quiet, S, (w) => startSeason(w, AT), NOW)).ok).toBe(false);
    });

    it("lets the captains pick turn about, and refuses a pick out of turn", async () => {
      expect((await runSplit(db, quiet, S, (w) => chooseCaptains(w, ["cal", "eli"], AT), NOW)).ok).toBe(true);
      const out = await runSplit(db, quiet, S, (w) => makePick(w, { by: "eli", playerId: "ana", runsSeason: false }, AT), NOW);
      expect(out).toEqual({ ok: false, message: "It is Cal's pick." });
      for (const [by, pid] of [["cal", "ana"], ["eli", "ben"], ["cal", "dee"]]) {
        const r = await runSplit(db, quiet, S, (w) => makePick(w, { by, playerId: pid, runsSeason: false }, AT), NOW);
        expect(r.ok).toBe(true);
      }
      expect((await player(S, "ana"))).toMatchObject({ status: "in", tribeId: "tribe-1" });
      expect((await season(S)).split?.stage).toBe("picking");
      expect(await hostLines(S)).toHaveLength(0);
    });

    it("reveals with the last pick: the host says it once, and the tribe chats open", async () => {
      const r = await runSplit(db, quiet, S, (w) => makePick(w, { by: "eli", playerId: "fay", runsSeason: false }, AT), NOW);
      expect(r).toEqual({ ok: true, message: "The tribes are set." });
      const s = await season(S);
      expect(s.split?.stage).toBe("revealed");
      expect(s.split?.hostLine).toBeTruthy();
      expect((await tribes(S)).map((t) => t.memberIds)).toEqual([["cal", "ana", "dee"], ["eli", "ben", "fay"]]);
      const lines = await hostLines(S);
      expect(lines.map((l) => l.body)).toEqual([s.split?.hostLine]);
      const fay = await db.collection(chatPaths.members(S)).where("playerId", "==", "fay").get();
      expect(fay.docs.some((d) => d.data().kind === "tribe" && d.data().tribeId === "tribe-2")).toBe(true);
      // Gus never paid, so he is not in a tribe and has no tribe chat.
      expect((await player(S, "gus")).tribeId).toBeUndefined();
    });
  });

  it.skipIf(!RUN)("a random split lands and reveals the moment the season starts", async () => {
    const S = `sr-${Date.now()}`;
    await seed(S, "random");
    const r = await runSplit(db, quiet, S, (w) => startSeason(w, AT), NOW);
    expect(r).toEqual({ ok: true, message: "The tribes are set." });
    expect((await season(S)).split?.stage).toBe("revealed");
    expect((await tribes(S)).map((t) => t.memberIds.length)).toEqual([3, 3]);
    expect(await hostLines(S)).toHaveLength(1);
  });

  it.skipIf(!RUN)("Shell Dig keeps the deal secret, tells each player their own, and reveals on the last shell", { timeout: 60_000 }, async () => {
    const S = `sd-${Date.now()}`;
    await seed(S, "shell-dig");
    expect((await runSplit(db, quiet, S, (w) => startSeason(w, AT), NOW)).ok).toBe(true);
    expect((await season(S)).split).toMatchObject({ stage: "digging", dugIds: [] });
    expect((await tribes(S)).map((t) => t.memberIds)).toEqual([[], []]);
    expect((await hostLines(S)).map((l) => l.body)).toEqual([expect.stringContaining("shell on this beach")]);
    const deal = (await db.doc(paths.shellDeal(S)).get()).data() as Record<string, string>;
    // Everybody at once, the way a group in one room would.
    const found = await Promise.all(["ana", "ben", "cal", "dee", "eli", "fay"].map(async (id) => [id, await openShellFor(db, quiet, id, S, NOW)] as const));
    const after = await tribes(S);
    for (const [id, answer] of found) {
      expect(answer).toMatchObject({ ok: true, colour: after.find((t) => t.id === deal[id])!.colour });
      expect((await player(S, id)).tribeId).toBe(deal[id]);
    }
    expect((await season(S)).split).toMatchObject({ stage: "revealed" });
    expect(await hostLines(S)).toHaveLength(2);
    // Somebody whose phone asks again still hears their own colour.
    expect((await openShellFor(db, quiet, "ana", S, NOW)).colour).toBe(found[0][1].colour);
  });

  it.skipIf(!RUN)("Shell Dig ends by itself after a day", async () => {
    const S = `sx-${Date.now()}`;
    await seed(S, "shell-dig");
    await runSplit(db, quiet, S, (w) => startSeason(w, AT), NOW);
    await endDigWhenDue(db, quiet, S, NOW + 3_600_000);
    expect((await season(S)).split?.stage).toBe("digging");
    await endDigWhenDue(db, quiet, S, NOW + 86_400_000);
    expect((await season(S)).split?.stage).toBe("revealed");
    expect((await tribes(S)).map((t) => t.memberIds.length)).toEqual([3, 3]);
  });

  it.skipIf(!RUN)("the organiser's teams land together", async () => {
    const S = `so-${Date.now()}`;
    await seed(S, "convener");
    await runSplit(db, quiet, S, (w) => startSeason(w, AT), NOW);
    const placements = { ana: "tribe-1", ben: "tribe-2", cal: "tribe-1", dee: "tribe-2", eli: "tribe-1", fay: "tribe-2" };
    const r = await runSplit(db, quiet, S, (w) => convene(w, placements, AT), NOW);
    expect(r.ok).toBe(true);
    expect((await tribes(S)).map((t) => t.memberIds)).toEqual([["ana", "cal", "eli"], ["ben", "dee", "fay"]]);
    expect(await player(S, "ben")).toMatchObject({ tribeId: "tribe-2", status: "in" });
  });
});
