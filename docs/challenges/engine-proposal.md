# Challenge engine: the shape

A proposal, not a build. Nothing in here has been written as code. It is meant to be
detailed enough that somebody can pick it up and start, and opinionated enough that the
arguments happen now rather than in week three.

Written 6 December 2026, off the back of [catalogue.md](./catalogue.md). The catalogue is
the input: 102 archetypes, 82 of them keepable, 60 of those needing no camera at all. The
engine has to cover that spread without growing a special case per challenge.

## What it has to do

The season planner already decides *that* a challenge happens — `SeasonPlan` hands us a
`PlannedChallenge` per slot with its `kind`, `opensAt`, `deadlineAt` and
`awardsImmunity`. Everything after that is this module's problem:

1. Pick *which* challenge fills the slot, from the packs the organiser ticked, without
   repeating itself across a season.
2. Open it on time, with a twist nobody could have seen in advance.
3. Take entries from phones, stamped, with no way to fake the time or the place.
4. Turn a pile of entries into a ranking, an immunity winner, and a tribe result.
5. Hand the host something to talk about.

Five jobs. The hard ones are 1 and 4.

## Where it lives

**Use the existing `src/modules/challenge-engine/`.** It is already there, it already
holds `packs.ts` and `PROOF_RULES`, its README already claims `Challenge, Pack, Entry,
Dispute`, and the PRD's module table names it. A second module called `challenges`
alongside it would split ownership of the same rules in two, which is the one thing the
conventions in CLAUDE.md are written to prevent. **This is worth a yes or no from Les
before anybody starts**, because the brief that produced this document asked for
`src/modules/challenges/` and the repo disagrees with it.

Taking the existing module, the layout follows the house convention:

```
src/modules/challenge-engine/
  types.ts        Challenge, ChallengeInstance, Entry, ChallengeResult, ScoringMode…
  packs.ts        already exists — packs and PROOF_RULES, unchanged
  catalogue.ts    the challenge definitions themselves, as data
  pick.ts         pickChallenges() — pure, seeded, no I/O
  score.ts        rank() and settle() per scoring mode — pure
  tribes.ts       individual results → a tribe result
  index.ts        the public surface
  README.md       what it owns, who it talks to
  __tests__/      pick.test.ts, score.test.ts, tribes.test.ts
```

`pick.ts` and `score.ts` are pure the same way `planSeason` is pure, and for the same
reason: the setup wizard will want to show an organiser which challenges their season
would draw, live, as they tick packs. No clock reads, no randomness without a seed.

### What it imports

From `@/modules/game-core`, and only through the module index: `ChallengeKind`,
`PlannedChallenge`, `SeasonPlan`, `SeasonPeriod`, `Game`, `Player`, `PlayerStatus`,
`Tribe`, `PeriodUnit`. Nothing flows the other way — `game-core` must not learn what a
challenge is, or the planner stops being testable on its own.

From `@/lib/firebase/collections`: the `challenges` and `entries` paths, which already
exist.

Talks to **Host** (it supplies the lines and the voice), **Messaging** (the drop lands in
the host channel, and idol clues fall out of challenge results), **Voting** (immunity
decides who cannot be voted for), **Island** (the island contributes its own pack),
**Gamification** (reputation moves on every result) and **Finale and sponsors** (sponsored
challenges, the best-entries montage).

## The types

Three things that get confused with each other, so they get three names.

### `Challenge` — the template

Reference data. One document per challenge in a root collection, readable by anyone signed
in and written from the back office only, exactly like `islands` and `hosts` already are.
The same `Challenge` is drawn by a netball club in Bendigo and an accounting firm in Perth.

