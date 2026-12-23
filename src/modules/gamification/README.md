# Gamification

Selfies are built (`faces.ts`). The rest of this README is the module's contract.

## Built so far

- The selfie a player takes on joining: who is asked, what is accepted, and who may be shown.
  Without photo consent a player is never asked, and their initial stands in.
- Selfies are kept in `seasons/{id}/selfies`, which no phone reads. They go out through
  `src/lib/firebase/selfies-server.ts`, which checks consent on every read. The look, with
  the tribe's bandana, is `src/components/faces`.

## Responsible for

- Avatars wearing the tribe bandana, with unlockable gear
- Reputation: up and down with results, chat activity, alliances kept and betrayals
- The island map of your own town with missions dotted on it
- Big moments: 'mission passed', immunity won, the vote reveal
- Season history, to bring people back for the next game

## Owns

`Avatar, Reputation`

## Talks to

Game core, Challenge engine, Messaging

## Decisions baked in

- We borrow the feel of big open-world games, never the content. Nothing violent.

## Still open

- Nothing outstanding.
