# Challenge engine

Twelve files. `packs.ts` holds the seven packs and the proof rules, `catalogue.ts` the
challenges themselves, `pick.ts` the season draw, `formats.ts` which formats have a
play screen, `generate.ts` the content a play surface needs, `together.ts` the challenges
that have no score until everybody has answered, `entries.ts` the stamp and the window, `checks.ts` what the
server can decide on its own, `score.ts` the ladder and immunity, `tribes.ts` the
roll-up before the merge, `bunker.ts` dispute review, `season.ts` a live season's
challenges opened on their day and entered on the server.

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

**Not built yet.** Rally clue chains, escape-room puzzle chains, the in-app camera,
and the live map. Those are screens and content rather than rules, so they wait until
there is a screen. The catalogue holds eighteen challenges, thirteen of them from the 82
the sweeps found keepable — see below.

## Owns

`Challenge, ChallengeInstance, Pack, Entry, Standing, ChallengeResult, Dispute`

## Talks to

Game core, Host, Messaging (drops), Finale and sponsors

## Public interface

Import from `@/modules/challenge-engine` only.

```ts
import { openInstance, submitEntry, settleChallenge, aggregateTribes } from "@/modules/challenge-engine";
```

- `pickChallenges(args)` — the whole season's challenges in one pass, seeded on the
  game id. Same contract as `planSeason`: the setup wizard can show the organiser the
  season it would draw, live, and it will still be that season when they confirm.
- `CATALOGUE` / `getChallenge(id)` — the templates.
- `lightSequence(seed)` / `loreRun(seed)` / `hiddenNumber(seed)` / `holdRivals(seed, …)`
  — what a play surface puts on the screen. Here rather than in the components because
  a sequence a player has to tap back has to be the same for everybody in the season
  and replayable when somebody disputes it, and none of that survives being worked out
  in a render.
- `oddRounds`, `cipherPuzzle`, `letterGrid`, `drift` and the rules that go with each
  (`oddSpeed`, `cipherSolved`, `cipherScore`, `wordProblem`, `stepMarker`, `insideRing`)
  — the same for Odd One Out, Break the Code, The Long Word and Steady Hands.
- `hasScreen(format)` / `PLAYABLE_FORMATS` — what can be played. The draw reads it.
- `scoredTogether(format)` — true for the five with no number until everybody is in.
  For those a screen hands over an `Answer`, `readAnswer(args)` checks one straight off
  a phone, and `scoreTogether(entries, challenge, instance)` puts the scores on after the
  deadline. `revealTogether` is what gets read out.
- `captionStage` / `captionsShutAt` / `rankingProblem` — Best Caption's two sittings.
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
- `runAutoChecks(args)` — what the server decides before a person looks: stamp,
  in-app camera, inside the window, location, twist. Returns an `AutoCheck[]`,
  which is what the bunker reads first and what the player is shown.
  - `pending` is a real verdict, not a missing one. The twist check needs a
    vision model, so an entry is accepted, scored and ranked with it still
    outstanding — and the screen says it is outstanding rather than showing a
    guessed tick.
  - A **rule** twist is never auto-passed. Nothing in a photo proves somebody
    counted to three out loud, so that one is `not-applicable` and the panel's
    to judge if anybody raises it.
  - The location verdict is `pending` until a caller supplies `insideZone`.
    The client is not asked: a rally is a list of coordinates in a network tab.
- `anyFailed(checks)` / `anyPending(checks)` / `checksSummary(checks)`.
- `raiseRequest(args)` / `rulePanel(request)` — the bunker.
- `askBunker(args)` / `backRequest(request, args)` / `withdrawRequest(request, by)` —
  the bunker as a season runs it. One player asks and nothing is spent; a second
  player backs it and it goes up, every rule checked again at that moment.
- `hostCallFor(request, entry, instance)` — the host's first call as the server
  makes it: `hostFirstCall`, with the twist read from the entry's own checks, and a
  complaint about the brief sent to the panel, because no stamp can show it.
- `BUNKER_GROUNDS` — the five rules an entry can be said to break, as both sides
  read them. `bunkerStage(request, panelSize)` says where a case is up to without
  saying which way any vote went. `caseRole` says whose side somebody is on.
- `panelShouldRule(request, panel, nowMs, closesAt)` — once everybody on the panel
  has voted, after `PANEL_HOURS` (a full day), or at council, whichever is first.
