# TeamIsland — working notes

Product brief: [TeamIsland PRD.md](./TeamIsland%20PRD.md). It is the source of truth for
game rules. Decisions were settled 5 December 2026 and are listed in its Decisions
table; the code comments point back at them.

## Conventions

- **Modules own their rules.** `src/modules/<name>/` with `types.ts`, implementation,
  `index.ts` and a `README.md` stating what it owns and who it talks to. Import from
  `@/modules/<name>` only, never a file inside another module.
- **Screens are thin.** Game rules live in modules so they can be tested without React.
- **Planner stays pure.** `planSeason` runs on every keystroke in the setup wizard: no
  I/O, no clock reads, no randomness without a seed.
- **No clock reads during render.** `cacheComponents` is on, so `new Date()` in a
  component body breaks the build. Read the clock in an event handler
  (`todayISO`, `nextMondayISO`) and pass the value in.
- **No `setState` in an effect.** The React 19 lint rule is on and it is right; derive
  the value or set it from a user action.
- **Firebase is optional at runtime.** Everything goes through `getDb()` and friends,
  which return `null` when the project is not configured. The app must still run.
- **Test the rules, not the pixels.** `npm test` covers the planner and lifecycle.
  Add cases there when a rule changes.

## Language

Australian English, plain words, the voice of the PRD. "Torches go out", not
"players are eliminated from the competition". Never the word "Survivor" anywhere
in the code, UI, comments or commit messages.

Three rules the UI keeps breaking if nobody writes them down:

- **No vendor names on screen.** "A payment link", never "a Stripe link". Players do
  not know what Stripe is. The same goes for Firebase, Gemini and ElevenLabs.
- **Never "the club pays".** Half the market is businesses. Say "one payment for the
  game", or "the organiser pays".
- **Nothing assumes a sport.** No squads, grades, grounds or fitness in anything an
  office would read. An adult squad and a workplace team run the same game.
- **"The finale", not "the final".** Les's call, 5 December 2026, reversing an earlier
  one. "Finale" is nobody's trademark and reads better than "the final", which sounds
  like a grand final. `finalistCount` and "the last 3 standing" stay as they are: a
  finale is an event, a finalist is a person. The words we must never use are
  "Survivor" and its catchphrases, like "the tribe has spoken".
- **"Tribes" stays.** Les's call, 6 December 2026, closing the question. It was put
  up for replacement with "camps" on the grounds that it is the show's signature
  word and sits right beside the banned catchphrase. Decided against: tribes is
  what the two sides are, the ban is on the catchphrase and not the noun, and no
  replacement read better. Settled, so do not raise it again.

## The build dashboard

[docs/build-progress.json](./docs/build-progress.json) is the checklist behind Les's
"Building the island" dashboard (artifact `3100cd2d-0ae9-4109-8ac3-3133ee6df622`).
One row per piece a part of the game needs, in season order, with `done` true or false.
When a piece lands, tick it in the same commit, then upload the file to the dashboard
again and point its `datasets/milestones` at the new upload with a fresh `updated.at`.
Tick a piece only when it works, not when it is started.

The same file drives `/progress` on the website, for people helping who do not have Claude.
It needs no upload: it is right as soon as the commit is live. A new part of the game needs a
place on the map in `src/components/progress/spots.ts`, and a test fails until it has one.

## Before you call something done

```bash
npm test && npm run lint && npm run build
```

## Feedback for Claude

Les and the testers leave notes on the website while Claude is off. When Les asks for the
feedback, open `/feedback` on the live site in the app's browser, signed in as Les, and
read the page. Every note says which page, challenge and moment it came from. Talk it over
with Les before changing a rule of the game, and mark each note once its change is live.
The steps are in [the feedback module](./src/modules/feedback/README.md).
