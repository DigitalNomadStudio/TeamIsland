# Admin

Not built yet. This README is the module's contract.

## Responsible for

- Our back office: users, games, usage stats
- The test-account flag, so test games stay out of real numbers
- Content management for islands, hosts and packs
- Game master controls, including the evacuate button
- The chat-safety case queue: flagged and reported messages, one case at a time,
  with warn, remove and evacuate as the outcomes

## Owns

`Admin settings`

## Talks to

All modules

## Decisions baked in

- Evacuation is not elimination: an evacuated player gets no Exile place and no jury seat.
- A player who misses two challenges in a row with no chat activity is flagged to the organiser as inactive.
- **A person handles every chat-safety case, not a model.** Detection is a word
  list in Messaging; this module is where somebody decides. Les's call,
  7 December 2026. See [docs/chat-safety.md](../../../docs/chat-safety.md).
- **A case comes here when nobody who runs the season may read the chats**, and to
  the organiser when they already do. A hold always comes here as well.

## Still open

- The case screen itself is not designed: what a reviewer sees, and what the warn,
  remove and evacuate buttons actually do.
- Who is on call for a flagged message on a Thursday council night.
