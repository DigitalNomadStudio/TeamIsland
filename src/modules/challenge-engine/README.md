# Challenge engine

Four files. `packs.ts` holds the seven packs and the proof rules, `entries.ts` the
stamp and the window, `scoring.ts` the ladder and immunity, `bunker.ts` dispute
review.

The score itself comes from outside. The host scores what it can and a judged type
like a creative challenge is scored by a vote; either way it arrives here as a
number. What this module owns is what a set of scores *means* — who cannot be voted
out, and whether an entry stands at all.

## Responsible for

- Challenge packs and challenge types
- Deadlines and the window an entry can be taken in
- Photo stamping: season, challenge, player, date, time, GPS
- A random twist on the day, so nothing can be pre-made
- Scoring and immunity
- Bunker disputes: team raises, host first call, panel of everybody who is out

**Not built yet.** Rally clue chains (GPS and QR unlock, one stop at a time),
escape-room puzzle chains, the in-app camera itself, and the live map showing roughly
how far along the others are. All four are screens and content rather than rules, so
they wait until there is a screen to put them on.

## Owns

`Challenge, Pack, Entry, Dispute`

## Talks to

Game core, Host, Messaging (drops), Finale and sponsors

## Public interface

Import from `@/modules/challenge-engine` only.

```ts
import { submitEntry, awardImmunity, raiseRequest, rulePanel } from "@/modules/challenge-engine";
```

- `twistFor(challengeId)` — the twist for the day, seeded on the challenge so every
  player gets the same one and it can be replayed afterwards.
- `stampEntry(args)` — the stamp. Takes the phone's own local date and time, because
  the only device that knows the player's timezone is the player's.
- `checkEntry(args)` / `submitEntry(args)` — the proof rules. Pure, so a screen can
  tell a player before they waste a take.
- `awardImmunity(args)` — who cannot be voted out, with the ladder behind it.
- `hostFirstCall(entry, challenge, options)` — the host checks the stamp, the GPS and
  the twist and nothing else. Anything it cannot judge returns `unclear` and goes to
  the panel.
- `raiseRequest(args)` / `rulePanel(request)` — the bunker.

## Decisions baked in

- All challenges are written in-house. No coach-written or player-submitted
  challenges, so there is no moderation pipeline to build.
- In-app camera only. A gallery upload is refused, not scored low.
- **The stamp is what counts, not the upload.** An entry taken before the deadline
  that finishes uploading after it still counts. A player on a bad signal has not
  cheated, and the stamp is the thing we trust.
- A twist the host cannot judge goes to the panel rather than being guessed at.
- The bunker is never one player's: somebody raises it and somebody else backs it.
  Before the merge that is your tribe, and the entry has to be the *other* tribe's.
  After it, any two of the remaining players. Decision, 6 December 2026.
- A tie in the bunker leaves the entry standing. The burden is on the team that
  raised it.
- A bunker request that is upheld comes back to the team, so good judgement costs
  nothing and a fishing expedition runs the team dry. Decision, 6 December 2026.
- The panel is everybody who is out, Exile Island and jury alike, and it opens at
  three. Counting Exile opens it around week two instead of week six.
- The host presents a verdict and never decides one.
- Every random step takes a seed, so a twist or a draw can be replayed and audited.

## Rules that are parameters, not decisions

Four things this module needs are not settled, so each is an argument with a
documented default rather than a guess baked into the code.

| Rule | Default | Why it is open |
| --- | --- | --- |
| `noCompletion` | `unawarded` | "What happens if nobody completes a challenge?" is an open question in the PRD: unawarded, or to the best partial attempt |
| `tie` (immunity) | `share` | Nothing covers a dead heat at the top. Sharing is the reading that does not punish two players for being equally good, but it shrinks the vote pool |
| `perTribe` immunity | on the challenge | Pre-merge both tribes council, so immunity cannot be a tribal prize. The walkthrough reads it as the best individual in each tribe and the PRD has never said so |
| `total` (bunker requests) | 3 | "What going to the bunker should cost" is its own open discussion: a limited number, a wagered stake, or both |

`DEFAULT_NO_COMPLETION`, `DEFAULT_IMMUNITY_TIE` and `DEFAULT_REQUESTS_PER_TEAM` are
exported so there is one place to change each when the call is made.

## Still open

- Nothing reads these rules off the setup screen yet. They are function arguments,
  not season settings, and they should probably become both.
- A challenge has no result event in the plan. The immunity result decides who cannot
  be voted out and the planner has no slot for it — open in the PRD, and the reason
  `awardImmunity` is called by a caller that knows the time rather than scheduling
  itself.
- Scoring a judged type by player vote reuses none of the voting module yet. It
  probably should: a creative challenge judged by a vote is a council with a
  different question.