```ts
export interface Challenge {
  id: string;
  /** More than one, because a challenge can suit more than one audience. */
  packIds: string[];
  /** Grouping for repeat avoidance: two memory-sequence challenges share a family. */
  familyId: string;
  name: string;
  /** Which planned slots it can fill. */
  kinds: ChallengeKind[];
  /** What the player actually does. Drives which screen renders. */
  format: ChallengeFormat;
  scoring: ScoringMode;
  /** Applied on top of scoring. "personal-best" is how the PRD's fairness rule is kept. */
  normalise: "raw" | "personal-best";
  judging: "auto" | "peer-vote" | "organiser";
  /** What a phone sends up. Drives the submit screen and the stamp. */
  result: ResultKind;
  media: "none" | "photo" | "video";
  /** True only for rally and sponsor stops. */
  needsLocation: boolean;
  scope: "individual" | "pairs" | "tribe";
  /** One go, or keep your best, as the fan leagues do it. */
  attempts: "one" | "best-of-many";
  minutes: { typical: number; cap?: number };
  players: { min: number; max?: number };
  /** Night formats cannot run a booked time or a multi-day bracket. */
  units: PeriodUnit[];
  /** Pool. One is picked by the server when the challenge opens, never before. */
  twists: Twist[];
  copy: {
    /** The host says this when it drops. */
    drop: string;
    /** What the player reads before starting. */
    brief: string;
    /** What counts as a valid entry, in plain words. */
    proof: string;
    /** The host says this at the result. */
    recap: string;
  };
  /** Shown in the brief where there is a real risk. Short, specific, Australian. */
  safetyNote?: string;
  /** Live-night only. Never reached by the picker. */
  inPersonOnly?: boolean;
}

export type ChallengeFormat =
  | "sequence-memory" | "pairs" | "grid-recall" | "quiz" | "peer-quiz"
  | "word-grid" | "anagram" | "slide-puzzle" | "jigsaw" | "shape-fit"
  | "ordering" | "logic-grid" | "cipher" | "count-and-code" | "maze"
  | "escape-chain" | "spot-the-one" | "spot-the-difference" | "hold"
  | "tilt-balance" | "reaction" | "guided-maze" | "allocation" | "auction"
  | "sabotage" | "turn-based-board" | "guess-number" | "group-guess"
  | "photo-brief" | "photo-list" | "video-brief" | "caption"
  | "rally-chain" | "organiser-entered";

export type ResultKind =
  | "score"      // a number, higher better
  | "duration"   // milliseconds held
  | "time"       // milliseconds taken, lower better
  | "answers"    // correct count plus the time taken
  | "progress"   // stops or rounds reached, plus the time
  | "text"       // a typed answer or a caption
  | "number"     // a single guess
  | "allocation" // who you spent your shots on
  | "bid"        // what you bid on what
  | "media"      // a photo or a video, plus whatever the checklist found in it
  | "ranking";   // an order over other players' entries

export interface Twist {
  id: string;
  /** "media" is checkable in the photo; "rule" changes how the game plays. */
  kind: "media" | "rule";
  text: string;
  /** For media twists: what the vision check looks for. */
  check?: string;
}
```

`units` matters more than it looks. The catalogue found two archetypes that cannot run on
a night format — the asynchronous bracket, and the blindfolded pair that needs two people
free at the same minute — and a night format gets through as many challenges in eight
nights as a week format does in eight weeks. Without this field the picker will hand a
Blitz season a three-round bracket and the season will stall.

### `ChallengeInstance` — this challenge, this game, this period

Lives at `games/{gameId}/challenges/{instanceId}`, which already exists in
`collections.ts` and already has rules: players read, organiser writes, and Cloud
Functions bypass rules. It is a copy of the planned slot plus the decisions that can only
be made at run time.

```ts
export interface ChallengeInstance {
  id: string;
  gameId: string;
  challengeId: string;
  periodIndex: number;
  /** Copied from PlannedChallenge, not re-derived, so a replan cannot move a live one. */
  kind: ChallengeKind;
  awardsImmunity: boolean;
  opensAt: string;
  deadlineAt: string;
  /** Picked by the server at opensAt. Absent before then, which is the point. */
  twistId?: string;
  /** Seeds the generated content: which sequence, which grid, which letters. */
  seed: string;
  /** Pre-merge a tribe challenge runs once per tribe; post-merge once for everyone. */
  scope: "per-tribe" | "whole-game";
  tribeIds?: string[];
  status:
    | "scheduled"   // in the plan, not open
    | "open"        // taking entries
    | "closed"      // deadline passed, entries locked
    | "voting"      // peer vote running
    | "judging"     // waiting on the organiser
    | "settled"     // result published
    | "void";       // organiser pulled it, or it could not be scored
  /** Who could have entered. Frozen at open, so a mid-period departure cannot shift it. */
  eligiblePlayerIds: string[];
  result?: ChallengeResult;
}

export interface ChallengeResult {
  settledAt: string;
  /** Best first. Players who never submitted are in here, last, flagged. */
  standings: Standing[];
  immunePlayerIds: string[];
  immuneTribeId?: string;
  tribeStandings?: { tribeId: string; value: number; rank: number }[];
  /** Set when a tie had to be broken, and how. Auditable on purpose. */
  tieBreaks?: { playerIds: string[]; brokenBy: TieBreaker }[];
  /** Set when immunity went unawarded, with the reason in plain words. */
  immunityUnawarded?: string;
}

export interface Standing {
  playerId: string;
  rank: number;
  /** The comparable number for this scoring mode, after normalising. */
  value: number | null;
  state: "scored" | "did-not-submit" | "voided";
}
```

