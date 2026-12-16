/**
 * The season's door end to end against the local database emulator: the real
 * server code, with a stand-in for the notification service. Skipped unless the
 * emulator is running. See notify.emulator.test.ts for how to run it.
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  createInvite,
  defaultSetup,
  evacuate,
  goOnStandby,
  handPick,
  makeInviteCode,
  markSent,
  openDoor,
  takeSpot,
  type DoorWorld,
  type HandPicked,
  type Invite,
  type Player,
  type Season,
  type Standby,
} from "@/modules/game-core";
import { getAdminDb } from "../admin";
import { paths } from "../collections";
import { changeDoor, seasonForCode, settleDueDoors } from "../door-server";
import type { PushMessage, PushSender } from "../notify-server";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const NOW = Date.parse("2027-02-01T09:00:00.000Z");
const HOUR = 3_600_000;

describe.skipIf(!RUN)("the door on the server", () => {
  const db = getAdminDb()!;
  let season = "";
  let code = "";
  let sent: { tokens: string[]; message: PushMessage }[] = [];
  const sender: PushSender = {
    async send(tokens, message) {
      sent.push({ tokens, message });
      return { delivered: tokens.length, deadTokens: [], errors: [] };
    },
  };

  const who = (name: string) => ({ userId: `${season}-${name.toLowerCase()}`, displayName: name, photoConsent: true });
  const change = (rule?: Parameters<typeof changeDoor>[4], at = NOW) => changeDoor(db, sender, season, at, rule);
  const join = (name: string, at = NOW, link = code) => change((w: DoorWorld) => takeSpot(w, link, who(name), at), at);
  const door = async () => (await db.doc(paths.invite(code)).get()).data() as Invite;
  const rows = async <T>(path: string) => (await db.collection(path).get()).docs.map((d) => d.data() as T);

  beforeEach(async () => {
    sent = [];
    season = `d-${Math.random().toString(36).slice(2, 10)}`;
    code = makeInviteCode();
    const setup = defaultSetup({ name: "Door Island", playerCount: 2, inviteTime: "2h", paymentMode: "one-payment" });
    await db.doc(paths.season(season)).set({ id: season, organiserId: "org", status: "inviting", setup, inviteCode: code } as unknown as Season);
    await db.doc(paths.invite(code)).set({
      ...createInvite(season, setup, "org", { code }),
      joinBy: "2027-03-01T09:00:00.000Z",
      // What a link launched before this change still carries.
      takenNames: ["old name"],
    });
  });

  it("gives the last spot to one person when five press the button together", async () => {
    await change((w) => openDoor(w, undefined, NOW));
    await join("Ana");
    const answers = await Promise.all(["Ben", "Cal", "Dee", "Eli", "Fay"].map((n) => join(n)));
    expect(answers.filter((a) => a.ok)).toHaveLength(1);
    expect(await rows<Player>(paths.players(season))).toHaveLength(2);
    expect((await door()).seatsTaken).toBe(2);
  }, 30_000);

  it("holds a spot, shows the link to the person it is for, and writes the rest of their arrival", async () => {
    await change((w) => handPick(w, ["Ash"], makeInviteCode, NOW));
    const [picked] = await rows<HandPicked>(paths.handPicked(season));
    const link = (await db.doc(paths.invite(picked.code)).get()).data() as Invite;
    expect(link).toMatchObject({ kind: "hand-picked", forName: "Ash", holdStatus: "waiting", groupCode: code });
    expect(await seasonForCode(db, picked.code.toLowerCase())).toBe(season);

    expect(await join("Ash", NOW, picked.code)).toEqual({ ok: true, message: "You're in." });
    expect(((await db.doc(paths.invite(picked.code)).get()).data() as Invite).holdStatus).toBe("in");
    const line = await db.doc(`users/${who("Ash").userId}/memberships/${season}`).get();
    expect(line.data()).toMatchObject({ seasonId: season, seasonName: "Door Island", role: "player" });
    expect(await door()).not.toHaveProperty("takenNames");
  });

  it("buzzes the next in line when a spot comes up, and only them", async () => {
    await change((w) => openDoor(w, undefined, NOW));
    await join("Ana");
    await join("Ben");
    for (const [i, n] of ["Cal", "Dee"].entries()) {
      await db.doc(`users/${who(n).userId}/devices/phone`).set({ token: `phone-${who(n).userId}` });
      await change((w) => goOnStandby(w, who(n), NOW + i));
    }
    expect((await door()).standbyWaiting).toBe(2);
    expect(sent).toEqual([]);

    // As a dropout leaves: the row changes, then the door is put right.
    const ana = (await db.doc(paths.player(season, who("Ana").userId)).get()).data() as Player;
    await db.doc(paths.player(season, ana.id)).set(JSON.parse(JSON.stringify(evacuate(ana, 1))));
    await change(undefined, NOW + HOUR);
    expect(sent.map((s) => s.tokens)).toEqual([[`phone-${who("Cal").userId}`]]);
    expect(sent[0].message).toMatchObject({ title: "A spot has come up", url: `/join/${code}` });
    // Running it again does not buzz again.
    await change(undefined, NOW + HOUR);
    expect(sent).toHaveLength(1);
  });

  it("is woken by the clock when a held spot runs out, and not before", async () => {
    await change((w) => handPick(w, ["Ash"], makeInviteCode, NOW));
    const [picked] = await rows<HandPicked>(paths.handPicked(season));
    await change((w) => markSent(w, picked.code, NOW));
    const mine = (report: { season: string }[]) => report.filter((r) => r.season === season);

    expect(mine(await settleDueDoors(db, sender, NOW + HOUR))).toEqual([]);
    expect(mine(await settleDueDoors(db, sender, NOW + 2 * HOUR))).toEqual([{ season }]);
    expect((await rows<HandPicked>(paths.handPicked(season)))[0].status).toBe("lapsed");
    // Nothing left to wait for, so the clock leaves it alone.
    expect(mine(await settleDueDoors(db, sender, NOW + 3 * HOUR))).toEqual([]);
  });

  it("leaves another season's link alone", async () => {
    const other = `${season}-x`;
    await db.doc(paths.season(other)).set({ id: other, organiserId: "cheat", inviteCode: code });
    expect((await changeDoor(db, sender, other, NOW, (w) => openDoor(w, undefined, NOW))).ok).toBe(false);
    expect((await door()).closed).toBe(true);
  });

  it("keeps each person's place in the line on their own row", async () => {
    await change((w) => openDoor(w, undefined, NOW));
    await join("Ana");
    await join("Ben");
    await change((w) => goOnStandby(w, who("Cal"), NOW));
    const [mine] = await rows<Standby>(paths.standby(season));
    expect(mine).toMatchObject({ displayName: "Cal", status: "waiting", place: 1 });
  });
});
