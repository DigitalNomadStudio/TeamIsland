# Challenge engine

`packs.ts` holds the six packs and the proof rules.

## Responsible for

- Challenge packs and challenge types
- Rally clue chains, unlocked by GPS or QR code one stop at a time
- Escape-room puzzle chains
- Deadlines and the in-app camera
- Photo stamping: game, challenge, player, date, time, GPS
- A random twist on the day, so nothing can be pre-made
- Scoring and immunity
- VAR disputes: player flags, AI first call, game master final word

## Owns

`Challenge, Pack, Entry, Dispute`

## Talks to

Game core, Host, Messaging (drops), Finale and sponsors

## Decisions baked in

- All challenges are written in-house. No coach-written or player-submitted challenges, so no moderation pipeline.
- Two VAR flags a player a season, spent whether the flag is upheld or not.
- Every challenge is play-tested against three tests: anyone can have a go, it is fun to watch back, the app can score it fairly.
- Plan on about six new challenges a month so a club's second season does not repeat its first.

## Still open

- What happens if nobody completes a challenge: immunity unawarded, or to the best partial attempt?
- Do VAR flags stay at two for a Blitz season, or scale with the format?
