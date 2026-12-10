# Challenge catalogue

Raw material, not a shipping list. This is the sweep of challenge archetypes behind the
TV format, sorted by whether twenty people can actually play them on their own phones,
days apart, with nobody refereeing.

Written 6 December 2026. Companion document: [engine-proposal.md](./engine-proposal.md).

## Headline

| | Count |
| --- | --- |
| Distinct archetypes found | 102 |
| **Runs as-is** — already a phone game | 43 |
| **Adapts** — faithful digital or self-filmed equivalent | 39 |
| **Only in person** — hold for a live night or the finale | 9 |
| **Drop it** | 11 |
| Keepers (as-is + adapts) | **82** |

82 keepers against an MVP target of 24 challenges for an eight-week season, and a
pack-drop cadence of about six a month. The library is not the bottleneck. The engine is.

## Where the material came from

The PRD already names the sources under *Sources for ideas*: the big fan-run wiki on
Fandom that catalogues the TV format's recurring challenges, and online fan-game
challenge lists. The links live in the PRD rather than here on purpose — see the note on
naming below. What was actually read for this sweep:

1. **A fan-maintained, season-by-season challenge review site hosted on Google Sites.**
   The richest source by a distance. Every episode's reward, immunity and duel challenge
   with a plain description of what the players do and a mechanic tag. Seven seasons were
   read in full or near enough — the first three, two mid-run seasons, two later ones —
   plus the site's own wish-list page of one-off challenges. That is roughly 160 named
   challenges with working mechanics, which is where the 102 archetypes below come from.
2. **The fan wiki on Fandom.** The category listing the PRD points at. Both the wiki and
   several other fan wikis refused automated reads (HTTP 402) and the in-app browser was
   blocked from the host, so the wiki itself was not read directly. The review site above
   covers the same ground with better mechanic detail, so nothing important is missing;
   what is missing is the wiki's long tail of one-off challenges from the seasons not
   sampled. Worth a second pass by hand before the library is considered closed.
3. **A reality-TV criticism site's December 2024 post** on challenges the show should
   bring back. Useful for the mental and strategy archetypes the modern show has dropped,
   which are exactly the ones that port to a phone. Its observation that modern
   challenges mostly remix an obstacle course, a puzzle and a balance element is the
   single most useful thing read: two of those three do not travel, and the one that does
   is the puzzle.
4. **The rules pages of remotely-played fan versions** (a two-night at-home game run over
   video and chat; the rules pages of forum- and chat-run fan leagues). Thin on formats
   but valuable on process, and it is process we have to get right:
   - Challenges are run in three modes — **not live** (do it in your own time, submit by
     a deadline), **semi-live** (book a time with a host or a tribemate), and **live**.
     Our game is almost entirely the first.
   - Two kinds of not-live task dominate: answer questions in an online quiz, or play an
     online game for a high score.
   - Re-submission before the deadline is allowed if you improve your score.
   - Anti-cheat is a screenshot showing the score *and* a timestamped chat window in the
     same frame. Named violations are altering a score and having somebody else play for
     you. Our in-app camera and server stamp are a straight upgrade on this.
   - Semi-live challenges are one attempt only.
   These four points shaped the scoring modes in the engine proposal more than anything
   from the show itself.

### A note on naming

Every archetype below has a TeamIsland name. None of them carries the show's name for
the same mechanic, and the show's challenge titles are not reproduced here — the mechanic
is described instead. That is partly the house rule in CLAUDE.md and partly good sense:
a list of somebody else's challenge titles is their work, and a description of how a
memory game works is nobody's. The source URLs are not pasted either, because most of
them carry the banned word in the path. They are in the PRD, which predates the rule.

Where the source has to be referred to, it is "the TV format" or "the show".

## How the sorting was done

Four questions, in order. A no at any point moves the archetype down a bucket.

1. **Can it be done alone?** Twenty people, not in the same room, most of them doing this
   in the ten minutes before bed. Anything needing a second player at the same moment is
   at best a duel, at worst gone.
