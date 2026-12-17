# Exile Island

7 December 2026 · Les's call · a game of its own, run upside down

Exile Island stops being a holding pen and becomes a competition with its own
tribes, its own ladder, its own title and one way back into the main game.

Nothing here introduces a new name. It is Exile Island throughout: the place, the
competition and the title. The two sides of it are tribes, like the main game's.

## Why it has to be a real game

From the walkthrough of a Classic twenty-player season:

| After council | In the main game | On Exile Island |
| --- | --- | --- |
| Week 1 | 17 | 3 |
| Week 3 | 11 | 9 |
| **Week 4 — merge** | **8** | **12** |
| Week 5 | 7 | 13 |
| Week 7 | 3 | 17 |

**From the merge onward, most of the season's players are on Exile Island.** The
average player goes out around week four and spends four weeks there, so the median
experience of TeamIsland is about half a season in the main game and half on Exile.

Twenty players at $5 is $100, and from week four most of that is buying the Exile
experience. A thin Exile is a thin product for the majority of the people paying
for it. That is the whole case.

## The shape: the same game, upside down

The main game starts as two tribes and merges into one. **Exile Island starts as
individuals and splits into two tribes.** Same season, opposite directions, and
they cross in week four.

| Weeks | Main game | Exile Island |
| --- | --- | --- |
| 1–3 | Two tribes of ten, shrinking | Individuals on a ladder (3, then 6, then 9) |
| **4** | **Two tribes merge into one** | **Twelve players split into two tribes** |
| 5–7 | One tribe, individual play | Two tribes, and the jury begins to split off |
| 8 | The finale | The Exile title awarded at the finale |

The crossover is not a coincidence to be tidied up — it is the best moment in the
structure. On one Wednesday night the main game comes together and Exile Island
divides. Two tribes become one, and one group becomes two. That is a single
announcement the host can make in one breath, and it is worth building the week
around.

Twelve is also exactly the right size: two tribes of six, which is the smallest a
tribe can be and still feel like one.

## No eliminations on Exile Island

**You can lose on Exile Island. You can never be knocked out of it.** There is no
vote, no council and no second elimination.

This is load-bearing. The PRD makes one promise about being voted off — nobody is
truly out — and an Exile competition that eliminated people would break it on its
own side. A player who is out of the main game *and* out of Exile has nothing left
to open the app for, and they are most of the season's players.

So Exile Island is a ladder, not a knockout. That also solves the structural
problem: players keep arriving until week seven, so no bracket could ever close.
A ladder absorbs new arrivals without caring when they turned up.

## Two prizes on two timelines

Keeping these separate is what makes the whole thing work.

### The Exile title — the season-long ladder

Points accumulated across every week a player is on Exile Island. Awarded at the
finale, alongside the main winner.

A consolation competition only works if winning it means something **even for
somebody who never gets back into the main game**. That is the point of a title.
Going out in week one stops being the end of a season and becomes the start of a
different one, with seven weeks to win it.

The ladder deliberately favours early arrivals, who have more weeks to climb. That
is the right incentive: the week-one casualty is the player most likely to drift
away, and they are the one with the best shot at the title.

### The way back — the return duel

One player re-enters the main game in week five (`exileReturns`, an organiser
setting).

**The way back must not be decided on the season ladder.** If it were, the week-one
exit would win it every time and nobody who went out in week four would bother. The
return is decided on **recent form** — the duel itself, and the weeks immediately
before it.

So the ladder rewards the long haul and the duel rewards form. Two prizes, two
kinds of player, one competition.

## What the two Exile tribes play for

Exile Island already holds three levers over the main game. The PRD gives it the
weekly twist vote, one anonymous message in, and seats on the bunker panel. Those
stop being consolation features and become **the stake the Exile tribes compete
for**:

- **The winning Exile tribe chooses the twist** that hits the main game that week.
- The losing tribe does not.

This is the part that makes Exile matter to people who are not in it. The main game
has to watch the Exile result on a Tuesday, because whoever won it is about to
choose what happens to them. Eight people in the main game, twelve on Exile, and
the twelve are holding the weather.

## Tribe names and colours

**Main-game tribes name themselves.** It is a bonding moment and they chose to be
there.

**Exile tribes are named for them, at random, from the island's own pool.** Nobody
chose to be on Exile Island, and a group of twelve strangers-in-adversity naming
themselves is a worse moment than simply being told. It is also faster, and it
happens on the busiest night of the season.

The name pool belongs on the **island package**, as data, like everything else
about an island. Tropical would carry its own set; Volcano and Frozen theirs. Two
things to watch when the pool is written:

- It must not collide with the host names already in `hosts.ts`.
- It must not assume a sport, same as everything else a workplace would read.

**Colours.** Week four needs three bandana changes on one night: the merged main
tribe gets its new colour, and both Exile tribes get theirs. The Exile pair should
read as a pair and should not be mistakable for the merged tribe on the big screen.
That is an art requirement, not a code one, and it belongs with the island design.

## Who joins which tribe

A player voted out in week five or later lands in the Exile tribe that keeps the
two even. If they are already even, they join **the tribe that lost last week** —
the loser gets the reinforcement, which keeps the two sides from drifting apart over
three weeks.

## This settles the jury