### `Entry` — one player's go

Lives at `games/{gameId}/entries/{entryId}`. The existing rules say
`allow create, update, delete: if false` — entries are written by the server after
stamping, never from a phone. That constraint is load-bearing and this proposal builds on
it rather than around it. Everything a phone wants to submit goes through one Cloud
Function.

```ts
export interface Entry {
  id: string;
  gameId: string;
  instanceId: string;
  playerId: string;
  tribeId?: string;
  /** The raw thing the phone sent. Shape depends on the Challenge's ResultKind. */
  payload: EntryPayload;
  /** Set by the server, not the phone. This is the anti-cheat. */
  stamp: {
    gameId: string;
    instanceId: string;
    playerId: string;
    /** Server time, always. A phone's clock is a suggestion. */
    at: string;
    gps?: { lat: number; lng: number; accuracy: number };
    /** The twist that was in force, so VAR can check the entry against it. */
    twistId?: string;
    /** From the start token — proves when the player began. */
    startedAt: string;
    /** In-app camera only. A gallery pick has no token and is rejected. */
    captureToken?: string;
  };
  /** Which go this was. Re-submission allowed where the Challenge says so. */
  attempt: number;
  /** Filled by the scorer, not the submitter. */
  score?: number;
  normalisedScore?: number;
  autoChecks?: { name: string; passed: boolean; detail?: string }[];
  state: "submitted" | "scored" | "flagged" | "voided";
  disputeId?: string;
}
```

Two things worth defending here.

**`startedAt` from a signed token, not from the phone.** A PWA has to work offline — the
challenge surface should play with no signal and queue the submission. But the server
deadline is the only deadline, so a queued entry that arrives late is late, which punishes
somebody for being in a tunnel. The fix: `startAttempt` issues a short-lived signed token
when the player begins, the phone records a monotonic play duration, and the server accepts
a submission whose `startedAt` plus duration falls inside the window, with a few minutes of
grace for the upload. The phone never gets to say what time it is.

**`attempt`.** The remotely-played fan leagues allow re-submission before the deadline if
you improve your score, and one attempt only for anything scheduled. That is the right rule
and it belongs in the data. Automatic score games are `best-of-many`. Media challenges are
`one`, because three takes of a balance attempt is just picking the lucky one.

## Scoring

Twelve modes cover all 82 keepers. Any more and we are writing a mode per challenge; any
fewer and something gets squeezed into the wrong shape.

| Mode | Ranks by | Natural tie-break | Used by |
| --- | --- | --- | --- |
| `fastest` | Lowest time | Fewer wrong moves, then earlier submission | Puzzles, mazes, anagrams |
| `highest` | Highest score | Earlier submission | Word games, counts, hunts, allocation |
| `longest` | Longest duration | Earlier submission | The holds |
| `mostCorrect` | Correct answers, then time taken | Earlier submission | Every quiz, guess-who, peer-quiz |
| `closest` | Smallest distance from a hidden target | Earlier submission | Guess-the-number |
| `checklist` | Required elements present, then time | Items found, then earlier submission | Photo briefs and lists |
| `progress` | Stops or rounds reached, then time | Earlier submission | Rally chains, escape chains |
| `headToHead` | Bracket position | Higher score in the losing round | The bracket shape |
| `survival` | Round knocked out, then that round's score | Score in the last round survived | Knockout rounds |
| `peerVote` | Points from other players' rankings | More first places, then earlier submission | Creative, filmed, caption |
| `judged` | The organiser's score against a rubric | Organiser orders them | Builds, live nights |
| `bid` | **No ranking.** Allocates items. | — | The auction |

