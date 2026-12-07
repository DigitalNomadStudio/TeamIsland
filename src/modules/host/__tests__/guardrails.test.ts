import { describe, expect, it } from "vitest";
import { checkHostLine, rot13, safeHostLine } from "../guardrails";

/**
 * The forbidden phrases are built with rot13 here for the same reason they are
 * stored that way: CLAUDE.md keeps the show's words out of the code, tests
 * included.
 */
const showName = rot13("fheivibe");
const councilCatchphrase = rot13("gur gevor unf fcbxra");

describe("rot13", () => {
  it("is its own inverse, so one function stores and reads the list", () => {
    expect(rot13(rot13("the host runs every night by itself"))).toBe(
      "the host runs every night by itself",
    );
  });
});

describe("checkHostLine", () => {
  it("drops the show's name", () => {
    const result = checkHostLine(`Welcome to ${showName}.`);
    expect(result.ok).toBe(false);
    expect(result.hits[0]).toMatchObject({ kind: "banned", label: "The show's name" });
  });

  it("drops the council catchphrase, which is the line a model reaches for", () => {
    const result = checkHostLine(`Your torch is out. ${councilCatchphrase}.`);
    expect(result.ok).toBe(false);
    expect(result.hits.some((h) => h.kind === "banned")).toBe(true);
  });

  it("catches it through punctuation and capitals", () => {
    const result = checkHostLine(`"${councilCatchphrase.toUpperCase()}!"`);
    expect(result.ok).toBe(false);
  });

  it("catches a plural of the show's name", () => {
    expect(checkHostLine(`Two ${showName}s left.`).ok).toBe(false);
  });

  it("drops a vendor name", () => {
    const result = checkHostLine("Pay your five dollars through Stripe.");
    expect(result.ok).toBe(false);
    expect(result.hits[0]).toMatchObject({ kind: "vendor" });
  });

  it("lets a bandana have stripes", () => {
    expect(checkHostLine("Red bandana, white stripes.").ok).toBe(true);
  });

  it("reports the final but does not drop the line, because a silent host is worse", () => {
    const result = checkHostLine("See you at the final.");
    expect(result.ok).toBe(true);
    expect(result.hits[0]).toMatchObject({ kind: "discouraged", instead: "the finale" });
  });

  it("leaves the finale and finalists alone", () => {
    expect(checkHostLine("See you at the finale, finalists.").hits).toHaveLength(0);
  });

  it("reports wording that assumes a sport", () => {
    const result = checkHostLine("Get down to the ground with your squad.");
    expect(result.hits.filter((h) => h.kind === "discouraged")).not.toHaveLength(0);
  });

  it("passes an ordinary host line", () => {
    expect(checkHostLine("Torches up. Someone is swimming home.")).toEqual({ ok: true, hits: [] });
  });
});

describe("safeHostLine", () => {
  it("ships the fallback when the model says the forbidden thing", () => {
    const out = safeHostLine(
      `Your torch is out. ${councilCatchphrase}.`,
      "Your torch is out. Exile Island is not the end of this.",
    );
    expect(out.usedFallback).toBe(true);
    expect(out.line).toBe("Your torch is out. Exile Island is not the end of this.");
    expect(checkHostLine(out.line).ok).toBe(true);
  });

  it("ships the model's line when it is clean", () => {
    const out = safeHostLine("Torches up.", "A torch goes out tonight.");
    expect(out.usedFallback).toBe(false);
    expect(out.line).toBe("Torches up.");
  });

  it("never returns a line that would fail the check", () => {
    const out = safeHostLine(`${showName} is back.`, "The season carries on.");
    expect(checkHostLine(out.line).ok).toBe(true);
  });
});
