# Game core

Owns the spine of a season: the season itself, its players and its tribes. Every
other module hangs off this one.

## What it owns

| Entity | Notes |
| --- | --- |
| `Season` | Setup choices, status, and the generated `SeasonPlan` |
| `Player` | Status, tribe, reputation, VAR flags left, payment and photo consent |
| `Tribe` | Name, bandana colour, members, merged flag |
| `Invite` | The code on the link, its season, seats and who has taken them |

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
- `createSeason(setup, organiserId)` — a draft season with its plan attached.
- `voteOut(player, period, exileStillOpen)` — to Exile Island, or to the jury.
- `evacuate(player, period)` — a dropout, removed with no Exile place and no jury seat.

### Invites (`invites.ts`)

```ts
import { createInvite, joinCheck, inviteLink, rosterFromInvite } from "@/modules/game-core";
```

- `createInvite(seasonId, setup, organiserId)` — one invite per season. Six characters
  from an alphabet with no I, L, O, 0 or 1, because codes get read off a screen and
  typed into a phone. Lasts 30 days.
- `joinCheck(invite, roster, displayName)` — pure. Can this person take a spot?
  Checks the door first (closed, expired), then the person (name, seat, already in).
- `rosterFromPlayers` / `rosterFromInvite` — the same shape from two sources. The
  organiser's screen has the real roster; a joiner is not a player yet, so the rules
  will not let them read it and they get the counters carried on the invite instead.

**Where this is loose, on purpose.** The seat count and the used names live on the
invite document, and a joiner is allowed to increment them. Somebody holding a valid
code could corrupt those counters. They cannot touch the capacity, the season it points
at or the closed flag, the organiser's roster stays the truth, and the whole check
moves to a Cloud Function when payments land, which is the point at which getting it
wrong starts to cost money.

## Decisions baked in (5 December 2026)

- **Season length and frequency are organiser choices**, not constants. Presets are
  Classic (8 weeks), Blitz (8 nights) and Mini (3 weeks), plus custom.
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
- **$5 a player a season** (`PRICE_PER_PLAYER_CENTS`), each season charged separately.

## Still open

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
