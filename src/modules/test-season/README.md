# test-season

A season two people can play in an afternoon: fourteen spots, twelve of them played by
the computer, and a Next button in place of the calendar.

**Owns:** who the computer players are, how they play a challenge, how they vote, and
keeping the two people in different tribes.

**Does not own:** any rule of the game. A computer player's entry goes through
`enterFor` and its vote through `castVoteFor`, the same as a phone's. How the calendar
moves is game core's (`clock.ts`), run by `clock-server.ts`.

**Talks to:** `challenge-engine` for what each challenge accepts, `voting` for the shape
of a council, `game-core` for players and the split. The server side is
`src/lib/firebase/test-season-server.ts`; the screens are in `src/components/test-season`.

Things worth knowing:

- A season is a test season when `season.testSeason` is true. Nothing here runs without it.
- A computer player's id starts with `computer-`, which no signed-in person's does.
- One left alone keeps going by the calendar. "Stop my test seasons" on `/test-season` marks
  them `abandoned`, which the island's clock leaves alone.
- Everything is seeded. Asking a computer player twice gives the same answer.
- They will not vote for a person at the first two councils (`SAFE_COUNCILS`). After that
  a person is as fair game as anybody.
- They don't chat, except to say the way in Buried Treasure. They dig one at a time, leave half their digs
  until a person has dug, wait to be told the way, and go exactly where a person sends them. Next hurries them.
- A day-long challenge fits any week here, so both big tribe games come up before the merge.
- For a photo challenge they send a drawing, and about one in four is the
  wrong colour, so there is something to dispute. In the word game they send a real word.
- Each has a drawn face where a person has a selfie.
- They play the secret puzzle and solve it a little over half the time. One holding an idol
  plays it at about half its councils.
