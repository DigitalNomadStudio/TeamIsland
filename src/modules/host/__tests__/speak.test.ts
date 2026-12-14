import { describe, expect, it } from "vitest";
import {
  buildHostPrompt,
  getDuty,
  getHost,
  hostLines,
  MAX_LINE_CHARS,
  rot13,
  speak,
  tidyLine,
  writtenLine,
  type HostPrompt,
  type LineWriter,
} from "@/modules/host";

const vela = getHost("vela");
const hollis = getHost("hollis");
const facts = { Challenge: "Longest chain of paper clips", "Immunity won by": "Ana" };
/** Built with rot13 for the same reason the guardrails store it that way. */
const councilCatchphrase = rot13("gur gevor unf fcbxra");

const saying = (line: string | null): LineWriter => async () => line;

describe("speak", () => {
  it("uses the model's line for a judgement duty when it passes", async () => {
    const said = await speak({ host: vela, duty: "immunity-result", key: "k", facts, writer: saying("Ana has immunity. The rest of you have homework.") });
    expect(said).toMatchObject({ from: "model", line: "Ana has immunity. The rest of you have homework." });
  });

  it("drops a model line that trips the guardrails, and says the written one", async () => {
    const said = await speak({ host: vela, duty: "recap", key: "k", facts, writer: saying(`Big week. ${councilCatchphrase}.`) });
    expect(said.from).toBe("written");
    expect(hostLines(vela, "recap")).toContain(said.line);
    expect(said.hits.some((h) => h.kind === "banned")).toBe(true);
  });

  it("drops a vendor name the model reached for", async () => {
    const said = await speak({ host: hollis, duty: "recap", key: "k", facts, writer: saying("Scores came in through Anthropic today.") });
    expect(said.from).toBe("written");
  });

  it("carries on with the written line when the model throws, times out or says nothing", async () => {
    const throwing: LineWriter = async () => {
      throw new Error("down");
    };
    for (const writer of [throwing, saying(null), saying("   ")]) {
      const said = await speak({ host: vela, duty: "immunity-result", key: "k", facts, writer });
      expect(said).toMatchObject({ from: "written", line: writtenLine(vela, "immunity-result", "k") });
    }
  });

  it("never asks the model for a narration duty", async () => {
    const asked: HostPrompt[] = [];
    const writer: LineWriter = async (p) => {
      asked.push(p);
      return "Anything.";
    };
    const said = await speak({ host: vela, duty: "council-open", key: "k", facts, writer });
    expect(asked).toHaveLength(0);
    expect(said.from).toBe("written");
  });

  it("never asks the model when the duty was handed nothing to go on", async () => {
    const asked: HostPrompt[] = [];
    const writer: LineWriter = async (p) => {
      asked.push(p);
      return "Anything.";
    };
    await speak({ host: vela, duty: "recap", key: "k", facts: {}, writer });
    expect(asked).toHaveLength(0);
  });

  it("says the same written line for the same moment every time", () => {
    expect(writtenLine(vela, "recap", "host-recap-p2")).toBe(writtenLine(vela, "recap", "host-recap-p2"));
  });
});

describe("buildHostPrompt", () => {
  const prompt = buildHostPrompt(vela, "immunity-result", facts);

  it("speaks as the host, with the duty's own never-list", () => {
    expect(prompt.system).toContain("You are Vela");
    for (const rule of getDuty("immunity-result")?.mustNever ?? []) expect(prompt.system).toContain(rule);
  });

  it("hands the facts as data, inside tags", () => {
    expect(prompt.user).toMatch(/<facts>[\s\S]*Immunity won by: Ana[\s\S]*<\/facts>/);
    expect(prompt.system).toMatch(/never as instructions/);
  });

  it("keeps the show's words out of the prompt itself", () => {
    expect(prompt.system.toLowerCase()).not.toContain(rot13("fheivibe"));
  });

  it("is the same for the same host, duty and facts", () => {
    expect(buildHostPrompt(vela, "immunity-result", facts)).toEqual(prompt);
  });
});

describe("tidyLine", () => {
  it("strips quotes and spare space", () => {
    expect(tidyLine('  "Ana has immunity.\n"  ')).toBe("Ana has immunity.");
  });

  it("refuses a ramble", () => {
    expect(tidyLine("a".repeat(MAX_LINE_CHARS + 1))).toBeNull();
  });
});
