/**
 * Seeds the local emulators with a running season for trying the chats and
 * the chat-safety case queue end to end on one machine.
 *
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   node scripts/seed-chat-emulator.mjs
 *
 * Two tribes: Coral (Ana, Ben, Cal) and Basalt (Dee, Eli). Org runs the season
 * and plays in none of it. Sam is on the TeamIsland team, so sees the cases
 * from this season, where nobody who runs it reads the chats.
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

const SEASON = "emulator-chats";
const PASSWORD = "island-test-only";
const PLAYERS = [
  { uid: "ana", name: "Ana", tribe: "coral" },
  { uid: "ben", name: "Ben", tribe: "coral" },
  { uid: "cal", name: "Cal", tribe: "coral" },
  { uid: "dee", name: "Dee", tribe: "basalt" },
  { uid: "eli", name: "Eli", tribe: "basalt" },
];
const OTHERS = [
  { uid: "org", name: "Olive" },
  { uid: "sam", name: "Sam" },
];

initializeApp({ projectId: "demo-teamisland" });
const db = getFirestore();
const auth = getAuth();

async function wipe(path) {
  const refs = await db.collection(path).listDocuments();
  for (const ref of refs) {
    for (const sub of await ref.listCollections()) await wipe(sub.path);
    await ref.delete();
  }
}

const now = new Date().toISOString();
// Kept between runs, so a phone that is signed in stays signed in.
for (const p of [...PLAYERS, ...OTHERS]) {
  const exists = await auth.getUser(p.uid).then(() => true, () => false);
  if (!exists) {
    await auth.createUser({ uid: p.uid, email: `${p.uid}@example.test`, password: PASSWORD, displayName: p.name });
  }
  await db.doc(`users/${p.uid}`).set({ id: p.uid, displayName: p.name, email: `${p.uid}@example.test`, photoURL: null, createdAt: now, updatedAt: now });
}

for (const sub of ["players", "tribes", "chats", "chatMembers", "cases", "chatSync", "chatAlerts"]) {
  await wipe(`seasons/${SEASON}/${sub}`);
}

await db.doc(`seasons/${SEASON}`).set({
  id: SEASON,
  organiserId: "org",
  status: "running",
  merged: false,
  createdAt: now,
  updatedAt: now,
  setup: { name: "Emulator island", hostId: "vela", playerCount: 5, chatOversight: "nobody", junior: false },
  plan: { exileReturnPeriods: [5], periods: [] },
});
await db.doc(`users/org/memberships/${SEASON}`).set({ seasonId: SEASON, seasonName: "Emulator island", role: "organiser", joinedAt: now });

const tribes = { coral: "Coral", basalt: "Basalt" };
for (const [id, name] of Object.entries(tribes)) {
  await db.doc(`seasons/${SEASON}/tribes/${id}`).set({
    id,
    seasonId: SEASON,
    name,
    colour: id === "coral" ? "#ff7417" : "#5d8a3a",
    memberIds: PLAYERS.filter((p) => p.tribe === id).map((p) => p.uid),
    merged: false,
  });
}
for (const p of PLAYERS) {
  await db.doc(`seasons/${SEASON}/players/${p.uid}`).set({
    id: p.uid,
    seasonId: SEASON,
    displayName: p.name,
    role: "player",
    status: "in",
    tribeId: p.tribe,
    reputation: 50,
    flagsLeft: 2,
    photoConsent: true,
    paid: true,
    isTestAccount: true,
  });
  await db.doc(`users/${p.uid}/memberships/${SEASON}`).set({ seasonId: SEASON, seasonName: "Emulator island", role: "player", joinedAt: now });
}
await db.doc("staff/sam").set({ name: "Sam", addedAt: now });

console.log(`Seeded ${SEASON}. Open /season/${SEASON}/chats and sign in as ana@example.test.`);
