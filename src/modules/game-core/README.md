# Game core

Owns the spine of a season: the season itself, its players and its tribes. Every
other module hangs off this one.

## What it owns

| Entity | Notes |
| --- | --- |
| `Season` | Setup choices, status, and the generated `SeasonPlan` |
| `Player` | Status, tribe, reputation, VAR flags left, payment and photo consent |
| `Tribe` | Name, bandana colour, members, merged flag |
| `Invite` | The code on a link, its season, how many spots are gone and when it runs out |
| `HandPicked` | One person's own invite: their name, whether they have answered, how long is left |
| `Standby` | Somebody who missed out and wants in, in order |

## Public interface

Import from `@/modules/game-core` only.

```ts
import { defaultSetup, planSeason, createSeason, splitTribes, evacuate } from "@/modules/game-core";
```

- `planSeason(setup)` — pure. Turns setup choices into a dated plan: periods,
  challenges, council nights, eliminations, merge, Exile returns, warnings.
  The setup screen calls this on every keystroke, so it must stay cheap and free
  of side effects.
- `splitTribes(candidates, mode)` — random or AI-balanced split by snake draft.
  By-challenge and convener splits return `pending: true`, because something has to
  happen before the tribes exist: the first challenge, or the organiser.
- Shell Dig (`openShell`, `endDig`, `digIsOver`): the season starts with a secret deal, which only the
  server keeps. Each shell opened is noted by name, never by colour. The last one, a day, or
  whoever runs the season ends it.
- `startSeason`, `chooseCaptains`, `makePick`, `convene` (`split.ts`) — the split as it
  happens in a season, each pure: the season as it stands in, what changes out. Starting
  shares out the paid players (`splitPool`); random and balanced land at once, by
  challenge waits on the two captains and then takes picks turn about, the challenge
  winner first; the organiser's teams are placed and revealed in one go. Whoever runs the
  season can pick for a captain who has gone quiet. The split lives on `season.split`, so
  every phone sees it move, and late entry waits until it is revealed.
- `createSeason(setup, organiserId)` — a draft season with its plan attached.
- `voteOut(player, period, exileStillOpen)` — to Exile Island, or to the jury.
- `mergeTribes(season, players)` and `comeBack(player, period, tribes, players)`
  (`merge.ts`) — two tribes become one, and the duel's winner walks back in. Both wait on
  `nightOver(plan, period, councils, nowMs)`, so nothing happens while a torch is still
  going out. `mergePeriod(plan)` is the night itself.
- `calendarEvents(plan)`, `nextOnCalendar`, `pullFor`, `pullPlanForward` (`clock.ts`) —
  pure. "Run the next thing" for a trial game with no set times: the next thing on the
  calendar is brought to now and everything still to come moves up by the same amount,
  so the order and the gaps stay. Nothing that has happened moves. The server side is
  `lib/firebase/clock-server.ts`, which also moves the copies of those times on open
  challenges, a council still voting, an Exile twist and a Faraway Friends link.
- `evacuate(player, period)` — a dropout, removed with no Exile place and no jury seat.

### Invites (`invites.ts`, `door.ts`)

```ts
import { createInvite, joinView, takeSpot, handPick, settle } from "@/modules/game-core";
```

The plan is "Inviting players" in the PRD. `invites.ts` is what an invite is and
whether its door is open; `door.ts` is everything that happens at the door.

- `createInvite(seasonId, setup, organiserId)` is the group link, one per season. Six
  characters from an alphabet with no I, L, O, 0 or 1, because codes get read off a
  screen and typed into a phone. It starts shut, and its time starts when it opens.
- `doorState(invite, nowMs)` says whether it is open, not open yet, opening later,
  closed, out of time, or shut for good because the first council has been held.
- Every move in `door.ts` is pure and takes the same thing, a `DoorWorld` (the group
  link, the players, the hand-picked invites and the standby list), and gives back the
  world after it or the reason it can't happen: `handPick`, `markSent`, `moreTimeFor`,
  `cancelPick`, `openDoor`, `closeDoor`, `takeSpot`, `declineInvite`, `goOnStandby`,
  `markPaid` and the rest.
- `settle(world, nowMs)` is what time does by itself: held spots run out, the link opens
  when it was set to, an unpaid spot moves on, and the next in line gets an offer. It
  runs after every move and on the island's clock, so it must be safe to run twice.
- `joinView(...)` is what somebody looking at a link should be shown. It never decides
  anything: the server runs `takeSpot` again.

Things that are easy to get wrong:

- A hand-picked invite's time starts when it is **sent**, not when it is made. Sending
  it again is a nudge and does not start the time over.
- Opening the group link the first time puts unanswered held spots back in the pool.
  Opening it again after closing it does not.
- An unpaid spot is only taken off somebody when there is a person on standby to have
  it. Until then they can still pay late.
- Standby offers stop while the group link is closed or not open yet.
- `HOURS_TO_TAKE_OFFER` (24) is a stand-in. The PRD still has the question open.

The server does all of this, in `src/lib/firebase/door-server.ts`, one transaction per
move, so two people pressing the button for the last spot cannot both get it. A phone
can read its own invite and nothing it could write would change who is in.

## Decisions baked in (5 December 2026)

- **Season length and frequency are organiser choices**, not constants. Presets are
  Classic (6 weeks, the standard), Traditional (8 weeks), Blitz (8 nights) and Mini (3 weeks), plus custom.
- **A day with nothing on is a strategy day** (22 December 2026). `seasonCalendar` reads
  the plan out one day at a time for the calendar on the setup screen. It never names
  a challenge: Tribe v Tribe until the merge, Tribe challenge after it.
- **Eliminations are solved for, not assumed.** 20 players down to a final 3 takes
  more than one elimination a week, so the planner spreads doubles across the early
  councils and warns when a format cannot absorb the player count.
- **Two VAR flags a season**, spent whether upheld or not (`VAR_FLAGS_PER_SEASON`).
- **Evacuation is not elimination.** Separate status, no Exile, no jury seat.
- **Late joiners and replacements come in up until the first council** (13 December
  2026). A late joiner goes into the smaller tribe; a replacement takes an evacuated
  dropout's tribe and starts fresh. The organiser brings them in from the roster, and
  the invite link stops taking joins at the first council (`invite.joinBy`). See
  `latecomers.ts`.
- **A flat $100 a season** (`SEASON_PRICE_CENTS`), each season charged separately. When
  everybody pays their own way, `playerShareCents` splits it over the spots set at setup, rounded
  up to the next 50 cents.

## Still open

- The captains come from the first challenge, but challenge results are not saved on
  the server yet, so whoever runs the season names the top two by hand.
- The PRD says main-game tribes name themselves. For now they take the seed names
  (`TRIBE_SEEDS`).

- A single payment needs a headcount at setup. Charge for the seats up front, or per
  seat as players accept? The invite carries `capacity` either way, so this is a
  payments question, not an invites one.
- What happens if nobody completes a challenge: immunity unawarded, or to the best
  partial attempt?
- A tied jury vote at the final.
- Whether the short-handed tribe gets an advantage after a pre-merge evacuation
  (`tribeImbalance` is there to detect it).

## Tests

```bash
npm test
```
