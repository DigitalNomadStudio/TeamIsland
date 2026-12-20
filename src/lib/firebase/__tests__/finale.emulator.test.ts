/**
 * The finale end to end against the local emulators: the real server code, the
 * real database rules, the organiser, three finalists and a jury.
 *
 * Skipped unless the emulators are running. To run it:
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
 *     GCLOUD_PROJECT=demo-teamisland npx vitest run finale.emulator
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { initializeApp as initClient, deleteApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithCustomToken } from "firebase/auth";
import { connectFirestoreEmulator, doc, getDoc, getFirestore as getClientDb, setDoc } from "firebase/firestore";
import type { Player, Season } from "@/modules/game-core";
import { FINALE_COUNCIL_ID, FINALE_TIMING, type Finale } from "@/modules/finale-sponsors";
import type { LiveCouncil } from "@/modules/voting";
import { roomId } from "@/modules/messaging";
import { getAdminAuth, getAdminDb } from "../admin";
import { tickSeason } from "../councils-server";
import {
  announceFinale,
  castJuryVoteFor,
  myJuryVoteFor,
  openFinaleFor,
  openJuryVoteFor,
  readVotesNowFor,
  sayToJuryFor,
} from "../finale-server";
import { paths } from "../collections";
import { chatPaths } from "../chat-docs";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
const PROJECT = process.env.GCLOUD_PROJECT ?? "demo-teamisland";
const SEASON = `finale-${Date.now()}`;
const AT = Date.parse("2027-04-01T09:00:00.000Z");
const EVERY = FINALE_TIMING.revealEveryMs;

const FINALISTS = ["ana", "ben", "cal"];
const JURY = ["jo", "kim", "lee", "max"];
const CHAMPION = "ned";

function player(id: string, partial: Partial<Player> = {}): Player {
  return {
    id,
    seasonId: SEASON,
    displayName: id[0].toUpperCase() + id.slice(1),
    role: "player",
    status: "in",
    reputation: 50,
    flagsLeft: 2,
    photoConsent: true,
    paid: true,
    isTestAccount: true,
    ...partial,
  };
}

/** Just enough of a season for a finale: the last council done, a finale period after it. */
function season(): Season {
  const last = new Date(AT - 24 * 60 * 60_000).toISOString();
  return {
    id: SEASON,
    organiserId: "org",
    status: "running",
    merged: true,
    exileChampionId: CHAMPION,
    createdAt: last,
    updatedAt: last,
    setup: { name: "Finale island", hostId: "vela", finalistCount: 3, prize: "a weekend away", sponsor: "" },
    plan: {
      exileReturnPeriods: [5],
      finalePeriod: 8,
      periods: [
        // A council the calendar still has due: the finale being on must stop it opening.
        {
          index: 7,
          label: "Week 7",
          challenges: [],
          notes: [],
          playersRemaining: 3,
          council: { at: last, eliminations: 1, losingTribeOnly: false },
        },
        { index: 8, label: "Finale", challenges: [], notes: [], playersRemaining: 3 },
      ],
    },
  } as unknown as Season;
}

const clients: FirebaseApp[] = [];

async function phone(uid: string) {
  const app = initClient({ projectId: PROJECT, apiKey: "demo-key" }, `phone-${uid}-${clients.length}`);
  clients.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });
  const db = getClientDb(app);
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST as string).split(":");
  connectFirestoreEmulator(db, host, Number(port));
  await signInWithCustomToken(auth, await getAdminAuth()!.createCustomToken(uid));
  return db;
}

const finaleOf = async () => (await getAdminDb()!.doc(paths.finale(SEASON)).get()).data() as Finale;
const juryOf = async () =>
  (await getAdminDb()!.doc(`${paths.councils(SEASON)}/${FINALE_COUNCIL_ID}`).get()).data() as LiveCouncil;
const statusOf = async (id: string) =>
  ((await getAdminDb()!.doc(paths.player(SEASON, id)).get()).data() as Player).status;

