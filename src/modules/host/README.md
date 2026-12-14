# Host

The host is a job list with a personality painted over it. `duties.ts` holds the
nineteen moments it speaks, `hosts.ts` holds the two voices, and `guardrails.ts`
stops either of them saying something that costs us the trademark position.

Neither half knows about the other, which is what makes a host swap a swap of
words rather than a new build — the same rule the islands follow.

## Responsible for

- Host avatars, voices and personalities
- Announcing challenges, scoring what it can, recapping the drama
- Running tribal council
- The host picker at setup
- What the host may never say, enforced on every generated line

Not responsible for chat safety. Abuse detection and moderation live in Messaging
and Admin. See [docs/chat-safety.md](../../../docs/chat-safety.md).

## Owns

`Host, HostDuty`

## Talks to

Every module, as the narrator

## Public interface

Import from `@/modules/host` only.

```ts
import { HOSTS, getHost, GUIDE } from "@/modules/host";
import { HOST_DUTIES, getDuty, judgementDuties, bigScreenDuties } from "@/modules/host";
import { checkHostLine, safeHostLine } from "@/modules/host";
import { speak, writtenLine, buildHostPrompt, type LineWriter } from "@/modules/host";
import { hostBeats, dueHostBeats, hostCouncilFrom } from "@/modules/host";
```

- `getDuty(id)` — one of the nineteen duties: what it is handed, what it produces,
  what it must never say, and the hand-written line that ships when the model
  cannot.
- `judgementDuties()` — the three that have to reach a model. Every one of them
  fires a known number of times at known moments, so a season can be priced.
- `bigScreenDuties()` — the beats the paired screen plays big. The phone stays the
  private surface.
- `safeHostLine(generated, fallback)` — **the only way a host line should reach a
  player.** Returns the model's line if it passes, the fallback if it does not.
- `checkHostLine(line)` — the check on its own, for tests and tooling.
- `speak({ host, duty, key, facts, writer })` — say one line. A judgement duty
  with a writer and something to go on asks the model; everything else is the
  host's written line. Either way it goes through `safeHostLine`, and a model
  that is down, slow, refuses or trips the guardrails gets the written line.
- `dueHostBeats(input, nowMs)` — which beats of the week are due: challenge
  drop, deadline nudge, immunity result, recap, council opening, the reading
  and the torch. Pure, like the notices: the caller records each beat's `key`
  so nothing is said twice.

## The model

`LineWriter` is passed in, so this module never touches the network. The
server's is `getLineWriter()` in `src/lib/host/writer-server.ts`, and it is null
unless `ANTHROPIC_API_KEY` is set. No key, no calls, no charge: the season runs
on written lines, the same way the app runs with no database.

On the server, `/api/tick` calls `hostSeason` (`src/lib/firebase/host-server.ts`)
every minute. It claims each due beat in `seasons/{id}/hostBeats` and posts the
line to the host channel. The nudge stays a notification and the reading stays
on the council screen, so each beat has one home.

**What a season costs.** Only the judgement duties reach the model. A Classic
season of 20 has 7 immunity results, 7 recaps and under one bunker first call:
about 15 calls. Each is roughly 1,000 tokens in (who the host is, the duty, the
facts) and up to 500 out at low effort.

| Model | Per call | Per season |
| --- | --- | --- |
| Opus 5.5 (the default) | about 1.5 cents | 20 to 65 cents |
| Sonnet 5.5 | under 1 cent | 10 to 30 cents |
| Haiku 5.5 | a twentieth of a cent | under 2 cents |

US dollars, at list prices on 14 December 2026. Against $100 a season from 20
players, even the dearest is under 1%. Change it with `HOST_MODEL`, no build.

Scoring photo entries by model is not wired here. If it is, it is the big line:
roughly 200 to 280 calls a season, about $4 to $6 on Opus 5.5.

## The week

`week.test.ts` walks a planned week a minute at a time with nobody voting and
nobody typing, the council running on its own tie-break, and checks every duty
speaks once for each thing it is about, in order, on the minute its moment
comes, with a line that passes the guardrails. `host.emulator.test.ts` does the
same through the real tick code against the database emulator.

On the real site, the nudge and the immunity result wait on entries and scores
being saved where the server can read them. Until then the tick passes neither,
and the host says neither, rather than claim a score it does not have.

See [docs/host-duties.md](../../../docs/host-duties.md) for the spec and the
reasoning.

## Decisions baked in

- **One host ships for the pilot.** The picker comes after.
- **Duty is structure, personality is data.** Adding a host is a row in `hosts.ts`.
- **The guardrails fail closed.** A banned term drops the line and the duty's
  fallback ships. A filter that only logs is not a filter.
- **Every duty has a fallback**, because "nobody has to host" only holds if the
  season still runs when the model does not.
- **Each host has a setup intro.** `intro` is the script and `introAudio` the
  recording under `public/audio/hosts/`. The organiser taps listen on the picker
  and hears the same take every time. Chosen by ear 13 December 2026: Hollis is
  Daniel, Vela is Lily, from the voice service's own voices. Change the words or
  the `voiceId`, then run `node scripts/voice-host-intros.mjs make`.
- **The host makes the bunker first call and never the verdict.** Two duties, not
  one, because collapsing them is how the host ends up overruling the panel.
- **An evacuation is not an elimination.** Flat, short, no reason given.
- **Banned terms are stored in ROT13** so the show's words stay out of the repo,
  as CLAUDE.md requires, while the filter still works.
- **Chat safety is not the host's.** Settled 7 December 2026. A word list on write
  and the report button catch abuse; a person handles it. The host is neither the
  detector nor the moderator, and no duty is addressed to the organiser. A removal
  still reaches the players through `evacuation`, which already must never say why.

## Still open

- **Can the host name a slow player in the host channel?** Taken as no.
- **Is a filter list the one place the show's name may appear in the code?** It is
  ROT13 there now to honour CLAUDE.md literally.
- **Which model.** Opus 5.5 is wired as the default and costed above. Nothing is
  called until Les sets the key. Which model scores photo entries is a separate
  question for the challenge engine.

## Tests

```bash
npm test
```
