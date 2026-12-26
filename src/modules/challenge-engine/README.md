# Challenge engine

`packs.ts` holds the seven packs and the proof rules, `catalogue.ts` the
challenges themselves, `pick.ts` the season draw, `generate.ts` the content a play
surface needs, `whosaid.ts` the hundred questions and both parts of Who Said
What, `group.ts` the other two made of the other players (what they wrote, who they picked as a target), `together.ts` taking and scoring the answers of the four challenges nobody can score alone, `odd.ts` the grids for Odd One Out, `unique.ts` the questions, answer lists and points for Am I Unique, `pattern.ts` the twenty puzzles for Crack the Pattern, `words.ts` the letters and the word check for The Long Word, `fire.ts` the board for Carry the Fire, `ropes.ts` the tangle for Untangle the Ropes, `bridges.ts` the islands for Build the Bridges, `eels.ts` the pool for Free the Eels, `crabs.ts` the beach for Hidden Crabs, `treasure.ts` the map and the digs for Buried Treasure, `dig.ts` a whole tribe digging on it in a season, `shells.ts` the hunt and the deal for Shell Dig, `goes.ts` having three goes with the
best one counting, `levels.ts` how hard a challenge is, `entries.ts` the stamp and the window, `checks.ts` what the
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
there is a screen. The catalogue holds twenty challenges, fifteen with a play screen, against the 82 the sweeps
found keepable — see below.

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
- `lightSequence(seed)` / `loreRun(seed)` / `hiddenNumber(seed)` / `crabSpots(seed)`
  — what a play surface puts on the screen. Here rather than in the components because
  a sequence a player has to tap back has to be the same for everybody in the season
  and replayable when somebody disputes it, and none of that survives being worked out
  in a render.
- `fireBoard(seed)` / `torchesLit(board, pieces)` / `boardSeed(instance, playerId)` — Carry
  the Fire. A tribe playing as a side shares a board. Anywhere else each player gets their
  own, the same size with the same number of torches, so a picture of an answer is no use.
  Every board can be worked out without a guess (`needsNoGuess`). It has `noTwist` and
  `oncePerSeason`, the two flags for a challenge that is the same game every time.