describe.skipIf(!RUN)("the finale against the emulators", { timeout: 60_000 }, () => {
  beforeAll(async () => {
    const db = getAdminDb()!;
    await db.doc(paths.season(SEASON)).set(season());
    const everybody = [
      ...FINALISTS.map((id, i) => player(id, { reputation: [30, 60, 40][i] })),
      ...JURY.map((id) => player(id, { status: "jury", leftAtPeriod: 7 })),
      player(CHAMPION, { status: "exile", leftAtPeriod: 2 }),
      player("oz", { status: "exile", leftAtPeriod: 3 }),
    ];
    await Promise.all(everybody.map((p) => db.doc(paths.player(SEASON, p.id)).set(p)));
  });

  afterAll(async () => {
    await Promise.all(clients.map((a) => deleteApp(a)));
  });

  it("opens for the organiser only, and only once however many times it is pressed", async () => {
    const db = getAdminDb()!;
    expect((await sayToJuryFor(db, "ana", SEASON, "Too early", AT)).ok).toBe(false);
    expect((await openFinaleFor(db, null, "ana", SEASON, AT)).ok).toBe(false);

    const tries = await Promise.all([1, 2, 3].map(() => openFinaleFor(db, null, "org", SEASON, AT)));
    expect(tries.filter((t) => t.ok)).toHaveLength(1);

    const finale = await finaleOf();
    expect(finale.finalistIds.sort()).toEqual([...FINALISTS].sort());
    expect(finale.jury.map((s) => s.playerId)).toEqual([...JURY, CHAMPION]);
    expect(await statusOf("ana")).toBe("finalist");
    const s = (await db.doc(paths.season(SEASON)).get()).data() as Season;
    expect(s.status).toBe("final");
  });

  it("takes a word from each finalist and nobody else", async () => {
    const db = getAdminDb()!;
    expect((await sayToJuryFor(db, "ana", SEASON, "I kept my word.", AT + 1)).ok).toBe(true);
    expect((await sayToJuryFor(db, "ben", SEASON, "I won four challenges.", AT + 2)).ok).toBe(true);
    expect((await sayToJuryFor(db, "jo", SEASON, "Pick Ana", AT + 3)).ok).toBe(false);
    expect((await finaleOf()).words.map((w) => w.playerId)).toEqual(["ana", "ben"]);
  });

  it("lets everybody in the season read the finale, nobody outside it, and no phone write it", async () => {
    const mine = await phone("kim");
    expect((await getDoc(doc(mine, paths.finale(SEASON)))).exists()).toBe(true);
    await expect(setDoc(doc(mine, paths.finale(SEASON)), { winnerId: "kim" }, { merge: true })).rejects.toMatchObject({
      code: "permission-denied",
    });
    const stranger = await phone("stranger");
    await expect(getDoc(doc(stranger, paths.finale(SEASON)))).rejects.toMatchObject({ code: "permission-denied" });
  });

  it("opens the jury vote once, and stops the words", async () => {
    const db = getAdminDb()!;
    expect((await openJuryVoteFor(db, null, "ana", SEASON, AT + 60_000)).ok).toBe(false);
    expect((await openJuryVoteFor(db, null, "org", SEASON, AT + 60_000)).ok).toBe(true);
    expect((await openJuryVoteFor(db, null, "org", SEASON, AT + 60_000)).ok).toBe(false);
    const live = await juryOf();
    expect(live.council.kind).toBe("jury");
    expect(live.council.voterIds).toEqual([...JURY, CHAMPION]);
    expect((await sayToJuryFor(db, "cal", SEASON, "Wait for me", AT + 61_000)).ok).toBe(false);
  });

  it("counts the jury's votes without saying whose, and starts reading when the last one lands", async () => {
    const db = getAdminDb()!;
    const t = AT + 120_000;
    expect((await castJuryVoteFor(db, "ana", SEASON, "ben", t)).ok).toBe(false); // a finalist
    expect((await castJuryVoteFor(db, "oz", SEASON, "ben", t)).ok).toBe(false); // Exile, no seat
    expect((await castJuryVoteFor(db, "jo", SEASON, "ana", t)).ok).toBe(true);
    expect((await castJuryVoteFor(db, "jo", SEASON, "ben", t + 1)).ok).toBe(true); // changed
    expect((await finaleOf()).votesIn).toBe(1);
    expect(await myJuryVoteFor(db, "jo", SEASON)).toBe("ben");

    for (const [juror, finalist] of [["kim", "ben"], ["lee", "ana"], ["max", "cal"]]) {
      expect((await castJuryVoteFor(db, juror, SEASON, finalist, t + 2)).ok).toBe(true);
    }
    expect((await juryOf()).closesAt).not.toBe(new Date(t + 3).toISOString());
    expect((await castJuryVoteFor(db, CHAMPION, SEASON, "ben", t + 3)).ok).toBe(true);
    expect((await finaleOf()).votesIn).toBe(5);
    // The last vote closed it on the spot.
    expect((await juryOf()).closesAt).toBe(new Date(t + 3).toISOString());
    expect((await readVotesNowFor(db, "org", SEASON, t + 4)).ok).toBe(false);
  });

  it("reads the votes on the beat and crowns the winner", async () => {
    const db = getAdminDb()!;
    const closed = Date.parse((await juryOf()).closesAt);
    await tickSeason(db, SEASON, closed + 2 * EVERY + 10);
    expect((await juryOf()).reveal?.revealed).toHaveLength(2);
    expect(JSON.stringify(await juryOf())).not.toContain('"voterId"');

    await tickSeason(db, SEASON, closed + 7 * EVERY);
    const live = await juryOf();
    expect(live.council.status).toBe("settled");
    expect(live.outcome?.outIds).toEqual(["ben"]);
    expect(live.outcome?.summary).toBe("3 votes to 1. The season belongs to them.");

    expect((await finaleOf()).winnerId).toBe("ben");
    expect(await statusOf("ben")).toBe("winner");
    expect(await statusOf("ana")).toBe("finalist");
    expect(await statusOf("jo")).toBe("jury"); // nobody on the jury is sent anywhere
    const s = (await db.doc(paths.season(SEASON)).get()).data() as Season;
    expect(s.status).toBe("complete");
  });

  it("has the host say each step once, however often it is asked", async () => {
    const db = getAdminDb()!;
    await Promise.all([1, 2, 3].map(() => announceFinale(db, null, SEASON, AT + 10 * 60_000)));
    const room = roomId(SEASON, "host-channel");
    const lines = (await db.collection(chatPaths.lines(SEASON, room)).get()).docs.map(
      (d) => d.data() as { headline?: string; body: string },
    );
    expect(lines.map((l) => l.headline).sort()).toEqual(["Ben wins", "The finale is open", "The jury is voting"]);
    expect(lines.find((l) => l.headline === "Ben wins")?.body).toMatch(/a weekend away/);
    expect((await finaleOf()).said).toEqual({ open: true, vote: true, winner: true });
  });

  it("opens no tribal council once the finale is on", async () => {
    const db = getAdminDb()!;
    await tickSeason(db, SEASON, AT + 30 * 24 * 60 * 60_000);
    const councils = await db.collection(paths.councils(SEASON)).get();
    expect(councils.docs.map((d) => d.id)).toEqual([FINALE_COUNCIL_ID]);
  });
});
