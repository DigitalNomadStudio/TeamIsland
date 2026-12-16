# Exile Island

Where a torch that has gone out keeps playing. The design is
[docs/exile-island.md](../../../docs/exile-island.md); this module is the rules in it.

## Responsible for

- The ladder: points for where somebody finishes in every challenge, added up all
  season, and who wins the Exile Island title
- Dividing Exile Island into two named tribes on the night the main game merges, and
  where a late arrival goes
- Which Exile tribe won the week, and who chooses the twist
- What each twist does to the main game, and when
- Deciding the return duel

## Not responsible for

- Going out (`voteOut`), the merge (`mergeTribes`) and walking back in (`comeBack`).
  Those change players and main-game tribes, so they are game core's.
- Scoring a challenge. The challenge engine ranks entries; this module asks it to rank
  Exile Island's on their own.
- The one anonymous message in, and the Exile chats. Messaging's.
- The jury vote. Voting's, which is handed the champion.

## Interface

```ts
import { exileResults, exileLadder, decideDuel, twistChoices } from "@/modules/exile";
```

Everything is pure. The clock and the season's seed are passed in.

- `exileResults(instances, entries, nowMs)` is every closed challenge as Exile Island's
  ladder saw it. Nothing is stored as a running total, so there is none to go wrong.
- `exileLadder(results, exileIds)` and `exileChampion(results, exileIds, seed)`. Somebody
  who has gone back to the main game drops off the ladder.
- `shouldSplit`, `splitExile`, `joinExileTribe`, `leaveExileTribe`: the two tribes.
- `weekIsIn(plan, period, nowMs)` and `weekWinner(args)`: who won, and who chooses.
- `twistChoices`, `chooseTwist`, `twistIsDue`, `twistLanded`, `chatsAreQuiet`,
  `closeEarly`: the twist from choice to landing. The island names them, these are what
  they do.
- `decideDuel(args)`: best first, and who goes back.

## How it runs

`src/lib/firebase/exile-server.ts` is the clock's side: merge and split, the duel's
result, late arrivals, the week, the twist landing and the champion. It runs on every
tick after the host has spoken, so a torch going out is always heard before the merge or a
return. `exile-view.ts` is what one person may see. The main game never receives the duel,
the twist or whether a message has been sent, so there is nothing on their phones to find.

## Decisions made here, to be confirmed

These stand in for open questions in the design. Each is one constant or one function.

- **Ladder points are challenge places only:** 10, 8, 6, 5, 4, 3, 2, then 1 for having a
  go. Chat counts for nothing. The duel pays no ladder points, because it is the other prize.
- **The duel counts double and form is added on:** average points over the last two
  periods, counting only challenges the player was there for. Everybody on Exile Island
  is in it, and somebody always goes back, because the plan's numbers count on it.
- **The winning tribe's best player of the week chooses the twist.** One tap, not one
  more vote. If they say nothing in time, nothing happens.
- **A week is won on each tribe's best few**, as many as the smaller tribe has, so being a
  player down does not cost it.
- **The split needs four players** and a challenge still to come. Under that it stays one
  ladder.

## Open

- The handover of the title, and the champion's jury vote, wait for the finale to be
  played in the app. `season.exileChampionId` is set after the last council.
- What Exile Island does in weeks one to three beyond the ladder.

## Tests

```bash
npm test
```

`__tests__/exile.test.ts` covers the rules.
`src/lib/firebase/__tests__/exile.emulator.test.ts` runs a whole Classic season of twenty
on the clock against the local database.
