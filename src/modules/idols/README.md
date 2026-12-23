# Idols

Hidden immunity idols. Owns who has one, the time limit on the puzzle that wins one,
and that an idol is worth a single council.

- Who gets the chance comes from the challenge engine's `settleWeek` (`clueIds`).
- The puzzle itself is the challenge engine's coded line.
- What an idol does to the count belongs to voting (`idolRefusal`, `advanceLive`).
- `src/lib/firebase/idols-server.ts` keeps the records, which no phone can read.

The rule that matters most: the tribe hears that somebody won the chance, and never
hears how it went. Nothing outside the player's own screen may say.
