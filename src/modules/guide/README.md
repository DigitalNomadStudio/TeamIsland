# Guide

Finn, the guide. Welcomes a new player, explains the game in a minute or two,
then hands over to the host the organiser picked. Finn is not a host: Finn
never runs a night, never scores, and never speaks once the season is going,
except when a player asks to hear the rules again.

## Responsible for

- The NPC guide: onboarding in a minute or two, then hand over to the chosen host
- Help screens, empty states, error messages, loading screens (later, PRD "Later" row)
- The face of the brand on the website and app store listing

## Owns

`GuideBeat`, `GuideSeason`, the onboarding script

## Talks to

Host (hand-over, guardrails), Game core (a season's setup)

## Public interface

Import from `@/modules/guide` only.

```ts
import { onboardingScript, guideSeasonFrom, scriptSeconds, recordingScript } from "@/modules/guide";
```

- `onboardingScript(season, host)` — every beat in order, hand-over last. Pass
  `guideSeasonFrom(setup)` for a real season, `{}` for the standard one, and
  `null` for the host when nobody has picked one yet.
- `onboardingBeats(season)` / `handOverBeat(host)` — the two halves on their own.
- `scriptSeconds(beats)` — how long it takes to say aloud, at `WORDS_PER_MINUTE`.
- `recordingScript(beats)` — the whole thing as text, for whoever records it.

The screens are `src/components/guide/`. A new player lands on
`/season/[id]/guide` straight after taking a spot, and Finn hands them on to the
departure lounge. `/guide` is the same walk-through for anybody, with both hosts
at the hand-over.

## Decisions baked in

- **Our own character**, designed from scratch. Never a copy of any film or game
  character. `GUIDE` in the host module holds the name and catchphrase.
- **One to two minutes, tested.** The timing test fails if any season's script
  runs under 60 or over 120 seconds spoken.
- **Finn fits the season.** Nightly seasons say "every night" and drop the
  weekend quick-fire; junior seasons never mention private chats; Exile Island
  only promises a way back when the season has one; the finale counts the
  finalists the season actually has.
- **Every beat has a plain takeaway**, so a player who skims the joke still gets
  the rule. The joke is always Finn, never the player.
- **Finn's words pass the host guardrails** with no hits at all, the same bar
  the written host lines meet.
- **Skip is always there.** Nobody who has played before sits through it twice.
- **No voice yet.** The lines are written to be read aloud as they stand, and
  `FINN_VOICE` is the direction for whoever records them. A recording slots in
  the way the host intros do, under `public/audio/`.

## Still open

- Finn's voice: recorded, or not at all.
- Help, empty, error and loading screens, which the PRD puts after the pilot.

## Tests

```bash
npm test
```
