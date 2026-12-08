# Messaging

Two things are built: chat safety (`screening.ts`) and the room model
(`types.ts`, `rooms.ts`). Messages themselves and the timed drops are still a
contract in this README.

The design is written up in
[docs/messaging-areas.md](../../../docs/messaging-areas.md) and
[docs/chat-safety.md](../../../docs/chat-safety.md). This module is where those
two documents turn into rules that hold still.

## Responsible for

- Twelve kinds of room, as one model rather than twelve implementations:
  tribe, private, alliance, Exile, Exile tribe, jury, bunker case thread, host
  channel, host direct, organiser-and-player, the back room, and support
- Who is in a room and in what capacity, and which rooms exist at all, both
  derived from season state rather than stored and patched
- Opening and closing rooms as the season moves, which is the hard part: a
  player's set of rooms changes at least four times and never because they
  asked
- Keeping the out-group sealed off, bar one message a period
- Timed idol and advantage drops that expire — **not built**
- Moderation and reporting

## The one rule

**No player who is out shares a writable room with a player still in.** Les's
call, 7 December 2026.

It is one rule rather than twelve read checks, because a rule spread over twelve
read checks rots. Every kind declares a `RoomSide`, and the five sides make the
rule true by construction:

| Side | Kinds | Why nothing crosses |
| --- | --- | --- |
| `in-play` | tribe, private, alliance | Holds players still in the game, only |
| `out` | Exile, Exile tribe, jury, bunker case | Holds players who are out, only |
| `one-player` | host direct, organiser-and-player, support | One player, and somebody who is not playing |
| `broadcast` | host channel | Everybody reads it, nobody who plays writes |
| `staff` | the back room | No players at all |

`findLeaks(state)` then checks it over the whole room list and returns the
offending pairs. Both directions count: out to in is Exile Island leaking into
the main game, and in to out is a juror being lobbied where nobody can see it.
`outGroupIsSealed(state)` is the same thing as a yes or no.

**The one designed exception is not an exception to this.** The single anonymous
message a period is delivered by the host in the host channel, so it is never a
write into a room by somebody who is out. `exileMessageCheck` guards it: one a
period between the whole out-group, from Exile Island only, never attributed.
That is why the room rules need no special case, and the test suite asserts the
host channel has no writers at all.

### What the walk found

The invariant test walks every kind of room holding every player at once, in
both statuses, both settings of the open question below and both oversight
settings. Writing it turned up a real hole: the three one-player kinds granted
write access to any member, so a room of one of them that somehow held two
players would have been a back channel between them. They hold one player by
definition and now the rules say so, refusing everybody if the room is malformed.

The leak-reporting branches are, as it stands, unreachable through the public
interface — which is the claim the design makes. So the suite also asserts the
structural version: for every kind, in every state it was given, the players who
can write are all on one side of the game.

## Public interface

Import from `@/modules/messaging` only.

```ts
import {
  seasonRooms, visibleRooms, writableRooms, roomAccess, roomMembers,
  findLeaks, outGroupIsSealed, createRoomCheck, exileMessageCheck,
  planRoomChanges, screenMessage, reportMessage, routeFlag,
} from "@/modules/messaging";
```

### Rooms

- `seasonRooms(state)` — every room the season has. About fifty exist before a
  single player creates one: the host channel, the back room, and one host
  direct and one organiser-and-player room per player.
- `visibleRooms(state, playerId)` / `writableRooms(state, playerId)` — the two
  questions a chat list has to answer.
- `roomAccess(room, player, state)` — `"none"`, `"read"` or `"write"`.
- `roomMembers(room, state)` / `seasonMemberships(state)` — membership
  documents, each with the reason for its access, for the chat screen and the
  audit trail.
- `membershipId(roomId, playerId)` — the fixed `<roomId>_<playerId>` id the
  mentoring app proved: belonging is one lookup, and "which rooms am I in" is
  one query.
- `createRoomCheck(kind, playerIds, state)` — the two kinds players make
  themselves. Refuses an out player, a junior season, and a list of one.
- `planRoomChanges(before, after)` — what a change of season state does: rooms
  to open, rooms to close, memberships to add and drop, and plain-English notes.
- `ROOM_KINDS` / `allRoomKinds()` — the twelve, each with the "who can read
  this" label the 6 December decision requires on every chat screen.

`planRoomChanges` takes two states rather than a game event on purpose. Every
event the design document lists — tribes split, merge, a torch out, Exile
splits, Exile closes to new arrivals, the return duel won, an evacuation — is a
change to season state, and the transitions themselves belong to Game core,
which already owns `voteOut` and `evacuate`. The caller applies the event there
and hands both states here. Nothing is duplicated, and the diff covers events
nobody has thought of yet.

### Chat safety

- `screenMessage(text, context)` — the word list on write. `null` when the
  message is clean, which is almost every message.
- `reportMessage(text, context)` — a player pressed report. Always reaches a
  person, whatever the words were.
- `routeFlag(tier, source, context)` — who gets told and whether the message
  sends.

**Run the screening on the server.** A check inside the app is removed by
anybody who would trip it.

## Owns

`ChatRoom, RoomMembership, RoomKind, RoomSide, RoomAccess, RoomStatus,
MessagingSeasonState, PlayerSide, RoomLeak, SafetyTier, FlagOutcome`.
`Chat, Message, Idol` are still a contract.

## Talks to

Game core (reads `Player` and `Tribe`, never writes them), Host, Admin.