- `settleWithoutPanel(request, at)` — see the open questions below.
- `duePicks` / `instanceFromPick` / `takeEntry` / `entryIdFor` — a live season's
  challenges. An instance is named by its slot (`p3-0`) and an entry by its
  instance and player, so two clocks open one instance and nobody enters twice.
  `takeEntry` stamps with the server's clock and the phone's own date and time.

## The draw

Eight filters in order, and none of them is a preference: a play screen for the format,
pack (core is always in scope), slot, format and season unit, roster, photo consent, not already played, and
a family cooldown of three periods. What survives is scored on spread — an unused
family, an unused format, a ticked pack over core, effort balanced inside a period,
and the season-aware ones pushed past the merge, since a question about what has
already happened is worthless in week one.

When the pool runs dry it relaxes the family cooldown, then allows a rematch after
two periods, and only then repeats something from last period. A rematch is a feature
and not a failure — the show does it on purpose, and the players who did badly the
first time have a story — but it is announced as one, and the organiser is told at
setup rather than finding out in week six.

**Two divergences from the proposal**, both because applying it literally breaks its
own seed set:

- A quick-fire is capped at ten minutes and auto-judged. The proposal also bars media
  outright and caps it at six, which makes A37 unpickable — it is auto-scored, ten
  minutes, and quick-fire is the only slot the catalogue gives it. Media is left to
  the consent filter, which is the step that exists for it.
- `players.min` is checked against a **side**, not the game. Before the merge a
  challenge runs once per tribe, so a challenge wanting eight players needs eight on
  a side. The proposal checks it against the number still in, which passes a group
  challenge into a tribe half that size.

## The screens

`/play` lists the catalogue and `/play/[id]` plays one. All eighteen challenges have a
surface. One component per `ChallengeFormat` is the bulk of the client work, and it is why
`format` is a closed union: anything not on the list is not shippable.

`PLAYABLE_FORMATS` is the list of formats with one. The draw refuses anything that is not
on it, and `Surface` in `ChallengePlay.tsx` does not compile unless everything on it is
drawn, so a live season cannot be dealt a challenge nobody can play. A new format goes on
the list in the same change as its screen.

Two of them have something worth knowing:

- **The Long Word checks words on the phone** against `public/words/english.txt`, which
  is 110,980 words of three to sixteen letters with no names in it. Only that screen
  fetches it. It is made from the `wordlist-english` package and the notice beside it,
  `public/words/COPYRIGHT.txt`, has to stay with it.
- **Steady Hands works without a tilt sensor.** A phone that will not say which way it is
  tipped is steered with a finger on the ring instead. Left alone the marker is gone in a
  few seconds, so nobody wins by putting the phone down on a table.

The screens decide nothing. A surface hands a number to `submitEntry`, `scoreEntry`
and `settleChallenge` and renders what comes back; it does not know which way its mode
ranks or who ends up safe.

Two rules bite here and both are in the conventions. The clock is read through
`nowMs` and `nowISO` in a handler, never in a component — the React purity rule
rejects a bare `Date.now()` anywhere inside a component, event handler or not, because
it cannot tell the handler will not run during a render. And nothing sets state in an
effect: the hold's ticker starts from a finger going down, and its effects only clean
up and listen.

## Scored together

Five challenges have no score until everybody has answered: Who Said What, Best Caption,
Secret Allocation, Split the Difference and Read the Room. Their entry is stored with an
`answer` and no score. The score is worked out from everybody's answers each time it is
read after the deadline, and it is never stored, so there is nothing to keep in step.
Before the deadline nothing that would give an answer away leaves the server.

- **One pot, two ladders.** Exile Island does the same challenge, so its answers count
  towards the average, the group's order and the caption ranking. It is still ranked on
  its own ladder. Shots are the exception: you can only shoot at somebody on yours.
- **An answer the bunker strikes still counts for everybody else**, and its owner has no
  score. Taking it out would move everybody's result after it had been read out.
- **A caption is written, then ranked.** Captions shut halfway through the window and the
  ranking runs to the deadline. They are shown with no names on, and they go through the
  same word filter as the chats. You rank at least three, best first, and somebody who
  wrote one and never ranked goes below everybody who did both.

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
- **An entry that was not finished ranks below every one that was**, whatever its number
  says. Going over in Closest Without Going Over is the plain case.
- **Who Said What asks inside the challenge.** Eight quick ones about yourself, then your
  guesses about the others. Nobody has to fill anything in at signup. Les's call,
  16 December 2026.
- **Best Caption's captions shut halfway** and the rest of the window is for ranking them.
  Les's call, 16 December 2026.
