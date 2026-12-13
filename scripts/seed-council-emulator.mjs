/**
 * Seeds the local emulators with a season whose council closes in a minute,
 * so the live council screen can be tried end to end on one machine.
 *
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   node scripts/seed-council-emulator.mjs            seed it (CLOSES_IN_SECONDS=180 for longer)
 *   node scripts/seed-council-emulator.mjs votes      the other four phones vote
 *
 * Emulator only: it refuses to run without FIRESTORE_EMULATOR_HOST pointing at
 * the local machine. The accounts are test accounts on the emulator and nowhere
 * else; they sign in with the password below.
 */
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";
if (!process.env.FIRESTORE_EMULATOR_HOST.startsWith("127.0.0.1")) {
  throw new Error("This only seeds the local emulators.");
}

const SEASON = "emulator-season";
const PASSWORD = "island-test-only";
const PEOPLE = [
  { uid: "ana", name: "Ana", email: "ana@example.test", reputation: 70 },
  { uid: "ben", name: "Ben", email: "ben@example.test", reputation: 40 },
  { uid: "cal", name: "Cal", email: "cal@example.test", reputation: 60 },
  { uid: "dee", name: "Dee", email: "dee@example.test", reputation: 55 },
  { uid: "eli", name: "Eli", email: "eli@example.test", reputation: 50 },
];
/** Voting runs 15 minutes from the council time, so set it 14 minutes ago. */
const CLOSES_IN_MS = Number(process.env.CLOSES_IN_SECONDS || 60) * 1000;
const VOTING_MS = 15 * 60_000;

initializeApp({ projectId: "demo-teamisland" });
const db = getFirestore();
const auth = getAuth();

async function seed() {
  const at = new Date(Date.now() - VOTING_MS + CLOSES_IN_MS).toISOString();
  // Kept between runs, so a phone that is signed in stays signed in.
  for (const p of PEOPLE) {
    const exists = await auth.getUser(p.uid).then(() => true, () => false);
    if (!exists) await auth.createUser({ uid: p.uid, email: p.email, password: PASSWORD, displayName: p.name });
  }
  const old = await db.collection(`seasons/${SEASON}/councils`).get();
  for (const c of old.docs) {
    for (const v of (await c.ref.collection("votes").get()).docs) await v.ref.delete();
    await c.ref.delete();
  }
  await db.doc(`seasons/${SEASON}`).set({
    id: SEASON,
    organiserId: "ana",
    status: "running",
    merged: true,
    createdAt: at,
    updatedAt: at,
    setup: { name: "Emulator island", hostId: "vela" },
    plan: {
      exileReturnPeriods: [5],
      periods: [
        {
          index: 3,
          label: "Week 3",
          challenges: [],
          notes: [],
          playersRemaining: 4,
          council: { at, eliminations: 1, perTribe: false },
        },
      ],
    },
  });
  for (const p of PEOPLE) {
    await db.doc(`seasons/${SEASON}/players/${p.uid}`).set({
      id: p.uid,
      seasonId: SEASON,
      displayName: p.name,
      role: p.uid === "ana" ? "organiser" : "player",
      status: "in",
      reputation: p.reputation,
      flagsLeft: 2,
      photoConsent: true,
      paid: true,
      isTestAccount: true,
    });
  }
  console.log(`Seeded ${SEASON}. Council closes about a minute after it opens.`);
}

/** The other phones vote, as the server would record them. Ana is left to vote on screen. */
async function votes() {
  const picks = { ben: "cal", cal: "ben", dee: "ben", eli: "cal" };
  for (const [voterId, candidateId] of Object.entries(picks)) {
    await db.doc(`seasons/${SEASON}/councils/p3/votes/0-${voterId}`).set({
      councilId: "p3",
      voterId,
      candidateId,
      castAt: new Date().toISOString(),
      round: 0,
    });
  }
  console.log("Four votes in.");
}

await (process.argv[2] === "votes" ? votes() : seed());
