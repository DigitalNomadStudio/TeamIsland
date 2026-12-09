# Chaining and structure

How escape rooms, puzzle hunts and location games build a chain of gated puzzles, and
what to do with that when the solver is one person, on a phone, alone, who can walk away
for a day and come back.

Written 6 December 2026. Strand one of the second challenge sweep. The companion
document is [catalogue-two.md](./catalogue-two.md); the first sweep is
[catalogue.md](./catalogue.md).

## Why this document exists

The first sweep flagged its own biggest gap and it is worth quoting at length, because
everything below is an answer to it. On A97, the rally clue chain:

> A97 is the PRD's own headline feature and it has no real parallel in the show […]
> Worth saying out loud that this is our invention, not an adaptation, and so it has no
> proven mechanic to lean on.

A32, Escape Chain, has the same hole. Both are **as-is** or **adapts** in the inventory
on the strength of "linked puzzles, each one unlocking the next", which is a sentence,
not a design.

It turns out there is thirty years of proven mechanic to lean on. It just is not in the
TV format, which is why the first sweep did not find it. Escape room operators, puzzle
hunt organisers and the geocaching community have all solved gated sequencing, in public,
with numbers attached. The three are solving slightly different problems and they
disagree in useful places.

## Headline

| Question | Short answer |
| --- | --- |
| Linear, open or hybrid? | Neither extreme. **45% of real rooms are path-based**: several short sequences in parallel, each ending in a fragment, the fragments opening the next stage. |
| Pure linear? | 37% of rooms, and the structure a solo solver can least afford. One bad gate ends the run. |
| Pure open? | 13%, and explicitly hard to pace. |
| How does a stop unlock the next? | A solved puzzle yields a **result** — a fact, a fragment, a coordinate — that is the input to the next gate. Never a signal that merely says "proceed". |
| How many links? | Nobody has published a number for a solo asynchronous chain. **Six gates** is the recommendation, derived below from the adjacent figures. |
| Pacing? | Easy foothold, spike at about two thirds, easy and ceremonial at the end. |
| Hints? | **Pushed, not requested.** This is the single most important finding in the document. |
| Red herrings? | None. Hunt convention bans them outright and the room literature is close to unanimous. |
| What breaks when the solver is alone? | Less than this document first claimed. 95% of rooms are watched by a human whose job is to stop people stalling, and **we have one** — the AI host. See the correction below. |

## Where the material came from

What was actually read, and what refused to be read, in the house style of the first
sweep.

**Read in full, and the load-bearing source:**

1. **An operator survey of escape room facilities**, a 2015 pre-submission white paper by
   an academic who surveyed the industry worldwide. This is the only source in either
   sweep with real proportions attached to design choices: structure types, puzzle types,
   hint policies, success rates, what happens when a team fails. Everything with a
   percentage in this document comes from here unless stated otherwise. It is a decade
   old and self-reported by owners, so treat the figures as the shape of the industry
   rather than a measurement. Fetched as a PDF and extracted locally.
2. **A practitioner essay series on mapping an experience flow**, written by an
   escape room designer. Two articles: one on drawing the flow graph, one on
   bottlenecks. The best craft writing found anywhere in either sweep. It gave the
   vocabulary below for gate types and the "jumping the flow" failure.
3. **A puzzle hunt solver's guide**, a slide deck from a Singapore hunt community. The
   source for hunt puzzle conventions, metapuzzle rules and the 65–80% feeder threshold.
   Fetched as a PDF and extracted locally after the fetch tool could only return the raw
   bytes.
4. **A hunt organiser's wrap-up post and a hunt reviewer's long post on unlock design.**
   The source for working set size, branching factor and emergency releases, which are
   the three most useful concepts in this document.
5. **Two practitioner idea lists** on escape room puzzles and clues, giving about forty
   named mechanics between them. Mostly duplicates of the first sweep's puzzle family;
   catalogued in the companion document.
6. **Two pages on digital escape rooms built for learners**, one a resource review list
   and one an overview article. The closest existing thing to our constraints and,
   disappointingly, the thinnest. They assume a teacher in the room.
7. **Two posts arguing against red herrings**, one by a reviewer and one by a designer.
8. **Wikipedia on alternate reality games, geocaching, letterboxing and orienteering**,
   for the mechanics of a puzzle chain distributed across days and places.

**Could not be read, and said so rather than papered over:**

- **The atomic puzzle taxonomy paper** the scouting pass pointed at (ACM, DOI
  10.1145/3474696; *Puzzles Unpuzzled*, CHI PLAY 2021). The publisher returned 403 to
  every route tried, the DOI resolver redirects there, and the paper is marked closed
  access with no open copy. Only the abstract was obtained. It confirms the top-level
  shape — the taxonomy is **mental, physical and emotional challenges**, refined by
  analysing 39 analog and digital escape games including VR — but the atoms beneath each
  category, which is the part we wanted, are behind the paywall. **This is the one real
  hole in the sweep.** It is worth £20 or a library card and somebody should buy it
  before the challenge library is considered closed.