- **Secret Allocation is shooting at each other.** Three plates, three shots, most plates
  left wins, and the reveal says who shot whom. Les's call, 16 December 2026.
- **The Long Word's list is a published one** and not our own. Les's call, 16 December
  2026.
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

- **The seed set is eighteen, thirteen of them from the sweeps' 82.** Writing out the
  rest is content work, and the draw warns in amber whenever the pool cannot cover a
  season.
- **Five sweep ids are still owed.** A04 Decoy Mosaic, A07 The Long Story, A16 First
  to the Buzzer, A43 Stand Your Ground and A78 Sabotage were pencilled in here as the
  fix for the immunity gap. They have not been written, because the sweeps are not in
  this repository and a one-line name is not enough to write a challenge from. The
  gap was closed with A83–A87 instead, numbered past the end of the sweeps so that
  importing the real five later collides with nothing. If the sweeps arrive, these
  five ids are still open.
- **Twelve players is the thin case now.** At 20 and 30 players an eight-week season
  draws seven different immunity challenges. At 12 it still draws one rematch in
  about half of seeds, because `players.min` takes Secret Allocation (6) and Read the
  Room (5) off the table once the sides have shrunk. Lowering those minimums would
  make the number look better and the challenges worse, so they stand.
- **A02 Pairs in the Sand is an addition.** The proposal's six list A01 against
  `fastest`, but A01's own catalogue entry scores on the round reached, which is
  `progress`. Without A02 the seed set never exercises a timed challenge at all.
- **Where a baseline comes from is still open.** How a missing one is *ranked* is
  not: where no player has a mark the whole field is ranked raw, and where only some
  have marks a player without one is treated as having matched their own baseline,
  neither rewarded nor punished, because a raw duration and a proportion are not
  comparable numbers. Les's call, 10 December 2026. What is unanswered is whether a
  mark is set at signup, set the first time a physical challenge lands, or dropped in
  favour of peer-voted technique.
- Nothing reads these rules off the setup screen yet. They are function arguments,
  not season settings, and they should probably become both.
- A challenge has no result event in the plan. The immunity result decides who cannot
  be voted out and the planner has no slot for it — open in the PRD, and the reason
  `settleChallenge` is called by a caller that knows the time rather than scheduling
  itself.
- **A case the stamp cannot settle, with no panel yet, stands.** Fewer than three are
  out in the first week or two, so there is nobody to rule. The entry stands and the
  request is spent, the same as a tie: the burden is on the team that raised it, and
  a dispute is settled before council rather than held until a panel exists. This
  follows from the 6 December rules rather than being one of them, so it is Les's
  to confirm.
- **An entry goes to the bunker once.** A second request about an entry that has
  already been ruled on is refused. `checkRequest` has always worked this way; it is
  written down here because the screens now make it visible.
- **The score is the phone's**, for everything that is not scored together. The play
  surfaces run on the phone and the server takes the number they produce. So closing
  Break the Code and opening it again restarts its clock. The bunker is the check on it, which is why every
  entry carries its own checks and the stamp is the server's clock.
- **Results are read out at the deadline.** Nobody sees the ladder until then, and
  that is also when an entry can go to the bunker. Requests stop when the period's
  council starts.
- Scoring a judged type by player vote reuses none of the voting module yet. It
  probably should: a creative challenge judged by a vote is a council with a
  different question.

## Tests

`npm test` covers the window and the stamp, the twist draw, every mode's direction,
the fairness rule, the tie-break cascade, the three ways immunity can land, the tribe
roll-up against 10 v 9, the draw (determinism, the filters, the fallbacks and the
amber warnings), the bunker (the rules, and the ask–back–panel flow in
`bunker-flow.test.ts`), and a live season's instances and entries. `screens.test.ts`
covers what the play screens put up and how they score it, and that the draw never deals
a format with no screen. `together.test.ts` covers the five scored on everybody's answers.

`src/lib/firebase/__tests__/together.emulator.test.ts` runs those five against the
database emulator: answers in, captions shut and ranked, both ladders, and a bad answer
turned away.

`src/lib/firebase/__tests__/bunker.emulator.test.ts` runs it against the database
emulator: a challenge opens on its day, four players enter, an entry goes to the
bunker, a teammate backs it, the host calls it, the panel rules, and the host's
lines land in the host channel.

`src/__tests__/season-walk.test.ts` runs a whole eight-week season through the real
draw and the real catalogue: plan, draw, open, submit, score, immunity, council,
jury, winner.