2. **Can the app see the result?** A score, a time, a photo, a video, a ranking or a text
   answer. If the result only exists in the room, it does not exist.
3. **Is it safe with nobody watching?** This kills more archetypes than anything else.
   Water, height, fire, contact, breath-holding and unfamiliar food are all fine with a
   crew and a medic standing by, and all indefensible on a Tuesday night in somebody's
   back yard.
4. **Can anybody have a go?** The PRD's own test. A challenge that the fittest player
   wins every time is not a challenge, it is a tax. Where a physical archetype survives,
   it survives scored on technique or on the player's own earlier mark, never on raw
   speed or strength.

Two patterns fell out of the sorting that are worth saying plainly before the tables:

- **The puzzle is the part that travels.** Strip the obstacle course and the balance beam
  off a modern challenge and the puzzle underneath is already a phone game. Nearly every
  "runs as-is" entry is a puzzle, a memory task, a quiz or a social mechanic that the
  show wrapped in a physical delivery system we do not need.
- **The one-on-one archetypes have exactly one home.** The two-player strategy games — the
  board where each move closes a square, the claim-the-box game — are unplayable by twenty
  people taking asynchronous turns over three days, and perfect for the exile return duel,
  which is one-on-one by definition. That slot was looking thin. It is now the best-served
  slot in the game.

## The inventory

All 102 archetypes. **Origin** is what the slot was in the show: Imm (immunity), Rew
(reward), Duel (the one-on-one used to come back from exile). **Verdict** is the bucket.
**Pack** is where it would sit — `Core` means it needs no location, no equipment and no
sport, so every pack can draw on it (see the engine proposal on why a core pool matters).

### Memory

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A01 | Lights in Order | Repeat back a sequence of symbols that gets one longer each round | Imm | **As-is** | Core |
| A02 | Pairs in the Sand | Turn tiles two at a time to find matching pairs | Rew/Duel | **As-is** | Core |
| A03 | Mosaic Recall | Study a grid of images for a few seconds, then rebuild it from memory | Imm | **As-is** | Core |
| A04 | Decoy Mosaic | The same, but the tray you rebuild from holds symbols that were never shown | Rew | **As-is** | Core |
| A05 | Shrinking Board | A pairs board that loses rows as you play, so early picks cost you later | Rew | **As-is** | Core |
| A06 | Study and Fetch | Memorise a list, then collect the real items from somewhere cluttered | Rew | **Adapts** | Rain, Work |
| A07 | The Long Story | The host tells a story, then asks questions on it | Imm | **As-is** | Core |
| A08 | Watch and Answer | Questions on a clip or a ceremony everyone has just watched | Imm | **As-is** | Core |

### Knowing the others

The social heart of the game, and every one of them runs on a phone today with no media,
no equipment and no location. If only eight challenges ever ship, they should be these.

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A09 | Who Said What | Questions whose answers are facts about fellow players | Imm/Rew | **As-is** | Core |
| A10 | Majority Rules | "Who is most likely to…" — you score by matching what the group said | Rew | **As-is** | Core |
| A11 | Same Answer | Two players answer independently and only score when they match | Rew | **As-is** | Core |
| A12 | Season Recall | Questions on what has already happened in this season | Rew/Imm | **As-is** | Core |
| A13 | Read the Room | Predict how the group will answer a harmless question, before they do | Rew | **As-is** | Core |

### Quiz and knowledge

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A14 | Local Knowledge | Trivia on the town, the club or the business the game is set in | Rew | **As-is** | Town, Ground, Work |
| A15 | True or Not | Rapid true-or-false, wrong answer ends your run | Imm | **As-is** | Core |
| A16 | First to the Buzzer | Only the first correct answer scores; players drop out one at a time | Rew | **Adapts** | Core |