`bid` is deliberately not a ranking mode. The auction has no winner and never awards
immunity, which the PRD already requires of quick-fires. It settles by handing out items
and leaves `standings` empty.

### Normalising, and the fairness rule

The PRD is firm that physical challenges are scored on technique or personal improvement,
not raw speed or strength, so that build, age and fitness do not decide a season. That is a
modifier on `highest` and `longest`, not a thirteenth mode:

- `raw` — the number is the number.
- `personal-best` — the comparable value is how much the player beat their own previous
  mark on this `familyId` by, as a proportion. A player with no previous mark is scored on
  the raw value that once, and their mark is set from it.

`personal-best` has a real problem: it needs a baseline, and asking twenty people to set
marks in week one for a challenge family that may never be drawn is a waste of everyone's
evening. Three options, and **this one needs Les**:

1. Baseline at signup — a short set of marks in onboarding. Most accurate, worst first
   impression.
2. Baseline on first contact — the first time a family lands it is scored raw and sets the
   mark. Free, but the first outing of each physical family is the unfair one.
3. No baselines — physical challenges are always peer-voted on technique. Cheapest, and it
   leans on the group being fair, which they are not with immunity on the line.

Recommend 2. It costs nothing, the unfairness is confined to one outing per family per
season, and the host can say so out loud, which turns it into a line rather than a bug.

### How ties break

Immunity ties cannot be left standing. Two immune players changes the council maths, and
the planner has already worked out how many torches go out each period. So the cascade runs
until it resolves:

1. The mode's primary value.
2. The mode's natural secondary, from the table above.
3. Earlier submission wins. Rewards the player who did it when it dropped.
4. Higher reputation. Already on `Player`.
5. A coin toss seeded from `instanceId` plus the tied player ids, sorted. Deterministic,
   reproducible, recorded in `tieBreaks`, and the host announces it as a draw from the urn
   rather than pretending it was skill.

For a non-immunity challenge a tie can simply stand: `tiePolicy: "share" | "break"` on the
`Challenge`, defaulting to `break` where `awardsImmunity` is true and `share` otherwise.

### The player who never submits

`state: "did-not-submit"`. Four rules:

1. They rank **below every submitted entry**, in a block, sharing the last rank. A player
   who tried and did badly is always above a player who did not try. Scoring them zero
   would sometimes put them above a negative score, which is why this is a state and not a
   number.
2. They cannot win immunity, ever, including when nobody else submitted either.
3. It counts towards the PRD's inactivity flag: two missed challenges in a row with no chat
   activity, and the organiser is told.
4. For a tribe result, see below — and this is where it gets interesting.

**When nobody completes it.** The PRD's own open question, and the catalogue sharpens it:
with 60 of the 82 keepers scored automatically, "nobody completed it" almost always means
"nobody opened the app", which is a different problem from "everybody tried and failed". So
split it three ways:

- At least one entry scored above the floor → immunity to the best of them, however poor.
  The host says it was ugly. Drama, not a void.
- Entries exist but all of them failed the checklist or the floor → immunity to the best
  partial attempt, ranked on how far they got. `progress` already does exactly this.
- No entries at all → **immunity unawarded**, `immunityUnawarded` set with the reason in
  plain words, and the council still runs. Nobody is safe, which is the most dramatic
  outcome available and costs nothing to build.

Recommend that. It needs a yes from Les because it is the PRD's open question verbatim.

### Tribe results before the merge, individuals after

After the merge there is nothing to do: one pool, rank them, immunity to rank 1.

Before the merge a tribe challenge needs individual results rolled up, and the obvious
options are all wrong in a specific way. `sum` punishes the tribe with a quiet player
twice over. `mean` punishes it once but still punishes it. `best` means nineteen people's
effort did not count.

**Recommend the mean of each tribe's best N, where N is the size of the smaller tribe.**

That answers a question the PRD has open — *a pre-merge evacuation leaves tribes at 10 v 9,
does the short-handed tribe get an advantage in the next challenge?* With best-of-N the
question disappears. A tribe of ten and a tribe of nine are both scored on their best
nine, so being a player down costs depth but not an automatic loss, and there is no
advantage to hand out, explain or balance. It also handles the far more common case of one
person going quiet.