Nothing here reads the clock, does I/O or rolls dice. The period comes in as a
number and the season state comes in as a value, the same way `planSeason`
works. There is no Firestore wiring beyond the types: the membership documents
are shaped for the single lookup the fixed participant id allows, and the rules
that enforce it are not written yet.

## Decisions baked in

- **No player who is out shares a writable room with a player still in.** As
  above. Private chats go read-only when a torch goes out, an alliance group
  carries on without them, and a juror cannot be lobbied in a direct message.
- **Closing a room makes it read-only, never deleted.** Enough to stop
  information flowing, and it does not take anybody's history off them. The
  retention rule clears it with everything else after the season.
- **The host never converses.** Nineteen host duties and not one of them is
  answering a player, so the host channel and host direct are both one-way. If
  either looked like a chat with a text box, people would reply and get nothing
  back, which reads as broken software rather than as a character who does not
  answer.
- **One bunker thread per dispute**, so two cases in a period cannot get muddled
  together and so the thread is the audit trail. The verdict reaches both sides
  through the host, never through the thread.
- **Junior seasons have no private player-to-player chats**, so two of the
  twelve kinds do not exist in one. The room list is a function of the season.
- **Abuse is caught by a word list and the report button**, never by a model
  reading every message. Les's call, 7 December 2026.
- **The scheming is never flagged.** "We're voting Dave out" is the product.
  "Dave is pathetic" is not.
- **Three safety tiers**: a note alerts nobody and only builds a pattern, a
  review goes to a person, a hold never sends.
- **Routing follows the chat-oversight setting.** The organiser where they
  already read the chats, us where nobody may. A hold always reaches us.
- **Junior seasons pre-moderate**: anything past a note is held before it sends.
- **The serious terms are not in source control.** They load as data, like
  islands.

## Readings taken, where the design document left room for two

Each of these is a call made to get the module written. None is settled; say so
if one is wrong.

1. **"Exile closes" means closed to new arrivals.** The design document's
   lifecycle list says later exits go to the jury room *instead*, and nobody is
   ever knocked out of Exile Island, whose ladder runs to the finale. So
   `exileClosed` opens the jury room and sends new exits there, and leaves the
   Exile chat and the two Exile tribe chats open for the people still competing
   for the title.
2. **Whoever runs a season is on neither side of it.** `playerSide` returns
   `"not-playing"` for the organiser and their offsiders whatever their status
   says. Game core keeps role on one axis, and the brief has a person run one
   season and play another rather than both at once. This is what makes the rule
   provable: a room holding one player plus the organiser holds one side only.
   If an organiser is ever allowed to play their own season, this is the line
   that has to change first.
3. **A room that carries on without an out player is lost to them; a room that
   has stopped is not.** The design document says both "an alliance group
   carries on without them" and "closing a room makes it read-only, not
   deleted", and the two pull against each other for a group that is still live.
   The rule wins: an out player gets nothing in a live alliance group, because a
   group holding both sides is the leak wearing a different hat, in the
   document's own words. Where a room has actually stopped — a private chat
   whose other half is still in, the two tribe chats the merge superseded, a
   settled bunker thread — they keep reading it, because nobody is adding to it.
   Doing this properly wants a cut-off at the message rather than the room, and
   this module has no messages yet.
4. **A live tribe chat goes when a torch does**, history and all. Reading one
   would be a day-by-day feed out of the main game.
5. **An evacuated player sits on no panel.** No Exile place and no jury seat, so
   no bunker seat either. They are still "out" for the purposes of the rule.

## Still open

**A returning player's old rooms — left undecided, on purpose.**
Open question 2 in the design document, and not ours to settle. The model holds
both answers: `MessagingSeasonState.returnedPlayerHistory` is
`"reopen-old-rooms"` or `"start-again"`, it is a required field with no default
so nothing gets chosen quietly, and both are tested. The document leans towards
reopening — "the kinder read and probably right" — and that leaning is recorded
here rather than in the code. What *is* implemented is the part the document
calls certain: a player who wins their way back stops reading Exile Island, the
Exile tribe chats and the bunker thread the moment they leave, whichever way the
setting goes.

The rest, roughly in the order they will bite:

- **Do out players get private chats with each other?** Open question 1.
  `createRoomCheck` refuses them for now, which is the conservative read and a
  one-line change if the answer comes back yes.
- **Does the Exile champion join the jury room, and when?** The champion gets a
  jury vote, which is what makes the jury odd so it cannot tie, but the room
  table seats the jury room from the late exits. Not addressed either way in the
  design document. Right now status is what decides it, so the champion joins
  when their status does.
- **Does the bunker thread show who voted which way?** Open question 3. The
  thread has to show deliberation without attributing the ballot, which is the
  same split tribal council already has. A message-level matter, so it waits on
  messages.
- **Can anybody react in the host channel?** Open question 4. Read-only is the
  straight read and what is implemented; reactions would be cheap engagement
  with no reply expectation, and one more thing to screen.
- **Expiring messages.** Every room needs them, because idols, immunity and
  advantages only ever drop inside chats and the drops are short-lived on
  purpose. Not built.
- **Retention**: one rule for the season, or one per kind of room.
- **Junior seasons have no private player-to-player chats.** Enforced here
  (`createRoomCheck`, and `seasonRooms` drops the two kinds). Game core does not
  know about it.
- Who curates the real word lists, and where they load from.
- Whether a run of notes auto-escalates to a review, and at what count.
- What a warning looks like to the player who gets one.

## Tests

```bash
npm test
```

`__tests__/rooms.test.ts` covers the twelve kinds, each kind's lifecycle, and the
invariant — including the walk over every kind and every in-and-out pair, which
is the test that fails if a future change opens a back channel.
