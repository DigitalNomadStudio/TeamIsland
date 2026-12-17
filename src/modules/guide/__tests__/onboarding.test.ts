import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { defaultSetup } from "@/modules/game-core";
import { GUIDE, HOSTS, checkHostLine } from "@/modules/host";
import {
  FINN_LOOP,
  everyGuideLine,
  guideSeasonFrom,
  lineAudioSrc,
  handOverBeat,
  onboardingBeats,
  onboardingScript,
  recordingScript,
  scriptSeconds,
  type GuideBeat,
  type GuideSeason,
} from "..";

/** Every season shape Finn has a different word for. */
const SEASONS: Record<string, GuideSeason> = {
  standard: {},
  blitz: { unit: "night", quickFires: false },
  junior: { junior: true },
  "no way back": { exileReturns: 0, finalistCount: 2 },
  "two come back": { exileReturns: 2 },
  "too short for tribe against tribe": { tribeAgainstTribe: false },
};

const HOST_CHOICES = [null, ...HOSTS.map((h) => ({ id: h.id, name: h.name }))];

function everyScript(): { label: string; beats: GuideBeat[] }[] {
  return Object.entries(SEASONS).flatMap(([label, season]) =>
    HOST_CHOICES.map((host) => ({
      label: `${label} / ${host?.name ?? "no host"}`,
      beats: onboardingScript(season, host),
    })),
  );
}

function allText(beat: GuideBeat): string[] {
  return [beat.title, beat.takeaway, ...beat.lines];
}

describe("Finn covers what the PRD asks for", () => {
  it("walks the story, tribes, challenges, idols, Exile Island and voting, then hands over", () => {
    const ids = onboardingScript().map((b) => b.id);
    expect(ids).toEqual([
      "welcome",
      "tribes",
      "challenges",
      "chats",
      "council",
      "exile",
      "finale",
      "hand-over",
    ]);
    const words = recordingScript(onboardingScript()).toLowerCase();
    for (const must of ["real life", "tribe", "challenge", "immunity", "idol", "exile island", "vote", "torch"]) {
      expect(words, must).toContain(must);
    }
  });

  it("takes a minute or two to say, timed from Finn's own recordings", () => {
    // The recordings are constant 128 kbit/s MP3, so size gives length. Each
    // line also gets the short gap the player leaves before the next one.
    const GAP = 0.3;
    const seconds = (line: string) => {
      const file = join(process.cwd(), "public", lineAudioSrc(line));
      return existsSync(file) ? (statSync(file).size * 8) / 128_000 + GAP : NaN;
    };
    for (const { label, beats } of everyScript()) {
      const total = beats.flatMap((b) => b.lines).reduce((sum, l) => sum + seconds(l), 0);
      expect(total, label).toBeGreaterThanOrEqual(60);
      expect(total, label).toBeLessThanOrEqual(120);
    }
  });

  it("would still fit in two minutes read slowly from the screen", () => {
    // A guard while a line is not yet recorded: at a slow reading pace the
    // written words stay near the two-minute mark.
    for (const { label, beats } of everyScript()) {
      expect(scriptSeconds(beats), label).toBeLessThanOrEqual(130);
    }
  });

  it("opens and closes on the glitch, and only glitches on a line it says", () => {
    const beats = onboardingScript();
    expect(beats[0].lines[0]).toBe(FINN_LOOP);
    expect(beats.at(-1)!.lines).toContain(FINN_LOOP);
    expect(GUIDE.catchphrase.startsWith(FINN_LOOP)).toBe(true);
    for (const beat of beats) {
      if (beat.glitch) expect(beat.lines, beat.id).toContain(beat.glitch);
    }
  });

  it("gives every beat a title, something to say and a plain takeaway", () => {
    for (const { label, beats } of everyScript()) {
      for (const beat of beats) {
        expect(beat.title.length, `${label} / ${beat.id}`).toBeGreaterThan(0);
        expect(beat.lines.length, `${label} / ${beat.id}`).toBeGreaterThan(0);
        expect(beat.takeaway.length, `${label} / ${beat.id}`).toBeGreaterThan(0);
      }
    }
  });
});

