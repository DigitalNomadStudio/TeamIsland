# The host duty list

7 December 2026 · the spec `src/modules/host/duties.ts` encodes

The host is not a personality with a job bolted on. It is a job list with a
personality painted over it. This document is the job list: every moment the host
speaks, what it is handed, what it must produce, and what it must never say.

Updated 7 December 2026: chat safety left the host. Abuse is caught by a word
list and the report button and handled by a person — see
[chat-safety.md](./chat-safety.md). The host is not the moderator and not the
detector, which took nineteen duties down from twenty and removed the one
unbounded cost in a season.

Writing it this way is what makes the PRD's promise true — a host swap is a swap
of words, never a new build. `hosts.ts` holds three voices. `duties.ts` holds the
nineteen moments. Neither knows anything about the other, which is exactly how the
islands already work.

## Why nineteen and not seven

Counting the host's jobs from the PRD gets you about seven: announce, score,
recap, run council, present the bunker, evacuate, flag abuse. One of those turned
out not to be the host's at all, and working through what each of the rest is
actually handed splits most of them in two. The splits are the useful part:

- **The bunker is two duties, not one.** The host makes the first call on the
  stamp, GPS and twist, and it *decides* that. When it goes to the panel the host
  only presents, and must not hedge or disagree. Same subject, opposite authority.
  Collapsing them is how the host ends up overruling a panel.
- **Council is three beats.** Opening, the votes read one at a time, and the torch
  going out. They have different guardrails — the reveal must not run ahead of
  itself — and the big screen plays them as three separate moments.
- **A deadline nudge is private and the challenge drop is public.** Same
  challenge, and naming a slow player in the host channel is a shaming.
- **An evacuation is not an elimination.** The PRD is firm on this and the host
  has to sound firm on it too: flat, short, no drama, no reason given. It is also
  now the only way a moderation outcome reaches the players.

## The duties

`needs` is the one that costs money: **judgement** has to reach a model because it
weighs something and could be wrong, **narration** is dressing up facts the app
already holds.

| Duty | Audience | Needs | Big screen |
| --- | --- | --- | --- |
| Welcome and hand-over | One player | Narration | — |
| Tribes revealed | Everyone | Narration | Yes |
| Challenge drop | Everyone | Narration | Yes |
| Deadline nudge | One player | Narration | — |
| Immunity result | Everyone | **Judgement** | Yes |
| Bunker first call | Everyone | **Judgement** | — |
| Bunker verdict | Everyone | Narration | — |
| The recap | Everyone | **Judgement** | Yes |
| Council opens | Everyone | Narration | Yes |
| Votes read one at a time | Everyone | Narration | Yes |
| The torch goes out | Everyone | Narration | Yes |
| The merge | Everyone | Narration | Yes |
| Island twist | Everyone | Narration | Yes |
| Idol or advantage clue | One player | Narration | — |
| The message from Exile | Everyone | Narration | — |
| The return | Everyone | Narration | Yes |
| Evacuation | Everyone | Narration | — |
| The jury vote | Everyone | Narration | Yes |
| The winner | Everyone | Narration | Yes |

Each one carries its `handed`, `produces`, `mustNever` and `fallback` in
`duties.ts`. The guardrails that apply to every line live in `guardrails.ts`.

No duty is addressed to whoever runs the season. That is deliberate and there is a
test on it: the moment the host has something to tell the organiser, it has become
a moderator again.

## Every duty has a fallback line

The PRD says nobody has to host: the host runs every night by itself. That only
holds if a duty can still speak when the model is slow, down, or caught by the
guardrails. So every duty carries a hand-written line that always ships.

Fallbacks are deliberately voice-neutral. A plain line suits any host; a good line
in the wrong host's voice does not. A host can override one later.

## The guardrails

The house rules in CLAUDE.md govern what *we* write. The host writes at run time,
so the same rules have to be machine-enforced or they are not enforced at all.

`checkHostLine` runs on every generated line and **fails closed**: a banned hit
drops the line and the duty's fallback ships instead. A filter that only logs is
not a filter.

- **Banned, line dropped:** the show's name, its host's surname, four of its
  catchphrases, its theme music by name. Also vendor names — players do not know
  what any of them are and should never have to.
- **Reported, line still ships:** "the final" (house style is the finale), "the
  club pays", wording that assumes a sport, and "eliminated". Wrong rather than
  dangerous, and a host that goes quiet is worse than a host that says "the final".

The tests hold our own written content to the same bar: every fallback line and
every host catchphrase has to pass clean.

## What a season actually costs

Real totals from `planSeason` for a Classic 20-player season: 8 periods, 7 immunity
challenges, 7 quick-fires, 7 councils, 18 torches out.

| Work | Calls a season | Shape |
| --- | --- | --- |
| Every narration duty, all season | Roughly 50 | Bounded and cheap. A template does most of it |
| Scoring entries | Roughly 200 to 280 | 14 challenges across a shrinking field, plus Exile |
| Recaps | 8 | One a period, and only a chaperoned season hands it a chat window |
| Bunker first calls | Under 1 | The PRD targets under one request per twenty challenges |

The host's own lines are the recaps, the immunity results and the bunker first
calls: about 15 calls a season, 20 to 65 cents on the default model. The figures
by model are in the host README, along with the switch (a key, and nothing else).

**Every row is bounded.** That is the whole point of taking chat safety off the
host: the old version of this table had a row reading "every message in every
chat", unbounded, growing the better the season went. A word list on write costs
nothing, so the host's bill is now a known number of calls at known moments and a
season can be priced.

## Settled: does chat oversight bind the host?

**Yes, and more cleanly than expected. Settled 7 December 2026.**

The 6 December decision says a season is either one where nobody reads the chats or
one where the people running it do. The social layer had the host reading chats in
every season and recapping who was plotting with who. Both could not be true.

Taking chat safety off the host removed the conflict rather than resolving it. The
only reason the host *had* to read every chat was abuse detection, and a word list
does that now. So in an unchaperoned season the host does not read the chats at
all, and the recap is built from results, immunity and votes cast — which is the
whole of what it is handed. In a chaperoned season, where players are told the
chats are read, it may use them.

`recap` is no longer blocked. The one exception to "nobody reads the chats" — a
message that trips the safety list or gets reported is read by us — is named on the
chat screen. See [chat-safety.md](./chat-safety.md).

## Decisions this still needs from Les

**1. Can the host name a slow player in the host channel?**

Taken as no: the nudge is private. A public one is a shaming and it is the quickest
way to lose a quiet player in week two. Worth confirming, because the opposite
reading is defensible — public pressure does get challenges done.

**2. Is a filter list the one place the show's name may appear in the code?**

CLAUDE.md says never in the code, comments included, and a filter cannot match a
term it does not hold. The list is stored in ROT13 to honour the rule literally,
with a plain-English label on every entry so it stays reviewable. If the rule was
only ever about what ships to players, say so and this becomes a plain list, which
would be easier to maintain.

## Already open in the PRD, and blocking a duty

- **What happens when nobody completes a challenge** — immunity unawarded, or to
  the best partial attempt? `immunity-result` cannot ship without it.
- **How a tied jury vote resolves at the finale** — `jury-vote` cannot ship
  without it.
