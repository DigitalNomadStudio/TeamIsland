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
- Which model does the scoring. Every duty's call count is known and bounded; the
  per-token figure is not.

## Tests

```bash
npm test
```
