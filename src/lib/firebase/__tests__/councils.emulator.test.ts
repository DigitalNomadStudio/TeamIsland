/**
 * Council end to end against the local emulators: the real server code, the
 * real database rules, several players.
 *
 * Skipped unless the emulators are running. To run it:
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
 *     GCLOUD_PROJECT=demo-teamisland npx vitest run councils.emulator
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { initializeApp as initClient, deleteApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithCustomToken } from "firebase/auth";
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  getFirestore as getClientDb,
  setDoc,
} from "firebase/firestore";
import { DEFAULT_LIVE_TIMING, type LiveCouncil } from "@/modules/voting";
import type { Player, Season } from "@/modules/game-core";
import { getAdminAuth, getAdminDb } from "../admin";
import { castVoteFor, myVoteFor, tickSeason } from "../councils-server";
import { paths } from "../collections";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
const PROJECT = process.env.GCLOUD_PROJECT ?? "demo-teamisland";
const SEASON = `s-${Date.now()}`;
const AT = Date.parse("2027-03-03T09:00:00.000Z");
const T = DEFAULT_LIVE_TIMING;
const CLOSE = AT + T.votingMs;

const PEOPLE = ["ana", "ben", "cal", "dee", "eli"];

function player(id: string, reputation: number): Player {
  return {
    id,
    seasonId: SEASON,
    displayName: id[0].toUpperCase() + id.slice(1),
    role: id === "ana" ? "organiser" : "player",
    status: "in",
    reputation,
    flagsLeft: 2,
    photoConsent: true,
    paid: true,
    isTestAccount: true,
  };
}

/** Just enough of a season for council: one period with a council, before the merge. */
function season(): Season {
  return {
    id: SEASON,
    organiserId: "ana",
    status: "running",
    merged: true,
    createdAt: new Date(AT).toISOString(),
    updatedAt: new Date(AT).toISOString(),
    setup: { hostId: "vela" },
    plan: {
      exileReturnPeriods: [5],
      periods: [
        {
          index: 3,
          label: "Week 3",
          challenges: [],
          notes: [],
          playersRemaining: 4,
          council: { at: new Date(AT).toISOString(), eliminations: 1, losingTribeOnly: false },
        },
      ],
    },
  } as unknown as Season;
}

const clients: FirebaseApp[] = [];

/** A phone signed in as this player, talking to the emulators under the real rules. */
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

async function councilDoc(): Promise<LiveCouncil> {
  const snap = await getAdminDb()!.doc(`${paths.councils(SEASON)}/p3`).get();
  return snap.data() as LiveCouncil;
}

