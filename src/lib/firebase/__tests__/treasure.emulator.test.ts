/**
 * Buried Treasure against the local emulators: a whole tribe on one map, through the real
 * server code. What a phone is told, two people digging at once, and who wins.
 *
 * Skipped unless the emulators are running. To run it:
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
 *     GCLOUD_PROJECT=demo-teamisland npx vitest run treasure.emulator
 */
import { beforeAll, describe, expect, it } from "vitest";
import { createSeason, defaultSetup, type Player, type Season } from "@/modules/game-core";
import { getChallenge, instanceFromPick, rankDigs, type ChallengeInstance, type Dig, type TreasureMap } from "@/modules/challenge-engine";
import { getAdminDb } from "../admin";
import { digRounds, enterFor, instanceDoc, instanceEntries } from "../challenges-server";
import { syncRooms } from "../chats-server";
import { paths } from "../collections";
import { notifySeason } from "../notify-server";
import { digFor, sayFromMap, treasureRevealFor, treasureViewFor } from "../treasure-server";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
const SEASON = `treasure-${Date.now()}`;
const RED = ["una", "vic", "wyn", "xan"];
const BLUE = ["yas", "zed", "quin"];
const OPENS = Date.parse("2027-01-08T09:00:00.000Z");
const HOUR = 3_600_000;
const I = "p2-0";

const player = (id: string): Player => ({
  id, seasonId: SEASON, displayName: id[0].toUpperCase() + id.slice(1), role: "player", status: "in", reputation: 50,
  flagsLeft: 2, photoConsent: true, paid: true, isTestAccount: true, tribeId: RED.includes(id) ? "red" : "blue",
});

