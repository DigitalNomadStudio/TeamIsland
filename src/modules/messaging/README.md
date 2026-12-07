# Messaging

Chat safety is built (`screening.ts`). Chats, messages and timed drops are still a
contract in this README.

## Responsible for

- Twelve kinds of room. Mapped out in
  [docs/messaging-areas.md](../../../docs/messaging-areas.md): tribe, private,
  alliance, Exile, Exile tribe, jury, bunker case thread, host channel, host direct,
  organiser-and-player, the back room, and support
- Opening and closing rooms on game events, which is the hard part: a player's set
  of rooms changes at least four times in a season and never because they asked
- Timed idol and advantage drops that expire
- The one anonymous message a week from Exile Island into the main game
- Moderation and reporting

## Public interface

Import from `@/modules/messaging` only.

```ts
import { screenMessage, reportMessage, routeFlag, screen, SEED_LISTS } from "@/modules/messaging";
```

- `screenMessage(text, context)` — the word list on write. `null` when the message
  is clean, which is almost every message.
- `reportMessage(text, context)` — a player pressed report. Always reaches a
  person, whatever the words were.
- `routeFlag(tier, source, context)` — who gets told and whether the message
  sends. Pure, so a Cloud Function can call it.

**Run the screening on the server.** A check inside the app is removed by anybody
who would trip it.

See [docs/chat-safety.md](../../../docs/chat-safety.md).

## Owns

`Chat, Message, Idol, SafetyTier, FlagOutcome`

## Talks to

Game core, Host

## Decisions baked in

- Idols, immunity and secret advantages only ever drop inside the app, never anywhere else. That is what keeps the social game off WhatsApp.
- Drops are short-lived on purpose, so people keep the app open.
- **Abuse is caught by a word list and the report button, never by a model reading
  every message.** Les's call, 7 December 2026. Reading every message was the only
  unbounded cost in the product and it grew the better a season went.
- **The scheming is never flagged.** "We're voting Dave out" is the product.
  "Dave is pathetic" is not. Nothing in the lists matches voting, alliances or
  targeting, and nothing may be added that does.
- **Three tiers**: a note alerts nobody and only builds a pattern, a review goes to
  a person, a hold never sends. Without tiers an Australian squad chat fills the
  queue with "bloody" by week two.
- **Routing follows the chat-oversight setting.** The organiser where they already
  read the chats, us where nobody may. A hold always reaches us.
- **Junior seasons pre-moderate**: anything past a note is held before it sends.
- **The serious terms are not in source control.** They load as data, like islands.
- **No player who is out shares a writable room with a player still in.** Les's
  call, 7 December 2026. Private chats close when a torch goes out, an alliance
  group carries on without them, and a juror cannot be lobbied in a direct message.
  The out-group has one channel into the main game and it is the weekly anonymous
  message. Closing a room makes it read-only, not deleted. This is the first test to
  write against the room lifecycle: one assertion over the whole room list catches
  the leak however it gets reintroduced.

## Still open

- Junior games have no private player-to-player chats. Enforced here or in Game core?
- The six open questions in [docs/messaging-areas.md](../../../docs/messaging-areas.md),
  the first two of which matter most: whether a player's private chats close when
  they are voted out, and whether jurors can still be lobbied in a direct message.
- Who curates the real word lists, and where they load from.
- Whether a run of notes auto-escalates to a review, and at what count.
- What a warning looks like to the player who gets one.

## Tests

```bash
npm test
```
