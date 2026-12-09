# Challenge engine

Five files. `packs.ts` holds the seven packs and the proof rules, `entries.ts` the
stamp and the window, `score.ts` the ladder and immunity, `tribes.ts` the roll-up
before the merge, `bunker.ts` dispute review.

Built to the shape in [the engine proposal](../../../docs/challenges/engine-proposal.md),
which the research sweeps settled on: three types rather than one, twelve scoring
modes, and the fairness rule as a modifier rather than a mode of its own.

The score itself comes from outside. The app scores what it can and a judged type
like a creative challenge is scored by a vote or the organiser; either way it arrives
here as a number. What this module owns is what a set of numbers *means* — which way
the mode ranks, how a dead heat is separated, who cannot be voted out, and whether an
entry stands at all.

## Three types, not one

The thing most easily confused, so it gets three names:

| Type | What it is |
| --- | --- |
| `Challenge` | The template. Reference data, written in-house, drawn by a netball club in Bendigo and an accounting firm in Perth alike. |
| `ChallengeInstance` | This challenge, this season, this period. Carries the twist and the seed. |
| `Entry` | One player's go at an instance. |

The twist and the seed do not exist on an instance until `openInstance` runs. That is
the point: a twist readable in advance is a twist somebody has already filmed for.

## Responsible for

- Challenge packs and challenge types
- Deadlines and the window an entry can be taken in
- Photo stamping: season, instance, player, date, time, GPS
- A twist drawn when the instance opens, so nothing can be pre-made
- The ladder: which way each mode ranks, and what separates a dead heat
- The PRD's fairness rule, as `normalise: "personal-best"`
- Immunity, including when nobody finishes
- Rolling individual results up into a tribe result before the merge
- Bunker disputes: team raises, host first call, panel of everybody who is out

**Not built yet.** `catalogue.ts` and `pick.ts` — the challenge data itself and the
seeded draw that fills a season's slots without repeating a family. Both need the
catalogue's 82 keepers written out as data and two of the decisions below. Also rally
clue chains, escape-room puzzle chains, the in-app camera, and the live map. Those are
screens and content rather than rules, so they wait until there is a screen.

## Owns

`Challenge, ChallengeInstance, Pack, Entry, Standing, ChallengeResult, Dispute`

## Talks to

Game core, Host, Messaging (drops), Finale and sponsors

## Public interface

Import from `@/modules/challenge-engine` only.

```ts
import { openInstance, submitEntry, settleChallenge, aggregateTribes } from "@/modules/challenge-engine";
```

- `openInstance(args)` — draws the twist, freezes the field, lets entries in.
- `drawTwist(challenge, seed)` — seeded, so every player in the season gets the same
  one and it can be replayed afterwards.
- `stampEntry(args)` — the stamp. Takes the phone's own local date and time, because
  the only device that knows the player's timezone is the player's.
- `checkEntry(args)` / `submitEntry(args)` — the proof rules. Pure, so a screen can
  tell a player before they waste a take.
- `rankEntries(entries, options)` — the ladder, with the fairness rule and the
  tie-break cascade. Returns the standings, what broke each tie, and any new personal
  bests for the caller to keep.
- `settleChallenge(args)` — the ladder plus who is immune plus what the host says.
- `aggregateTribes(args)` — individual results rolled up per tribe.
- `hostFirstCall(entry, instance, options)` — the host checks the stamp, the GPS and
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
- **A player who never submitted is a state, not a score.** They rank below every
  entry, in a block, and can never win immunity. Scoring them zero would sometimes
  put them above a negative score, and somebody who tried and did badly is always
  above somebody who did not try.
- **A dead heat on immunity is separated, not shared.** The planner has already
  fixed how many torches go out, so two immune players change the council maths.
  The cascade is the mode's own secondary, then whoever did it when it dropped, then
  reputation, then a seeded draw announced as a draw. A challenge that awards no
  immunity shares instead.
- **The fairness rule is a modifier, not a mode.** `normalise: "personal-best"` ranks
  on how far a player beat their own previous mark, so build, age and fitness do not
  decide a season. It applies to `highest` and `longest` and nothing else.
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

Each is an argument with a documented default rather than a guess baked into the
code. The first two follow the proposal's recommendation and still need a yes.

| Rule | Default | Why it is open |
| --- | --- | --- |
| nobody finishes | best scored → best partial → unawarded only if nothing came in | "What happens if nobody completes a challenge?" is an open question in the PRD. Of 82 keepers, 60 score automatically, so "nobody completed it" nearly always means "nobody opened the app" — a different problem from "everybody tried and failed", and worth splitting three ways |
| `tiePolicy` | `break` on immunity, `share` otherwise | Nothing in the PRD covers a dead heat at the top. Sharing does not punish two equally good players, but it shrinks a vote pool the planner has already sized |
| `normalise` | `raw` on the template | Which challenges are scored on improvement is a call per challenge, and the baseline question below is not settled |
| `aggregate` | `mean-of-best-n` | The PRD asks whether a tribe left at 10 v 9 gets an advantage. Best-of-n makes the question disappear, but nothing has said so |
| `total` (bunker requests) | 3 | "What going to the bunker should cost" is its own open discussion: a limited number, a wagered stake, or both |

`DEFAULT_AGGREGATE` and `DEFAULT_REQUESTS_PER_TEAM` are exported so there is one
place to change each when the call is made.

## Still open

- **`catalogue.ts` and `pick.ts`.** The proposal's step one is six seed challenges and
  a seeded season-wide draw that avoids repeating a family inside three periods. The
  rules here are ready for it; the data is not written.
- **The personal-best baseline.** Where no player has a mark the whole field is ranked
  raw, which is internally fair. Where only some have marks, a player without one is
  treated as having matched their own baseline, because a raw duration and a
  proportion are not comparable numbers. The proposal leaves that case open and this
  is a reading, not a decision.
- Nothing reads these rules off the setup screen yet. They are function arguments,
  not season settings, and they should probably become both.
- A challenge has no result event in the plan. The immunity result decides who cannot
  be voted out and the planner has no slot for it — open in the PRD, and the reason
  `settleChallenge` is called by a caller that knows the time rather than scheduling
  itself.
- Scoring a judged type by player vote reuses none of the voting module yet. It
  probably should: a creative challenge judged by a vote is a council with a
  different question.

## Tests

`npm test` covers the window and the stamp, the twist draw, every mode's direction,
the fairness rule, the tie-break cascade, the three ways immunity can land, the tribe
roll-up against 10 v 9, and the bunker.
