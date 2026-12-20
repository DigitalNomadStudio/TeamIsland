# Finale and sponsors

The finale is built. Sponsors, weekly prizes, the collage and the "mission passed"
moment are not yet.

## The finale

`finale.ts` holds the rules, `news.ts` what the host channel says. Both pure.

The last two or three standing, a word each to the jury, the jury vote, the winner.
It runs on buttons, not the calendar: the plan gives the finale no date, and a trial
game runs one thing after the next. Whoever runs the season (the organiser or an
offsider) moves it on.

1. **Ready.** Once no tribal council is running and two or three players are left,
   whoever runs the season sees "Open the finale". It goes on who is actually left,
   not the plan's count, and warns if that is not the count the season was set for.
2. **A word to the jury.** Each finalist writes one thing, up to 400 letters, and can
   change it. Everybody reads them. The jury is sealed off from the main game all
   season, so this is public, never a private word.
3. **The jury votes.** An ordinary live council with the id `finale` and kind `jury`,
   so `tickSeason` moves it on the same beat as tribal council. It closes the moment
   the last juror votes, or when whoever runs the season presses "Read the votes now".
   The finale document counts how many votes are in, never whose.
4. **The reading.** One vote every 8 seconds, on every phone at once.
5. **The winner.** The winner's status becomes `winner`, the others `finalist`, the
   season `complete`. The screen shows the prize and sponsor exactly as the organiser
   typed them, the count and the Exile Island champion.

Remote is the base system. In person is the same screen on the big screen, run from
one device, so nothing changes with `finaleMode`.

### A tied jury

A jury of three finalists can still tie (seven votes, 3-3-1), and so can a jury with
a no-show. The jurors vote again between the tied finalists only; if that is level
too, the island's ladder decides and the higher reputation wins; a draw only if the
ladder is flat. See `juryTieOptions` in the voting module. **Claude's proposal,
21 December 2026, for Les to confirm.** The PRD still has the question open.

## Public interface

Import from `@/modules/finale-sponsors` only.

- `finaleReadiness({ season, players, councils })` — can it open, who the finalists
  and jury are, and any warning.
- `openFinale(args)`, `sayToJury(finale, playerId, body, nowMs)`,
  `openJuryVote({ finale, season, nowMs, seed })`, `readVotesNow(live, nowMs)`,
  `everyJurorIn(live, votesIn)`, `crown(finale, winnerId, nowMs)`.
- `finaleStage(finale, live, ready)` — not-yet, ready, words, voting, reading, crowned.
- `finaleOpenNews`, `juryVoteNews`, `winnerNews`, `prizeLine`.

On the server: `src/lib/firebase/finale-server.ts`. The screen:
`/season/<id>/finale`. Try it on one machine with `scripts/seed-finale-emulator.mjs`.

## Responsible for

- The finale and the winner screen
- Sponsors, weekly prizes and the grand final prize (not built)
- Sponsored challenges (not built)
- The 'mission passed' moment (not built)
- Team collages in front of the sponsor's shop or logo (not built)
- Photo-use consent, including parent consent for juniors (not built)

## Owns

`Finale`, and later `Sponsor, Prize, Collage`

## Talks to

Challenge engine, Voting, Game core, Host

## Decisions baked in

- The finale runs either in person or fully remotely; the organiser picks at setup.
- No collage is made without a photo-use consent tick from every player in it.

## Still open

- The tied jury rule above, for Les to confirm.