The jury question has been open since the walkthrough: nothing in the code decides
when Exile Island closes, and `voteOut` takes an `exileStillOpen` flag that nothing
sets. A real Exile competition answers it.

**Players voted out early compete. Players voted out late judge.**

Exile closes after the week-five return duel. Then:

| Voted out | Goes to | Why |
| --- | --- | --- |
| Weeks 1–4 | Exile Island | Enough of the season left to compete for the title |
| Weeks 5–7 | The jury | Too late to climb a ladder, so their job is the finale |

In a Classic season that is **eight jurors** (three, three and two in weeks 5, 6 and
7) deciding between three finalists. Give the **Exile champion a ninth vote** and three
things happen at once:

1. The jury is odd, so it cannot tie — which quietly closes another PRD open
   question.
2. Winning Exile Island carries real power over who wins the season.
3. The two halves of the season meet at the finale instead of running in parallel
   and never touching.

## Challenges: this costs almost nothing

**Exile players do the same challenge the main game is doing, scored on their own
ladder.**

No second challenge library. The MVP already needs 24 challenges at about six new
ones a month, and doubling that to give Exile its own would be the most expensive
decision in this document. Instead the same drop serves both games, and the only
new content is the week-five return duel.

It also generates drama for free. Sooner or later Exile posts a better score than
the main game on the same challenge, and the host has a line that writes itself.

A note against the existing types: `ChallengeKind` already carries `"exile"` and
`"return-duel"`, and the planner emits neither. If Exile shares the main challenge,
`"exile"` may not be needed at all — but `"return-duel"` has to be scheduled in the
return week, and currently is not.

## What is built

Built 16 December 2026, with the merge it depends on, which had never been built. The
rules are in `src/modules/exile`, and the screen is `/season/[id]/exile`. A whole Classic
season of twenty runs through it in a test.

Everything on the list below is done but the last: the champion is worked out and kept on
the season, and Voting already takes one, but the jury vote waits for the finale.

The stand-ins chosen while the questions under "Still open" wait for Les:

- **Ladder points** are for where you finish in each challenge: 10, 8, 6, 5, 4, 3, 2,
  then 1 for having a go. Nothing for chat.
- **The duel** is open to everybody on Exile Island. It counts double, and average
  points over the last two weeks are added on. It opens the night before council and
  closes an hour before it. The host says who is back once that night's torches are out.
- **The twist** is chosen by the winning tribe's best player of the week. On the
  Tropical island: Storm (the next immunity challenge closes a third early), Sea fog (the
  main game's own chats shut for an hour, three hours before council) or Calm.
- **The message** is one a week between everybody, first in, up to 280 characters. The
  host reads it out unsigned. It can be reported, and only the safety team learns who
  wrote it. One the word list stops still uses up the week.
- **The bunker** is for the main game's ladder only.

The list this started from, in rough order:

1. **An Exile ladder** — points per player per week, and the season total. Pure and
   testable, like the planner.
2. **Exile tribes** — two of them, formed at the merge period, with the joining rule
   above. `Tribe` already has what it needs apart from knowing which game it is in.
3. **A rule for `exileStillOpen`** — closes after the last return period. One line,
   and it has been waiting for this decision.
4. **Name pools on `Island`** — data, per island.
5. **The return duel in the plan** — `"return-duel"` scheduled in each
   `exileReturnPeriods` week.
6. **A seventh jury vote** for the Exile champion, which Voting will need to know
   about.

## Still open

- How ladder points are earned. Challenge score alone, or does chat and the twist
  vote count? Reputation already exists and may be the same number.
- Whether the twist choice is the winning tribe's captain, a tribe vote, or the top
  player. A tribe of six voting on a twist every week may be one vote too many in a
  season already full of them.
- What happens on Exile Island in weeks 1–3 with only three to nine players, beyond
  a ladder. It is the thinnest part of the season and it is also where the
  week-one casualty forms their opinion of the whole product.
- Whether `exileReturns` above one breaks the main game. Two returns in a Classic
  season would make the vote mean noticeably less.

## A discussion of its own: what going to the bunker should cost

Raised by Les, 7 December 2026. **Not settled here, and it needs its own session.**

Recording it now because the reasoning is worth keeping.

Les runs trivia nights at the club as fundraisers. When a table disputes an answer
the organisers have given, **the dispute costs them money**. The organisers then
check it: if the table is right the answer is marked correct, and if they are wrong
they lose the money. A wager, not a free complaint.

Two reasons this matters more now than it did this morning:

1. **The return route gives the bunker panel a stake it did not have.** The PRD
   chose the eliminated pool to rule disputes precisely because they are "the only
   people left with nothing to win this week". A live way back into the main game
   means an Exile player now has an interest in who is still in it. Thin, but no
   longer nothing, and a wager is the natural answer to it.
2. **The current cost model is a count, not a wager.** Today a team gets a set
   number of requests a season and an upheld one comes back. A wager is a different
   shape: you stake something, and a bad call costs you it.

So the discussion is really a choice between three models — a limited number of
requests, a wagered stake, or both — and the obvious currency is reputation, which
is already in the product and already moves up and down.

The open question in the PRD about how many requests a team gets, and whether it
scales with the format, probably resolves into this same conversation.
