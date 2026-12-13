# Messaging

Five files. `rooms.ts` holds the room model, `screening.ts` chat safety,
`messages.ts` the messages themselves, `drops.ts` the timed idol and advantage
drops, and `state.ts` builds the room rules' input from what the database
holds. Moderation case handling is not here: a person decides every case, and
that queue lives in Admin.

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
- Timed idol and advantage drops that expire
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

### Messages

`messages.ts` does almost nothing on its own, on purpose. A message is allowed by
`roomAccess` and judged by `screenMessage`, and both already existed; what this
file adds is the one place the two meet, so there is no way to post into a room
without passing both.

```ts
import { sendMessage, deliverExileMessage, visibleMessages } from "@/modules/messaging";
```

- `checkMessage(args)` — pure, so a screen can disable the box with the same rule
  that will reject the send. `roomAccess` already downgrades write to read on a
  closed room, so "this room is closed" and "you were never in it" are told apart
  by the room's own status rather than by a second rule that could drift.
- `sendMessage(args)` — screening runs on write, which is the 7 December decision:
  a word list on the way in, never a model reading every message. A held message
  comes back with its flag on it, so the case queue has everything it needs and the
  room never sees it.
- `deliverExileMessage(args)` — the one channel the out-group has into the main
  game. Built here rather than through `sendMessage` because it is **not a write by
  the player**: the host says it, in the host channel, unattributed. That is why the
  room rules need no special case for it. Call `exileMessageCheck` first; this does
  the delivering, not the allowing.
- `removeMessage` / `visibleMessages` — a held or removed message is not in the room.

The sender of an anonymous message is never put on it. There is a test asserting
the player id appears nowhere in the message object, because the moment it does
the one designed exception becomes a leak.

### From the database to the rules

```ts
import { chatStateFrom, roomTitle, whoCanRead, safetyLine } from "@/modules/messaging";
```

- `chatStateFrom(input)` — the season, its players and tribes, the rooms players
  made and the support rooms Admin has opened, turned into a
  `MessagingSeasonState`. The server and the tests build it the same way.
  Whoever runs the season usually has no player record, so they are added as
  one with the organiser role: the back room, the organiser-and-player rooms and,
  in a chaperoned season, the tribe chats all need them.
- `periodAt(plan, nowMs)` / `exileClosedAt(plan, period)` — the period by the
  clock, and Exile closing on the same line council draws.
- `chatSettings(season)` — the oversight and junior settings. Neither is on the
  setup screen yet, so a season without them reads as nobody reading and not
  junior: the stricter answer, which sends safety cases to us rather than
  putting private messages in front of an organiser who was never asked.
- `playerMadeRoomId` — a private chat between the same two people is always the
  same room; an alliance group is new every time.
- `roomTitle` / `whoCanRead` / `safetyLine` / `ROOM_ORDER` — what the chat screens
  show. `whoCanRead` adds "and whoever runs the season" to a tribe chat in a
  chaperoned season; `safetyLine` is the one exception to "nobody reads the
  chats", named on every chat screen as the 7 December decision requires.

### Drops

A drop appears in a room, sits there for a window, and goes if nobody takes it.
First in wins, which is the whole tension of it.

```ts
import { scheduleDrop, claimDrop, spendDrop, liveDrops } from "@/modules/messaging";
```

- `scheduleDrop(args)` — a window in minutes. Never zero-length.
- `isLive` / `isExpired` / `minutesLeft` / `liveDrops` — a claimed drop is neither
  live nor expired. It is gone.
- `checkClaim` / `claimDrop` — first in wins, and a refused claim leaves the drop
  exactly as it was.
- `spendDrop` — played. An idol is worth one council and then it is gone.
- `dropSummary` — for the host's idol-clue duty. Says what and where, never who:
  a drop nobody has taken is worth nothing once it is narrated to one person.

**A player who is out cannot claim a drop.** An idol is only worth something at a
council they are at, and letting Exile Island take one would hand the out-group a
lever on the main game — the one thing the room rules exist to stop. It is checked
here as well as being true by the room rules, because this is a second door into
the same house.

## Owns

`ChatRoom, RoomMembership, RoomKind, RoomSide, RoomAccess, RoomStatus,
MessagingSeasonState, PlayerSide, RoomLeak, SafetyTier, FlagOutcome`.
`Message` and `Drop` are owned here too. A chat is a `ChatRoom`, and its messages
live under it in the database.