- **A correction to the scouting pass.** The second source it named, a study said to
  analyse 39 analog and digital escape games, is not that study. The article at that
  identifier is a medical-education perspective piece on building puzzles for teaching
  escape rooms. The "39 games" figure belongs to the paywalled paper above; the two were
  conflated. The medical piece was read anyway, through a mirror, and it earned its place
  — see the puzzle loop below — but nobody should go looking in it for a taxonomy.
- **The design link library** the scouting pass named is a page about a person who
  maintains a list of 110+ design links, hosted as a document on another domain. The page
  itself contains no design argument. The library it points at is the obvious next place
  to look and was not followed.
- Two pages returned 404 and one 503. Several academic hosts returned browser-check
  interstitials. Named at the point of use below.

## What the literature actually says

### Linear, open, and the thing that is actually most common

The folk wisdom is that rooms are either linear or non-linear. The operator survey says
the real answer is a third thing, and gives the proportions:

| Structure | Share of described games | How it works |
| --- | --- | --- |
| **Path-based** | **45%** | Several short sequences are open at once. Each path is itself linear and ends in a result. The results together feed a meta-puzzle, which opens the next stage. |
| **Sequential** | 37% | One puzzle at a time. Its answer unlocks the next. The last one wins. |
| **Open** | 13% | A large number of puzzles available at once, each yielding a piece of the answer. |
| Hybrid | the rest, and in practice most rooms | Sequence that opens into paths; paths that narrow into a sequence; or a **pyramid** — paths into a meta, which starts a sequence, which opens into paths again, into a meta-meta. |

Two things in that table matter more than the headline.

First, the survey is explicit about *why* path-based wins, and it gives two reasons, not
one. The obvious reason is that a team can split up. The less obvious reason is pacing:
by showing a subset rather than everything, the designer can open with easy puzzles and
get harder as confidence builds. Open structures are named as hard to use for exactly
this reason — you cannot scaffold a difficulty curve across puzzles the player may meet
in any order. **The splitting-up reason does not survive a solo solver. The pacing reason
does.**

Second, sequential is called out as suiting small rooms and tasks that need the whole team
working in series, and it was markedly more popular in games described from Asia (62%)
than elsewhere. It is not a worse structure. It is a structure with a different failure
mode, and the failure mode is the one that kills us.

Real rooms are messier than any of the three. The survey reproduces a designer's own
puzzle map for a British room: a graph with several starting stars and results from
multiple puzzles converging, repeatedly. That is the honest picture.

### The reason pure linear is dangerous for us, stated properly

The best statement of this comes from a hunt reviewer writing about unlock design in
puzzle video games, and it supplies the two numbers this whole document hangs off:

- **Working set size** — the number of unlocked puzzles minus the number of solved ones.
  How many things you could be working on right now.
- **Branching factor** — how many puzzles become unlocked at once, usually on a solve.

He describes one game with linear worlds of five to seven puzzles, a working set of one to
three and a branching factor of zero to two, and calls it **oppressive**, because getting
stuck leaves you nothing else to do. He contrasts it with a game whose working set starts
at one and grows to about ten, and credits that with letting a stuck player step away from
the puzzle that beat them and come back later.

That is the entire argument for not building a pure linear clue chain, and it is an
argument about psychology rather than about puzzles. A working set of one means *stuck is
the same as finished*. The solver has no legal move. For a group in a room with 43 minutes
left that is a bad ten minutes. For one person on a phone at eleven at night it is the end
of the run, and there is nobody to tell.

Hunt organisers go further and target the working set directly. One hunt's wrap-up
describes keeping the count of open unsolved puzzles in a round at three or more, with
**emergency releases** wired to fire when it fell below that: a puzzle set to unlock after
one solve in its own round *or* after a global solve count, whichever came first. The
mechanism is a floor under the working set.

The same reviewer's advice on how wide to start is the other half: begin narrow and grow,
and if in doubt prefer too few to too many, because a wide opening overwhelms small teams
and lets big ones dominate. One hunt opened a round with twenty puzzles and he criticised
it.

### How a solved puzzle reveals the next one

The cleanest statement of the gating primitive comes, unexpectedly, from the
medical-education paper. It describes every puzzle as a loop of three parts:

1. a challenge to overcome,
2. a concealed solution,
3. **a reward that leads to a new puzzle, or ends the game.**

Part three is the gate. The reward *is* the next puzzle's input. That is different from,
and much better than, a gate that merely records that you passed. In its own example the
letters extracted from several small puzzles spell a phrase that says where the next thing
is.

The flow-mapping essays name the pieces of that loop as shapes you draw on a graph, and
the vocabulary is worth adopting wholesale:

| Shape | What it is |
| --- | --- |
| **Starting point** | A prop or piece of information, easily found, that gives a clue. If it is hard to find, it needs a solve action of its own. |
| **Plug-in action** | A simple task. Put the key in the lock. Fast. |
| **Decode action** | Anything harder. Slow. The author colours these red on the map so the slow steps are visible in advance. |
| **Result** | A thing or a fact gated behind an action. It can start a new action or end a path. |
| **Scene** | A beat with no solve action: story, a reveal, a moment. Capped at two minutes, because longer and the player wants to skip. |

Two failure modes from the same source, both of which we will hit:

