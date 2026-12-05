# TeamIsland

A reality-show elimination game played on players' phones, built for team bonding.
Real-world challenges win immunity. The scheming, the alliances and the votes
happen in the app.

**Be the last voted off the Island**

The product brief lives in [TeamIsland PRD.md](./TeamIsland%20PRD.md). Read it before
changing game rules: the decisions in it were argued through, and the code points
back at them.

## Running it

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # season planner and game lifecycle
npm run build   # production build, type-checks as it goes
npm run lint
npm run icons   # redraw the PWA icons after editing scripts/make-icons.mjs
```

No Firebase project is needed to run the app. Firebase initialises lazily and
`firebaseConfigured()` is false until `.env.local` has real values, so the setup
screen works offline and keeps its game in memory.

## What is built

| Area | State |
| --- | --- |
| Game core module | Season planner, tribe split, game and player lifecycle, 34 tests |
| Setup wizard (`/setup`) | Every organiser choice, with the season breakdown updating live |
| Landing page (`/`) | Hero, how a week runs |
| PWA shell | Manifest, icons, offline page, service worker (production only) |
| Firebase | Client wiring, Firestore layout, security rules, App Hosting config |
| Everything else | README contracts only, see `src/modules/*/README.md` |

Nothing writes to a database yet. "Launch and send invites" is deliberately dead
until the payments and messaging modules exist.

## Layout

```
src/
  app/            Routes. Thin: screens compose modules, they do not hold rules.
  components/     UI. setup/ is the organiser wizard.
  lib/firebase/   Client init and the Firestore collection layout.
  modules/        One folder per module, each with its own README and interface.
scripts/          Build-time tools (icon generation).
firestore.rules   Votes stay secret until the reveal; private chats stay private.
```

Modules talk to each other through their `index.ts` only. Import
`@/modules/game-core`, never `@/modules/game-core/season`.

## Build order

Game core → Challenge engine, Messaging, Voting (the playable loop) → Host and
Island → Payments → Guide, finale and sponsors → Gamification.

## The one bit of maths worth knowing

Twenty players cannot become a final three in eight weeks at one elimination a
week: that only removes seven. The planner solves for it instead of assuming —
`planSeason` works out how many eliminations the season needs, spreads the extras
across the early councils where two tribes are voting anyway, and warns the
organiser when a format cannot absorb the player count.

## Legal

Never the word "Survivor", its logo, fonts or catchphrases. Islands, tribes,
immunity, idols and voting are generic mechanics and fine in our own art style.
Music is original. See the PRD for the full position.
