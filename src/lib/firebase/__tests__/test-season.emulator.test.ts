/**
 * A whole test season against the local emulators, from the button that makes it to
 * the winner, moved along by nothing but Next.
 *
 * Skipped unless the emulators are running. To run it:
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
 *     GCLOUD_PROJECT=demo-teamisland npx vitest run test-season.emulator
 */
import { describe, expect, it, vi } from "vitest";
import { takeSpot, type Player, type Season, type Tribe } from "@/modules/game-core";
import { everybodyIn, getChallenge, ladderFor, scoredTogether, type ChallengeInstance, type Entry } from "@/modules/challenge-engine";
import { isComputer, soloGo } from "@/modules/test-season";
import type { LiveCouncil } from "@/modules/voting";
import { getAdminDb } from "../admin";
import { enterFor, instanceEntries, seasonInstances } from "../challenges-server";
import { castVoteFor } from "../councils-server";
import { paths } from "../collections";
import { changeDoor } from "../door-server";
import { makeTestSeason, nextInTestSeason, testSeasonStatusFor } from "../test-season-server";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
const SEASONS = Number(process.env.TEST_SEASONS ?? 2);
const START = Date.parse("2026-12-23T03:00:00.000Z");
const MINUTE = 60_000;

const all = async <T>(path: string) => (await getAdminDb()!.collection(path).get()).docs.map((d) => d.data() as T);

describe.skipIf(!RUN)("a test season, start to finish", { timeout: 300_000 }, () => {
  it.concurrent.each(Array.from({ length: SEASONS }, (_, n) => n))("runs to a winner on Next alone (%i)", async (n) => {
    const db = getAdminDb()!;
    // Different people each time, because which friends they have goes by who they are.
    const [ipad, phone] = [`ipad-${n}`, `phone-${n}`];
    const refused = vi.spyOn(console, "error");
    let now = START;
    const made = await makeTestSeason(db, ipad, { name: "Ipad", photoConsent: true, startDate: "2026-12-28" }, now);
    expect(made.message).toBeUndefined();
    const id = made.seasonId!;
    const status = (who: string) => testSeasonStatusFor(db, null, null, who, id, now);
    const press = async (step: string) => nextInTestSeason(db, null, null, ipad, id, step, now);

    expect(await all<Player>(paths.players(id))).toHaveLength(13);
    expect((await status(ipad))?.now).toContain(`/join/${made.code}`);
    expect(await status("stranger")).toBeNull();
    const joined = await changeDoor(db, null, id, now, (w) =>
      takeSpot(w, made.code!, { userId: phone, displayName: "Phone", photoConsent: true }, now),
    );
    expect(joined.ok).toBe(true);

    let presses = 0;
    const said: string[] = [];
    for (let turn = 0; turn < 160; turn++) {
      now += MINUTE;
      const at = (await status(ipad))!;
      expect(at.runs).toBe(true);
      expect((await status(phone))!.runs).toBe(false);
      const season = (await db.doc(paths.season(id)).get()).data() as Season;
      if (season.status === "complete") break;

      // The two people play too, but only on every other thing, so missing one is covered.
      if (turn % 2 === n % 2) {
        for (const i of await seasonInstances(db, id)) {
          const challenge = getChallenge(i.challengeId)!;
          if (challenge.format === "far-photo" || scoredTogether(challenge.format)) continue;
          for (const who of [ipad, phone]) {
            if (ladderFor(i, who)) await enterFor(db, who, id, i.id, soloGo(challenge, i, who)!, now);
          }
        }
        for (const c of await all<LiveCouncil>(paths.councils(id))) {
          for (const who of [ipad, phone]) {
            const pick = c.council.candidateIds.find((x) => x !== who && !c.council.immuneIds.includes(x));
            if (pick && c.council.status === "open") await castVoteFor(db, who, id, c.council.id, pick, now);
          }
        }
      }

      if (!at.next) {
        expect(at.now).toMatch(/being read/);
        continue;
      }
      said.push(`${at.now}  ->  ${at.next}`);
      expect(await press(at.step)).toEqual({ ok: true });
      // The same press again, from a thumb that bounced.
      expect((await press(at.step)).ok).toBe(false);
      presses += 1;
    }
    if (process.env.TEST_SEASON_SHOW) process.stdout.write(`${said.join("\n")}\n${presses} presses\n`);

    const season = (await db.doc(paths.season(id)).get()).data() as Season;
    const players = await all<Player>(paths.players(id));
    expect(season.status).toBe("complete");
    expect(season.merged).toBe(true);
    expect(season.exileChampionId).toBeTruthy();
    expect(players.filter((p) => p.status === "winner")).toHaveLength(1);
    expect(players.filter((p) => p.returnedAtPeriod)).toHaveLength(1);

    // The two people started in different tribes.
    const tribes = (await all<Tribe>(paths.tribes(id))).filter((t) => !t.merged && !t.exile);
    expect(tribes).toHaveLength(2);
    expect(tribes.map((t) => t.memberIds.filter((p) => !isComputer(p)).length)).toEqual([1, 1]);
    expect(tribes.map((t) => t.memberIds.length)).toEqual([7, 7]);

    // Every computer player did every challenge it was in, both halves of the ones in two parts.
    for (const i of await all<ChallengeInstance>(paths.challenges(id))) {
      const challenge = getChallenge(i.challengeId)!;
      const entries = await instanceEntries(db, id, i.id);
      const inIt = everybodyIn(i).filter(isComputer);
      const done = entries.filter((e: Entry) => isComputer(e.playerId));
      if (challenge.format === "far-photo") expect(done.length).toBeGreaterThan(0);
      else expect(done.length, challenge.name).toBe(inIt.length);
      for (const e of done) {
        if (e.answer?.kind === "caption") expect(e.answer.text && e.answer.picks).toBeTruthy();
        if (e.answer?.kind === "said") expect(e.answer.said && e.answer.guesses).toBeTruthy();
      }
      // Nothing after the merge was opened for two tribes.
      if (i.periodIndex > season.plan.mergeAtPeriod) expect(i.scope).toBe("whole-game");
    }
    expect(refused).not.toHaveBeenCalled();
  });
});
