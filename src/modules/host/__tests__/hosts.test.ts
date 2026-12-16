import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HOSTS, DEFAULT_HOST, GUIDE, getHost, hostLines } from "../hosts";
import { HOST_DUTIES } from "../duties";
import { checkHostLine } from "../guardrails";

/** Duties that fire every period. A single line would loop inside one season. */
const RECURRING = [
  "challenge-drop",
  "deadline-warning",
  "immunity-result",
  "recap",
  "council-open",
  "vote-reveal",
  "torch-out",
] as const;

describe("the written lines obey the guardrails", () => {
  it("ships nothing that the guardrails would refuse", () => {
    for (const host of HOSTS) {
      for (const duty of HOST_DUTIES) {
        for (const line of hostLines(host, duty.id)) {
          const result = checkHostLine(line);
          expect(result.ok, `${host.name} / ${duty.id}: ${line}`).toBe(true);
        }
      }
    }
  });

  it("ships nothing even discouraged, because we wrote these ourselves", () => {
    for (const host of HOSTS) {
      for (const duty of HOST_DUTIES) {
        for (const line of hostLines(host, duty.id)) {
          const { hits } = checkHostLine(line);
          expect(hits, `${host.name} / ${duty.id}: ${line}`).toEqual([]);
        }
      }
    }
  });

  it("holds the catchphrases to the same bar", () => {
    for (const host of HOSTS) {
      expect(checkHostLine(host.catchphrase).hits, host.name).toEqual([]);
    }
    expect(checkHostLine(GUIDE.catchphrase).hits).toEqual([]);
  });

  it("holds the setup intros to the same bar, and each has its recording", () => {
    for (const host of HOSTS) {
      expect(checkHostLine(host.intro).hits, host.name).toEqual([]);
      expect(host.intro, host.name).toContain(host.name);
      const file = join(process.cwd(), "public", host.introAudio);
      expect(existsSync(file), `${host.name}: ${host.introAudio}`).toBe(true);
    }
  });
});

describe("both hosts cover the whole job", () => {
  it("has a line for every one of the duties", () => {
    for (const host of HOSTS) {
      for (const duty of HOST_DUTIES) {
        expect(hostLines(host, duty.id).length, `${host.name} / ${duty.id}`).toBeGreaterThan(0);
      }
    }
  });

  it("never repeats itself on the duties that fire every period", () => {
    for (const host of HOSTS) {
      for (const id of RECURRING) {
        expect(hostLines(host, id).length, `${host.name} / ${id}`).toBeGreaterThan(1);
      }
    }
  });

  it("has no duplicate lines inside one duty", () => {
    for (const host of HOSTS) {
      for (const duty of HOST_DUTIES) {
        const lines = hostLines(host, duty.id);
        expect(new Set(lines).size, `${host.name} / ${duty.id}`).toBe(lines.length);
      }
    }
  });
});

describe("the two of them", () => {
  it("ships two, both pickable", () => {
    expect(HOSTS).toHaveLength(2);
    expect(HOSTS.every((h) => h.available)).toBe(true);
  });

  it("gives them different voices and different words", () => {
    const [a, b] = HOSTS;
    expect(a.id).not.toBe(b.id);
    expect(a.catchphrase).not.toBe(b.catchphrase);
    for (const duty of HOST_DUTIES) {
      const shared = hostLines(a, duty.id).filter((l) => hostLines(b, duty.id).includes(l));
      // "First vote." is the one line the job itself dictates.
      const allowed = duty.id === "vote-reveal" || duty.id === "jury-vote";
      if (!allowed) expect(shared, duty.id).toEqual([]);
    }
  });

  it("falls back to the one who explains things", () => {
    expect(DEFAULT_HOST.id).toBe("hollis");
    expect(getHost("nobody-by-that-name").id).toBe("hollis");
    expect(getHost("vela").name).toBe("Vela");
  });

  it("keeps the Guide out of the host list", () => {
    expect(HOSTS.some((h) => h.id === GUIDE.id)).toBe(false);
  });
});

describe("once Exile Island takes nobody new", () => {
  it("stops promising a way back to somebody on their way to the jury", () => {
    for (const host of HOSTS) {
      for (const duty of ["torch-out", "recap"] as const) {
        const lines = hostLines(host, duty, true);
        expect(lines, `${host.name} ${duty}`).not.toEqual(hostLines(host, duty));
        for (const line of lines) {
          expect(line).not.toContain("Exile");
          expect(checkHostLine(line).hits, line).toEqual([]);
        }
      }
      // Everything else is said the same way all season.
      expect(hostLines(host, "council-open", true)).toEqual(hostLines(host, "council-open"));
    }
  });
});
