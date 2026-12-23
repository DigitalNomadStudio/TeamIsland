# Camp

The screen a player comes back to between things: what is on now, what is next and
when, the latest news, and who is still in.

## Responsible for

- Which cards are on Camp, in what order, and what each one says
- What is coming up, and what this player must not hear is coming
- Whose fire a player sits at, and who counts as being there now
- Which news is shown, and who is still in each tribe

## Owns

`CampView`, `CampFire`, `CampCard`, `CampNext`, `CampNews`

## Talks to

Season core (the calendar, players, tribes). The server part, `camp-server.ts`, reads
the season, asks the challenge engine, voting and idols modules what is going on, and
hands the answers here.

## Decisions baked in

- **Whatever is waiting on you comes first.** Then whatever closes soonest.
- **The fence holds here too.** A quick-fire before the merge shows only your own
  tribe's count and news. The big challenge's news says who is going to council and
  stops, because who is safe came out of the other tribe's quick-fire.
- **The return duel is a surprise.** It is never on the Camp of somebody who isn't on
  Exile Island: not as a card, not as something coming up, not as news.
- **The secret puzzle is only on its owner's Camp.**
- **The fire is your tribe's own chat, not another one.** What is said at Camp is in the
  tribe chat and the other way round. "Here now" means Camp was open in the last minute,
  and only the people in that room are told.

Pure. The caller passes the time in.
