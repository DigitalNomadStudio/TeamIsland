# Payments

Not built yet. This README is the module's contract.

**Standing in for it right now:** a player joins with `paid: false` and the organiser
presses "Mark paid" on the roster screen (`markPlayerPaid` in `lib/firebase/games.ts`).
That is a placeholder for the real payment link and has to go when this module lands.

## Responsible for

- A flat $100 a game through Stripe, each game charged separately, whatever the group size.
  Paid in one go, or split evenly over the spots set at setup and
  rounded up to the next 50 cents (`playerShareCents`)
- Pay as you play: a payment link goes out with every invite (Stripe behind it, never
  named in the UI: players do not know what Stripe is)
- One payment for the game: a single link the organiser pays, covering everyone
- Top-ups for a late joiner or a replacement player
- Comp and promo codes, for the pilot group

## Owns

`Payment`

## Talks to

Game core

## Decisions baked in

- Payment mode is an organiser choice at setup: pay as you play, or one payment for the
  game. Both are MVP. Never call it "the club pays": half the market is businesses.
- No refunds once a game has started. It is not worth the admin, and it is stated at signup.
- Payment gates entry, so an unpaid player never joins.

## Still open

- **The top-up for a late joiner or a replacement.** They come in from the roster once
  paid (game core's `latecomers.ts`). In a one-payment season the extra seat needs a
  top-up, and the invite's `capacity` does not free a seat when a dropout leaves, so the
  organiser may need to raise it to let a replacement join. "Mark paid" covers both
  until this module lands.

- **What a share does when the numbers move.** It is fixed by the spots set at setup. If a
  spot goes unfilled the shares fall short of $100, and an extra late joiner takes them
  over it. Nothing decides yet who covers the gap. The top-up above depends on the answer.