- **Weak gating.** An item is available before it is useful. The author's view is that
  this is not inherently bad — it creates a foreshadowing effect, a later "so *that's*
  what that was" — but it becomes a time sink if the solver puzzles over it for too long.
  On a map it shows up as a very long arrow.
- **Jumping the flow.** A later gate can be opened without solving the earlier puzzle that
  was supposed to supply its input. The author is blunt: jumping the flow is bad. The
  fixes offered are to have the earlier puzzle hand out what the later one needs, or to
  have it reveal the needed information outright. For us this is not a craft problem but a
  security one: a chain whose stop five can be guessed from stop one's clue is a chain
  where the fastest player wins by guessing.

The digital-escape-room literature, which is the closest existing thing to our
constraints, has exactly one gating mechanism and it is worth knowing that it is only one.
A learner-facing digital escape room is almost always a form with one validated field per
lock. Enter the right answer, the lock opens; enter a wrong one and you are sent back to
the puzzle with no penalty, no attempt cap and no lockout. When every lock is open you
have escaped. That is the whole technology. It is also the only resumable, unsupervised,
solo gated chain anybody has actually shipped at scale, and the fact that its hint system
is "the teacher is standing there" is the hole we have to fill ourselves.

The location games have the richest set of gates, because they have to prove somebody was
somewhere:

| Gate | How it verifies | Weakness |
| --- | --- | --- |
| Multi-stage coordinates | Stage one contains the coordinates for stage two, physically. | Needs a physical container. |
| Virtual stage | At a marker, you answer questions whose answers *calculate* the next coordinates. | None worth worrying about. The best gate found. |
| Geofenced question | The app offers a question only inside a radius, and it needs an on-site answer. | Needs the question to be answerable only there. |
| Scan plus position | A code is scanned and the current position is sent with it. One game requires both: within about 90 metres of the published spot *and* within about 90 metres of a physical code. | A code can be photographed and shared. Position alone can be faked. Together, much harder. |
| Distance without direction | You submit three guessed positions and are told how far off you are, not which way. The intersection lands inside about 25 metres. | Slow. Which, for us, is a feature. |
| Punch | A physical control is punched or electronically read, giving split times. | Needs kit at every control. |
| Photo or observed answer | A photo, or the answer to a question about the place, instead of a container. | Needs a judge, or a question with one right answer. |

The pattern across all of them is that **the strongest gate is a question you can only
answer while standing there**, not a token you can carry away. A plaque's wording, a
street number, the colour of a door. No QR codes to print, no GPS to spoof, no container
to maintain, and it works indoors where GPS does not.

### Metapuzzles, and the 65–80% rule

Hunts have a convention we should steal outright. A meta is a puzzle whose inputs are the
answers to the round's other puzzles, called feeders. Hunts use it as the chokepoint:
solve the meta and the next round opens.

The guide states the rule that makes it work: **usually 65–80% of the feeder answers
suffice to solve the meta**, so it is worth starting on the meta as soon as it unlocks
rather than waiting for a full set. One hunt's wrap-up records a team solving seventeen
feeders before cracking its round's meta, in the other direction.

This is a gating design with slack built in, and slack is precisely what a chain for
twenty unsupervised adults needs. A meta that needs every feeder is a chain with a working
set of one wearing a disguise.

Metas are typically unlocked after a set number of feeders are in, which is a second
instance of the same floor-under-the-working-set idea.

### Pacing the difficulty

Nothing in the literature gives a curve. Several sources give the same shape from
different directions, which is better evidence than one source giving a number.

- The operator survey: path-based layouts win partly because showing a subset lets you
  start easy and get harder as confidence grows; and multiple physical spaces are used to
  stage increasing complexity, because the rooms you unlock are later rooms.
- A hunt wrap-up: an easy first round as a **foothold** for newer solvers, with the
  hardest puzzles deliberately placed at about one third and two thirds of the way
  through, surrounded by easier ones. Their own mistake, reported honestly: a noticeable
  **difficulty spike at the start of the second round**, which their player feedback
  scored 3.53 on a five-point scale where three is "about right". They overshot, and they
  blame themselves partly for not telling people in advance how hard it would be.
- The flow essays: Act one is scene-heavy, the middle is split into parts so it keeps
  moving, the finale is scene-heavy again. Mix fast plug-in actions with slow decode
  actions; nine decode actions and three plug-ins "may be a little light" for sixty
  minutes, while a game with nine decode and twenty-three plug-ins was a lot of quick hits
  that kept a large group busy.
- The medical-education paper scaffolds by learning level and says the recall-level task
  may be necessary before advancing to harder ones.

And the operator survey supplies the only hard numbers linking difficulty to outcome:

| Reported mental challenge | Average share of teams completing |
| --- | --- |
| Low | 61.7% |
| Medium | 48.5% |
| High | 36.3% |

Overall average across the survey: **41%**, with wide regional variation (Europe 52%,
Asia 33%, the Americas 26%) and a long spread across individual rooms. Operators publish
their rates deliberately, because some customers want a room only 10% of people beat.

**We cannot live anywhere near those numbers**, and this is the most important place where
our constraints differ from a paying room's. A commercial room is tuned so that failing is
a legitimate outcome you paid for. In our game a challenge nobody finishes awards no
immunity, which means the council runs with nobody safe, which the first sweep's engine
proposal already has to handle as an edge case. A clue chain tuned to 41% is a chain that
breaks the week it ships. **Target 80% or better finishing, and get there by making the
gates generous rather than by making the puzzles trivial.** The mechanisms for that are in
the recommendation.