// Transactions queue behind each other on the emulator, so give them room.
describe.skipIf(!RUN)("council against the emulators", { timeout: 60_000 }, () => {
  beforeAll(async () => {
    const db = getAdminDb()!;
    await db.doc(paths.season(SEASON)).set(season());
    const reps = [70, 40, 60, 55, 50];
    await Promise.all(
      PEOPLE.map((id, i) => db.doc(paths.player(SEASON, id)).set(player(id, reps[i]))),
    );
  });

  afterAll(async () => {
    await Promise.all(clients.map((a) => deleteApp(a)));
  });

  it("opens nothing before council time, then opens it once however many phones ask", async () => {
    const db = getAdminDb()!;
    await tickSeason(db, SEASON, AT - 1);
    expect((await db.collection(paths.councils(SEASON)).get()).size).toBe(0);
    await Promise.all(PEOPLE.map(() => tickSeason(db, SEASON, AT + 1_000)));
    const all = await db.collection(paths.councils(SEASON)).get();
    expect(all.size).toBe(1);
    const live = await councilDoc();
    expect(live.council.voterIds.sort()).toEqual([...PEOPLE].sort());
    expect(live.closesAt).toBe(new Date(CLOSE).toISOString());
  });

  it("takes votes through the server, refuses bad ones, and keeps a changed vote as one", async () => {
    const db = getAdminDb()!;
    const t = AT + 60_000;
    expect((await castVoteFor(db, "ana", SEASON, "p3", "ana", t)).reason).toBe("self-vote");
    expect((await castVoteFor(db, "ana", SEASON, "p3", "cal", t)).ok).toBe(true);
    expect((await castVoteFor(db, "ana", SEASON, "p3", "ben", t + 1)).ok).toBe(true);
    for (const [voter, target] of [["ben", "cal"], ["cal", "ben"], ["dee", "ben"], ["eli", "cal"]]) {
      expect((await castVoteFor(db, voter, SEASON, "p3", target, t)).ok).toBe(true);
    }
    expect((await db.collection(paths.votes(SEASON, "p3")).get()).size).toBe(5);
    expect(await myVoteFor(db, "ana", SEASON, "p3")).toBe("ben");
  });

  it("lets a phone read the council but never a vote, and never write either", async () => {
    const db = await phone("ben");
    const live = await getDoc(doc(db, `${paths.councils(SEASON)}/p3`));
    expect(live.exists()).toBe(true);
    await expect(getDocs(collection(db, paths.votes(SEASON, "p3")))).rejects.toMatchObject({ code: "permission-denied" });
    await expect(getDoc(doc(db, `${paths.votes(SEASON, "p3")}/0-ben`))).rejects.toMatchObject({ code: "permission-denied" });
    await expect(
      setDoc(doc(db, `${paths.votes(SEASON, "p3")}/0-ben`), {
        councilId: "p3",
        voterId: "ben",
        candidateId: "eli",
        castAt: new Date().toISOString(),
        round: 0,
      }),
    ).rejects.toMatchObject({ code: "permission-denied" });
    await expect(
      setDoc(doc(db, `${paths.councils(SEASON)}/p3`), { closesAt: "2000-01-01T00:00:00.000Z" }, { merge: true }),
    ).rejects.toMatchObject({ code: "permission-denied" });
  });

  it("keeps somebody outside the season out of the council", async () => {
    const db = await phone("stranger");
    await expect(getDoc(doc(db, `${paths.councils(SEASON)}/p3`))).rejects.toMatchObject({ code: "permission-denied" });
  });

  it("refuses a vote after the close", async () => {
    const check = await castVoteFor(getAdminDb()!, "eli", SEASON, "p3", "ben", CLOSE);
    expect(check.reason).toBe("council-closed");
  });

  it("reads the votes one a beat, the same for every phone, then puts the torch out", async () => {
    const db = getAdminDb()!;
    const every = T.revealEveryMs;
    await tickSeason(db, SEASON, CLOSE);
    let live = await councilDoc();
    expect(live.reveal?.total).toBe(5);
    expect(live.reveal?.revealed).toHaveLength(0);

    await Promise.all(PEOPLE.map(() => tickSeason(db, SEASON, CLOSE + 2 * every + 10)));
    live = await councilDoc();
    expect(live.reveal?.revealed).toHaveLength(2);

    // Two phones read the same document, so they see the same two votes.
    const [a, b] = await Promise.all([phone("cal"), phone("dee")]);
    const [ra, rb] = await Promise.all(
      [a, b].map((d) => getDoc(doc(d, `${paths.councils(SEASON)}/p3`)).then((s) => s.data() as LiveCouncil)),
    );
    expect(ra.reveal?.revealed).toEqual(rb.reveal?.revealed);
    expect(JSON.stringify(ra)).not.toContain('"voterId"');

    await tickSeason(db, SEASON, CLOSE + 6 * every);
    live = await councilDoc();
    expect(live.council.status).toBe("settled");
    // Ben 3 (ana changed to him, cal, dee), Cal 2.
    expect(live.outcome?.outIds).toEqual(["ben"]);

    const ben = (await db.doc(paths.player(SEASON, "ben")).get()).data() as Player;
    expect(ben.status).toBe("exile");
    expect(ben.leftAtPeriod).toBe(3);
    const cal = (await db.doc(paths.player(SEASON, "cal")).get()).data() as Player;
    expect(cal.status).toBe("in");
  });

  it("does nothing more once settled", async () => {
    const db = getAdminDb()!;
    const before = await councilDoc();
    await tickSeason(db, SEASON, CLOSE + 60 * 60_000);
    expect(await councilDoc()).toEqual(before);
    expect((await db.collection(paths.councils(SEASON)).get()).size).toBe(1);
  });
});