### Words

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A17 | Word Grid | Find words hidden in a letter grid; the crossing letters spell one more | Imm | **As-is** | Core |
| A18 | Unscramble the Phrase | Rearrange a jumble of letters into a phrase | Imm | **As-is** | Core |
| A19 | Letters from Pieces | Earn letters by doing something else first, then spell the word | Imm | **Adapts** | Town, Ground |
| A20 | Build the Longest | Make the longest word you can from a fixed set of letters | Rew | **As-is** | Core |

### Puzzles

Where the show put a puzzle at the end of an obstacle course, we keep the puzzle and bin
the course. Fourteen of these fifteen need no change at all.

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A21 | Slide Puzzle | Slide tiles around a frame into order | Imm | **As-is** | Core |
| A22 | Jigsaw | Assemble a picture from pieces | Imm | **As-is** | Core |
| A23 | Odd Shapes | Pieces that fit one way only, with no picture to guide you | Imm | **As-is** | Core |
| A24 | Put It in Order | Arrange items into the right sequence — size, date, number, height | Imm | **As-is** | Core |
| A25 | No Two the Same | Fill a grid so no symbol or colour repeats in any row or column | Imm | **As-is** | Core |
| A26 | Count and Unlock | Count things in a busy scene; the counts are the combination | Imm | **As-is** | Core |
| A27 | Cipher Wheel | Line up two rings to decode a message | Imm | **As-is** | Core |
| A28 | Dots and Dashes | A code to read off a diagram and type back | Imm | **As-is** | Core |
| A29 | Answers to Numbers | Quiz answers feed a sum, and the sum tells you which box to open | Imm | **As-is** | Core |
| A30 | Maze on the Table | Steer a marker through a maze without touching the walls | Imm | **As-is** | Core |
| A31 | The Vertical Maze | Find a path up and through a structure with dead ends | Imm | **Adapts** | Core |
| A32 | Escape Chain | Linked puzzles against the clock, each one unlocking the next | Imm | **As-is** | Core |
| A33 | Two Things at Once | Solve a puzzle while stopping something else from going wrong | Imm | **As-is** | Core |
| A34 | Topple the Chain | Set up a chain so one push carries all the way to the end | Duel | **Adapts** | Rain, Core |

### Hunting

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A35 | Spot the Odd One | Find the one thing in a crowded picture that matches the brief | Imm | **As-is** | Core |
| A36 | Find the Difference | Two near-identical scenes, find what changed | Rew | **As-is** | Core |
| A37 | Ten Minutes, Something Red | Photograph something matching a brief, against the clock | Rew | **Adapts** | Town, Work, Rain |
| A38 | The Listed Hunt | Photograph a list of things, points for each one you get | Rew | **Adapts** | Town, Ground |
| A39 | Dig at the X | Work out a spot from clues, then prove you stood on it | Imm | **Adapts** | Town, Ground |
| A40 | Bearings | Navigate by compass directions to a place nobody named | Rew | **Adapts** | Town |
| A41 | Dark Drawer | Find named items somewhere cluttered and badly lit, on camera | Rew | **Adapts** | Rain, Work |

### Endurance

The show's long holds are its purest drama and its most awkward adaptation. The honest
answer is that only two forms survive: a finger held on the screen, and a filmed static
hold scored against the player's own earlier mark. Both work. Neither needs equipment.

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A42 | Hold the Rope | Grip something and do not let go; last one holding wins | Imm | **Adapts** | Core |
| A43 | Stand Your Ground | Stay on a perch that gets narrower at intervals | Imm | **Adapts** | Core |
| A44 | Arm Up | Hold a position; dropping it ends your go | Imm | **Adapts** | Sport, Ground, Rain |
| A45 | Balance the Ball | Keep something balanced while more is added | Imm | **Adapts** | Core |
| A46 | The Shrinking Platform | Pieces of the floor are taken away while you stand on it | Imm | **Live only** | — |
| A47 | The Rising Tide | Hold position while water comes up around you | Imm | **Drop** | — |
| A48 | Hold Your Breath | Longest breath hold | Imm/Rew | **Drop** | — |
| A49 | Temptation to Step Down | The host offers something good to whoever gives up first | Imm | **As-is** | Core (a layer) |

