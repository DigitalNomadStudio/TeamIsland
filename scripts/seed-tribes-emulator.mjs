/**
 * Seeds the local emulators with a season that is full, paid and ready to
 * start, so the tribe split can be tried end to end on one machine.
 *
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   node scripts/seed-tribes-emulator.mjs [by-challenge|convener|random|ai-balanced]
 *
 * Seeds afresh every run: the season goes back to inviting, with no tribes.
 * The organiser is "org" and has no spot; six players have paid and one has not.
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

const MODES = ["by-challenge", "convener", "random", "ai-balanced"];
const MODE = process.argv[2] || "by-challenge";
if (!MODES.includes(MODE)) throw new Error(`Mode is one of ${MODES.join(", ")}.`);

const SEASON = "tribes-emulator";
const PASSWORD = "island-test-only";
const ORGANISER = { uid: "org", name: "Olive", email: "org@example.test" };
const PEOPLE = [
  { uid: "ana", name: "Ana", email: "ana@example.test", paid: true },
  { uid: "ben", name: "Ben", email: "ben@example.test", paid: true },
  { uid: "cal", name: "Cal", email: "cal@example.test", paid: true },
  { uid: "dee", name: "Dee", email: "dee@example.test", paid: true },
  { uid: "eli", name: "Eli", email: "eli@example.test", paid: true },
  { uid: "fay", name: "Fay", email: "fay@example.test", paid: true },
  { uid: "gus", name: "Gus", email: "gus@example.test", paid: false },
];

initializeApp({ projectId: "demo-teamisland" });
const db = getFirestore();
const auth = getAuth();

const now = new Date();
const at = now.toISOString();
const council = new Date(now.getTime() + 7 * 86_400_000).toISOString();

for (const p of [ORGANISER, ...PEOPLE]) {
  const exists = await auth.getUser(p.uid).then(() => true, () => false);
  if (!exists) await auth.createUser({ uid: p.uid, email: p.email, password: PASSWORD, displayName: p.name });
}

// Start clean: no tribes, no rooms, nobody placed.
for (const sub of ["tribes", "chats", "chatMembers", "hostBeats"]) {
  for (const d of (await db.collection(`seasons/${SEASON}/${sub}`).get()).docs) await db.recursiveDelete(d.ref);
}

await db.doc(`seasons/${SEASON}`).set({
  id: SEASON,
  organiserId: ORGANISER.uid,
  status: "inviting",
  merged: false,
  createdAt: at,
  updatedAt: at,
  setup: { name: "Emulator island", hostId: "vela", playerCount: 8, tribeSplit: MODE, paymentMode: "pay-as-you-play",
    chatOversight: "nobody", junior: false },
  plan: {
    formatId: "classic",
    unit: "week",
    exileReturnPeriods: [],
    mergeAtPeriod: 4,
    finalePeriod: 8,
    warnings: [],
    totals: { periods: 8, immunityChallenges: 7, quickFires: 7, challenges: 14, councils: 7, eliminations: 5 },
    periods: [
      { index: 1, label: "Week 1", challenges: [], notes: [], playersRemaining: 5,
        council: { at: council, eliminations: 1, perTribe: true } },
    ],
  },
});
await db.doc(`users/${ORGANISER.uid}/memberships/${SEASON}`).set({
  seasonId: SEASON, seasonName: "Emulator island", role: "organiser", joinedAt: at,
});
for (const p of PEOPLE) {
  await db.doc(`seasons/${SEASON}/players/${p.uid}`).set({
    id: p.uid,
    seasonId: SEASON,
    displayName: p.name,
    role: "player",
    status: p.paid ? "paid" : "invited",
    reputation: 0,
    flagsLeft: 2,
    photoConsent: true,
    paid: p.paid,
    isTestAccount: true,
  });
  await db.doc(`users/${p.uid}/memberships/${SEASON}`).set({
    seasonId: SEASON, seasonName: "Emulator island", role: "player", joinedAt: at,
  });
}
console.log(`Seeded ${SEASON}, split ${MODE}. Sign in as org@example.test to start it.`);
