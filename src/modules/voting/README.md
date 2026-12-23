# Voting

Tribal council and the jury vote. `council.ts` holds the ballots, the count, the
one-at-a-time reveal and the tie-breaks; `jury.ts` holds who sits on the jury and
how the finale is settled.

Two councils, one model. A tribal council votes somebody out, the jury council
votes a winner in, and they differ only in who may vote, who may be named and what
the count means — all three of which are fields on `Council` rather than separate
code paths. `checkBallot` is shared, which is why a juror can never cast a
self-vote: the voters and the candidates are disjoint lists, so the rule never has
to fire.

## Responsible for

- Tribal council: secret ballots, revealed one at a time for the drama
- Tie-breaks
- The jury vote at the finale

## Owns

`Vote, Council`

## Talks to

Game core, Host, Finale and sponsors

## Public interface

Import from `@/modules/voting` only.

```ts
import { openCouncil, castBallot, revealSteps, settleCouncil } from "@/modules/voting";
```

- `openCouncil(args)` — a council from season state. `eliminations` is how
  many torches go out of the people in it.
- `checkBallot(council, voterId, candidateId)` — pure, so a screen can grey out a
  button with the same rule that will reject the tap. Refusal messages are safe to
  show a player and never name anybody else's vote.
- `castBallot(...)` — returns the new council and the check. A voter who votes
  twice in a round replaces their own ballot.
- `revealSteps(council, seed)` — the reveal, one ballot at a time with the count as
  it stands. `decisive` trips when nothing unread can change who goes. This is what
  the host duty `vote-reveal` is handed.
- `settleCouncil(council, options)` — who goes, or that a revote is needed. On a
  revote it names every torch going out tonight, the one the first count already
  settled included, so a caller never has to stitch two rounds together.
- `openRevote(council, outcome)` — the untied vote again on the tied. Anybody the
  first count clearly sent out stays out; the revote only fills the places the count
  could not.
- `jurySeats({ players, exileChampionId })` — the late exits plus the Exile champion.
- `settleJury(council)` — who won, or that the jury could not separate them.

Nothing on `Council` reads its own ballots. `tally` and `revealSteps` both take a
round, so there is no way to peek at the count early by accident — which matters,
because the `vote-reveal` duty is forbidden from running ahead of the reveal and
the guardrail should not be the only thing holding that line.

## Live council

`live.ts` runs a council across everybody's phones. It is still pure: the
caller passes the time in and gets the next state back.

- `councilsTonight(args)` turns a period's planned council into the one that
  opens: the losing tribe's before the merge, everybody's after it. Who lost and who
  is immune come from `settleWeek` in the challenge engine.
- `openLive` gives a `LiveCouncil`, the document every player can read. It never
  holds a ballot, never says who voted for whom, and never holds a vote before
  it has been read out. Who did not vote is a count, not a list.
- `castLiveBallot` is `castBallot` with the clock in front of it: nothing goes
  in after `closesAt`. `ballotKey` keys a ballot by round and voter, so a
  changed vote overwrites the old one.
- `advanceLive(live, ballots, nowMs)` moves it on: voting closes at `closesAt`,
  one vote is read every `revealEveryMs` from the close, and a beat after the
  last one the count settles, or a revote opens with its own window. Calling it
  twice at the same moment changes nothing, so any phone can nudge it and
  nobody has to be in charge of the clock.
- `needsAdvance` says whether a nudge would change anything, without reading a
  ballot, so most nudges cost one read.

Who drives it: `src/lib/firebase/councils-server.ts` is the only code that reads
a ballot. The phone casts through a server action, which checks the sign-in and
the council's rules, and watches the council document. The database rules let
no phone read or write a vote at all.

Tried end to end against the local emulators with
`src/lib/firebase/__tests__/councils.emulator.test.ts` (skipped unless the
emulators are running) and `scripts/seed-council-emulator.mjs`, which seeds a
season whose council closes in a minute so the screen at
`/season/<id>/council` can be watched from vote to torch.

## Decisions baked in

- The remote council is the base system. An in-person council is the same flow driven
  from one device on the big screen.
- Pre-merge, only the tribe that lost the week's big challenge votes. Left with too few
  people to vote alone, it is joined by the other tribe.
- A player holding immunity cannot be named. A ballot that tries is refused, and
  `settleCouncil` filters them out again on the way through.
- Changing your vote before council closes is allowed. This is a game played on a
  phone with a thumb, and the scramble is the point.
- A no-show is not a vote. Abstentions are reported, never guessed at.
- Every random step takes a seed, so a reveal order or a draw can be replayed and
  audited.
- `settleJury` on one count has no revote and no draw: it reports a tie. The live
  finale, which has to end, goes on: `advanceLive` settles a jury council with
  `juryTieOptions`, so the jurors vote again between the tied finalists and, if
  still level, the tied finalists throw a dice: the larger number wins, and they
  keep throwing until somebody is ahead (`throwDice`, seeded, every throw kept on
  the outcome). Les's call, 21 December 2026.

## Tie-breaks

Nothing in the PRD settles what a level council does, so `TieBreakRule` is a
setting and the default is `revote-then-reputation`:

1. **Revote.** Everybody not tied votes again and only the tied can be named. This
   is the dramatic answer and it is what a room expects.
2. **Reputation.** Still level, so the ladder decides and the lowest goes. The island
   has been keeping score all season; this is the one moment it pays out.
3. **Draw.** Seeded, replayable, and only when the ladder is flat too. It exists so a
   season can never jam, not because anybody wants it.

`revote-then-draw` and `reputation` are the other two rules. A Blitz season, where a
council lasts minutes, is the case for skipping the revote.

## Found by walking a season

There is an end-to-end test at `src/__tests__/season-walk.test.ts` that drives a
whole Classic season through game core, the challenge engine, this module and
messaging. It found one real fault here: a revote came back holding only the
player the second vote settled, dropping whoever the first count had clearly sent
out. A merged council asked to send three out would have sent one. `Council` now
carries `settledOutIds` and every outcome includes them.

## Still open

- **A jury of three finalists can still tie.** The PRD closed "how does a tied jury
  vote resolve" on the grounds that the jury is odd. That is true of a head to head
  and not true of three finalists: seven votes split 3-3-1 ties two of them, and
  `finalistCount` is a setup choice of 2 or 3. Found while building this module,
  10 December 2026. Settled 21 December 2026: the live finale revotes between the
  tied, then throws the dice (see Decisions above).
- Whether the tie-break rule should be an organiser choice at setup or fixed for
  everybody. It is a parameter today and nothing reads it from the setup screen yet.
- **How long council stays open.** Voting runs 15 minutes from the council time,
  a revote 5, and a vote is read every 6 seconds (`DEFAULT_LIVE_TIMING`). Nothing
  in the PRD sets these; they are a guess at what reads well. Les's call.
- **A council nobody voted at** goes to a revote in which everybody is tied, so
  nobody can vote, and then to the ladder. It settles, but the revote is five
  wasted minutes. Worth skipping straight to the tie-break.
- **Nobody is nudged to the screen.** Council moves along while a phone has it
  open. If nobody opens it, it opens and settles the next time somebody does.
  A notification at council time is what fixes that.

## Hidden idols

Who holds one is the `idols` module's business. This one only knows what a played idol does:
`idolRefusal` says whether it can be played now (first vote open, not already safe, enough
people left who can go), and `advanceLive` drops the votes against its owner the moment voting
closes. Nobody is told before that. If an idol cancels every vote, the council votes again.