A49 is not a challenge, it is a layer that goes on top of A42–A45, and it is the cheapest
drama in the whole catalogue: offer reputation or an idol clue to the first player who
taps out, and let everyone watch the counter. Build it once, reuse it on every hold.

### Balance and dexterity

All of these are filmed. All of them are scored on technique or on the player's own
previous mark, per the PRD, so build, age and fitness do not decide them.

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A50 | Thirty Seconds | A short static balance anybody can do in a hallway | Rew | **Adapts** | Sport, Ground, Work, Rain |
| A51 | Cross the Line | Walk a narrow line heel to toe without stepping off | Imm | **Adapts** | Sport, Ground, Work |
| A52 | Dizzy Walk | Spin on the spot, then walk the line | Rew | **Adapts** | Sport, Ground |
| A53 | Stack It High | Stack whatever is on the desk as high as it will go before it falls | Duel | **Adapts** | Rain, Work, Core |
| A54 | Carry Without Dropping | Move something awkward across a room without dropping it | Rew | **Adapts** | Rain, Work |
| A55 | One Hand Tied | Do a fiddly job with one arm behind your back | Imm | **Adapts** | Rain, Work |
| A56 | Flick and Land | Land small things in or on a target from a distance | Rew | **Adapts** | Rain, Work, Ground |

### Aim and throw

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A57 | Break the Tiles | Knock down targets with a thrown or launched object | Imm | **Live only** | — |
| A58 | Name on the Target | You are given shots and must spend them on other players' names, in the open | Imm | **Adapts** | Core |
| A59 | Secret Allocation | The same, but everyone places their shots secretly before any are fired | Rew | **As-is** | Core |
| A60 | Slide to the Zone | Slide something so it stops inside a scoring area | Rew/Duel | **Adapts** | Rain, Ground |
| A61 | Through the Hoop | Land a ball in a basket, so many tries each | Rew | **Adapts** | Sport, Ground |
| A62 | Bows and Spears | Archery, blowguns, thrown blades | Rew | **Drop** | — |

A58 and A59 deserve a paragraph. In the show these are slingshots and plates: you are
handed three shots and have to look around the circle and decide, out loud, whose plate
you are breaking. The physical half is irrelevant. What makes it the most talked-about
challenge of its season is that it forces you to pick a target in front of the person you
are picking. That ports perfectly and costs nothing to build: a list of names, a budget
of shots, a deadline. A58 shows every allocation to everyone as it lands; A59 keeps them
hidden until the deadline and then reveals the lot at once. One is a knife fight, the
other is a séance. Both belong in the game.

### Reaction and timing

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A63 | Stop on the Mark | Stop a moving bar exactly on a target, several rounds | Imm | **As-is** | Core |
| A64 | Beat the Light | Tap the instant it changes; your slowest round is the one that counts | Imm | **As-is** | Core |
| A65 | Hold and Release | Hold tension, then release at the right moment | Imm | **As-is** | Core |

### Guided by someone else

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A66 | One Talks, One Does | A player who can see gives directions to a player who cannot | Imm | **Adapts** | Core |
| A67 | Find Me by Voice | Two players find each other on sound alone | Rew | **Live only** | — |
| A68 | Pour It Where I Say | A caller directs a blindfolded partner's hands at a real task | Rew | **Adapts** | Rain, Work |
| A69 | Someone at Home | The same, with somebody from outside the game | Rew | **Adapts** | Rain |

A66 is the one worth building properly, and it has two faithful forms. In-app: the caller
sees the whole maze and the runner sees only the square they are standing on, and the two
of them have to talk. Self-filmed: the caller types directions into the chat while the
runner follows them on video with the phone propped up. The in-app form is better, because
it needs no media, no consent and no second person free at the same minute — the caller
can lay down a route in advance and the runner walks it later.

