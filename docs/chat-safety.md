# Chat safety

7 December 2026 · Les's call · the spec `src/modules/messaging/screening.ts` encodes

Abuse in the chats is caught by a word list and by the report button, then handled
by a person, one case at a time. The host is not the detector and not the
moderator.

This replaces the first sketch, where the host read every message and judged it.
That was the only unbounded cost in the product: it meant a model call on every
message in two tribe chats, up to a hundred and ninety possible private chats, the
alliance groups and Exile, for eight weeks — and the cost grew the better the
season went, which is the wrong shape for a $100 season. A word list is a regex on
write. It costs nothing, it is instant, and you can show a club exactly what
tripped it.

## The thing this must not get wrong

**In this game the scheming is the product.** "We're voting Dave out", "don't
trust her", "stick with me and you're safe" are the entire social layer. None of
it is ever flagged. What is flagged is the person rather than the play: "Dave is
pathetic", "nobody likes you".

Nothing in the lists matches voting, alliances or targeting, on purpose, and
nothing may be added that does. Flag the attack, never the strategy. There is a
test holding this line.

## Two channels, neither costing anything per message

**1. The word list**, matched when the message is written.

**2. The report button**, which the PRD already requires. This is the one that
matters, because the cruelty that does real damage in an elimination game has no
bad words in it — "he's a joke and everyone knows it", week after week, trips no
list ever written. The list catches what nobody would bother reporting; the report
catches what no list can find.

## Three tiers, or the queue is useless in a week

An Australian adult squad chat will trip a plain swear list constantly, and that
is just how they talk. Without tiers the queue fills with "bloody" and nobody
reads it again.

| Tier | What happens | For |
| --- | --- | --- |
| **Note** | Logged and counted. **Nobody is alerted.** | Mild swearing. It exists to build a pattern — three notes against one player over a season is itself the signal |
| **Review** | Queued for a person | The person rather than the play |
| **Hold** | Withheld before it ever sends, and queued at once | Threats, and anything directing somebody to harm themselves |

A hold is not only a moderation matter. Somebody has to check on the player it was
aimed at.

## Who gets told

This follows the chat-oversight setting, which is the only honest way to do it.

| Season | Review goes to | Why |
| --- | --- | --- |
| The organiser reads the chats | The organiser | They know these people, they know which two always talk like that, and they already hold the controls |
| Nobody reads the chats | Us | The organiser is not allowed to look, so there is nobody else it can go to |

A **hold** always reaches us, in every season, and the organiser as well where
they oversee the chats.

Routing it to us only, in every season, was considered and not taken: at one club
it is fine, but a Thursday-night council needs a decision that night, and ten
teams of twenty twice a year would put us on call for every season we ever sell.

### The one exception to "nobody reads the chats"

In an unchaperoned season the chat screen has to say, plainly, that a message
which trips the safety list or gets reported is read by us. That is the only
exception, and naming it is what lets the rest of the sentence be true.

It is also what freed the host: because safety no longer needs the host to read
chats, **in an unchaperoned season the host does not read them at all**, and the
recap is built from results, immunity and votes cast. That closed the conflict
between the 6 December chat-oversight decision and the social layer, which had the
host reading chats in every season.

## Junior seasons pre-moderate

Anything past a note is **held before it sends**, never flagged after. No
child-safety adviser signs off on "we'll look at it Monday", and junior seasons
already have organiser oversight of every chat, so holding is consistent with what
is already promised.

## Where it runs

**On the server, before the message is written.** The screening functions are
pure, and the only way into a room is a server action that runs them
(`postMessage` in `src/lib/firebase/chats-server.ts`). The database rules let a
phone read the rooms it belongs to and write nothing at all, so nothing about
this lives in the app: a check inside the phone is removed by anybody who would
trip it.

The first sketch put this in a Cloud Function on message write. That would run
after the message had already landed in the room, so a hold would be seen
before it was held. Screening before the write is the only way "withheld before
it ever sends" is true.

## What the host does

- **A warning** is private and never comes from the host. A public telling-off
  tells nineteen other people something that is none of their business.
- **A removal** is announced by the host, through the `evacuation` duty it already
  has, which already must never say why. No new duty, and nothing added to the
  host's bill.

## What is in the repo and what is not

The serious terms are **not** in source control. They load as data, for the same
reason islands do: a list like that has to be updatable without a deploy, and a
curated slur list does not belong in a repository. `SEED_LISTS` carries a small
note tier, the personal-attack patterns, and two threat patterns, and takes a
replacement list as an argument.

## The case queue

Built: `/season/{id}/cases`, Admin's `cases.ts`. A case per message, holds
first, four buttons (warn, remove, evacuate, nothing wrong), each a single tap,
evacuate with one confirmation because it cannot be undone. See the Admin README
for what each button does and who sees which case.

## Still open

- Who curates the real lists, and where they load from
- Whether a run of notes should auto-escalate to a review, and at what count.
  The case screen shows the count beside the name; nothing acts on it yet
- Who is on call for the queue on a council night
- The chat-oversight and junior settings are not on the setup screen yet, so
  every season reads as "nobody reads the chats" and its cases come to us
