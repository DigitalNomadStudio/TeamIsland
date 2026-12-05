# Messaging

Not built yet. This README is the module's contract.

## Responsible for

- Tribe, private, alliance, Exile and host chats
- Timed idol and advantage drops that expire
- The one anonymous message a week from Exile Island into the main game
- Moderation and reporting

## Owns

`Chat, Message, Idol`

## Talks to

Game core, Host

## Decisions baked in

- Idols, immunity and secret advantages only ever drop inside the app, never anywhere else. That is what keeps the social game off WhatsApp.
- Drops are short-lived on purpose, so people keep the app open.

## Still open

- Junior games have no private player-to-player chats. Enforced here or in Game core?