A player who never submitted but falls inside the best N is scored at the worst submitted
value in the game for that mode — not zero, not infinity. That keeps one missing person
from swamping a whole tribe's result while still costing them something.

```ts
aggregate: "mean-of-best-n" | "mean" | "sum" | "best"
```

Keep the others in the type for the odd challenge that genuinely wants them, default to
`mean-of-best-n`, and test it against 10 v 9, 10 v 10 with two quiet players, and 10 v 10
where one tribe did not show up at all.

## Picking the challenge for a slot

Pure, seeded, testable, and it runs over the whole season at once rather than slot by slot,
because avoiding repeats is a property of the season and not of a slot.

```ts
export function pickChallenges(args: {
  plan: SeasonPlan;
  packIds: string[];        // the organiser's ticks
  islandPackId: string;     // the island's own pack
  playerCount: number;
  unit: PeriodUnit;
  photoConsentComplete: boolean;
  pairsPossible: boolean;
  seed: string;             // the game id, so two games differ and one game is stable
  catalogue: Challenge[];
}): { picks: PickedChallenge[]; warnings: string[] };
```

### The filter, in order

1. **Pack.** `challenge.packIds` intersects the ticked packs, the island's pack, or
   `core`. The core pool is the important part of this line: the catalogue found 55
   pack-agnostic archetypes against 8 for Sporting Club, and a game that can only draw on
   its ticked packs runs dry by week three. Core is always in scope.
2. **Slot.** `challenge.kinds` includes the planned `kind`. Quick-fires get an extra screw:
   automatic judging only, no media, under six minutes. A quick-fire that needs the
   organiser to score a video is not a quick-fire.
3. **Format.** `challenge.units` includes the season's unit. `inPersonOnly` is excluded
   outright — see [in-person-and-live-night.md](./in-person-and-live-night.md).
4. **Roster.** `players.min` against the number still in, which falls through the season,
   so the group challenges have to land early. `scope: "pairs"` only where the count is
   even and `pairsPossible`.
5. **Consent.** If any active player has withheld photo consent, every challenge with
   `media !== "none"` is out. Not a parallel no-media path — two different tasks cannot be
   fairly ranked against each other, and trying is how you get a season nobody trusts. The
   organiser is told at setup how much of the pool that costs them.
6. **Not already used.** Nothing twice in a season.
7. **Family cooldown.** No two challenges sharing a `familyId` inside three periods. This
   is what stops a season being four memory games and a photo.

### Then the choosing

Score each remaining candidate on spread and take the best, breaking ties on the seed:

- Prefer a `familyId` not yet used at all this season.
- Prefer a `format` not yet used at all this season.
- Prefer the ticked packs over core, so an organiser who ticked Around Town actually gets
  Around Town. Core is the safety net, not the default.
- Balance effort inside a period: never two twenty-minute challenges in one week, and never
  two media challenges in one night.
- Weight the season-aware challenges late. The catalogue found six that are worthless in
  week one and the best in the game by week six — anything that asks about what has already
  happened. Push them past the merge.

Deterministic from `seed = gameId`, so the setup wizard can show the organiser the season it
would draw, live, and it will still be that season when they confirm. Same contract as
`planSeason`.

### When a pack runs dry

In order. The first three are run time; the fourth is the one that matters, and it is setup
time:

1. **Relax the family cooldown** from three periods to two, then to one.
2. **Allow a rematch.** Re-use a challenge already played, with a different twist and a
   different `seed`, and have the host announce it as a rematch. This is a feature, not a
   fallback — the show does it on purpose, and the players who did badly the first time have
   a story. It is the cheapest depth in the whole engine.
3. **Fall back to core**, which is 55 archetypes deep and in scope anyway.
4. **Warn at setup, not at run time.** If the ticked packs plus core plus the island cannot
   fill the plan, `pickChallenges` returns a warning and the setup wizard shows it in amber
   beside the season breakdown, where `SeasonPlan.warnings` already renders: *"Your packs
   cover 18 of the 24 challenges this season needs. Tick another pack, or expect some
   rematches."* The organiser can confirm anyway. Discovering this in week six is the
   failure mode worth engineering out.

