# Notifications

What lands on a player's phone, and when. `notices.ts` works out which
notifications are due from the season plan, the councils and the clock. Sending
them is not here: `src/lib/firebase/notify-server.ts` looks up the phones,
records each notice so it goes once, and hands it to the notification service.

## Responsible for

- Which moments buzz a phone, who hears each one, and what it says
- Never sending the same notice twice, and never sending one that has gone stale

## Owns

`Notice`

## Talks to

Game core (the plan, who is still in), Host (the words), Voting (council times,
through the server)

## Public interface

Import from `@/modules/notifications` only.

```ts
import { dueNotices } from "@/modules/notifications";
```

- `dueNotices(input)` gives every notice due at `input.nowMs`. Pure: the same
  moment always gives the same notices, so the clock can ask as often as it
  likes. Each notice has a `key` that is unique in the season, and the sender
  claims it before sending.

## The moments

| Moment | Who hears it | When |
| --- | --- | --- |
| A challenge drops | Players still in and Exile Island, who do the same one; Exile Island alone for the return duel | When it opens |
| An hour left on a challenge | Only those whose proof is not in | An hour before the deadline. **Not sent yet**, see below |
| More digs land in Buried Treasure | Everybody still digging on a map | When they land, but not the first ones, which come with the drop |
| Council opens | That council's voters | When voting opens |
| A revote | The voters who are not tied | When it opens |
| The votes are about to be read | Everybody still following: still in, Exile Island, the jury | Five minutes before voting closes. On a revote, everybody who is not voting in it |

## Chat alerts

`chat-alerts.ts`, sent by `alertRoom` in `src/lib/firebase/chats-server.ts`.

```ts
import { chatAlertDue, chatAlert } from "@/modules/notifications";
```

A tribe chat on a scramble night runs to hundreds of messages. A phone that
buzzes for each one gets notifications switched off, and the council and
challenge notices go with them. So the rule is:

- **One buzz per room until you look.** Once a room has buzzed you, it stays
  quiet until you have opened it again.
- **Never more than one per room every half hour**, even if you keep dipping in
  and out (`CHAT_ALERT_GAP_MS`).
- **Not while you are in it.** Had the room open in the last two minutes
  (`CHAT_WATCHING_MS`)? The screen is already showing you.
- **Never for your own message.**
- **Only rooms that are for you**: rooms you can write in, plus the host channel
  and the host's messages to you. Not a room you only read for oversight, and not
  one that has closed.

A scramble night of two hundred messages, opened once in the middle, is two
buzzes. There is a test that walks exactly that.

**It says which room, never what was said or who said it.** A lock screen is
read over shoulders, and "Ben, in your alliance" tells the person beside you
who your alliance is. The key is one per room, so a second buzz replaces the
first rather than stacking.

The open room tells the server it is being read (at most every 20 seconds), and
the server stamps `alertedAt` in the same transaction that decides, so two
messages landing together buzz a phone once. Every buzz is recorded at
`seasons/{s}/chatAlerts`: which room, whose phones, never the words.

Against the emulators nothing is sent, because the notification service has no
local stand-in; the decision and the record still happen.

## Decisions baked in

- **The words are the host's.** Wherever the season's host has a line for the
  moment, the notice uses it, picked the same way every time for the same notice.
  Host lines are already held to the guardrails by the host module's tests, and
  this module's tests check every notice against them again.
- **Never the result on a lock screen.** The votes-are-coming notice says the
  reading is about to start, never who is going. A notification that names the
  result spends the reveal.
- **Five minutes out, not at the reading.** Reading the votes takes about a
  minute, so a buzz when it starts would land after it was over.
- **One night, one buzz.** Whoever is voting, everybody gets one
  votes-are-coming notice, and only the people voting hear council open.
- **Stale is silent.** A notice only goes within 30 minutes of becoming due. A
  clock that was down for an afternoon does not wake everybody with old news.
- **A failed send is not retried.** The notice is claimed before it goes. A late
  buzz is worse than none, and the screen is always there.
- **Data only.** The server sends the words and the link; the app's own
  background worker (`public/sw.js`) shows it and opens the right screen on a tap.

## The clock

`/api/tick` moves every running season's council along and sends what is due.
A scheduler calls it every minute with `Authorization: Bearer <TICK_SECRET>`.
Without the secret set, it answers that the clock is off.

## To switch it on (not done yet)

1. Create the web push key in the Firebase console and set it as
   `NEXT_PUBLIC_FIREBASE_VAPID_KEY` in `apphosting.yaml`. It is a public key.
2. Make a secret for the clock and give it to the hosting as `TICK_SECRET`.
   Only add the line to `apphosting.yaml` once the secret exists, or the next
   rollout fails.
3. A scheduler job calling `/api/tick` every minute with that secret.
4. Deploy `firestore.rules`, which gives each player their own `devices` list.

## Still open

- **Deadline warnings are not sent.** The host's line tells a player their proof
  is not in, and entries are not saved anywhere the server can read. Pass
  `submitted` once they are, and the warning starts.
- **Challenge notices open the season list,** not the challenge, because a
  season has no challenge screen of its own yet.
- **Nothing starts a season,** so on the real site nobody is "still in" and the
  audience for most notices is empty. The same gap the live council has.
- **The season opening** has no notice, because nothing opens a season yet. The
  host's `welcome` line is waiting for it.