### Making and judging

Everything here is peer-voted, which means media, which means photo consent. Flagged
throughout. See the consent note below — it is the one place the data model may be short.

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A70 | Recreate the Picture | Reproduce a well-known image with whatever is around you | Rew | **Adapts** | Rain, Work, Sport |
| A71 | Best Caption | Caption an image the host drops | Rew | **As-is** | Core |
| A72 | Three Ingredients | Make something from a short list of things | Rew | **Adapts** | Rain |
| A73 | Build a Signal | Make something that has to actually work, judged on whether it would | Rew | **Adapts** | Ground, Town, Work |
| A74 | Dress the Part | Costume or kit from what is at hand | Rew | **Adapts** | Sport, Rain |
| A75 | Thirty-Second Film | A short filmed piece to a brief | Rew | **Adapts** | Rain, Work, Sport |

A71 is the only one of the six that needs no camera: the host drops an image, players type
a caption, everyone ranks them. It is the cheapest peer-vote challenge we will ever build
and it should be the one that proves the peer-vote plumbing.

### Social and strategy

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A76 | The Auction | Bid a budget on hidden items; highest bid takes it | Rew | **As-is** | Core |
| A77 | Risk or Safety | A choice inside the challenge: take the shortcut and risk it, or play safe | Imm | **As-is** | Core (a layer) |
| A78 | Sabotage | Spend your effort blocking a rival instead of advancing yourself | Rew | **As-is** | Core |
| A79 | Last One Who Can Move | A board where every move closes a square; last player able to move wins | Imm | **Adapts** | Core (duel) |
| A80 | Boxes and Lines | Claim squares by drawing the last side of them | Rew | **Adapts** | Core (duel) |
| A81 | Closest Without Going Over | Guess a hidden number or count | Rew | **As-is** | Core |
| A82 | Split the Difference | A group game where the right answer depends on what everybody else picks | Rew | **As-is** | Core |

The auction never awards immunity. In the show it is a reward episode and a character
study, and that is exactly what it should be here: a quick-fire that pays in idol clues,
advantages and reputation. The PRD already says quick-fires never award immunity, so this
is a straight fit.

### Courses, carries and contact

The biggest group in the show and the thinnest harvest. Nine of thirteen are gone.

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A83 | The Obstacle Run | A built course against the clock | Imm | **Live only** | — |
| A84 | Carry the Load | Move something heavy a distance | Imm | **Live only** | — |
| A85 | Carry a Person | Move a teammate | Rew | **Drop** | — |
| A86 | Climb the Net | Up, over and back | Rew | **Live only** | — |
| A87 | Pull Them In | Pull your opponent across a line | Rew | **Live only** | — |
| A88 | Push Them Off | Knock an opponent off a platform | Rew | **Drop** | — |
| A89 | The Melee | A full-contact ball game | Rew | **Drop** | — |
| A90 | Chase and Catch | Tag, roped together or not | Rew | **Live only** | — |
| A91 | Height | Ziplines, towers, jumps from a height | Imm | **Drop** | — |
| A92 | Water | Swims, dives, paddles, buckets, anything wet | Imm/Rew | **Drop** | — |

### Food, fire and tools

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A93 | Eat the Unpleasant | Timed eating of things nobody wants to eat | Imm | **Drop** | — |
| A94 | Drink It Down | The same with drinks | Rew | **Drop** | — |
| A95 | Make Fire | First flame wins | Imm | **Drop** | — |
| A96 | Tool Chain | A sequence of real tools to get through a series of barriers | Imm | **Live only** | — |

### Rally and location

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A97 | Clue Chain | The next clue only unlocks where you are standing | Rew/Imm | **Adapts** | Town, Ground |
| A98 | Sponsor Stop | A stop built around a business | Rew | **Adapts** | Town |

