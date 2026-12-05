# Game core

Owns the spine of a season: the game itself, its players and its tribes. Every
other module hangs off this one.

## What it owns

| Entity | Notes |
| --- | --- |
| `Game` | Setup choices, status, and the generated `SeasonPlan` |
| `Player` | Status, tribe, reputation, VAR flags left, payment and photo consent |
| `Tribe` | Name, bandana colour, members, merged flag |

## Public interface

Import from `@/modules/game-core` only.

```ts
import { defaultSetup, planSeason, createGame, splitTribes, evacuate } from "@/modules/game-core";
```

- `planSeason(setup)` — pure. Turns setup choices into a dated plan: periods,
  challenges, council nights, eliminations, merge, Exile returns, warnings.
  The setup screen calls this on every keystroke, so it must stay cheap and free
  of side effects.
- `splitTribes(candidates, mode)` — random or AI-balanced split by snake draft.
  By-challenge and convener splits return `pending: true`, because something has to
  happen before the tribes exist: the first challenge, or the organiser.
- `createGame(setup, organiserId)` — a draft game with its plan attached.
- `voteOut(player, period, exileStillOpen)` — to Exile Island, or to the jury.
- `evacuate(player, period)` — a dropout, removed with no Exile place and no jury seat.

## Decisions baked in (5 December 2026)

- **Season length and frequency are organiser choices**, not constants. Presets are
  Classic (8 weeks), Blitz (8 nights) and Mini (3 weeks), plus custom.
- **Eliminations are solved for, not assumed.** 20 players down to a final 3 takes
  more than one elimination a week, so the planner spreads doubles across the early
  councils and warns when a format cannot absorb the player count.
- **Two VAR flags a season**, spent whether upheld or not (`VAR_FLAGS_PER_SEASON`).
- **Evacuation is not elimination.** Separate status, no Exile, no jury seat.
- **$5 a player a game** (`PRICE_PER_PLAYER_CENTS`), each game charged separately.

## Still open

- What happens if nobody completes a challenge: immunity unawarded, or to the best
  partial attempt?
- A tied jury vote at the final.
- Whether the short-handed tribe gets an advantage after a pre-merge evacuation
  (`tribeImbalance` is there to detect it).

## Tests

```bash
npm test
```