### The thing no source has, and we do: a consequence for not finishing

Every source in this sweep is about an entertainment product somebody paid for, where the
worst outcome of failing is that you did not escape and you had a nice time anyway. Not one
of them has a stake. We have two, and they are already in the brief:

- A player who **misses two challenges in a row with no chat activity** is flagged to the
  organiser as inactive.
- The organiser can then **evacuate** them: removed at once, the host announces they have
  left the island, and — the sharp bit — **no Exile Island place and no jury seat**, so it
  reads as a different event from being voted off.

That is a real motivator and it is the one design lever the escape room literature cannot
advise us on. It cuts both ways and the second way is the one to watch.

**In our favour.** The escape room industry's whole stalling problem is that a bored team
has no reason to push on. Ours do. A player who knows the host is counting, and that two
misses puts their jury seat at risk, has a reason to come back and finish stop four. That
is a stronger engine than any hint system, and it means the 41% figure is not the right
reference class at all — it is the completion rate of people with nothing to lose.

**Against us, and this is the risk.** A consequence for non-completion converts every
fairness problem in this document into an exclusion problem. A chain whose stops are a
twenty-minute drive away, or whose deadline lands on somebody's night shift, no longer
merely scores them badly — it puts them on a path to losing their jury seat. The person
most likely to miss two in a row is not the person who could not solve it. It is the person
who was at work, or had a sick kid, or lives the furthest out. **A stake makes the generous
gates compulsory rather than nice.** Everything in the recommendation below — the working
set of two, the pushed hints, the one skip, the chain that always terminates, the personal
start time — stops being polish and becomes the thing that keeps the consequence fair.

**One distinction the brief and the shorthand disagree on, and it needs settling.** The
natural way to describe this is "if you don't finish, you go to Exile Island", and that is a
much better-designed consequence than what the brief currently specifies. Today, Exile
Island is where you go when you are **voted off** — it keeps you playing, you can fight
back in, and you become the jury. Non-completion does not route there: it routes to
*inactive*, and then to *evacuated*, which strips the Exile place and the jury seat. So the
soft consequence (you are still in the game, just on the back foot) and the hard one (you
are gone, with less than the voted-off get) are currently the same path at different
severities, with an organiser's judgement in between. Open question 10 recommends splitting
them.

### Stalling, and the finding that should change the build

The operator survey's numbers on supervision are stark once you read them with our game
in mind:

| | Share of facilities |
| --- | --- |
| Game master provides help when players are stuck or frustrated | **82%** |
| Players monitored by video during the game | 76% |
| Game master in the room, engaging directly | 16% |
| **Nobody monitoring the room at all** | **5%** |
| No help provided to teams under any circumstances | 3% |

The escape room industry solved stalling by paying a human to watch, and **so have we.**

### A correction, because this document first got it wrong

An earlier draft of this document said the game master was gone, that we had nobody, and
that every single thing the human does would have to be automated or dropped. That was
wrong, and it was wrong in the way research goes wrong: the sweep read the escape room
literature, asked "who watches the room", and never checked what the product already
ships.

The product brief is explicit, in eight places. An AI host **runs the show, so no
organiser is stuck refereeing every night**. It announces challenges, scores what it can,
recaps the drama and runs tribal council. It **runs every night by itself**, and "host
runs a full week with no human input" is an MVP acceptance criterion, not a later ambition.
It reads the chats. It has a voice and catchphrases. The `Host` module is listed as a
dependency of every other module, as the narrator, and it is named in the challenge
engine's own dependency list.

So we are not in the 5% and the 3%. We are in the 82%, and the escape room industry's
answer to stalling is available to us rather than foreclosed.

Two things follow, and the second is the more interesting one.

**The pushed-hint recommendation survives intact, and gets better.** The argument never
rested on having nobody — it rested on the operators' finding that players who *can* ask
for help mostly do not. That finding is about the players, not about the staffing, so it
holds whoever is doing the pushing. What changes is the quality of the push. A tiered hint
delivered as a system toast is a help tooltip. The same hint delivered in character, in a
gruff sea captain's voice, is the game master leaning into the room — which is exactly the
thing 82% of facilities pay for. The survey is explicit that being a good game master is
akin to being a good teacher: intervene when needed, and leave people alone when they are
working. That is a writing and timing problem, and it is now ours to solve rather than ours
to route around.

**The host also closes the gap I said we could not close: stall detection.** The survey's
game masters watch by video (76%) and the operator blogs name the behavioural tells —
the room goes quiet, and people re-check the same things over and over. I wrote that we had
no equivalent signal. We have two. The app knows every tap, so re-checking is directly
observable, and the host already reads the chats, so going quiet is too. A stall timer is
the crude version of this. The host can do the real thing: notice that somebody has opened
the same clue six times in ten minutes and said nothing in their tribe chat since Tuesday.

