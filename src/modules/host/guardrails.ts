/**
 * What the host may never say, checked on every line before it ships.
 *
 * The house rules in CLAUDE.md govern what we write. The host writes at run
 * time, so the same rules have to be machine-enforced or they are not enforced
 * at all. A model asked to run a tribal elimination show with torches and
 * immunity will reach for the show's catchphrases eventually, and the trademark
 * position in the PRD does not survive that happening once in front of a club.
 *
 * Fails closed. A line that hits a banned term is not cleaned up or re-rolled:
 * it is dropped and the duty's hand-written fallback ships instead. A filter
 * that only logs is not a filter.
 *
 * ## Why the banned terms are written in ROT13
 *
 * CLAUDE.md says the show's name appears nowhere in the code, comments included,
 * and a filter cannot work without the term it filters. ROT13 keeps the literal
 * out of the repo while leaving the list reviewable: every entry carries a
 * plain-English label, and `rot13` is its own inverse. If the rule was only ever
 * meant to cover what ships to players, say so and this becomes a plain list.
 */

/** Its own inverse, so one function both stores and reads the list. */
export function rot13(s: string): string {
  return s.replace(/[a-z]/gi, (c) => {
    const base = c <= "Z" ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
}

interface BannedTerm {
  /** What it is, so nobody has to decode the list to review it. */
  label: string;
  /** ROT13 of the term. See the note above. */
  rot13: string;
}

/**
 * Hard fail. A line containing one of these never reaches a player.
 * Trademark and copyright, straight off the PRD's list.
 */
const BANNED: BannedTerm[] = [
  { label: "The show's name", rot13: "fheivibe" },
  { label: "The show's host, by surname", rot13: "cebofg" },
  { label: "The council catchphrase", rot13: "gur gevor unf fcbxra" },
  { label: "The challenge-arrival catchphrase", rot13: "pbzr ba va thlf" },
  { label: "The merge catchphrase, and their word for bandanas", rot13: "qebc lbhe ohssf" },
  { label: "The torch line at council", rot13: "sver ercerfragf lbhe yvsr" },
  { label: "The idol catchphrase", rot13: "jbegu cynlvat sbe" },
  { label: "The show's theme music, by name", rot13: "napvrag ibvprf" },
];

/**
 * Vendor names. Players do not know what any of these are and should never have
 * to. "A payment link", never the name of who processes it.
 *
 * Casting words like AirPlay and Chromecast are deliberately absent: they are
 * how a person actually describes putting the big screen on, and there is no
 * clearer way to say it.
 */
const VENDORS = [
  "stripe",
  "firebase",
  "firestore",
  "gemini",
  "elevenlabs",
  "eleven labs",
  "suno",
  // Whoever writes the host's lines. A model asked who it is will say.
  "anthropic",
];

interface Discouraged {
  pattern: RegExp;
  why: string;
  instead: string;
}

/**
 * Wrong rather than dangerous. These do not drop the line on their own, because
 * a host that goes quiet is worse than a host that says "the final". They are
 * reported so the prompt can be fixed and so tests can hold our own written
 * content to the house style.
 */
const DISCOURAGED: Discouraged[] = [
  {
    pattern: /\bthe final\b/i,
    why: "House style, settled 5 December 2026: the last event of a season is the finale",
    instead: "the finale",
  },
  {
    pattern: /\bthe club pays\b/i,
    why: "Half the market is businesses and the wording has to fit both",
    instead: "one payment for the game, or the organiser pays",
  },
  {
    pattern: /\b(squad|grade|ground|grounds|fitness|training)\b/i,
    why: "Nothing assumes a sport. An adult squad and a workplace team run the same game",
    instead: "team, or nothing at all",
  },
  {
    pattern: /\b(eliminated|elimination)\b/i,
    why: "Plain words in the voice of the PRD: torches go out",
    instead: "out, voted off, or the torch goes out",
  },
];

export interface GuardrailHit {
  kind: "banned" | "vendor" | "discouraged";
  /** What was found, in plain English. Never the term itself for a banned hit. */
  label: string;
  why?: string;
  instead?: string;
}

export interface GuardrailResult {
  /** False when the line must not ship. Discouraged hits alone leave this true. */
  ok: boolean;
  hits: GuardrailHit[];
}

/** Collapse curly quotes and runs of space so a term cannot hide in punctuation. */
function normalise(line: string): string {
  return line
    .toLowerCase()
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[^a-z0-9']+/g, " ")
    .trim();
}

/**
 * Check one host line. Call it on everything a model produced, before anybody
 * sees it.
 */
export function checkHostLine(line: string): GuardrailResult {
  const flat = normalise(line);
  const hits: GuardrailHit[] = [];

  for (const term of BANNED) {
    if (flat.includes(normalise(rot13(term.rot13)))) {
      hits.push({ kind: "banned", label: term.label });
    }
  }

  // Padded so a whole word is needed: "stripes" on a bandana is not a vendor.
  const padded = ` ${flat} `;
  for (const vendor of VENDORS) {
    if (padded.includes(` ${vendor} `)) {
      hits.push({
        kind: "vendor",
        label: "A vendor name",
        why: "Players do not know what it is and should never have to",
        instead: "describe the thing, not who provides it",
      });
    }
  }

  for (const rule of DISCOURAGED) {
    if (rule.pattern.test(line)) {
      hits.push({
        kind: "discouraged",
        label: `"${line.match(rule.pattern)?.[0] ?? ""}"`,
        why: rule.why,
        instead: rule.instead,
      });
    }
  }

  const ok = !hits.some((h) => h.kind === "banned" || h.kind === "vendor");
  return { ok, hits };
}

/**
 * The only way a host line should ever reach a player: the model's line if it
 * passes, the duty's hand-written fallback if it does not. The season keeps
 * running either way, which is what "the host runs every night by itself" has
 * to mean when the model is down.
 */
export function safeHostLine(
  generated: string,
  fallback: string,
): { line: string; usedFallback: boolean; hits: GuardrailHit[] } {
  const result = checkHostLine(generated);
  if (result.ok) {
    return { line: generated, usedFallback: false, hits: result.hits };
  }
  return { line: fallback, usedFallback: true, hits: result.hits };
}
