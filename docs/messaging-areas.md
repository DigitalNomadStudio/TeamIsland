# The messaging areas

7 December 2026 · what rooms a season needs, before any decision about how they are built

Twelve kinds of room and one message with nowhere to land. The technology question
is settled enough to leave alone — see the last section — so this is about what
surfaces exist, who is in them, and when they open and close.

## What M4SP already solves

The mentoring app stores a room, stores the messages, and keeps **membership as its
own document** at `chatParticipants/<roomId>_<userId>`. The fixed id is the good
part: the rules can check whether somebody belongs with a single lookup instead of
reading the room, and "which rooms am I in" is one query.

That model ports here nearly unchanged, and it is the right shape for a game where
most rooms are one-to-one.

Two notes for the port:

- M4SP still uses `room_id`, `user_id` and `created_at`, left over from when it ran
  on Postgres. TeamIsland is camelCase throughout. Normalise on the way in rather
  than carry two conventions.
- M4SP has one room type that matters, `direct`. We need a dozen, so the room's
  kind has to be a proper discriminator from the start, with the read rule hanging
  off it.

## The problem M4SP never had

**In M4SP a room exists because two people were introduced, and then it sits there
for months.** A mentor and a mentee are a stable pair.

Nothing in TeamIsland is stable. A player's set of rooms changes at least four times
in eight weeks and never once because anybody asked for it:

1. They join, and get a tribe chat.
2. The tribes merge, and two tribe chats become one.
3. They are voted out, lose the tribe chat and land on Exile Island.
4. Exile splits, and they get an Exile tribe chat.
5. Exile closes, and later exits go to the jury room instead.

Every one of those is driven by season state on a schedule, not by a person tapping
a button. **So something has to own opening and closing rooms on game events**, and
that is the real design work here. The storage model is the easy half.

## The twelve rooms

| # | Room | Who is in it | Who can read it | Opens and closes |
| --- | --- | --- | --- | --- |
| 1 | **Tribe chat** | One tribe | The tribe, plus whoever runs the season in a chaperoned one | Two at the split, one from the merge |
| 2 | **Private chat** | Any two players still in | The two of them | On demand |
| 3 | **Alliance group** | A player-made group | The group | On demand |
| 4 | **Exile chat** | Everybody on Exile Island | Them | From the first torch out |
| 5 | **Exile tribe chat** | One Exile tribe, six each | The tribe | Two of them, from the merge |
| 6 | **Jury room** | The late exits | The jury | From when Exile closes |
| 7 | **Bunker case thread** | The panel: everybody who is out | The panel, then the verdict to both sides | One per dispute |
| 8 | **Host channel** | Everybody | Everybody | Whole season |
| 9 | **Host direct** | The host and one player | That player | Whole season, one per player |
| 10 | **Organiser and player** | Whoever runs the season, and one player | The two of them | Whole season, one per player |
| 11 | **The back room** | The organiser and their offsiders | Them | Whole season |
| 12 | **Support** | Us and one player | Us and them | When a case needs it |

Three of these came out of the work done earlier today:

- **Exile tribe chats** exist because Exile Island now splits in two at the merge.
- **Host direct** exists because the deadline nudge and the idol clue were both made
  private: a nudge in the host channel is a shaming, and an advantage everybody
  hears about is not an advantage.
- **Organiser and player** exists because a moderation warning is private and
  explicitly never comes from the host, so it has to come from somewhere.

### The bunker has a job and nowhere to do it

Room 7 is a gap in the current design rather than a new idea. The panel — everybody
who is out — has to see the entry, see the rule, talk about it and vote. There is no
room anywhere for that.

One thread per dispute, opening when the request is backed and closing when the
verdict is announced. Per-dispute rather than one standing room, so two cases in the
same week cannot get muddled together, and so the thread is the audit trail.

### The host never converses

Worth stating because the interface has to make it obvious. The host's duty list has
nineteen duties and **not one of them is answering a player**. So both host rooms
are one-way: the channel is a broadcast and host direct is the host talking at you.

If either looks like a chat with a text box, people will reply to it and get nothing
back, which reads as broken software rather than as a character who does not answer.

## The homeless message