**And one limit worth stating, because it is a good limit.** The brief is equally explicit
that the host does *not* adjudicate: judgement calls go to the bunker, a panel of everybody
who is out, and the decisions table says plainly that it is "not the season organiser and
not the host, who only presents it". That is the same division of labour the survey
describes for a human game master, whose job is a fair experience and help when stuck,
never a verdict. The host is a game master with bounded authority: it can nudge, chase,
score what is automatic, run the clock and carry the drama. It cannot rule. Nothing in the
recommendation below asks it to.

Hint policies, same survey:

| Policy | Share |
| --- | --- |
| Players request hints as they need them | **42%** |
| Players may not request hints; the game master offers when they judge it right | 23% |
| Players may request a set number, typically two or three | 23% |
| Other, including automatic timed hints, and a check-in every ten minutes | the rest |
| No help at all | 3% |

Penalties exist — time added, time removed, leaderboard ineligibility — and one facility
makes teams wait thirty minutes before they may ask, while another makes them find items
in the room and trade them for hints.

And then the sentence that should decide our design. Proprietors report that **even where
players can request hints, many do not. They suffer in frustration instead, and leave the
room in a bad mood.**

That is the whole case for a pushed hint system, from the people with the most data. A
request button is a tax on the players least likely to use it. Pride is named repeatedly
in the operator blogs as the reason teams do not ask, and those blogs give the triggers a
watching game master actually uses: five to ten minutes stuck on the same puzzle is the
cue, some give hints unprompted after about five minutes when the puzzle is gating the
rest of the game, and the behavioural tells are silence and re-checking the same things
over and over. Those blogs are operator marketing and not research, and they agree with
each other suspiciously well, but the direction is consistent and the survey backs it.

Layered hints are the other consistent recommendation: at least two per major puzzle, the
first a nudge about where to look and the second more direct. The flow essays add that
when only one path remains, frustration rises the longer the stall lasts, so a hint should
be ready *at that point specifically* — which, for a chain with a working set of one,
means always.

Hunts have a different answer again, and it is one worth having in the bag: **earn a hint
by doing something else.** A side activity or an event hands over a hint token rather than
points. One hunt answered 2,432 hint requests with a median response time of four minutes
forty, 94.9% inside half an hour — which is the level of service a human hint desk has to
provide, and the reason we are not building one.

### Red herrings, and what they cost

The hunt community has written theirs into the conventions. **GC3: a hunt puzzle has no
extraneous information, in particular no potential red herrings** — defined precisely as
plausible solving paths which cannot be quickly or easily dismissed. Its corollary, GC3',
is the one with teeth: **all the key information provided should be used.**

The escape room writing is nearly as united. A designer-reviewer surveys three competing
definitions, settles on "anything misleading", and then adds the test that matters: once
something is misleading, ask whether it is *detrimental*. He sorts them into fake puzzles
that resolve to a dead end, ghost puzzles left over from removed content, things that look
and act like puzzles and are not, and irrelevant cool objects, which he resents most. His
summary position is that red herrings frequently mean junk content, and that difficulty has
no inherent value in the absence of quality content. He quotes another designer: never
design with red herrings, the players will create their own.

A reviewer's older post splits them by intent and condemns both halves: unintentional ones
are sloppy and careless and are easy to catch in playtesting, so an unintentional red
herring is really a report that the room was not tested; intentional ones are lazy and
anti-fun, because it is trivial to make a difficult room. His fairness test is the useful
one: a player should be able to tell whether a thing is part of the game. A commenter
supplies the line that belongs on the wall: everybody likes solving puzzles, nobody likes
not solving puzzles.

The only pro-red-herring note found anywhere is in the operator survey's own
recommendations, and it is opt-in: in a suggested **hardcore** mode, chosen by the players,
puzzles may be made harder and red herrings may be introduced.

**What a red herring costs us specifically, which is more than it costs a room.** A room
has a game master. When a team burns ten minutes on a decoy, somebody notices and nudges
them. In our game a solver stuck on a decoy cannot distinguish three situations: they are
wrong, the clue is wrong, or the app is broken. All three feel identical from the outside.
The next action a reasonable person takes is to message the organiser and say the game is
broken, and they are not being unreasonable. **No red herrings in a TeamIsland chain, in
any mode, ever** — and the corollary is the expensive half: everything we put on the
screen has to be used, because an element that is merely decorative reads as a decoy
whether we meant it to or not.

### What alternate reality games add

ARGs are the only form that actually distributes a puzzle chain across days and devices,
which is our shape exactly. Three things from them.

They prove the handoff vocabulary: a solution is a URL, a phone number, a set of
coordinates, a password, a radio segment played down a payphone. Content is dripped on a
timetable as well as unlocked by solving, so time is a gate alongside progress.

They are collectively solved, and the canonical case is a warning. One early ARG's player
community solved faster than its designers could write, and the designers had to invent
new subplots and devise new puzzles mid-run to stay ahead of a player base reported in the
millions. Scale changes difficulty. **Twenty people in a tribe chat are a solving
collective**, and any clue we set will be solved by the group and then shared, unless the
gate is physical presence or the puzzle is seeded per player. This is not a hypothetical:
the game already ships private group chats as a headline feature.

And the thing the literature does not have: no source read describes a puppetmaster easing
a puzzle because players stalled. Every adjustment story is about players going too fast.
Nobody writes up the other failure, which is the one we will have.

