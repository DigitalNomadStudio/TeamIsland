/**
 * Late joiners and replacements end to end against the local database
 * emulator: the real server code, with a stand-in for the notification
 * service. Skipped unless the emulator is running. See notify.emulator.test.ts
 * for how to run it.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { evacuate, type Player, type Season } from "@/modules/game-core";
import { roomId } from "@/modules/messaging";
import { getAdminDb } from "../admin";
import { admitPlayer, runsSeason } from "../roster-server";
import { syncRooms } from "../chats-server";
import { chatPaths, type LineDoc } from "../chat-docs";
import { paths } from "../collections";
import type { PushSender } from "../notify-server";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const SEASON = `r-${Date.now()}`;
const COUNCIL = Date.parse("2027-03-03T09:00:00.000Z");
const BEFORE = COUNCIL - 3_600_000;

const quiet: PushSender = { async send() { return { delivered: 0, deadTokens: [], errors: [] }; } };

function player(id: string, over: Partial<Player> = {}): Player {
  return { id, seasonId: SEASON, displayName: id[0].toUpperCase() + id.slice(1), role: "player", status: "in",
    reputation: 50, flagsLeft: 2, photoConsent: true, paid: true, isTestAccount: true, ...over };
}

describe.skipIf(!RUN)("bringing newcomers onto the island", () => {
  const db = getAdminDb()!;
  const read = async (id: string) => (await db.doc(paths.player(SEASON, id)).get()).data() as Player;
  const tribe = async (id: string) => (await db.doc(`${paths.tribes(SEASON)}/${id}`).get()).data()!.memberIds as string[];
  const hostLines = async () =>
    (await db.collection(chatPaths.lines(SEASON, roomId(SEASON, "host-channel"))).get()).docs.map((d) => d.data() as LineDoc);

  beforeAll(async () => {
    await db.doc(paths.season(SEASON)).set({
      id: SEASON, organiserId: "org", status: "running", merged: false,
      setup: { name: "Roster Island", hostId: "vela", playerCount: 8, chatOversight: "nobody", junior: false },
      plan: { exileReturnPeriods: [], periods: [{ index: 1, label: "Week 1", challenges: [], notes: [], playersRemaining: 6,
        council: { at: new Date(COUNCIL).toISOString(), eliminations: 1, losingTribeOnly: true } }] },
    } as unknown as Season);
    const roster = [
      player("ana", { tribeId: "coral" }), player("ben", { tribeId: "coral" }), player("cal", { tribeId: "coral" }),
      player("dee", { tribeId: "basalt" }), player("eli", { tribeId: "basalt" }),
      player("fay", { status: "paid" }), player("gus", { status: "paid" }), player("hal", { status: "invited", paid: false }),
      player("ivy", { role: "offsider", status: "paid" }),
    ];
    for (const p of roster) await db.doc(paths.player(SEASON, p.id)).set(p);
    await db.doc(`${paths.tribes(SEASON)}/coral`).set({ id: "coral", seasonId: SEASON, name: "Coral", colour: "#ff7417", memberIds: ["ana", "ben", "cal"], merged: false });
    await db.doc(`${paths.tribes(SEASON)}/basalt`).set({ id: "basalt", seasonId: SEASON, name: "Basalt", colour: "#5d8a3a", memberIds: ["dee", "eli"], merged: false });
    await syncRooms(db, SEASON, BEFORE);
  });

  it("lets the organiser and an offsider run it, and nobody else", async () => {
    expect(await runsSeason(db, "org", SEASON)).toBe(true);
    expect(await runsSeason(db, "ivy", SEASON)).toBe(true);
    expect(await runsSeason(db, "ana", SEASON)).toBe(false);
  });

  it("puts a late joiner in the smaller tribe, opens their rooms, and has the host welcome them", async () => {
    const r = await admitPlayer(db, quiet, SEASON, "fay", undefined, BEFORE);
    expect(r).toEqual({ ok: true, message: "Fay is on the island, in Basalt." });
    expect(await read("fay")).toMatchObject({ status: "in", tribeId: "basalt" });
    expect(await tribe("basalt")).toEqual(["dee", "eli", "fay"]);
    const rooms = await db.collection(chatPaths.members(SEASON)).where("playerId", "==", "fay").get();
    expect(rooms.docs.some((d) => d.data().kind === "tribe" && d.data().tribeId === "basalt")).toBe(true);
    const welcome = (await hostLines()).find((l) => l.subject === "Fay");
    expect(welcome?.authorId).toBe("host");
  });

  it("refuses somebody who has not paid", async () => {
    const r = await admitPlayer(db, quiet, SEASON, "hal", undefined, BEFORE);
    expect(r.ok).toBe(false);
    expect((await read("hal")).tribeId).toBeUndefined();
  });

  it("puts a replacement in the dropout's tribe and marks the place filled", async () => {
    // As the case queue writes an evacuation: no tribe, the old one kept.
    const out = evacuate(await read("ana"), 1);
    await db.doc(paths.player(SEASON, "ana")).set(JSON.parse(JSON.stringify(out)));
    await db.doc(`${paths.tribes(SEASON)}/coral`).update({ memberIds: ["ben", "cal"] });

    const r = await admitPlayer(db, quiet, SEASON, "gus", "ana", BEFORE);
    expect(r).toEqual({ ok: true, message: "Gus takes Ana's place in Coral." });
    expect(await read("gus")).toMatchObject({ status: "in", tribeId: "coral", replaces: "ana" });
    expect((await read("ana")).replacedBy).toBe("gus");
    expect(await tribe("coral")).toEqual(["ben", "cal", "gus"]);
  });

  it("will not fill the same place twice", async () => {
    await db.doc(paths.player(SEASON, "hal")).update({ paid: true, status: "paid" });
    const r = await admitPlayer(db, quiet, SEASON, "hal", "ana", BEFORE);
    expect(r.ok).toBe(false);
  });

  it("shuts the door at the first council", async () => {
    const r = await admitPlayer(db, quiet, SEASON, "hal", undefined, COUNCIL);
    expect(r.ok).toBe(false);
    expect(r.message).toMatch(/first council/);
    expect((await read("hal")).status).toBe("paid");
  });
});
