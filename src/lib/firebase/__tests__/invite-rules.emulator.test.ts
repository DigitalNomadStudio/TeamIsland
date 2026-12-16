/**
 * Who can read an invite, checked against the real firestore.rules.
 *
 * The other emulator tests use the admin SDK, which walks straight past the
 * rules. This one goes in the way a phone does, with a player's token. Skipped
 * unless the emulator is running. See notify.emulator.test.ts for how to run it.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { getAdminDb } from "../admin";
import { COLLECTIONS } from "../collections";

const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || "demo-teamisland";
const CODE = "TEST23";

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

async function readAs(uid: string | null, path: string): Promise<{ status: number; text: string }> {
  const response = await fetch(
    `http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`,
    { headers: uid ? { Authorization: `Bearer ${tokenFor(uid)}` } : {} },
  );
  return { status: response.status, text: await response.text() };
}

describe.skipIf(!HOST)("who can read an invite", () => {
  beforeAll(async () => {
    await getAdminDb()!.collection(COLLECTIONS.invites).doc(CODE).set({
      code: CODE, seasonId: "s", seasonName: "Rules Island", organiserId: "org", closed: false,
      seatsTaken: 1, takenNames: ["ash donnelly"], capacity: 20,
    });
  });

  it("opens one invite for somebody signed in who has the code", async () => {
    const { status, text } = await readAs("stranger", `${COLLECTIONS.invites}/${CODE}`);
    expect(status).toBe(200);
    expect(text).toContain("Rules Island");
  });

  it("never hands over the list, not even to an organiser", async () => {
    for (const uid of ["stranger", "org"]) {
      const { status, text } = await readAs(uid, COLLECTIONS.invites);
      expect(status).toBe(403);
      expect(text).not.toContain("ash donnelly");
    }
  });

  it("shows nothing to somebody who has not signed in", async () => {
    expect((await readAs(null, `${COLLECTIONS.invites}/${CODE}`)).status).toBe(403);
    expect((await readAs(null, COLLECTIONS.invites)).status).toBe(403);
  });
});