### How many links before people give up

**No source read gives a number for a solo asynchronous chain.** Saying so plainly is
better than inventing one. What the adjacent figures say:

- A commercial room is sixty minutes and a dozen-odd gated steps for a group, from the
  flow essays' own counts of nine decode plus three plug-in actions being "a little light"
  for the hour.
- A learner-facing digital escape room runs from five minutes for a single lock up to
  about forty-five minutes for a complicated one. That is the only published figure for a
  solo, device-based, gated chain, and it is the closest thing we have to our case.
- A weekend puzzle hunt's first finisher took just over sixteen and a half hours. The
  organisers front-loaded the grindy puzzles specifically because casual teams lose
  members as the hunt runs, and they note plainly that people go to sleep before
  finishing.
- Completion rates for commercial rooms sit around 20–41% by design.

From which: a six-gate chain with travel between stops is at the top of the range anybody
has evidence for, and the binding constraint is not puzzle difficulty but **attrition
across the gaps**. People do not give up at a link. They give up in the hours between
links, by not coming back.

## What changes when the solver is alone, on a phone, and can leave

Seven things, and they are the whole design brief.

1. **Nobody splits up.** Path-based layout loses the reason it is most common. It keeps
   the two reasons that matter to us: it lets you scaffold difficulty, and it means being
   beaten by one gate is survivable.
2. **The game master is not gone — but it cannot see the room.** We have the AI host, and
   the correction above is the long version. What it does not have is a camera on a
   physical space. A human game master watches hands hovering over the wrong drawer; the
   host watches taps, submissions, clue re-opens and chat silence. Those are different
   signals, and three of them are better than video: they are machine-readable, they work
   at four in the morning, and they do not require anybody to be watching live.
3. **Group energy is gone.** The bottleneck craft — hold everybody's attention, put your
   reveal where nobody can miss it, keep the cutscene under two minutes — has no analogue
   for one person. The one piece that transfers is the **progress meter**: the flow essays
   argue players need to know they are at a chokepoint, and that a filled meter lets
   somebody safely focus on only what is in front of them.
4. **Attention is not continuous.** A sixty-minute difficulty curve becomes a multi-day
   one with holes in it. The solver returns with no memory of their own state, which means
   state has to be *reprinted*, not remembered.
5. **Fairness is geographic.** Twenty people live at twenty different distances from every
   stop. Orienteering's answers are withholding the map until the start and staggering
   starts by at least a minute. Geocaching's answer is virtual stops that need no
   container and no travel. Both are available to us and the second is better.
6. **The solver can look things up, and will.** Hunts have a name for this — new-school
   puzzles assume research — and the operator survey found 20% of rooms already require
   using outside information sources. Banning it is unenforceable, so assume it.
7. **Two in the morning.** There is no hint desk, no organiser awake and no tribemate
   online. Whatever the app does at that hour is the entire support system.

## The recommendation

A concrete shape for a TeamIsland clue chain. Numbers are deliberate and each one has a
reason attached. This is a research recommendation and not a spec; the engine shape is the
first sweep's [engine-proposal.md](./engine-proposal.md), which this does not contradict.

### Shape: six gates, a linear spine, a working set of two

**Six stops**, the last one ceremonial. Six because a learner-facing digital chain tops out
near forty-five minutes, a commercial room's dozen gated steps assume a group in one
place, and our stops have travel in between. Six gates at ten to twenty minutes each
including travel is sixty to a hundred and twenty minutes elapsed, which is the most a
week format can ask and more than a night format should.

**Each stop has two halves.** A travel gate — be there, prove it — and a desk puzzle solved
at the stop whose answer is the *clue to the next stop*. Not its coordinates: a clue. A
riddle that names a place is solvable from the couch by somebody who knows the town, which
is the fairness lever, not a leak. The local reads ahead and plans a route. The newcomer
still gets there, one stop at a time.

**Working set of two.** On clearing stop N the solver is handed the clues for N+1 and N+2,
and may take them in either order. The chain reconverges: both lead to stop N+3. This is
the single most important recommendation in the document and it costs almost nothing to
build. A working set of one means stuck equals finished, and the hunt literature calls
that oppressive on the evidence of games where you could at least try again tomorrow. Ours
has a deadline.

**Stop one is a foothold.** Its clue names the place nearly outright. Everybody gets on the
board, which matters for a reason the entertainment literature does not have: in our game
a player who scores nothing is a player who stops opening the app, and that costs us the
rest of their season, not one challenge.

**The spike goes at stop four.** About two thirds through, surrounded by easier ones,
exactly as the hunt wrap-up recommends after getting it wrong the other way. Never at the
start of a stretch, which is the named mistake.

**Stop six is easy and ceremonial**, and the reveal order is the flow essays': the payoff
lands *before* the next thing opens. Finishing should feel like finishing, not like being
handed more work.

### Hints: pushed, tiered, free, and on a clock that respects sleep

Three tiers per stop, **pushed by the host without being asked.** The operators' own data
says the people who need a hint do not request one, so a request button is not a hint
system, it is a filter that excludes the players it was built for.