- `levelFor(challenge, { level, easier })` / `levelOf(instance)` — how hard it is. See
  [Levels](#levels).
- `peerQuiz`, `captionScores`, `targetCounts`, `targeted` — Who Said What, Best Caption and Who's the
  Target. They take player ids and don't care whether the people are real. Only the
  pretend group is wired up: a live season shows "isn't ready" for these three, because
  nothing yet collects the real answers, captions or votes.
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
- `settleWeek(args)` — what the week decides: which tribe goes to council, who cannot be
  named there, and who won the go at the secret puzzle for a hidden idol.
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

Seven filters in order, and none of them is a preference: pack (core is always in
scope), slot, format and season unit, roster, photo consent, not already played, and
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

## Levels

`LEVELS` in `levels.ts` is the one list, easiest first: easy, medium, hard. Medium is the
default, and it is what every game was before there were levels.

- **The game says what a level means.** `ROPE_LEVELS` and `FIRE_LEVELS` have a row each for
  the levels they offer, and the challenge's `levels` in the catalogue is read off that
  table, so the two can't disagree. A challenge with no `levels` ignores all of this.
- **`levelFor` decides, in one place.** A level picked on purpose stands as picked. Otherwise
  it is the challenge's own `level`, or medium, and one easier than that in a junior season
  (`setup.junior`) if the game has one. Nothing in season setup picks a level yet.
- **It is fixed when the instance is made**, on the server, as `instance.level`, so everybody
  gets the same. Read it with `levelOf`. An instance without one plays at medium, even if
  the challenge's own level has been changed since.
- **Medium never moves.** The same seed deals the same medium board it always did, and a
  test holds it to that, because a running season deals its boards again on every look.

| | Easy | Medium | Hard |
|---|---|---|---|
| Untangle the Ropes | 10 knots, 14 ropes | 14 knots, 21 ropes | 17 knots, 26 ropes |
| Free the Eels | 7 by 9, 11 eels | 9 by 11, 18 eels | 12 by 16, 30 eels, and few free at once |
| Hidden Crabs | 6 by 6 | 8 by 8 | 9 by 9 |
| Carry the Fire | 5 by 6, 9 torches | 6 by 8, 14 torches | 6 by 9, 16 torches |

To change how hard a challenge usually is, set `level` on it in the catalogue. To give
another game levels, make it a table and read `levels` off it. To add a level, put it in
`LEVELS` in its place, name it, and add a row to each game that should have it. Anything
that builds a board again to check a score has to pass it `levelOf(instance)`. The phone
keeps the time for the two games above, so nothing does yet.

## The screens

`/play` lists the catalogue and `/play/[id]` plays one. Every challenge the draw can deal
has a surface that works in a real season. The three that still don't are Who's the
Target (`allocation`) and Shell Dig (`shell-dig`): they
play with pretend players, and in a real season the screen says they aren't ready.
One component per `ChallengeFormat` is the bulk of the client work, and it is why
`format` is a closed union: anything not on the list is not shippable.

## Crack the Pattern

A110, Les's idea, 21 December 2026. Twenty picture puzzles, each with one rule. `ORDER`
in `pattern.ts` is the difficulty, easiest first, and a puzzle moves by moving its line.
The first six have four pictures to choose from and are meant to be got by nearly
everybody; the rest have six. The tests work each answer out again from the board alone,
so a puzzle with the wrong answer, or two right ones that look the same, fails the build.
Colour never carries a rule. In a real season a player sees how many they got and not
which, because everybody has the same twenty and somebody else hasn't played yet. `trial`
until Les has marked it.

## Challenges nobody can score alone

Read the Room, Split the Difference, Best Caption, Who Said What and Am I Unique depend on what
everybody else did, so a phone has no number to send. It sends an **answer**
(`Entry.answer`), which sits on the entry with a null score. `scoreTogether` works the
scores out from all of them once the deadline has gone, every time they are asked for,
and nothing keeps them: the board, the week's result and Exile Island's ladder each
call it (or `scoreClosed`) before ranking. Before the deadline nothing that comes back
to a phone gives away whose answer is whose. A caption vote is stored against the
writer, so the board never sends a player their own answer back.

Best Caption and Who Said What come in **two parts**, split at the instance's
`partTwoAt`, halfway to the deadline. Part one is writing a caption, or answering three
questions; part two is voting on the captions with no names on, or saying who said what.
Part two joins the entry part one made, and somebody who missed part one can still do
part two, but either half missing ranks below everybody who did both. "Run it now"
treats the start of part two as a step of its own, so a trial game doesn't skip it.

- **Read the Room.** Six of the others in a starting order of your own, taken round a
  circle so everybody is on the same number of lists. The group's order is everybody's
  lists averaged; you score how many places out you were, fewest wins.
- **Split the Difference.** A whole number from nought to a hundred. Closest to two
  thirds of the average wins (half, with the twist).
- **Best Caption.** Three, two and one points for your favourites. A vote for your own
  counts for nothing, and you never see your own in the pile.
- **Am I Unique** (A109, Les's idea, 21 December 2026). Seven island questions, each
  answered from a full list, so there is no spelling to argue about and no making one
  up. Nobody else picked yours: 100. One other: 50. Two others: 25. More: 10. The twist is
  the same every time (`sameTwist`): not all answers are correct. Three on every
  list are wrong on purpose, to slow people down, and a wrong one scores nothing. `unique.ts` still knows three other
  twists that are not being drawn: same letter, fifteen seconds, own tribe scores nothing.
- **Who Said What.** A question somebody already has is struck out. If two people send
  the same one at once, whoever got there first keeps it and the other's goes in
  without it. Part two is eight of the others' answers, four names each.

The screens decide nothing. A surface hands a number to `submitEntry`, `scoreEntry`
and `settleChallenge` and renders what comes back; it does not know which way its mode
ranks or who ends up safe.

Two rules bite here and both are in the conventions. The clock is read through
`nowMs` and `nowISO` in a handler, never in a component — the React purity rule
rejects a bare `Date.now()` anywhere inside a component, event handler or not, because
it cannot tell the handler will not run during a render. And nothing sets state in an
effect: the crab chase starts from a finger going down, and its effects only clean
up and listen.

## Faraway Friends

A104, tribe against tribe. Each player sends one person they know a link, that person
takes a photo of anything they like, and the distance between the two counts.
Four files: `far.ts` the distance, the day it is open and the adding up, `photo.ts`
taking hidden location data out of a picture, `junior.ts` the junior version and its
switch, and `src/lib/firebase/far-server.ts` the links, the photos and what gets
thrown away.

- `farKm` is a straight line around the globe. `farTally` adds up each tribe's best
  few, as many as the smaller tribe has. No photo is nothing, not a penalty.
- Open `FAR_HOURS` (24) from when it opens. The instance's own deadline, the server's
  window and the link all read the same time. It is never dealt in a season counted in
  nights, in a week too short for a full day, or after the merge.
- The longer of two photos counts, so a second try can't lose anything.
- The contact's position is turned into a distance and a town, and never saved. The player's is
  kept to about a hundred metres and deleted when the challenge closes.
- **What isn't proved.** A phone can be made to lie about where it is. One person
  helping two players is caught by a random number their browser keeps, so another
  phone, another browser or a private tab gets past it. The photo can be of
  anything, so it's there to enjoy and isn't evidence of where it was taken. Not
  paying a stranger is a rule on the brief and nothing checks it. The bunker is the
  check on all of these.
- The nearest town is kept with the photo and read out with it, so a tribe that all leaned
  on one person overseas can be seen. It's looked up in our own list (`@/modules/places`),
  so nobody's position goes to another service. A player taking the photo down doesn't
  take the town with it; the contact deleting it does. Juniors' contacts are family, so no
  town is kept for them.
- **`JUNIOR_APPROVED` is false, and stays false until a child-safety adviser says
  yes.** The junior version isn't in `CATALOGUE`, so no draw can reach it, and the
  server refuses to make a link for it. In it a child's phone is never asked where it
  is: the organiser sets one starting town for everybody. The person asked has to be a
  grown-up in the family, and whoever runs the season sees a photo before any player.

`src/lib/firebase/far-test-server.ts` is the same thing with no season behind it, for trying
on two real phones. It is all the try-out page does: there is no practice round. One signed-in person, one link, one document, all
of it deleted after a day. The one-friend-each check is left out there so phones can be reused.

Left for later, and nothing here is in their way: an exile bonus, closest to a target,
a bonus for continents.

Kept to as few words as it can be. The picture explains it, one tap covers the yes, the
location and the camera, and the rest is folded under "What happens to my photo?".

## Buried Treasure

A107, tribe against tribe, and the first challenge where a tribe plays on one board. `treasure.ts`
makes the map and says what a dig tells you.

- **In a season** the rules are `dig.ts` and the server is `src/lib/firebase/treasure-server.ts`:
  - each tribe's map is on the server, made from a secret written nowhere else, and no phone reads it. A phone
    gets the holes, both counts, and the nearest bag from a hole that player dug. Exile Island has its own map;
  - `digTimes` lands one dig when it opens and the others at the next of 8 am, noon and 7 pm, at least three
    hours apart, with a buzz. Unused digs keep;
  - whoever just dug can't dig next, because they can see the bag. That is let go when nobody else has a dig,
    or more have landed since, so a tribe is never stuck behind somebody who isn't there (`digTurn`);
  - two people digging at once both count. On the same square the second keeps their dig;
  - a message sent from the map keeps the hole it was counting from. Tapping it turns that hole gold, and the
    gold square stays put while somebody has a square picked;
  - the first tribe to find every bag closes it for both, there and then. Otherwise `rankDigs` gives it to more
    bags, then to whoever got there first. An entry's score is the bags that player dug.
- **Only the digger sees the nearest bag**, on their own map, and somebody else has to dig it. They put the
  way there into words themselves. `directions` does that for the pretend mates, like an old treasure map:
  "2 steps north-west, then 1 step north".
- **Everybody counts from one highlighted square**, the last hole dug. It moves with every dig, and so
  does the clue.
- The squares have no names and nothing lights up the answer. Reading the directions is the game, and the
  compass is on the screen for anybody who needs it. Les's calls, 20 December 2026, after a version with
  everybody's numbers on the map and one with a name on every square both turned out too easy.
- Nothing checks what a player tells their tribe. Sending them the wrong way is allowed.
- The tribe chat is on the same screen as the map, and players type the directions themselves. `follow`
  reads them for the pretend mates on the Try it page, and no season needs it.
- Each tribe gets its own map, the same size with the same number of bags, because players in
  opposite tribes can message each other.
- `digsEach` gives both tribes the same number of digs however many players each has left.
- The map grows with the digs, and there are two bags for every three of them. That leaves the last bag
  for the night digs. Played out, a tribe that gets its directions wrong one time in four still has a good
  chance of finding the lot.

## Shell Dig

A108, the first thing in a season: it sorts everybody into two tribes. Les's idea, 20 December 2026.
`shells.ts` deals the bandanas and says what each dig turns up.

- **Not in a season yet.** `trial: true` holds it out until these are done:
  - the deal lives on the server, and a phone is only told its own player's colour before the reveal;
  - it's a way of splitting the tribes in setup (`split.ts`), with the tribes in red and blue. Seasons
    still split the old ways, in orange and blue;
  - a day to dig, a buzz for anybody who hasn't, and both tribes up on every phone at once. Anybody who
    never digs gets what was dealt to them.
- **The colours are dealt before anybody digs**, half of each, so the tribes always come out even and
  where somebody digs can't change their tribe.
- **It's a hunt.** Your own shell comes up on the third to the sixth dig, wherever you dig. Somebody
  else's comes up on the way at least once, with their name on it, and won't open for you.
- Nobody wins and nobody is safe, so `kinds` is empty and `opensSeason` says why.
- Red has dots and blue has waves, so nobody has to tell the two colours apart.
- The sounds are made on the phone, with a button to turn them off.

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
- The photo wall (`wall.ts`) comes before the bunker: the group judges every photo, and
  only the player whose photo is turned down can appeal. The rules are here and the test
  page plays them through. A live season doesn't show the wall yet.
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
  about half of seeds, because `players.min` takes Read the Room (5) off the table once the sides have shrunk. Lowering that minimum would
  make the number look better and the challenge worse, so it stands.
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
- **The score is the phone's.** The play surfaces run on the phone and the server
  takes the number they produce. The bunker is the check on it, which is why every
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
`bunker-flow.test.ts`), and a live season's instances and entries.

`src/lib/firebase/__tests__/bunker.emulator.test.ts` runs it against the database
emulator: a challenge opens on its day, four players enter, an entry goes to the
bunker, a teammate backs it, the host calls it, the panel rules, and the host's
lines land in the host channel.

`src/__tests__/season-walk.test.ts` runs a whole six-week season through the real
draw and the real catalogue: plan, draw, open, submit, score, immunity, council,
jury, winner.

## Letter Hunt

A111, tribe against tribe. `letters.ts` holds the rules and `components/challenge/letters/` the
screens. On trial: the Try it page has a pretend tribe, and nothing deals it to a season yet.

- Each tribe has its own phrase, a letter to a player and never fewer than five. The two come as a
  pair, matched for length and difficulty, so sizes don't matter and there is nothing to leak.
- A wrong guess shuts the tribe out for `GUESS_LOCK_MS`. A stuck tribe gets a letter after two hours,
  then one an hour (`freeLetters`, `shownSpots`).
- `letterMark` is out of 100. Being first is worth `FIRST_IN_MARKS`, kept small enough that it never
  beats a tribe that found every letter themselves.
- The camera won't open without the phone's location. On the Try it page that is found and thrown away.
- **Still to do for a season:** photos and tribes' letters on the server, checking a challenged photo
  against the street (it needs a map service, for Les to agree to), and deciding how many
  challenges a tribe gets.
