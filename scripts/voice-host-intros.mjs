/**
 * Records each host's setup intro with the real voice, through the voice
 * service. The words and voice ids come from src/modules/host/hosts.ts, and
 * the key from ELEVENLABS_API_KEY in .env.local. Nothing here runs in the app.
 *
 *   node scripts/voice-host-intros.mjs list
 *       The voices on the account, to pick from.
 *   node scripts/voice-host-intros.mjs try <hostId> <voiceId> [<voiceId> ...]
 *       Reads that host's intro in each voice, into audition/, to compare by ear.
 *   node scripts/voice-host-intros.mjs make
 *       Records every host that has a voiceId, into public/audio/hosts/.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { HOSTS } from "../src/modules/host/hosts.ts";

const ROOT = join(import.meta.dirname, "..");
const API = "https://api.elevenlabs.io/v1";
const MODEL = "eleven_multilingual_v2";

function apiKey() {
  const env = readFileSync(join(ROOT, ".env.local"), "utf8");
  const key = env.match(/^ELEVENLABS_API_KEY=(.*)$/m)?.[1]?.trim();
  if (!key) throw new Error("ELEVENLABS_API_KEY is empty in .env.local");
  return key;
}

async function call(path, init = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { "xi-api-key": apiKey(), "content-type": "application/json", ...init.headers },
  });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return res;
}

function host(id) {
  const h = HOSTS.find((x) => x.id === id);
  if (!h) throw new Error(`No host "${id}". Hosts: ${HOSTS.map((x) => x.id).join(", ")}`);
  return h;
}

async function speak(text, voiceId, file) {
  const res = await call(`/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
    method: "POST",
    body: JSON.stringify({ text, model_id: MODEL }),
  });
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  console.log(file);
}

const [command, ...args] = process.argv.slice(2);

if (command === "list") {
  const { voices } = await (await call("/voices")).json();
  for (const v of voices) {
    const l = v.labels ?? {};
    console.log([v.voice_id, v.name, l.gender, l.age, l.accent, l.description].filter(Boolean).join(" | "));
  }
} else if (command === "try") {
  const [hostId, ...voiceIds] = args;
  const h = host(hostId);
  const dir = join(ROOT, "audition");
  mkdirSync(dir, { recursive: true });
  for (const voiceId of voiceIds) await speak(h.intro, voiceId, join(dir, `${h.id}-${voiceId}.mp3`));
} else if (command === "make") {
  const dir = join(ROOT, "public", "audio", "hosts");
  mkdirSync(dir, { recursive: true });
  for (const h of HOSTS) {
    if (!h.voiceId) {
      console.log(`${h.name}: no voiceId yet, skipped`);
      continue;
    }
    await speak(h.intro, h.voiceId, join(dir, `${h.id}-intro.mp3`));
  }
} else {
  console.log("Usage: list | try <hostId> <voiceId>... | make");
}
