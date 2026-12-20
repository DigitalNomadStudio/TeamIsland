/**
 * Seeds the local emulators with a season down to its last three, a jury of four
 * and an Exile champion, so the finale screen can be tried end to end on one
 * machine.
 *
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   node scripts/seed-finale-emulator.mjs          seed it, finale not open yet
 *   node scripts/seed-finale-emulator.mjs words    Ben and Cal say their word to the jury
 *   node scripts/seed-finale-emulator.mjs jury     four jurors vote, leaving Ned to vote on screen
 *   node scripts/seed-finale-emulator.mjs tie      four jurors split 2 to 2 between Ana and Ben, in
 *                                                  whichever round is open; press "Read the votes
 *                                                  now". Twice, and the dice settle it.
 *
 * Sign in as org@example.test to run it, ana@example.test to be a finalist, or
 * ned@example.test to be the last juror. Emulator only: it refuses to run without
 * FIRESTORE_EMULATOR_HOST pointing at the local machine. The accounts are test
 * accounts on the emulator and nowhere else; they sign in with the password below.
 */
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";
if (!process.env.FIRESTORE_EMULATOR_HOST.startsWith("127.0.0.1")) {
  throw new Error("This only seeds the local emulators.");
}

const SEASON = "finale-season";
const PASSWORD = "island-test-only";
const PEOPLE = [
  { uid: "org", name: "Org", status: null },
  { uid: "ana", name: "Ana", status: "in", reputation: 30 },
  { uid: "ben", name: "Ben", status: "in", reputation: 60 },
  { uid: "cal", name: "Cal", status: "in", reputation: 40 },
  { uid: "jo", name: "Jo", status: "jury", leftAtPeriod: 6 },
  { uid: "kim", name: "Kim", status: "jury", leftAtPeriod: 6 },
  { uid: "lee", name: "Lee", status: "jury", leftAtPeriod: 7 },
  { uid: "max", name: "Max", status: "jury", leftAtPeriod: 7 },
  { uid: "ned", name: "Ned", status: "exile", leftAtPeriod: 2 },
  { uid: "oz", name: "Oz", status: "exile", leftAtPeriod: 3 },
];

initializeApp({ projectId: "demo-teamisland" });
const db = getFirestore();
const auth = getAuth();

async function wipe(path) {
  const docs = await db.collection(path).get();
  for (const d of docs.docs) {
    for (const sub of await d.ref.listCollections()) await wipe(sub.path);
    await d.ref.delete();
  }
}

async function seed() {
  const at = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
  for (const p of PEOPLE) {
    // Kept between runs, so a phone that is signed in stays signed in. Updated rather
    // than skipped, because the emulator tests leave accounts with these ids behind.
    const account = { email: `${p.uid}@example.test`, password: PASSWORD, displayName: p.name };
    const exists = await auth.getUser(p.uid).then(() => true, () => false);
    if (exists) await auth.updateUser(p.uid, account);
    else await auth.createUser({ uid: p.uid, ...account });
  }
  for (const sub of ["councils", "finale", "players", "chats"]) await wipe(`seasons/${SEASON}/${sub}`);
  await db.doc(`seasons/${SEASON}`).set({
    id: SEASON,
    organiserId: "org",
    status: "running",
    merged: true,
    exileChampionId: "ned",
    createdAt: at,
    updatedAt: at,
    setup: {
      name: "Emulator island",
      hostId: "vela",
      finalistCount: 3,
      prize: "a weekend away for two",
      sponsor: "the Corner Cafe",
      finaleMode: "remote",
    },
    plan: {
      exileReturnPeriods: [5],
      finalePeriod: 8,
      periods: [
        { index: 7, label: "Week 7", challenges: [], notes: [], playersRemaining: 3 },
        { index: 8, label: "Finale", challenges: [], notes: [], playersRemaining: 3 },
      ],
    },
  });
  for (const p of PEOPLE) {
    if (!p.status) continue;
    await db.doc(`seasons/${SEASON}/players/${p.uid}`).set({
      id: p.uid,
      seasonId: SEASON,
      displayName: p.name,
      role: "player",
      status: p.status,
      reputation: p.reputation ?? 50,
      ...(p.leftAtPeriod ? { leftAtPeriod: p.leftAtPeriod } : {}),
      flagsLeft: 2,
      photoConsent: true,
      paid: true,
      isTestAccount: true,
    });
  }
  console.log(`Seeded ${SEASON}. Open /season/${SEASON}/finale signed in as org@example.test.`);
}

async function words() {
  const ref = db.doc(`seasons/${SEASON}/finale/state`);
  const finale = (await ref.get()).data();
  if (!finale) throw new Error("Open the finale first.");
  const now = new Date().toISOString();
  const said = [
    { playerId: "ben", body: "I won four challenges and never once lied to the jury. Ask them.", at: now },
    { playerId: "cal", body: "I was on the bottom three times and I am still here.", at: now },
  ];
  await ref.set({ words: [...finale.words.filter((w) => w.playerId === "ana"), ...said] }, { merge: true });
  console.log("Ben and Cal have had their say.");
}

/** Four jurors vote, as the server would record them. Ned is left to vote on screen. */
async function jury() {
  const picks = { jo: "ben", kim: "ana", lee: "ben", max: "cal" };
  for (const [voterId, candidateId] of Object.entries(picks)) {
    await db.doc(`seasons/${SEASON}/councils/finale/votes/0-${voterId}`).set({
      councilId: "finale",
      voterId,
      candidateId,
      castAt: new Date().toISOString(),
      round: 0,
    });
  }
  await db.doc(`seasons/${SEASON}/finale/state`).set({ votesIn: 4 }, { merge: true });
  console.log("Four jury votes in. Ned's is the last.");
}

/** Four jurors split 2 to 2 between Ana and Ben in the round that is open. Ned stays out. */
async function tie() {
  const live = (await db.doc(`seasons/${SEASON}/councils/finale`).get()).data();
  if (!live) throw new Error("Open the jury vote first.");
  const round = live.council.revoteRound ?? 0;
  const picks = { jo: "ana", kim: "ana", lee: "ben", max: "ben" };
  for (const [voterId, candidateId] of Object.entries(picks)) {
    await db.doc(`seasons/${SEASON}/councils/finale/votes/${round}-${voterId}`).set({
      councilId: "finale",
      voterId,
      candidateId,
      castAt: new Date().toISOString(),
      round,
    });
  }
  await db.doc(`seasons/${SEASON}/finale/state`).set({ votesIn: 4 }, { merge: true });
  console.log(`Round ${round}: 2 to 2 between Ana and Ben. Press "Read the votes now".`);
}

const step = process.argv[2];
await (step === "words" ? words() : step === "jury" ? jury() : step === "tie" ? tie() : seed());
