/**
 * Records Finn, the guide, one line at a time, through the voice service.
 * One file per line because the script changes with the season: a nightly
 * season says "every night", a junior one never mentions private chats, and
 * the hand-over names the host. The walk-through plays a beat's lines in
 * order. The words and the voice come from src/modules/guide/onboarding.ts,
 * the key from ELEVENLABS_API_KEY in .env.local. Nothing here runs in the app.
 *
 *   node scripts/voice-guide.mjs list
 *       Every line, with its file, and whether it is recorded yet.
 *   node scripts/voice-guide.mjs make [<words> ...]
 *       Records every line not yet recorded. With words, only the lines that
 *       contain one of them, to hear a few before recording the rest. Then
 *       deletes any recording no line uses any more, such as an old wording.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { HOSTS } from "../src/modules/host/hosts.ts";
import { FINN_VOICE_ID, everyGuideLine, lineAudioSrc } from "../src/modules/guide/onboarding.ts";

const ROOT = join(import.meta.dirname, "..");
const API = "https://api.elevenlabs.io/v1";
const MODEL = "eleven_multilingual_v2";

function apiKey() {
  const env = readFileSync(join(ROOT, ".env.local"), "utf8");
  const key = env.match(/^ELEVENLABS_API_KEY=(.*)$/m)?.[1]?.trim();
  if (!key) throw new Error("ELEVENLABS_API_KEY is empty in .env.local");
  return key;
}

const lines = everyGuideLine(HOSTS.map((h) => ({ id: h.id, name: h.name })));
const fileFor = (line) => join(ROOT, "public", lineAudioSrc(line));

const [command, ...words] = process.argv.slice(2);

if (command === "list") {
  let chars = 0;
  for (const line of lines) {
    const done = existsSync(fileFor(line));
    if (!done) chars += line.length;
    console.log(`${done ? "recorded" : "missing "}  ${lineAudioSrc(line)}  ${line}`);
  }
  console.log(`\n${lines.length} lines, ${chars} characters still to record.`);
} else if (command === "make") {
  mkdirSync(join(ROOT, "public", "audio", "guide"), { recursive: true });
  const wanted = lines.filter(
    (l) => !existsSync(fileFor(l)) && (words.length === 0 || words.some((w) => l.includes(w))),
  );
  for (const line of wanted) {
    const res = await fetch(`${API}/text-to-speech/${FINN_VOICE_ID}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": apiKey(), "content-type": "application/json" },
      body: JSON.stringify({ text: line, model_id: MODEL }),
    });
    if (!res.ok) throw new Error(`${line}: ${res.status} ${await res.text()}`);
    writeFileSync(fileFor(line), Buffer.from(await res.arrayBuffer()));
    console.log(`${lineAudioSrc(line)}  ${line}`);
  }
  console.log(`${wanted.length} recorded.`);
  const used = new Set(lines.map((l) => lineAudioSrc(l).split("/").pop()));
  const dir = join(ROOT, "public", "audio", "guide");
  for (const f of readdirSync(dir)) {
    if (f.endsWith(".mp3") && !used.has(f)) {
      unlinkSync(join(dir, f));
      console.log(`removed ${f}, no line uses it now`);
    }
  }
} else {
  console.log("Usage: list | make [<words> ...]");
}
