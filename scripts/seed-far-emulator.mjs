/**
 * Seeds the local emulators with a season that has Faraway Friends open right now, so a link
 * can be sent, opened in another tab and banked, all on one machine.
 *
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   node scripts/seed-far-emulator.mjs          opens it, with six pretend photos already in
 *   node scripts/seed-far-emulator.mjs close    the day is up, so the reveal is ready
 *
 * Emulator only. The accounts are test accounts on the emulator and nowhere else; they
 * sign in with the password below.
 */
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import sharp from "sharp";

process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";
if (!process.env.FIRESTORE_EMULATOR_HOST.startsWith("127.0.0.1")) {
  throw new Error("This only seeds the local emulators.");
}

const SEASON = "far-emulator";
const INSTANCE = "p2-0";
const PASSWORD = "island-test-only";
const HOUR = 3_600_000;
const iso = (ms) => new Date(ms).toISOString();
const now = Date.now();

initializeApp({ projectId: "demo-teamisland" });
const db = getFirestore();
const auth = getAuth();
const season = db.doc(`seasons/${SEASON}`);
const instance = season.collection("challenges").doc(INSTANCE);

if (process.argv[2] === "close") {
  await instance.update({ opensAt: iso(now - 25 * HOUR), deadlineAt: iso(now - HOUR) });
  for (const d of (await db.collection("cameraLinks").where("seasonId", "==", SEASON).get()).docs) {
    await d.ref.update({ expiresAt: iso(now - HOUR) });
  }
  console.log("The day is up. Open the challenge again to see the reveal.");
  process.exit(0);
}

// Five against four. Ana has no photo yet: that one is for trying it. Gus never sent one.
const PEOPLE = [
  { uid: "ana", name: "Ana Lim", tribe: "t1" },
  { uid: "ben", name: "Ben Okoro", tribe: "t1", km: 870, landmark: "Melbourne" },
  { uid: "cal", name: "Cal Reid", tribe: "t1", km: 3.4, landmark: "Across town" },
  { uid: "dee", name: "Dee Walsh", tribe: "t1", km: 6288, landmark: "Singapore" },
  { uid: "eli", name: "Eli Novak", tribe: "t1", km: 2144, landmark: "Auckland" },
  { uid: "fay", name: "Fay Ito", tribe: "t2", km: 7792, landmark: "Tokyo" },
  { uid: "gus", name: "Gus Bell", tribe: "t2" },
  { uid: "hana", name: "Hana Roy", tribe: "t2", km: 12.8, landmark: "The next suburb" },
  { uid: "ira", name: "Ira Costa", tribe: "t2", km: 9614, landmark: "Honolulu" },
];
const ORGANISER = { uid: "org", name: "Olive Hart" };

for (const p of [ORGANISER, ...PEOPLE]) {
  const exists = await auth.getUser(p.uid).then(() => true, () => false);
  // The emulator tests leave accounts behind with these names and no password, so set it either way.
  const account = { email: `${p.uid}@example.test`, password: PASSWORD, displayName: p.name };
  await (exists ? auth.updateUser(p.uid, account) : auth.createUser({ uid: p.uid, ...account }));
}

for (const name of ["cameraLinks", "photoReceipts"]) {
  for (const d of (await db.collection(name).where("seasonId", "==", SEASON).get()).docs) await d.ref.delete();
}
for (const d of (await db.collection("cameraHelpers").get()).docs) await d.ref.delete();
await db.recursiveDelete(season);

const opensAt = iso(now - HOUR);
const deadlineAt = iso(now + 23 * HOUR);
const at = iso(now);
await season.set({
  id: SEASON, organiserId: ORGANISER.uid, status: "running", merged: false, createdAt: at, updatedAt: at,
  setup: { name: "Far island", hostId: "vela", playerCount: 9, tribeSplit: "convener", paymentMode: "pay-as-you-play",
    chatOversight: "nobody", junior: false, packIds: ["around-town"] },
  plan: {
    formatId: "classic", unit: "week", exileReturnPeriods: [], mergeAtPeriod: 4, finalePeriod: 4, warnings: [],
    totals: { periods: 4, immunityChallenges: 1, quickFires: 0, challenges: 1, councils: 1, eliminations: 1 },
    periods: [
      { index: 2, label: "Week 2", notes: [], playersRemaining: 8,
        challenges: [{ kind: "immunity", perTribe: true, opensAt, deadlineAt, awardsImmunity: true }],
        council: { at: iso(now + 5 * 24 * HOUR), eliminations: 1, losingTribeOnly: true } },
    ],
  },
});
for (const [id, name, colour] of [["t1", "Ember", "#e8622c"], ["t2", "Tide", "#3f8fb0"]]) {
  await season.collection("tribes").doc(id).set({ id, name, seasonId: SEASON, colour, merged: false,
    memberIds: PEOPLE.filter((p) => p.tribe === id).map((p) => p.uid) });
}
await db.doc(`users/${ORGANISER.uid}/memberships/${SEASON}`).set({ seasonId: SEASON, seasonName: "Far island", role: "organiser", joinedAt: at });
await instance.set({
  id: INSTANCE, seasonId: SEASON, periodIndex: 2, challengeId: "A104", kind: "immunity", awardsImmunity: true,
  opensAt, deadlineAt, scope: "per-tribe", tribeIds: ["t1", "t2"], status: "open",
  tribeOf: Object.fromEntries(PEOPLE.map((p) => [p.uid, p.tribe])),
  eligiblePlayerIds: PEOPLE.map((p) => p.uid), exilePlayerIds: [],
  twistId: "A104-t4", twist: "Three fingers up beside your face", seed: `${SEASON}/2/0`,
});

const picture = async (p) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="640"><rect width="480" height="640" fill="#274a63"/>
    <rect y="430" width="480" height="210" fill="#5a4630"/><rect x="290" y="150" width="60" height="290" fill="#c98b4e"/>
    <circle cx="160" cy="330" r="62" fill="#e6c19a"/><rect x="90" y="395" width="140" height="180" rx="40" fill="#e8622c"/>
    <text x="20" y="620" font-size="28" fill="#fff" font-family="sans-serif">Pretend photo, ${p.landmark}</text></svg>`;
  return `data:image/jpeg;base64,${(await sharp(Buffer.from(svg)).jpeg({ quality: 70 }).toBuffer()).toString("base64")}`;
};

for (const p of PEOPLE) {
  await season.collection("players").doc(p.uid).set({
    id: p.uid, seasonId: SEASON, displayName: p.name, role: p.uid === "ben" ? "offsider" : "player", status: "in", tribeId: p.tribe,
    reputation: 50, flagsLeft: 2, photoConsent: true, paid: true, isTestAccount: true,
  });
  await db.doc(`users/${p.uid}/memberships/${SEASON}`).set({ seasonId: SEASON, seasonName: "Far island", role: "player", joinedAt: at });
  if (p.km === undefined) continue;
  const id = `${INSTANCE}_${p.uid}`;
  await season.collection("entries").doc(id).set({
    id, seasonId: SEASON, instanceId: INSTANCE, playerId: p.uid, tribeId: p.tribe, source: "in-app-camera", submittedAt: at,
    status: "scored", score: p.km, partial: false, stamp: { date: at.slice(0, 10), time: at.slice(11, 16), twist: "Three fingers up beside your face" },
    autoChecks: [],
  });
  await season.collection("entryProofs").doc(id).set({ entryId: id, photoId: `pretend-${p.uid}`, image: await picture(p) });
}
console.log(`Seeded ${SEASON}. Sign in as ana@example.test, then open /season/${SEASON}/challenges/${INSTANCE}`);
