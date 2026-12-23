/**
 * Selfies against the local emulator: who can send one, and whose come back out.
 * Skipped unless it is running, the same as test-season.emulator.
 */
import { describe, expect, it } from "vitest";
import type { Player } from "@/modules/game-core";
import { getAdminDb } from "../admin";
import { paths } from "../collections";
import { facesFor, saveSelfieFor } from "../selfies-server";
import { makeTestSeason } from "../test-season-server";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const NOW = Date.parse("2026-12-23T03:00:00.000Z");
const JPEG = "data:image/jpeg;base64,/9j/4AAQ==";

const season = async (uid: string, photoConsent: boolean) =>
  (await makeTestSeason(getAdminDb()!, uid, { name: "Sam", photoConsent, startDate: "2026-12-28" }, NOW)).seasonId!;

describe.skipIf(!RUN)("selfies", { timeout: 60_000 }, () => {
  it("are kept, shown inside the season, and gone when consent is", async () => {
    const db = getAdminDb()!;
    const id = await season("selfie-yes", true);
    expect((await facesFor(db, "selfie-yes", id))["selfie-yes"]).toBeUndefined();
    expect(await saveSelfieFor(db, "selfie-yes", id, JPEG, NOW)).toEqual({ ok: true });

    const faces = await facesFor(db, "selfie-yes", id);
    expect(faces["selfie-yes"]).toBe(JPEG);
    // Twelve drawn faces for the computer players, and the one real one.
    expect(Object.keys(faces)).toHaveLength(13);
    expect(await facesFor(db, "stranger", id)).toEqual({});

    const row = db.doc(paths.player(id, "selfie-yes"));
    expect(((await row.get()).data() as Player).selfieAt).toBe(new Date(NOW).toISOString());
    await row.update({ photoConsent: false });
    expect((await facesFor(db, "selfie-yes", id))["selfie-yes"]).toBeUndefined();
  });

  it("are refused from somebody who hasn't agreed, or isn't in the season", async () => {
    const db = getAdminDb()!;
    const id = await season("selfie-no", false);
    expect((await saveSelfieFor(db, "selfie-no", id, JPEG, NOW)).ok).toBe(false);
    expect((await saveSelfieFor(db, "stranger", id, JPEG, NOW)).ok).toBe(false);
    expect((await db.collection(paths.selfies(id)).get()).empty).toBe(true);
  });
});
