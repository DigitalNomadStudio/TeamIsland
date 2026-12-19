/**
 * The two-phone try-out of Faraway Friends against the local database. Skipped unless the
 * emulator is running. See bunker.emulator.test.ts for how to run it.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { getAdminDb } from "../admin";
import { openCameraLink } from "../far-server";
import {
  clearTest, deleteOldTests, makeTestLink, myTest, openTestLink, removeTestByReceipt, takeTestPhoto, testPhoto, testReceiptIsLive,
} from "../far-test-server";

const HOUR = 3_600_000;
const NOW = Date.parse("2026-12-19T09:00:00Z");
const ME = `tester-${Date.now()}`;
const SYDNEY = { lat: -33.8688, lng: 151.2093, accuracy: 10 };
const PARRAMATTA = { lat: -33.815, lng: 151.0011, accuracy: 10 };
const PHOTO = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xda, 0, 3, 1, 7, 0xff, 0xd9]).toString("base64")}`;

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)("trying Faraway Friends on two phones", () => {
  const db = getAdminDb()!;
  const send = (token: string, place: unknown, at = NOW + HOUR) =>
    takeTestPhoto(db, token, { photo: PHOTO, place, agreed: true, helper: "x" }, at);
  let token = "";
  let receipt = "";

  beforeAll(async () => clearTest(db, ME));

  it("makes one link, measured from where they were first", async () => {
    expect((await makeTestLink(db, ME, "Les Hornery", null, NOW)).ok).toBe(false);
    const made = await makeTestLink(db, ME, "Les Hornery", SYDNEY, NOW);
    if (!made.ok) throw new Error(made.message);
    token = made.token;
    expect(await makeTestLink(db, ME, "Les Hornery", PARRAMATTA, NOW + HOUR)).toEqual(made);
    expect(await myTest(db, ME, NOW)).toMatchObject({ token, photo: "none" });
  });

  it("tells the friend a first name and nothing else, and leaves other links alone", async () => {
    expect(await openTestLink(db, token, NOW)).toEqual({
      ok: true,
      link: { senderName: "Les", closesAt: "2026-12-20T09:00:00.000Z", photoGoneBy: "2026-12-20T09:00:00.000Z", junior: false, test: true },
    });
    expect(await openTestLink(db, "A".repeat(43), NOW)).toBeNull();
    expect((await openCameraLink(db, token, NOW)).ok).toBe(false);
  });

  it("brings back the photo, the town and the kilometres, and never keeps the friend's spot", async () => {
    expect(await send(token, null)).toMatchObject({ ok: false });
    const got = await send(token, PARRAMATTA);
    expect(got).toMatchObject({ ok: true, kept: true });
    if (got?.ok) receipt = got.receipt!;
    const mine = await myTest(db, ME, NOW + HOUR);
    expect(mine.photo).toBe("there");
    expect(mine.km).toBeGreaterThan(18);
    expect(mine.km).toBeLessThan(22);
    expect(mine.town).toMatch(/Parramatta.*Australia$/);
    expect(await testPhoto(db, ME, NOW + HOUR)).toMatch(/^data:image/);
    expect(await testPhoto(db, "somebody-else", NOW + HOUR)).toBeNull();
    expect(JSON.stringify((await db.doc(`farTests/${ME}`).get()).data())).not.toMatch(/33\.815|151\.001/);
    // The same phone can go again from somewhere closer, and the longer one stands.
    expect(await send(token, SYDNEY)).toMatchObject({ ok: true, kept: false });
  });

  it("lets the friend delete it, with the town", async () => {
    expect(await testReceiptIsLive(db, receipt)).toBe(true);
    expect(await removeTestByReceipt(db, receipt)).toBe(true);
    expect(await testReceiptIsLive(db, receipt)).toBe(false);
    const mine = await myTest(db, ME, NOW + HOUR);
    expect(mine).toMatchObject({ photo: "gone" });
    expect(mine.town).toBeUndefined();
    expect(await removeTestByReceipt(db, "A".repeat(43))).toBe(false);
  });

  it("is all gone after a day, by the clock or by looking", async () => {
    expect((await send(token, PARRAMATTA, NOW + 24 * HOUR + 1))?.ok).toBe(false);
    expect(await deleteOldTests(db, NOW + 24 * HOUR)).toBe(0);
    expect(await deleteOldTests(db, NOW + 24 * HOUR + 1)).toBeGreaterThan(0);
    expect((await db.doc(`farTests/${ME}`).get()).exists).toBe(false);
    await makeTestLink(db, ME, undefined, SYDNEY, NOW);
    expect(await myTest(db, ME, NOW + 25 * HOUR)).toEqual({ photo: "none" });
    expect((await db.doc(`farTests/${ME}`).get()).exists).toBe(false);
  });
});