A97 is the PRD's own headline feature and it has no real parallel in the show — the show
has digging at a decoded spot and navigating on a compass bearing, which are the two
archetypes it grew from. Worth saying out loud that this is our invention, not an
adaptation, and so it has no proven mechanic to lean on.

### Structure, not challenges

These four are shapes you wrap around a challenge, not challenges in themselves. They are
in the inventory because each one needs engine support and none of it is free.

| # | Archetype | The mechanic underneath | Origin | Verdict | Pack |
| --- | --- | --- | --- | --- | --- |
| A99 | Knockout Rounds | Bottom players out each round until one is left | Imm | **Adapts** | Core (a shape) |
| A100 | Head to Head | A bracket of one-on-one rounds | Imm | **Adapts** | Core (a shape) |
| A101 | The Rematch | A season-late challenge that replays formats already played | Imm | **Adapts** | Core (a shape) |
| A102 | Pick Your Event | The player chooses which format they will be scored on | Imm | **As-is** | Core (a shape) |

A100 is the one to be careful with. A bracket of one-on-one rounds over a week format
means three rounds over three days, which is fine; over a night format it means three
rounds in one evening, which is not. It wants an asynchronous form — both players get the
same seeded game, the higher score goes through — and even then it only fits the week
formats. A101 is the best finale challenge in the catalogue: at the finale the engine
already knows every format each finalist played and how they did, so the rematch can be
built out of their own season.

## Why the eleven were dropped

Not squeamishness. Each of these is fine on television because there is a crew, a medic
and a safety diver standing just out of shot, and none of that is true in our game.

| # | Archetype | Why |
| --- | --- | --- |
| A47 | The Rising Tide | Water, rising, with nobody watching. Indefensible. |
| A48 | Hold Your Breath | A dry breath hold alone can black you out. The competitive version is worse: the whole point is pushing past the urge to breathe. No. |
| A62 | Bows and Spears | Needs weapons, a range and a supervisor. Fails the equipment test and the safety test. |
| A85 | Carry a Person | Back injuries, and it needs two people in one place. |
| A88 | Push Them Off | Deliberate contact with intent to unbalance. Somebody's shoulder goes. |
| A89 | The Melee | The same, with twenty people and no referee. |
| A91 | Height | A fall from any height we would bother filming is a serious injury. |
| A92 | Water | Covers swimming, diving, paddling and anything that ends with a phone in a dam. Drowning is the one risk with no safe version. |
| A93 | Eat the Unpleasant | Allergies we do not know about, dignity we should not spend, and no way for the app to tell whether it was swallowed. It also reads badly in a workplace, which is half the market. |
| A94 | Drink It Down | As above, with an alcohol problem waiting to happen. |
| A95 | Make Fire | Fire, unsupervised, on a deadline, with a phone propped up filming it. |

Two of these — A93 and A94 — are worth flagging separately because they are not unsafe so
much as unsellable. An office is not doing an eating challenge. If a Sporting Club pack
ever wants one, it belongs on a live night with the organiser present, not as a drop to
twenty phones.

## The live-night list

Nine archetypes that only work with people in one place. They are kept because the finale
can be in person (`FinaleMode` is already `"in-person" | "remote"`) and because a club
that gets into the game will want one live night mid-season. They are in
[in-person-and-live-night.md](./in-person-and-live-night.md) with the dropped list.

A83, A84, A86, A87, A90 and A96 are the show's bread and butter — the course, the carry,
the climb, the tug, the chase, the tool chain. A46 and A57 and A67 are the three that a
live night would actually want, because they are the ones that look like the show on a
big screen: the shrinking platform, breaking targets, and finding your partner by voice.

Nothing in the live-night list can be scheduled by the planner. An in-person challenge
needs a time, a place and a person running it, which is an organiser decision, not a
planner one. The engine proposal keeps them out of the automatic pool entirely.

## What needs a camera

Of the 82 keepers, **22 need a photo or a video** and 60 need neither. That ratio is the
single best piece of news in this document, because media is where the cost is: capture,
upload, stamping, storage, consent, moderation and VAR all hang off it.