**The host delivers them, in character.** This is not decoration. The survey's own
description of a good game master is somebody who intervenes when it is needed and leaves
people alone when they are working, and it warns that it is very frustrating to be on the
cusp of a breakthrough and have the moment taken away by a badly-timed hint. A hint with a
personality can be hedged — the captain *wonders whether* you have looked at the plaque —
in a way a system message cannot, and a hedged nudge that arrives thirty seconds early
costs the player nothing. A bare answer that arrives thirty seconds early costs them the
best bit.

| Tier | Trigger | What it gives |
| --- | --- | --- |
| 1 | 10 minutes stuck, or the clue re-opened four times with nothing submitted | A nudge about what kind of thing the answer is. |
| 2 | 25 minutes stuck, or a wrong answer submitted twice | Narrow it. Name the category, or the first letter, or the suburb. |
| 3 | 45 minutes stuck, or 80% of the deadline elapsed | The answer. The stop is marked as unlocked with help. |

The second trigger in each row is the part a timer alone cannot do, and it is the host's
real advantage over the stall clock. Re-opening the same clue without submitting anything
is the digital form of the tell the operator blogs describe — a team re-checking the same
objects over and over — and it is a much better signal than elapsed time, because it
distinguishes somebody who is stuck from somebody who put the phone down to cook dinner.

**The timer counts engaged time, not wall-clock.** Time with the app closed does not burn
hints. A solver who reads a clue at nine, sleeps, and comes back at seven the next morning
has not been stuck for ten hours; they have been stuck for four minutes, twice. Getting
this wrong would hand tier three to everybody who went to bed, which is everybody.

**Hints cost score, not exclusion.** A hinted stop scores less and the standings
distinguish unaided finishes from helped ones. They do not cost time, because a time
penalty on a chain with a deadline is a hidden disqualification, and they do not cost
eligibility, because a player locked out of the standings at stop two has no reason to
finish stops three to six.

**Difficulty is the player's choice, set once and lowerable.** This is the operator
survey's own recommendation and it is better than anything we would invent: let the player
declare the experience they want. Three modes — help offered freely; hints but not answers;
no pushed hints and a place on the unaided board — and the player may move **down** a mode
mid-run but never up. The survey is explicit that letting a frustrated team switch to an
easier mode mid-game is what stops frustration ending the session, and the asymmetry stops
it being a free look.

**Earning a hint is the one extra mechanism worth having.** Hunts hand out hint tokens for
doing a side activity. Doing something useful to get unstuck is better than waiting, and it
gives us somewhere to put the small social challenges that cost nothing to run.

### Two in the morning

The question in the brief, answered directly. A player is at stop three at 2am, the
deadline is tomorrow evening, and they are beaten. Five things happen, none of which
involves a human being awake — **and the host is the one that is awake**, which is the
whole reason this answer works. An organiser cannot be on call at 2am and should never be
asked to be; the brief is explicit that no organiser is stuck refereeing. The host has no
such problem.

1. **The pushed tiers have already fired.** By the time it is 2am and they are still there,
   tiers one and two are on screen, in the host's voice. They did not have to ask, which is
   the point.
2. **Tier three is available, and taking it is not shameful.** It is a scored choice,
   visible as one, and it keeps them in the game.
3. **One skip per run.** Burning it marks the stop skipped, hands over the next clue, and
   forfeits that stop's points. The chain continues. This is the geocaching
   challenge-cache idea turned around: instead of a checker that blocks progress until you
   qualify, a checker that grants progress because the alternative is a dead player.
4. **Nothing expires overnight.** Hint timers pause with the app closed, and the planner
   should refuse to schedule a clue chain whose deadline lands between midnight and
   daylight. A deadline at 2am is our bug, not the player's.
5. **The host says so out loud.** A player at stop three at 2am with a deadline tomorrow
   evening is not behind, and the only person who thinks they are is them. The host telling
   them that — you are third of twenty, there is a day left, go to bed — is worth more than
   any of the four mechanisms above, and it is the cheapest line of content in the whole
   feature. The chase and the reassurance are the same mechanism pointed in opposite
   directions, and a host that only ever chases is a worse game master than no host.

### The rule that makes all of it safe

**A chain must be completable with zero correct solves.** Every stop is passable by hint or
skip, and the run always terminates. This is not generosity, it is arithmetic: the engine
proposal's answer to "nobody completed it" is to score the best partial attempt, so a chain
that can dead-end hard produces a nil result for twenty people at once, which is the worst
single outcome available anywhere in either catalogue. A challenge that can trap everybody
is not a hard challenge. It is a broken one.

### Red herrings, and what goes on the screen

None, in any mode. And the corollary from the hunt conventions, which is the expensive
part: **every element shown is used.** No decorative clue text, no flavour that looks like
a cipher, no map pin that is not a stop. A solver who cannot distinguish "I am wrong" from
"the app is broken" messages the organiser, and they are right to.

One related convention worth lifting: hunts deliberately build **confirmation points** into
a puzzle — a formatting or thematic signal that tells the solver they are on the right
track before they submit. For us this is close to free and it is the direct answer to the
is-it-broken problem. If the answer should be four words, show four blanks.

### Coming back after a day away

