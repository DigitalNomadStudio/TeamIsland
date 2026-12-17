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
- `everyGuideLine(hosts)` / `lineAudioSrc(line)` — every line any season can
  make Finn say, and where its recording lives.

- `TOUR_STOPS` — the look around: ten stops in the order a season
  runs, in plain words, for somebody who has not joined anything. The front page shows
  them, `src/components/look/` draws them.
- `headsUpMessage(link)` — what an organiser sends the group before there is
  anything to join.

The screens are `src/components/guide/`. A new player lands on
`/season/[id]/guide` straight after taking a spot, and Finn hands them on to the
departure lounge. `/guide` is the same walk-through for anybody, with both hosts
at the hand-over.

## Decisions baked in

- **Our own character**, designed from scratch. Never a copy of any film or game
  character. `GUIDE` in the host module holds the name and catchphrase.
- **Finn, not Neil.** Les's call, 14 December 2026. The guide in the film the
  internal pitch mentions is called Nigel; with the same job and the same
  looping gag, "Neil" would read as a copy. The register is free, the
  character is not, so Finn keeps his own name and a voice that sounds nothing
  like that one: Australian, young, bright, a little quick.
- **One to two minutes, tested.** The timing test fails if any season's script
  runs under 60 or over 120 seconds spoken.
- **Finn fits the season.** Nightly seasons say "every night" and drop the
  quick-fire; a season too short for tribe against tribe never mentions it; junior seasons never mention private chats; Exile Island
  only promises a way back when the season has one; the finale counts the
  finalists the season actually has.
- **Every beat has a plain takeaway**, so a player who skims the joke still gets
  the rule. The joke is always Finn, never the player.
- **Finn's words pass the host guardrails** with no hits at all, the same bar
  the written host lines meet.
- **Skip is always there.** Nobody who has played before sits through it twice.
- **Finn's voice is Peter**, a young, upbeat Australian from the voice
  service's library (`FINN_VOICE_ID`). Les's call by ear, 14 December 2026,
  over five others including his own clone.
- **One recording per line**, because the words change with the season. Each
  file is named from its words (`lineAudioSrc`), so a changed line has no
  recording until it is made again, and the test that every line has one
  fails until it is. Record with `node scripts/voice-guide.mjs make`.
- **Finn talks only when asked.** "Hear Finn" reads the beat on screen, then
  every beat after it, until it is turned off. One voice at a time: a host's
  intro stops Finn, and Finn stops a host.
- **"Official island NPC"** is in the introduction for the gamers. Everyone
  else hears a guide who has been here a while.

## Still open

- Help, empty, error and loading screens, which the PRD puts after the pilot.

## Tests

```bash
npm test
```