## Running one

The lifecycle, and which side of the wire each step is on. The rule of thumb: **the phone
plays, the server decides.**

| Step | Where | Why |
| --- | --- | --- |
| Open it, at `opensAt` | **Cloud Function** | Picks the twist and the seed, writes them to the instance, freezes `eligiblePlayerIds`, posts the drop to the host channel, sends the push. The twist must not exist in readable form before this moment or the whole anti-cheat story collapses. |
| Fetch the brief and the twist | Client | Reads the instance. Cacheable, works offline once open. |
| Start an attempt | **Cloud Function** | Issues the signed start token. Cheap, and it is what makes an offline submission provable. |
| Play it | Client | Renders by `format`, keeps its own clock, works with no signal. |
| Capture a photo or video | Client | In-app camera only, per `PROOF_RULES`. No gallery picker in the build at all — not hidden, absent. |
| Submit the entry | **Cloud Function** | The only writer of `entries`, which the Firestore rules already enforce. Stamps game, challenge, player, server time and GPS. Checks the deadline against server time, the start token, the attempt limit and the capture token. |
| The automatic checks | **Cloud Function** | Stamp present, capture token valid, inside the deadline, GPS inside the zone where the challenge is located, and the media twist actually present in the image. Results land in `autoChecks`, which is what VAR reads first. |
| Live standings | Client | Reads entries. Right for the holds, where watching the counter is the entertainment. Values stay hidden on anything where seeing a rival's score would change how you play. |
| Close it, at `deadlineAt` | **Cloud Function** | Locks entries, then moves to `voting`, `judging`, or straight to scoring. |
| Peer vote | **Cloud Function** opens and closes it | Rankings stay unreadable until the close — the same pattern the council votes already use, and for the same reason. |
| Score it | **Cloud Function** | Runs the pure logic from `score.ts`, writes `ChallengeResult`, moves reputation, tells Voting who is immune, asks the Host for the recap, drops any idol clue the result earned. |
| VAR | **Cloud Function** + an organiser screen | A player flags; the automatic checks and the host's read make the first call; the organiser has the final word. Two flags a player a season, already in `Player.flagsLeft`. |
| Unlock a rally stop | **Cloud Function** | GPS and QR checked server-side. Checked on the client, a rally is a list of coordinates in a network tab. |

Everything in the Cloud Function column is there for one of three reasons: the client
cannot be trusted with it (the twist, the deadline, the GPS), the Firestore rules forbid it
(entries, votes), or it has to happen whether or not anybody has the app open (opening,
closing, scoring).

### No clock reads in render

`cacheComponents` is on and `new Date()` in a component body breaks the build, which this
module will hit immediately, because every challenge screen wants a countdown. The pattern:
the instance carries `opensAt` and `deadlineAt` as ISO strings, `instance.status` is
authoritative for what the player is allowed to do, and the countdown is a client component
that starts its interval from a user action and never reads the clock in a body. What the
player sees comes from the status, not from comparing a deadline to now.

## Screens

Nothing here owns game rules — screens stay thin, per the conventions.

| Screen | What it does |
| --- | --- |
| Challenge drop | The host's announcement, the twist, the deadline, one button. Lands as a push. |
| Brief | What to do, what counts as proof, the safety note, the twist in bold. |
| The surface | One component per `ChallengeFormat`. This is the bulk of the client work, and it is why `format` is a closed union: 34 formats is 34 components, and anything not on the list is not shippable. |
| Capture | In-app camera, with the stamp shown on screen as it is taken, so the player can see it is honest. |
| Submitted | Confirmation, the stamp, and whether another go is allowed. |
| Standings | Live where it is safe, after the deadline where it is not. |
| Result | The host's recap, the order, who is immune, the best entries played back. The PRD's "mission passed" moment hangs here. |
| Peer vote | Entries shown without names, ranked by dragging. |
| VAR flag | Flag an entry, see how many flags are left, read the ruling. |
| Organiser judging | A queue of entries to score against the rubric — and the live-night screen: roster, drag into finishing order, confirm. |
| Exile side game | The same surfaces, the exile pool, and the return duel. |

## What to build first

Ordered so that a complete, playable season exists as early as possible, and so each step
proves a different piece of plumbing rather than adding a feature.