## Talks to

Game core (reads `Player` and `Tribe`, never writes them), Host, Admin.

Nothing here reads the clock, does I/O or rolls dice. The period comes in as a
number and the season state comes in as a value, the same way `planSeason`
works.

## In the database

The wiring is in `src/lib/firebase/chats-server.ts` (the server) and
`src/lib/firebase/chats.ts` (the phone), with the layout in `chat-docs.ts`:

```
seasons/{s}/chats/{roomId}                  one room, as seasonRooms derives it
seasons/{s}/chats/{roomId}/messages/{id}    what was said in it
seasons/{s}/chatMembers/{roomId}_{uid}      one membership per person per room
seasons/{s}/cases/{caseId}                  chat-safety cases (Admin's)
```

- **Rooms and memberships are written by the server from season state**
  (`syncRooms`), never patched. It runs when somebody opens the chat list, when
  a room is made, when a torch goes out on the clock and after a case is closed.
  The whole picture is fingerprinted, so an unchanged season costs one read.
- **A membership that the season no longer gives is deleted.** That is how a room
  is taken off somebody: the database rules check for the membership on every
  read, so a torch going out loses the live tribe chat at once.
- **No phone writes anything here.** A message goes through a server action that
  runs `sendMessage`, so the room rules and the word list both run where nobody
  can remove them. This is the "run the screening on the server" rule; it is a
  server action rather than a Cloud Function on write, because a function on
  write would run after the message had already landed in the room.
- **A held message never touches the room.** It goes straight onto a case.
  A removed one keeps its place with the words blanked; the case keeps them.
- **Flags never go on the room copy.** Other players would see that a message
  tripped the list; the case holds that instead.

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
  same split tribal council already has. A message-level matter, and messages are
  built now, so nothing is in the way of it but the decision.
- **Can anybody react in the host channel?** Open question 4. Read-only is the
  straight read and what is implemented; reactions would be cheap engagement
  with no reply expectation, and one more thing to screen.
- **Expiring messages.** Every room needs them, because idols, immunity and
  advantages only ever drop inside chats and the drops are short-lived on
  purpose. The drops themselves expire now; the messages announcing them do not.
- **Retention**: one rule for the season, or one per kind of room.
- **Junior seasons have no private player-to-player chats.** Enforced here
  (`createRoomCheck`, and `seasonRooms` drops the two kinds). Game core does not
  know about it.
- Who curates the real word lists, and where they load from.
- Whether a run of notes auto-escalates to a review, and at what count.
- What a warning looks like to the player who gets one.
- Nothing schedules the drops yet. `scheduleDrop` builds one; what decides that a
  Tuesday quick-fire pays an idol clue and where the idol lands is the challenge
  engine's and the planner's business, and neither calls this yet.
- **The out-group's one anonymous message a period** has its rules
  (`exileMessageCheck`, `deliverExileMessage`) and no screen yet.
- **Nothing files a dispute**, so there are no bunker threads in the database.
  `chatStateFrom` passes none.
- **Nothing records a return-duel win**, so `returnedPlayerIds` is always empty
  and open question 2 decides nothing yet.
- **Exile Island's two tribes** are read from tribe documents marked `exile`.
  Nothing writes those yet.

## Tests

```bash
npm test
```

`__tests__/rooms.test.ts` covers the twelve kinds, each kind's lifecycle, and the
invariant — including the walk over every kind and every in-and-out pair, which
is the test that fails if a future change opens a back channel.


`__tests__/messages.test.ts` finds a writable room through the rules rather than
naming one, so it keeps testing the right thing when the room model changes. It
also asserts the anonymous message carries no trace of who sent it.

`__tests__/drops.test.ts` covers the window, first-in-wins, and that nobody whose
torch is out can take a drop.

`__tests__/state.test.ts` covers building the state from stored documents: the
period by the clock, Exile closing, the organiser with no player record, and that
the result is still sealed.

`src/lib/firebase/__tests__/chats.emulator.test.ts` runs the real server code
against the emulators under the real database rules: rooms derived and synced,
nobody reading a room they are not in or anybody else's memberships, every phone
write refused, a message arriving live, holds, notes, reports, all four case
outcomes, a private chat started from either side, and a tribe chat taken off a
player whose torch goes out.