describe("Finn speaks the way the game does", () => {
  it("passes the host guardrails with nothing even discouraged", () => {
    for (const { label, beats } of everyScript()) {
      for (const beat of beats) {
        for (const text of allText(beat)) {
          expect(checkHostLine(text).hits, `${label}: ${text}`).toEqual([]);
        }
      }
    }
  });

  it("says the finale, never the final, and assumes no sport", () => {
    const banned = [/\bfinal\b/i, /\bsquads?\b/i, /\bgrades?\b/i, /\bgrounds?\b/i, /\bfitness\b/i, /\bclub pays\b/i];
    for (const { label, beats } of everyScript()) {
      for (const beat of beats) {
        for (const text of allText(beat)) {
          for (const pattern of banned) {
            expect(text, `${label}: ${pattern}`).not.toMatch(pattern);
          }
        }
      }
    }
  });
});

describe("Finn fits the season", () => {
  it("says every night in a nightly season, and skips the quick-fire", () => {
    const words = recordingScript(onboardingBeats(SEASONS.blitz));
    expect(words).toContain("every night");
    expect(words).not.toContain("every week");
    expect(words).not.toContain("quick-fire");
  });

  it("mentions the quick-fire in a weekly season", () => {
    expect(recordingScript(onboardingBeats())).toContain("quick-fire");
  });

  it("only says tribe against tribe when the season is long enough for it", () => {
    expect(recordingScript(onboardingBeats())).toContain("tribe against tribe");
    expect(recordingScript(onboardingBeats(SEASONS["too short for tribe against tribe"]))).not.toContain("tribe against tribe");
    expect(guideSeasonFrom(defaultSetup({})).tribeAgainstTribe).toBe(true);
    expect(guideSeasonFrom(defaultSetup({ formatId: "mini" })).tribeAgainstTribe).toBe(false);
  });

  it("never mentions private chats in a junior season", () => {
    const words = recordingScript(onboardingBeats(SEASONS.junior)).toLowerCase();
    expect(words).not.toContain("private");
    expect(words).not.toContain("alliance");
    expect(words).toContain("organiser can see");
  });

  it("only promises a way back when there is one", () => {
    const none = onboardingBeats(SEASONS["no way back"]).find((b) => b.id === "exile")!;
    expect(none.lines.join(" ")).not.toContain("fight your way back");
    const two = onboardingBeats(SEASONS["two come back"]).find((b) => b.id === "exile")!;
    expect(two.lines.join(" ")).toContain("Two of you do");
  });

  it("counts the finalists the season actually has", () => {
    const finale = onboardingBeats(SEASONS["no way back"]).find((b) => b.id === "finale")!;
    expect(finale.lines[0]).toContain("last two standing");
  });

  it("reads a season's setup", () => {
    const setup = defaultSetup({ formatId: "blitz", junior: true });
    expect(guideSeasonFrom(setup)).toMatchObject({ unit: "night", quickFires: false, junior: true });
  });
});

describe("the hand-over", () => {
  it("names the host the organiser picked", () => {
    for (const host of HOSTS) {
      const beat = handOverBeat(host);
      expect(beat.title).toContain(host.name);
      expect(beat.lines.join(" ")).toContain(host.name);
    }
  });

  it("names nobody when there is no season yet", () => {
    const beat = handOverBeat(null);
    for (const host of HOSTS) expect(allText(beat).join(" ")).not.toContain(host.name);
  });
});

describe("Finn's voice", () => {
  const lines = everyGuideLine(HOSTS.map((h) => ({ id: h.id, name: h.name })));

  it("lists every line any season can make him say", () => {
    for (const { label, beats } of everyScript()) {
      for (const beat of beats) {
        for (const line of beat.lines) expect(lines, `${label}: ${line}`).toContain(line);
      }
    }
  });

  it("gives each line its own file, named by its words", () => {
    const files = lines.map(lineAudioSrc);
    expect(new Set(files).size).toBe(lines.length);
    expect(lineAudioSrc(FINN_LOOP)).toBe(lineAudioSrc(FINN_LOOP));
  });

  it("has a recording for every line, so a changed word cannot play the old take", () => {
    for (const line of lines) {
      const file = join(process.cwd(), "public", lineAudioSrc(line));
      expect(existsSync(file), `${lineAudioSrc(line)}: ${line}`).toBe(true);
    }
  });
});
