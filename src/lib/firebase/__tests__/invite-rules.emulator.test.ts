/**
 * Who can read and write an invite, checked against the real firestore.rules.
 *
 * The other emulator tests use the admin SDK, which walks straight past the
 * rules. This one goes in the way a phone does, with a player's token. Skipped
 * unless the emulator is running. See notify.emulator.test.ts for how to run it.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { getAdminDb } from "../admin";
import { COLLECTIONS, paths } from "../collections";

const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || "demo-teamisland";
const CODE = "TEST23";
const SEASON = "rules-season";

/** The emulator takes an unsigned token, so a test can be anybody. */
function tokenFor(uid: string): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: `https://securetoken.google.com/${PROJECT}`,
    aud: PROJECT,
    sub: uid,
    user_id: uid,
    iat: now,
    exp: now + 3600,
  };
  return `${part({ alg: "none", typ: "JWT" })}.${part(claims)}.`;
}

type Value = { stringValue: string } | { integerValue: string } | { booleanValue: boolean };

function asPhone(uid: string | null, path: string, write?: Record<string, Value>) {
  const mask = write ? `?${Object.keys(write).map((k) => `updateMask.fieldPaths=${k}`).join("&")}` : "";
  return fetch(`http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents/${path}${mask}`, {
    method: write ? "PATCH" : "GET",
    headers: {
      ...(uid ? { Authorization: `Bearer ${tokenFor(uid)}` } : {}),
      ...(write ? { "Content-Type": "application/json" } : {}),
    },
    ...(write ? { body: JSON.stringify({ fields: write }) } : {}),
  });
}
const status = async (uid: string | null, path: string, write?: Record<string, Value>) =>
  (await asPhone(uid, path, write)).status;

describe.skipIf(!HOST)("what a phone can do with invites", () => {
  const invite = `${COLLECTIONS.invites}/${CODE}`;

  beforeAll(async () => {
    const db = getAdminDb()!;
    await db.doc(invite).set({
      code: CODE, seasonId: SEASON, seasonName: "Rules Island", organiserId: "org", role: "player",
      closed: false, seatsTaken: 1, capacity: 20,
    });
    await db.doc(paths.season(SEASON)).set({ id: SEASON, organiserId: "org", inviteCode: CODE });
    await db.doc(paths.player(SEASON, "ana")).set({ id: "ana", role: "player", status: "invited", paid: false, displayName: "Ana", payBy: "2027-01-01" });
    await db.doc(paths.player(SEASON, "ivy")).set({ id: "ivy", role: "offsider", status: "paid", paid: true, displayName: "Ivy" });
    await db.doc(`${paths.handPicked(SEASON)}/ABCDEF`).set({ code: "ABCDEF", name: "Ash Donnelly", status: "waiting" });
    await db.doc(`${paths.standby(SEASON)}/eli`).set({ userId: "eli", displayName: "Eli", status: "waiting" });
  });

  it("opens one invite for somebody signed in who has the code", async () => {
    const response = await asPhone("stranger", invite);
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("Rules Island");
  });

  it("never hands over the list, not even to an organiser", async () => {
    expect(await status("stranger", COLLECTIONS.invites)).toBe(403);
    expect(await status("org", COLLECTIONS.invites)).toBe(403);
  });

  it("shows nothing to somebody who has not signed in", async () => {
    expect(await status(null, invite)).toBe(403);
    expect(await status(null, COLLECTIONS.invites)).toBe(403);
  });

  it("lets nobody touch the count of spots, and the organiser only change what the link grants", async () => {
    expect(await status("stranger", invite, { seatsTaken: { integerValue: "2" } })).toBe(403);
    expect(await status("org", invite, { seatsTaken: { integerValue: "0" } })).toBe(403);
    expect(await status("stranger", invite, { role: { stringValue: "offsider" } })).toBe(403);
    expect(await status("org", invite, { role: { stringValue: "offsider" } })).toBe(200);
  });

  it("will not let anybody write themselves into a season", async () => {
    const me = { id: { stringValue: "stranger" }, status: { stringValue: "paid" }, paid: { booleanValue: true } };
    expect(await status("stranger", paths.player(SEASON, "stranger"), me)).toBe(403);
  });

  it("lets a player fix their name, and not their payment, their time or their tribe", async () => {
    const mine = paths.player(SEASON, "ana");
    expect(await status("ana", mine, { displayName: { stringValue: "Ana B" } })).toBe(200);
    expect(await status("ana", mine, { paid: { booleanValue: true } })).toBe(403);
    expect(await status("ana", mine, { payBy: { stringValue: "2099-01-01" } })).toBe(403);
    expect(await status("ana", mine, { tribeId: { stringValue: "coral" } })).toBe(403);
  });

  it("keeps the hand-picked list for whoever runs the season", async () => {
    expect(await status("org", paths.handPicked(SEASON))).toBe(200);
    expect(await status("ivy", paths.handPicked(SEASON))).toBe(200);
    expect(await status("ana", paths.handPicked(SEASON))).toBe(403);
    expect(await status("stranger", paths.handPicked(SEASON))).toBe(403);
  });

  it("shows somebody on standby their own place and nobody else's", async () => {
    expect(await status("eli", `${paths.standby(SEASON)}/eli`)).toBe(200);
    // Before there is a row to read, the join screen still has to be able to look.
    expect(await status("zed", `${paths.standby(SEASON)}/zed`)).toBe(404);
    expect(await status("ana", `${paths.standby(SEASON)}/eli`)).toBe(403);
    expect(await status("eli", paths.standby(SEASON))).toBe(403);
    expect(await status("org", paths.standby(SEASON))).toBe(200);
  });
});
