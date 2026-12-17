/**
 * The host running a week on the server, against the local database emulator:
 * the real tick code, a stand-in model, and nobody typing or voting.
 *
 * Skipped unless the emulator is running. To run it:
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
 *     GCLOUD_PROJECT=demo-teamisland npx vitest run host.emulator
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { Player, Season } from "@/modules/game-core";
import { checkHostLine, type HostPrompt, type LineWriter } from "@/modules/host";
import { roomId } from "@/modules/messaging";
import { getAdminDb } from "../admin";
import { chatPaths, type LineDoc } from "../chat-docs";
import { paths } from "../collections";
import { tickSeason } from "../councils-server";
import { hostSeason } from "../host-server";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const SEASON = `h-${Date.now()}`;
const HOUR = 3_600_000;
const OPENS = Date.parse("2027-03-01T09:00:00.000Z");
const DEADLINE = OPENS + 2 * 24 * HOUR;
const COUNCIL = OPENS + 3 * 24 * HOUR;
const RECAP_LINE = "Four of you, one council, and a week that went exactly as badly as planned.";

function player(id: string): Player {
  return { id, seasonId: SEASON, displayName: id.toUpperCase(), role: "player", status: "in", reputation: 50, flagsLeft: 2, photoConsent: true, paid: true, isTestAccount: true };
}

describe.skipIf(!RUN)("the host on the island's clock", () => {
  const db = getAdminDb()!;
  const asked: HostPrompt[] = [];
  const writer: LineWriter = async (prompt) => {
    asked.push(prompt);
    return RECAP_LINE;
  };

  beforeAll(async () => {
    const season = {
      id: SEASON,
      status: "running",
      organiserId: "ana",
      merged: true,
      setup: { name: "Test Island", hostId: "vela" },
      plan: {
        exileReturnPeriods: [3],
        periods: [
          {
            index: 2,
            label: "Week 2",
            notes: [],
            playersRemaining: 3,
            challenges: [
              { kind: "immunity", opensAt: new Date(OPENS).toISOString(), deadlineAt: new Date(DEADLINE).toISOString(), awardsImmunity: true },
            ],
            council: { at: new Date(COUNCIL).toISOString(), eliminations: 1, losingTribeOnly: false },
          },
        ],
      },
    } as unknown as Season;
    await db.doc(paths.season(SEASON)).set(season);
    for (const id of ["ana", "ben", "cat", "dan"]) await db.doc(paths.player(SEASON, id)).set(player(id));

    // The tick, every half hour for three days, then every minute through council.
    const ticks: number[] = [];
    for (let t = OPENS - HOUR; t < COUNCIL; t += HOUR / 2) ticks.push(t);
    for (let t = COUNCIL; t <= COUNCIL + HOUR; t += 60_000) ticks.push(t);
    for (const now of ticks) {
      await tickSeason(db, SEASON, now);
      await hostSeason(db, null, SEASON, now, writer);
    }
  }, 120_000);

  async function hostChannel(): Promise<LineDoc[]> {
    const lines = await db.collection(chatPaths.lines(SEASON, roomId(SEASON, "host-channel"))).orderBy("sentAt").get();
    return lines.docs.map((d) => d.data() as LineDoc);
  }

  it("says the drop, the recap, the opening and the torch, once each, in order", async () => {
    const beats = (await db.collection(`${paths.season(SEASON)}/hostBeats`).get()).docs.map((d) => d.data());
    expect(beats.map((b) => b.duty).sort()).toEqual(["challenge-drop", "council-open", "recap", "torch-out"]);
    const lines = await hostChannel();
    expect(lines).toHaveLength(4);
    expect(lines.every((l) => l.authorId === "host" && l.authorName === "Vela")).toBe(true);
  });

  it("asked the model for the recap only, and used its line", async () => {
    expect(asked.map((p) => p.duty)).toEqual(["recap"]);
    expect((await hostChannel()).some((l) => l.body === RECAP_LINE)).toBe(true);
  });

  it("says who went beside the torch line, never in it", async () => {
    const council = (await db.collection(paths.councils(SEASON)).get()).docs[0].data();
    const out = council.outcome.outIds as string[];
    expect(out).toHaveLength(1);
    const torch = (await hostChannel()).at(-1);
    expect(torch?.subject).toBe(out[0].toUpperCase());
    expect(torch?.body).not.toContain(out[0].toUpperCase());
  });

  it("passes the guardrails on every line", async () => {
    for (const line of await hostChannel()) expect(checkHostLine(line.body).ok, line.body).toBe(true);
  });

  it("says nothing twice when the clock asks again", async () => {
    const again = await hostSeason(db, null, SEASON, COUNCIL + HOUR, writer);
    expect(again.spoken).toHaveLength(0);
    expect(await hostChannel()).toHaveLength(4);
  });
});