**Step one — the pure core, no I/O.** `types.ts`, `catalogue.ts` with six challenges,
`pick.ts`, `score.ts` for three modes, `tribes.ts`, and tests. Nothing renders, nothing
saves, and `npm test` can prove the season picks sensibly and the scoring is fair. This is
also where `mean-of-best-n` gets tested against 10 v 9, which is the open question in the
PRD.

**Step two — three modes end to end.** `mostCorrect`, `fastest`, `longest`. No media, no
consent, no GPS, no peer vote, no organiser. Open, start, submit, close, score. **A whole
eight-week season is playable after step two**, which is the point of ordering it this way.

**Step three — media.** Camera, stamping, storage, `checklist`, and the automatic twist
check. This is where the consent filter earns its place and where VAR becomes real. It is
the biggest step and it is third for a reason.

**Step four — peer vote.** Open, hidden, close, rank. Reuses the council vote pattern.

**Step five — the shapes.** Knockout rounds, the bracket, the rematch. All three are
wrappers over what already works.

**Step six — rally and escape chains.** The most build per challenge of anything in the
catalogue, and the PRD's headline feature. Last not because it does not matter, but because
it needs everything above it to exist first.

### The six to seed with

One per scoring mode, one per piece of plumbing, and together they make a season that
works. All six are in [pack-core.md](./pack-core.md).

| | Challenge | Mode | Proves | Why it is in the six |
| --- | --- | --- | --- | --- |
| 1 | **Who Said What** (A09) | `mostCorrect` | Quiz surface, roster-driven content | The social heart of the game, and it needs nothing but the players. Gets better every week. |
| 2 | **Lights in Order** (A01) | `fastest` | Seeded generated content | The pure quick-fire. Three minutes, no equipment, works at the bus stop. |
| 3 | **Hold the Rope** (A42) | `longest` | Live standings, the hold surface | Real immunity drama from nothing but a finger and a counter. Carries the step-down temptation layer later. |
| 4 | **Something Blue** (A37) | `checklist` | Camera, stamp, twist check, VAR, the consent filter | The whole media pipeline in one small challenge. Ten minutes, indoors or out, suits any pack. |
| 5 | **Best Caption** (A71) | `peerVote` | Hidden ranking, the vote pattern | The only peer-voted challenge that needs no camera, so the vote plumbing can be proved before the media plumbing. |
| 6 | **Secret Allocation** (A59) | `highest` | Allocation surface, the reveal | Pure social, zero equipment, and the most talked-about mechanic in the catalogue: everyone's shots revealed at once, in the host's voice. |

Those six fill an eight-week season with rematches, or three weeks without. They cover
quiz, puzzle, endurance, photo, creative and social — six of the eight challenge types the
PRD lists — and between them they exercise every part of the engine except the rally.

## What this proposal needs decided

Six things. The first three block the build; the last three can be settled while step one
is being written.

1. **`challenge-engine` or `challenges`?** The repo already has the first, and the PRD's
   module table names it. Recommend using it. Blocks everything.
2. **When nobody completes a challenge.** The PRD's open question. Recommend: the best
   scored entry wins however poor; the best partial attempt if none scored; immunity
   unawarded only when there are no entries at all. Blocks `score.ts`.
3. ~~**Photo consent, one flag or two.**~~ Settled 10 December 2026: one flag. This
   proposal recommended a second one, on the grounds that being filmed and being ranked
   by nineteen colleagues are different permissions. Les's call went the other way, by
   fixing the scope instead of splitting the flag: the tick says a photo may be used
   inside this game and never outside it, and one permission with a stated limit is
   easier to honour than two a player has to tell apart.
4. **Tribe aggregation.** Recommend mean-of-best-N, which also answers the PRD's 10 v 9
   question without handing out an advantage. Testable in step one.
5. **Personal bests.** Recommend setting the baseline on first contact with a family. The
   alternative is peer-voted technique everywhere, which is cheaper and less fair.
6. **Rainy Day at launch.** The pack marked *later* holds eighteen keepers, and the core
   pool overlaps it heavily, while the three launch packs are the ones that need the camera
   and the GPS. Recommend the core pool ships at launch inside the island's own pack,
   whatever happens to Rainy Day itself. A product call, not an engineering one.