describe.skipIf(!RUN)("a tribe on one map", { timeout: 60_000 }, () => {
  const db = () => getAdminDb()!;
  const side = async (name: string) => (await db().doc(`${paths.season(SEASON)}/treasure/${I}_${name}`).get()).data() as { map: TreasureMap; digs: Dig[] };
  const look = (who: string, at = OPENS + 1) => treasureViewFor(db(), who, SEASON, I, at);
  const dig = (who: string, square: number, at = OPENS + 1) => digFor(db(), who, SEASON, I, square, at);

  beforeAll(async () => {
    const season: Season = {
      ...createSeason(defaultSetup({ name: "Treasure", playerCount: 7, startDate: "2027-01-04" }), "boss", { id: SEASON, now: new Date(OPENS) }),
      status: "running",
    };
    const instance = instanceFromPick({
      pick: { periodIndex: 2, slot: 0, kind: "immunity", opensAt: new Date(OPENS).toISOString(), deadlineAt: new Date(OPENS + 24 * HOUR).toISOString(), awardsImmunity: false, perTribe: true, challengeId: "A107", rematch: false },
      seasonId: SEASON, challenge: getChallenge("A107")!, merged: false,
      inPlay: [...RED, ...BLUE].map((id) => ({ id, tribeId: player(id).tribeId })),
    });
    const batch = db().batch();
    batch.set(db().doc(paths.season(SEASON)), season);
    for (const id of [...RED, ...BLUE]) batch.set(db().doc(paths.player(SEASON, id)), player(id));
    batch.set(db().doc(`${paths.tribes(SEASON)}/red`), { id: "red", seasonId: SEASON, name: "Red", memberIds: RED });
    batch.set(db().doc(`${paths.tribes(SEASON)}/blue`), { id: "blue", seasonId: SEASON, name: "Blue", memberIds: BLUE });
    batch.set(instanceDoc(db(), SEASON, I), instance);
    await batch.commit();
    await syncRooms(db(), SEASON, OPENS);
  });

  it("makes one map however many phones open it at once, and tells none of them where a bag is", async () => {
    const views = await Promise.all(RED.map((id) => look(id)));
    const { map } = await side("red");
    for (const v of views) {
      expect(v).toMatchObject({ columns: map.columns, bags: map.bags.length, holes: [], secrets: [], theirs: 0, turn: "dig", ready: 1 });
      expect(JSON.stringify(v)).not.toContain(JSON.stringify(map.bags));
    }
    // What the map is drawn from is nowhere a phone can read.
    expect(JSON.stringify((await instanceDoc(db(), SEASON, I).get()).data())).not.toContain("map");
    expect(await look("stranger")).toBeNull();
  });

  it("counts two people digging at once, and spends one dig when it's the same square", async () => {
    const { map } = await side("red");
    const empty = Array.from({ length: map.columns * map.rows }, (_, n) => n).filter((n) => !map.bags.includes(n));
    const same = await Promise.all([dig("una", empty[0]), dig("vic", empty[0])]);
    expect(same.filter((a) => a.ok)).toHaveLength(1);
    expect(same.find((a) => !a.ok)).toMatchObject({ message: expect.stringContaining("still have your dig") });
    const [first, missed] = same[0].ok ? ["una", "vic"] : ["vic", "una"];
    const both = await Promise.all([dig(missed, empty[1]), dig("wyn", empty[2])]);
    expect(both.every((a) => a.ok)).toBe(true);
    expect((await side("red")).digs).toHaveLength(3);
    expect(await dig(first, empty[3])).toMatchObject({ ok: false });
    expect(await dig("xan", 9_999)).toMatchObject({ ok: false });
    // Blue saw none of it.
    expect(await look("yas")).toMatchObject({ holes: [], theirs: 0 });
  });

  it("shows the nearest bag to whoever dug and nobody else, until they've told somebody", async () => {
    const mine = (await look("wyn"))!;
    expect(mine.secrets).toHaveLength(1);
    expect(mine.toTell).toBe(mine.secrets[0].hole);
    expect((await look("xan"))!.secrets).toEqual([]);
    const said = await sayFromMap(db(), null, "wyn", SEASON, I, mine.toTell!, "2 north, then 1 east", OPENS + 2);
    expect(said.ok).toBe(true);
    const line = (await db().doc(`${paths.season(SEASON)}/chats/${mine.roomId}/messages/${said.id}`).get()).data();
    expect(line).toMatchObject({ body: "2 north, then 1 east", hole: { instanceId: I, square: mine.toTell } });
    expect((await look("wyn"))!.toTell).toBeUndefined();
    expect((await look("wyn"))!.secrets).toHaveLength(1);
  });

  it("takes bags from the map and nowhere else", async () => {
    expect(await enterFor(db(), "xan", SEASON, I, { score: 50 }, OPENS + 2)).toMatchObject({ ok: false });
  });

  it("buzzes everybody still in when more digs land, once", async () => {
    const heard: string[] = [];
    await db().doc("users/una/devices/phone").set({ token: `${SEASON}-una` });
    const sender = { send: async (tokens: string[], m: { key: string }) => { heard.push(`${m.key} ${tokens.length}`); return { delivered: tokens.length, deadTokens: [], errors: [] }; } };
    const instance = (await instanceDoc(db(), SEASON, I).get()).data() as ChallengeInstance;
    const breakfast = Date.parse(instance.digsAt![1]);
    const rounds = await digRounds(db(), SEASON, [...RED, ...BLUE.slice(1)], breakfast);
    expect(rounds.map((r) => [r.round, r.toIds.length])).toEqual([[1, 6], [2, 6]]);
    for (let n = 0; n < 2; n++) await notifySeason(db(), sender, SEASON, breakfast + n);
    // Other tests share this database.
    await db().doc("users/una/devices/phone").delete();
    expect(heard.filter((h) => h.startsWith("digs-"))).toEqual([`digs-${I}-1 1`]);
  });

  it("is over for both tribes the moment one finds the lot", async () => {
    const instance = (await instanceDoc(db(), SEASON, I).get()).data() as ChallengeInstance;
    let at = Date.parse(instance.digsAt![2]) + 1;
    const { map } = await side("blue");
    let over = false;
    // Blue's three share twelve digs between them, taking turns.
    for (let n = 0; !over; n++, at++) {
      const answer = await dig(BLUE[n % 3], map.bags[n], at);
      if (!answer.ok) throw new Error(answer.message);
      over = answer.over;
      expect(over).toBe(n === map.bags.length - 1);
    }
    const closed = (await instanceDoc(db(), SEASON, I).get()).data() as ChallengeInstance;
    expect(Date.parse(closed.deadlineAt)).toBe(at - 1);
    expect(await dig("una", 1, at)).toMatchObject({ ok: false, message: "It's over. No more digging." });
    expect(await look("una", at)).toBeNull();
    const entries = await instanceEntries(db(), SEASON, I);
    expect(rankDigs(closed, entries)[0]).toMatchObject({ tribeId: "blue", bags: map.bags.length, rank: 1 });
    expect(await treasureRevealFor(db(), "yas", SEASON, closed, at)).toMatchObject({ won: "us", sides: [{ name: "Blue", mine: true, found: map.bags.length }, { name: "Red", mine: false }] });
    expect((await treasureRevealFor(db(), "una", SEASON, closed, at))!.won).toBe("them");
  });
});
