/**
 * Seeds the local emulators with a season that has just started and has nothing
 * due yet, so "Run the next thing" can be tried end to end on one machine.
 *
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   JITI_ALIAS='{"@":"D:/TeamIsland/src"}' npx jiti scripts/seed-clock-emulator.ts
 *
 * Seeds afresh every run. Sign in as org@example.test to run the season, or as
 * ana@example.test to see it as a player. Emulator only: it refuses to run without
 * FIRESTORE_EMULATOR_HOST pointing at the local machine. The accounts are test
 * accounts on the emulator and nowhere else; they sign in with the password below.
 */
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { createSeason, defaultSetup, nextMondayISO } from "@/modules/game-core";

process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";
if (!process.env.FIRESTORE_EMULATOR_HOST.startsWith("127.0.0.1")) {
  throw new Error("This only seeds the local emulators.");
}

const SEASON = "clock-season";
const PASSWORD = "island-test-only";
const PEOPLE = ["ana", "ben", "cal", "dee", "eli", "fay", "gus", "hal"];

initializeApp({ projectId: "demo-teamisland" });
const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });
const auth = getAuth();

async function wipe(path: string) {
  const docs = await db.collection(path).get();
  for (const d of docs.docs) {
    for (const sub of await d.ref.listCollections()) await wipe(sub.path);
    await d.ref.delete();
  }
}

async function seed() {
  for (const uid of ["org", ...PEOPLE]) {
    const account = { email: `${uid}@example.test`, password: PASSWORD, displayName: uid[0].toUpperCase() + uid.slice(1) };
    const exists = await auth.getUser(uid).then(() => true, () => false);
    if (exists) await auth.updateUser(uid, account);
    else await auth.createUser({ uid, ...account });
  }
  const seasonRef = db.doc(`seasons/${SEASON}`);
  for (const sub of await seasonRef.listCollections()) await wipe(sub.path);

  const season = createSeason(
    defaultSetup({ name: "Clock island", startDate: nextMondayISO(), playerCount: PEOPLE.length, formatId: "mini" }),
    "org",
    { id: SEASON },
  );
  await seasonRef.set({ ...season, status: "running", merged: true });
  for (const uid of PEOPLE) {
    await db.doc(`seasons/${SEASON}/players/${uid}`).set({
      id: uid,
      seasonId: SEASON,
      displayName: uid[0].toUpperCase() + uid.slice(1),
      role: "player",
      status: "in",
      reputation: 50,
      flagsLeft: 2,
      photoConsent: true,
      paid: true,
      isTestAccount: true,
    });
  }
  console.log(`Seeded ${SEASON}: open /season/${SEASON}/roster signed in as org@example.test.`);
}

await seed();