Needs media: A06, A37, A38, A39, A41, A44, A50, A51, A52, A53, A54, A55, A56, A60, A61,
A68, A69, A70, A72, A73, A74, A75. (A71, the caption one, does not — it is text.)

`Player.photoConsent` already exists, and the planner must not pick a media challenge for
a game where an active player has withheld it. But the boolean may be doing two jobs:

- **Consent to be photographed** — the player points the camera at themselves.
- **Consent to be shown to the group** — their video goes in front of nineteen other
  people and gets ranked by them.

Those are not the same permission and a player might reasonably give the first and
refuse the second. Every peer-voted archetype (A70–A75, and A50–A56 if they are judged by
vote rather than automatically) needs the second. **This is a decision for Les** and it is
in the open questions below.

## Pack files

Full records for every keeper — what the player does, what they submit, how it is judged,
how long it takes, which slot it suits, how many players it needs and the media flag.

| File | What is in it | Keepers |
| --- | --- | --- |
| [pack-core.md](./pack-core.md) | No location, no equipment, no sport, no camera. Every pack draws on these, and they are what makes a season playable at all. | 55 |
| [pack-sporting-club.md](./pack-sporting-club.md) | Adult squads. Competitive, filmed, bold. | 8 |
| [pack-club-ground.md](./pack-club-ground.md) | Done at the club's own place. | 13 |
| [pack-around-town.md](./pack-around-town.md) | Out and about locally. Rally and scavenger. | 9 |
| [pack-workplace.md](./pack-workplace.md) | Workplace and Corporate. Nothing that needs a change of clothes. | 15 |
| [pack-rainy-day.md](./pack-rainy-day.md) | At home, brain and creative. | 18 |
| [in-person-and-live-night.md](./in-person-and-live-night.md) | The nine live-only archetypes and the eleven dropped ones, with reasons. | — |

Archetypes appear in more than one pack file where they genuinely suit more than one
audience, so the column totals exceed 82. The engine proposal treats pack membership as a
set, not a single value, for exactly this reason.

Junior has no file. Every Core archetype would suit it and none of the location or media
ones would, but the PRD requires a child-safety adviser to sign off the pack and settings
before launch, and guessing at that in a research document would be worse than leaving it
blank.

## What this leaves open for Les

1. ~~**Consent, once or twice.**~~ Settled 10 December 2026: one flag, and the tick
   says a photo may be used inside this game and never outside it. The stated scope is
   what lets one flag cover being shown to the group, so A70–A75 stay in.
2. **Nobody completes it.** The PRD's own open question. The catalogue makes it sharper:
   with 43 automatically-scored archetypes, "nobody completed it" mostly means "nobody
   opened the app", which is a different problem from "everybody tried and failed". The
   engine proposal recommends an answer; it needs signing off.
3. ~~**Rainy Day is marked for later, and it is carrying the game.**~~ Settled
   10 December 2026: Rainy Day stays for later, and the first half of this
   recommendation is what makes that safe — Core ships, so the camera-free,
   go-nowhere end of the game is covered by its 55 keepers rather than by Rainy Day's
   eighteen. The launch packs come in under the 24-challenge target and that is
   accepted.
4. **Physical challenges and personal bests.** The PRD says physical challenges are
   scored on technique or personal improvement. Personal improvement needs a baseline,
   which means asking every player to set a mark in week one for a challenge that may
   never be drawn. Worth deciding whether the baseline is set at signup, set the first
   time a physical challenge lands, or dropped in favour of peer-voted technique.
5. **The bracket and the night formats.** A100 does not fit a Blitz season. Either
   bracket challenges are flagged week-formats-only in the data, or they are cut.
6. **The wiki's long tail.** Seven seasons of roughly fifty were read properly. The
   remaining seasons will add instances, not archetypes — but a hand pass over the fan
   wiki's recurring-challenge category would confirm that, and it was not possible here
   because the host refuses automated reads.