State is reprinted on open, not assumed. The chain screen shows, every time: the stops
cleared, the two clues in hand, which hints have been spent and which are pending, when
the deadline is, and roughly where everybody else has got to. The last of those is already
in the PRD as a live map; the rest is the progress meter the flow essays argue for, doing a
second job it was never designed for — telling somebody who last played yesterday where
they were.

### What this gives A32, the escape chain

A32 is this with the travel gate removed. Same six gates, same working set of two, same
pushed hints, same skip, and the stops are screens instead of places. **Build one engine.**
The difference between the rally and the escape room is one boolean on a stop: does
clearing it require being somewhere.

## Open questions

Numbered, with a recommendation against each, in the house style.

1. **Working set of two, or of one with a generous skip?** A working set of two is more
   code — two live clues, order-independent clearing, reconvergence — and a linear chain
   with an immediate skip is much simpler. *Recommend two.* The evidence that a working set
   of one is the structure a stuck solo solver can least afford is the strongest single
   finding here, and a skip is a worse answer to the same problem because it costs points
   and feels like failing. Two live clues let somebody who is beaten by one clue succeed at
   the other and come back, which is what the hunt literature says keeps people playing.
2. **Is a pushed hint patronising?** Nobody asked, and the app volunteers help. *Recommend
   pushing anyway, and make it a mode.* The operator data says the alternative excludes
   exactly the players it exists for, and the three-mode choice means the player who finds
   it patronising can turn it off in one tap and get a better leaderboard for doing so.
   Having the host deliver it rather than the app softens this considerably: a character
   with opinions is allowed to have one about your progress, and a dialog box is not.
3. **Does a hinted or skipped stop count for immunity?** The chain is an immunity challenge
   in the PRD. If a player can skip every stop and still win, the challenge means nothing;
   if skipping disqualifies, the skip does not do its job. *Recommend scoring, not
   gating:* every stop scores, hints and skips reduce the score, and immunity goes to the
   highest score. A player who skipped everything finishes last and still finishes.
4. **What is the gate, really?** GPS proximity, a scanned code, or an on-site answer. The
   PRD names the first two. *Recommend the third as the default and the first two as
   options*, on the evidence that an answer-at-the-marker gate needs nothing printed,
   nothing maintained, cannot be shared in a group chat, and works indoors. It costs the
   organiser more at setup, which is the real objection and a decision for Les.
5. **Seeded per player, or the same chain for everyone?** Twenty people in a tribe chat are
   a solving collective, and the ARG literature is unambiguous that a crowd outruns the
   designer. The same chain for everybody will be solved once and shared. *Recommend the
   same chain, and lean on the travel gate to carry the fairness* — knowing where stop four
   is does not get you there. But this breaks the moment we build A32, the escape chain,
   which has no travel gate and would be solved once and posted. Seeded variants are the
   operator survey's own recommendation for replayability and they are the only honest
   answer for a chain with no physical gate. **This needs deciding before A32 is built,
   not after.**
6. **Does the live map show positions or progress?** The PRD says a live map shows roughly
   how far along the others are. A map that shows *where* people are is a tracking feature
   and the PRD's privacy section is explicit that location is checked only at submission
   and never in the background. *Recommend showing stop counts, not positions* — "four of
   six" against each name, no pins. It gives the same drama and raises nothing.
7. **Six gates, or fewer for a night format?** Six with travel does not fit an evening.
   *Recommend making the stop count a property of the chain and letting the planner pick*,
   with three or four for night formats and six for week formats. The structure does not
   change; only the spine's length does.
8. **How hard does the host chase, and does the player get to set that too?** The host can
   nudge, and the brief wants it to. A host that pings you every two hours about an
   unfinished stop is a host people mute, and a muted host cannot do any of the other jobs
   in this document. *Recommend one chase per stop per day, at an hour the player chose at
   signup, and never between their stated bedtime and morning.* The same three-mode switch
   that governs hints should govern chasing, because they are the same mechanism.
9. **Does the chase go to the player, the tribe, or both?** Announcing publicly that four
   people have not submitted is real social pressure and it is also how you get somebody
   bullied in a tribe chat the week before they are voted out. *Recommend private by
   default, with an aggregate count visible to everybody — "sixteen of twenty in" — and no
   names.* The count creates the urgency; the names create the pile-on, and the brief
   already asks the host to flag bullying rather than cause it.
10. **Split the soft consequence from the hard one.** Non-completion currently routes to
    *inactive*, then to the organiser's *evacuate*, which costs the Exile place and the
    jury seat. That is the heaviest penalty in the game applied to the softest failure, and
    it lands hardest on shift workers and people who live furthest out. *Recommend making
    repeated non-completion a scored and narrative setback that keeps the player in the
    season — the host can send them to Exile Island as a story beat without stripping
    anything — and reserving evacuation for a genuine quit, which is what the brief says it
    is for.* This is a product decision for Les, not a research finding, and it is the most
    consequential thing in either document.
11. **The paywalled taxonomy.** The atomic puzzle taxonomy that would tell us which puzzle
   atoms survive digitisation is behind a publisher paywall that refused every route
   tried, and it is the one source in this sweep whose absence actually costs us something.
   *Recommend buying it.* It is a single paper and it is the only academic attempt at the
   question this whole document is about.
