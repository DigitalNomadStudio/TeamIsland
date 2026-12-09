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

- `openCouncil(args)` — a council from season state. `eliminations` is per tribe,
  because pre-merge both tribes council on the same night.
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

## Decisions baked in

- The remote council is the base system. An in-person council is the same flow driven
  from one device on the big screen.
- Pre-merge, both tribes can vote on the same council night when the maths needs two
  torches out. Which tribe loses two is **not** decided here: `eliminations` is passed
  in, because the PRD has it open.
- A player holding immunity cannot be named. A ballot that tries is refused, and
  `settleCouncil` filters them out again on the way through.
- Changing your vote before council closes is allowed. This is a game played on a
  phone with a thumb, and the scramble is the point.
- A no-show is not a vote. Abstentions are reported, never guessed at.
- Every random step takes a seed, so a reveal order or a draw can be replayed and
  audited.
- The jury vote has no revote and no draw. A jury that ties is a fault to report,
  because the seat that stops it tying is a rule somebody can see.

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
  `finalistCount` is a setup choice of 2 or 3. `settleJury` reports it rather than
  inventing a winner, and `juryWarning` does not mention it, because the rule is not
  made. Found while building this module, 10 December 2026.
- Which tribe loses two torches on a pre-merge double. Open in the PRD, and passed in
  here as `eliminations` until it is settled.
- Whether the tie-break rule should be an organiser choice at setup or fixed for
  everybody. It is a parameter today and nothing reads it from the setup screen yet.
