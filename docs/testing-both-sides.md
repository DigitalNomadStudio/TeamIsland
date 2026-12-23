# Walking both sides of the invite

Two people run through a season from opposite ends: the season organiser who sets
it up, and the invitee who gets a link and waits in the departure lounge. You can be
both at once on one machine, and this is how.

## The one thing that trips you up

The app signs you in as one account per browser profile, and that account is
the whole point: it is what decides whether you see the season organiser's controls or
a player's screen. So you cannot be both in the same window. Signing out and
back in works but is tedious.

Use two windows instead:

- **Your normal window** is the season organiser.
- **A private window** (Ctrl+Shift+N in Chrome or Edge, Ctrl+Shift+P in
  Firefox) is the invitee. It keeps its own sign-in, so the two never collide.

Put them side by side. Everything is live, so a spot taken on the right shows
up on the left without a refresh.

## Before you start

Taking a spot happens on the server, so a plain `npm run dev` cannot do it: it has no
key to the live database. Run the whole thing against a local copy instead. Nothing you
do there touches the live one.

```
firebase emulators:start --only firestore,auth --project demo-teamisland
```

Then start the app with the settings under `teamisland-emulators` in
`.claude/launch.json`, and open http://localhost:3100 in both windows. Notifications
do not work on the local copy.

## Side one: the season organiser

1. **http://localhost:3100/setup** — fill the whole thing in. The panel on the
   right updates as you go, so you can see the season being built: how many
   weeks, how many challenges, how many torches go out and when. It is all
   working out loud; nothing is saved yet.
2. Scroll to the bottom. If you are signed out you get **Sign in to launch it**
   first, because the season belongs to your account and not to the browser.
   Continue with Google is the quickest, though nobody has run a real Google
   account through it yet; if the popup misbehaves, **Make an account** with an
   email and password works and is well tested.
3. **Launch and start inviting.** This is the moment the season becomes
   real, and you land on the roster.
4. The roster is your control room. Type a name or two under **Hand-pick people**,
   press **Hold their spots**, then **Copy** one of them. That is their own invite.
5. Under **The group link**, press **Open it now**. It warns you that anybody who has
   not answered loses their held spot. The six-character code and the full link
   are both there with a copy button. **The link gives access as** decides what
   the next person through the door becomes — leave it on Player.

Keep this window open while the other side joins.

## Side two: the invitee

1. Paste the invite link into the **private** window. Somebody's own invite greets
   them by name; the group link shows how many spots are left, and the number drops
   while you watch.
2. You get the pitch and nothing else. That is deliberate: until you are signed
   in, you are a stranger, and strangers do not get to read the roster.
3. **Make an account.** Any email will do; nothing is sent and there is no
   verification step.
4. Now you see the season: its name, how long it runs, how many spots
   are left and your share of the $100. Put in the name the group would know you by, decide
   about photos, and **Take my spot**.
5. You land in the **departure lounge**. This is where an invitee lives until
   the season starts: what they owe, who else has arrived, what is coming, and
   a promise that nothing happens until the season organiser calls it.

## Watch them talk to each other

With both windows up:

- The moment the invitee takes their spot, the season organiser's roster gains a row
  and the seat count moves.
- Fill the season, then open the group link as somebody new. They are told the spots
  are gone and offered **Put me on standby**. Cancel a held spot on the roster and
  their screen turns into an offer.
- **Mark paid** on the roster flips the lounge over to **You're checked in**.
- **Make offsider** hands that person the people controls. Reload the invitee's
  **My seasons**: the line under the season name goes from "You play in this one"
  to "You help run this one", and **Open** now takes them to the roster instead
  of the lounge. **Step down** puts it all back.
- Flip **The link gives access as** to Offsider and a warning appears,
  because anybody opening the link now gets your controls. Switch it back when
  you are done.

## Two things that are not bugs

- **The season organiser is not in the departure lounge.** Making a season does
  not put you in it. If you want to play your own season as well as run it,
  press **Take a spot and play too** on the roster; you will then be in both
  places. That is safe by design: the organiser cannot read the votes, cannot
  read anybody's private chats, does not write the challenges and has no say at
  council. All of that is the host's.
- **The pay button does nothing.** The payment link is not wired up yet. The
  season organiser ticks people off with **Mark paid** in the meantime.

## Clearing up

Stop the emulators and everything you made is gone, accounts and all.
