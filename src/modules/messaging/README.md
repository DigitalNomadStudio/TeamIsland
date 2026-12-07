# Messaging

Chat safety is built (`screening.ts`). Chats, messages and timed drops are still a
contract in this README.

## Responsible for

- Tribe, private, alliance, Exile and host chats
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

## Still open

- Junior games have no private player-to-player chats. Enforced here or in Game core?
- Who curates the real word lists, and where they load from.
- Whether a run of notes auto-escalates to a review, and at what count.
- What a warning looks like to the player who gets one.

## Tests

```bash
npm test
```