**The one anonymous message a week from Exile Island into the main game.** Nothing
in the PRD says where it appears.

Today's duty list has already half-answered it: `exile-message` is a host duty, with
an audience of everyone and a rule never to say who sent it. That puts it in the
host channel, presented by the host.

That is also the safer answer. The alternative — letting Exile write into a tribe
chat — hands the out-group a writable channel into the main game, which leaks far
more than one message and is harder to screen. Recommended, and worth a yes.

## How many rooms is that

For a Classic twenty-player season:

| | Count |
| --- | --- |
| Host channel, back room | 2 |
| Host direct, one per player | 20 |
| Organiser and player, one per player | 20 |
| Tribe chats: two, then the merged one | 3 |
| Exile chat, two Exile tribe chats, jury room | 4 |
| Bunker case threads | Under 1, per the PRD's own target |
| **Before anybody starts a conversation** | **about 50** |
| Private chats | Up to 190 possible among twenty |
| Alliance groups | Unbounded |

**About fifty rooms exist before a single player creates one**, and the great
majority of all rooms are one-to-one. That is exactly what a flat participants
collection is good at, which is why this is an extension of M4SP rather than a
rewrite.

## The rules that apply to every room

- **Each room names who can read it.** The 6 December decision requires it on every
  chat screen, so "who can read this" is a property of the room's kind, not a
  setting read once at season level.
- **Junior seasons have no private player-to-player chats**, so rooms 2 and 3 do not
  exist in one. The room list is a function of the season, not one fixed set.
- **Every room needs expiring messages**, because idols, immunity and advantages
  only ever drop inside chats and the drops are short-lived on purpose.
- **Screening runs on write, everywhere.** Settled earlier today: a word list and
  the report button, then a person. See chat-safety.md.
- **Chats and media are deleted a set time after the season ends.** Whether that is
  one retention rule or per room kind is not decided.

## Open questions

**1. When a player is voted out, do their private chats close?**

Recommended: yes. If they stay open, Exile Island leaks into the main game every
day, and the one anonymous message a week — which is the whole point of the
mechanic — stops being worth anything. This is the most consequential question in
the document.

**2. Do jurors keep private chats with the finalists?**

Recommended: no. If a juror can be lobbied in a direct message, the finale is
decided by whoever worked hardest where nobody could see it. The jury room is their
place. Same reasoning as the first question and probably the same decision.

**3. What happens to an alliance group when one of its members goes out?**

Three options: they are removed and the group carries on, the group closes, or it
follows them to Exile and becomes something else. Nobody has decided.

**4. What does a returning player bring back?**

They have spent weeks in the Exile chat and the Exile tribe chats, so they come
back knowing everything said there. That part is good drama. The question is their
old rooms: if private chats closed when they went out, do they reopen with full
history, or do they start again? And do they keep reading Exile after they leave it?

**5. Does the bunker thread show who voted which way?**

The verdict goes to both sides, and the PRD says never how an individual panel
member ruled. So the thread needs to show deliberation without attributing the
ballot, which is the same split tribal council already has.

**6. Can anybody react in the host channel?**

Read-only is the straight read, since the host has no duty to answer. Emoji
reactions would be cheap engagement with no reply expectation, but they are also
one more thing to screen.

## What the code would need

Nothing here is built. `src/modules/messaging/` holds chat safety and nothing else.

1. **A `ChatRoom` kind discriminator** covering the twelve, with the read rule and
   the "who can read this" label hanging off the kind rather than off each room.
2. **Membership documents** on M4SP's pattern, written by game events rather than by
   players.
3. **A pure room-lifecycle function.** This is the important one, and it should look
   like `planSeason`: given a game event — tribes split, merge, voted out, Exile
   splits, Exile closes, return duel won, evacuated — return the rooms to open, the
   rooms to close, and the membership to add or remove. No I/O, no clock, fully
   testable, so every one of the questions above becomes a test case rather than a
   paragraph somebody has to remember.
4. **Expiring messages**, for the drops.
5. **Firestore rules** that check membership with the single lookup the fixed
   participant id allows.

The lifecycle function is where this project's conventions pay off. The rules about
who can see what are exactly the kind of thing that rots in a component and holds
still in a tested module.
