# Admin

Our back office. Only one part of it is built: the chat-safety case queue,
in `cases.ts`. The rest of this README is still the module's contract.

## Responsible for

- Our back office: users, games, usage stats
- The test-account flag, so test games stay out of real numbers
- Content management for islands, hosts and packs
- Game master controls, including the evacuate button
- **The chat-safety case queue: flagged and reported messages, one case at a
  time, with warn, remove and evacuate as the outcomes.** Built.

## Owns

`Admin settings`, `ChatCase` (the PRD's "Flag and case": the message, the tier,
where it came from, who was told, the outcome).

## Talks to

All modules. The case queue reads Messaging's safety types and says what Game
core's `evacuate` and Host's `evacuation` duty should do; the server carries it
out.

## Public interface

Import from `@/modules/admin` only.

```ts
import { openCase, addReport, queueFor, closeCase, mayHandle } from "@/modules/admin";
```

- `openCase(args)` — a case from the word list. A note goes straight to
  `noted`: counted, nobody alerted, never in the queue.
- `addReport(existing, args)` — somebody pressed report. One case per message
  (`msg-<messageId>`), however many people report it, each reporter counted once.
  A report brings a note into the queue and opens a closed case again.
- `mayHandle(case, reviewer)` / `queueFor(cases, reviewer)` — who sees what, and
  in what order: holds first, then the oldest.
- `closeCase(case, outcome, reviewer, at)` — the four buttons, and what each one
  does (`CaseEffects`). Pure; `src/lib/firebase/chats-server.ts` does the doing.
- `notesAgainst(cases, playerId)` — the pattern a note exists to build, shown on
  the case beside the name.
- `supportPlayerIds(cases)` — players we have spoken to, who get a support room.

## The four buttons

| Button | The message | The player who wrote it | Anybody else |
| --- | --- | --- | --- |
| Warn | Stays (or stays held) | A private word | Nobody is told |
| Remove | Comes down | A private word | They see "taken down" |
| Evacuate | Comes down | Leaves the island, and is told why, privately | The host announces they have left, never why |
| Nothing wrong | Stays; a held one is sent after all | Nothing | Nothing |

The private word goes where the reviewer already talks to that player: the
organiser through the organiser-and-player room, us through a support room,
which opens for that player when we close a case with something to say. It never
says who reported it and never comes from the host.

## Who sees a case

Whoever the safety rules told, worked out on the server from the sign-in and
never from anything a phone says about itself:

- **The organiser**, in a season where they already read the chats.
- **Us**, in a season where nobody may. "Us" is anybody with a document at
  `staff/{uid}`, added by hand in the console.
- **A hold reaches us in every season**, and the organiser too where they read
  the chats.

Not us in a season the organiser looks after: a case is somebody's private
message, and the routing rule exists so it goes to one place.

The screen is `/season/{id}/cases`, linked from the organiser's season page.

## Decisions baked in

- Evacuation is not elimination: an evacuated player gets no Exile place and no jury seat.
- A player who misses two challenges in a row with no chat activity is flagged to the organiser as inactive.
- **A person handles every chat-safety case, not a model.** Detection is a word
  list in Messaging; this module is where somebody decides. Les's call,
  7 December 2026. See [docs/chat-safety.md](../../../docs/chat-safety.md).
- **A case comes here when nobody who runs the season may read the chats**, and to
  the organiser when they already do. A hold always comes here as well.

## Readings taken

Calls made to get the queue built. None is settled; say so if one is wrong.

1. **"Remove" is the message, "evacuate" is the player.** The PRD's admin row
   says "remove a message or player", and docs/chat-safety.md uses "a removal"
   for the player. The queue needs both, so remove takes the message down and
   evacuate takes the player off.
2. **What a warning says.** The words are in `AUTHOR_NOTES`: plain, private,
   "keep it about the game, not the person", and never who reported it.
3. **Nothing wrong releases a held message.** A hold can be a false positive;
   the reviewer is the one who decides.
4. **A report on a closed case opens it again.** Somebody else thought the
   outcome was wrong. A message that came down cannot be reported.
5. **The evacuated player is told why**, privately. Everybody else is told only
   that they have left.

## Still open

- **Who is on call for a flagged message on a Thursday council night.** The
  queue works; nobody is rostered to watch it, and nothing tells a reviewer a
  case has arrived beyond the queue itself.
- **One queue across seasons for us.** Today we open each season's queue by its
  address. A list of every season with something waiting needs a cross-season
  query and its index.
- Whether a run of notes should auto-escalate to a review, and at what count.
  The count is shown; nothing acts on it.
- The rest of the back office.

## Tests

`__tests__/cases.test.ts` covers opening, reporting, routing, ordering, the
four buttons and who may press them. The emulator test in
`src/lib/firebase/__tests__/chats.emulator.test.ts` runs all four outcomes
against the real database.
