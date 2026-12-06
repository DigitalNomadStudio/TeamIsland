# Challenge catalogue, part two

Everything the first sweep did not read. The first sweep read the TV format this game is
modelled on. This one reads escape rooms, puzzle hunts, phone party games, the daily
puzzle, the pub quiz, corporate team-building, hidden-role games, location games and
office pools — and checks every find against the first sweep's 102 archetypes so the new
material is honestly separated from the duplicates.

Written 6 December 2026. Companion documents:
[chaining-and-structure.md](./chaining-and-structure.md) (strand one, the clue chain),
[catalogue.md](./catalogue.md) (the first sweep), and
[engine-proposal.md](./engine-proposal.md).

## Headline

| | Count |
| --- | --- |
| Distinct archetypes found | **114** |
| **Genuinely new** against the first 102 | **114** |
| Finds that merely duplicated an existing archetype, and were dropped to a line | 42 |
| **Runs as-is** — already a phone game | 90 |
| **Adapts** — needs a build or a judgement call | 18 |
| **Live only** | 1 |
| **Drop it** | 5 |
| Keepers (as-is + adapts), numbered B01–B108 | **108** |
| Keepers needing a camera | **3** |
| Keepers needing an audio asset | 1 |
| Keepers needing a drawing canvas | 1 |

The keepers are numbered B01 to B108. The six that did not survive are described in
*Dropped, and why* without numbers, because numbering something we are not going to build
makes the inventory harder to read, which is the first sweep's own reason for keeping its
drops in a separate table.

Two numbers matter more than the headline count.

**A hundred and eight keepers, and three of them need a camera.** The first sweep's ratio
was 22 in 82. This one's is 3 in 108. That is not luck: the first sweep was reading a
television programme, where the camera is the medium, and this one is reading games built
for people who are already holding a phone and would rather not be filmed. If media cost is
what decides what ships — and the first sweep was right that it is — then this document is
the cheaper half of the library by a very wide margin.

**Forty of the hundred and eight are social**, in the first sweep's sense: the content is the
other players. The first sweep found fourteen (A09–A13, A58, A59, A76–A82) and called them
the best value in the game. There are now fifty-four. That is the finding.

## Where the material came from

What was actually read. Sources that refused automated reads are named at the point of
use, as the first sweep did about the fan wiki.

1. **An operator survey of escape room facilities** (a 2015 pre-submission academic white
   paper surveying the industry worldwide). The load-bearing source for both strands. Its
   table of puzzle types with the share of rooms using each is the only frequency-weighted
   puzzle taxonomy found anywhere, and it reframed what "common" means: the most common
   puzzle type in real escape rooms is searching for hidden objects (78%) and the second
   is **team communication** (58%), which in our terms is A66. Full numbers and the
   structure proportions are in the chaining document.
2. **A puzzle hunt solver's guide** (a community slide deck, fetched as a PDF and
   extracted locally). The source for hunt puzzle forms, hunt conventions and the
   metapuzzle rules.
3. **Two practitioner escape room idea lists**, about forty named mechanics between them.
   Rich, and mostly duplicates — see the dedupe section, which is why this document says
   so plainly.
4. **A hunt organiser's wrap-up and a hunt reviewer's unlock-design post.** Working set
   size, branching factor, emergency releases.
5. **A designer's essay series on flow mapping and bottlenecks.** The best craft writing
   in either sweep.
6. **Wikipedia on phone-party game packs, a classroom quiz platform, the daily word game
   and its publisher's games desk**, for the daily-puzzle and shared-handset mechanics,
   with real player and session figures.
7. **Wikipedia on geocaching, letterboxing, orienteering, a photo-location guessing game
   and a QR-based location game**, for place-based mechanics and verification.
8. **An essay on asynchronous social deduction, plus two hidden-role game round-ups.**
   Twenty-eight distinct social mechanics, and the only writing found anywhere on running
   a hidden-role game over days rather than minutes.
9. **Wikipedia on pub quizzes, quiz leagues and quiz bowl.** Round formats and scoring
   shapes, including the ones that stop a runaway leader.
10. **Office pool rule pages** — confidence pools, weekly pick'em, and the last-one-standing
    pool where a wrong pick knocks you out. Four scoring
    shapes, all of which fit our game better than they fit football.
11. **Two posts arguing against red herrings** and **Wikipedia on alternate reality
    games**, both covered in the chaining document.
12. **The product brief itself**, which is not an outside source and is listed here because
    the sweep should have read it earlier than it did. The AI host it specifies invalidated
    a load-bearing claim in the first draft of the chaining document and opened a family of
    six mechanics that no outside source could have supplied. The correction is recorded in
    both documents rather than quietly fixed.
13. **Two pages on digital escape rooms built for learners**, and **a medical-education
    paper on building teaching escape room puzzles** (read through a mirror after the
    primary host returned a bot check).

### What could not be read

- **The atomic puzzle taxonomy paper** (ACM, DOI 10.1145/3474696). Closed access; the
  publisher returned 403 to every route and there is no open copy. Only the abstract was
  obtained: the taxonomy is **mental, physical and emotional challenges**, derived by
  analysing 39 analog and digital escape games including VR. The atoms beneath each
  category are the part we wanted and they are behind the paywall. **This is the one real
  hole in the sweep** and it is open question 9.
- **The second source the scouting pass named** is not the study it was described as. The
  article at that identifier is a medical-education perspective piece, not an analysis of
  39 games; the "39 games" figure belongs to the paywalled paper above and the two were
  conflated. The medical piece was read anyway and earned its place for one thing — its
  three-part puzzle loop, which is the cleanest statement of a gate found anywhere — but
  it contains no taxonomy.
- **Two practitioner round-up sites** for virtual team-building returned 404 and one
  returned 403. One commercial quiz resource and one trivia blog returned 404. One hunt
  index's type pages returned 404 and the vocabulary had to be read off its category list
  instead. Several academic hosts returned browser-check interstitials.
- **The corporate team-building family is the thinnest-sourced in this document and the
  tables say so.** The encyclopedia article on team building contains no exercise
  formats at all — it is about whether team building works, and it is sceptical — and
  every practitioner list the sweep tried to open refused. Its mechanics — which end up in
  *Knowing the others* below — were assembled from a web search over pages that could not
  be opened directly, plus the phone-party and hidden-role material that could. Two of them
  are inferences from the genre rather than things a source described, and they are flagged
  `[unsourced]` in the table. One quiz shape carries the same flag. Those three are the only
  rows in this document that do, and nobody should cite it as evidence for them.
- **The first sweep's own gap is still open.** The fan wiki's long tail of one-off
  challenges was not read then and was not read now; it was out of scope for this sweep.

### A note on naming, carried over exactly

Every archetype below has a TeamIsland name. None carries the name any source gives the
same mechanic, and no source's puzzle titles, question content, clue text or solutions are
reproduced — the mechanic is described instead. That is the house rule in CLAUDE.md and it
is also the licence position. The puzzle hunt archive the scouting pass pointed at has a
data use policy that was read first, and it is explicit: **individual authors retain
copyright in the puzzles and solutions**, limited fair use covers printing them for a
non-commercial event with credit, and transformative use — the policy names data mining
for commercial purposes and assembling training material specifically — requires the
author's permission, which the organisers say they cannot grant and will not broker. So
that archive was used for one thing only: its index's *vocabulary* of puzzle categories,
which is a list of twenty-one topic labels and a keyword list, not anybody's puzzle. No
puzzle from it is described, named or reproduced anywhere in this document. A description
of how a mechanic works is nobody's property. A list of somebody's puzzle titles is their
work.

The same restraint applies to the party-game and hidden-role material, where the
temptation is strongest: those families are catalogued as mechanics, never as a list of
somebody's games.

## How the sorting was done

Same four questions, in the same order, as the first sweep's *How the sorting was done*
section. Can it be done alone? Can the app see the result? Is it safe with nobody
watching? Can anybody have a go? They are not repeated here.

Three things about applying them to this material rather than to a television programme:

- **Question three barely bites.** Safety killed eleven archetypes in the first sweep,
  because television challenges involve water, height, fire and contact. Nothing in a
  puzzle hunt is dangerous. The five drops below are all failures of question four or of
  the market, not of safety.
- **Question one bites much harder, and in a new way.** The first sweep's version of
  "can it be done alone" was about physical presence. Here it is about *simultaneity*.
  Phone party games are built for eight people in one room with a timer running, and the
  timer is the problem, not the room. Most of this family needed the same adaptation:
  replace a sixty-second round with a deadline measured in hours, and replace "everybody
  is looking at the shared screen" with "everybody gets a push notification". Where that
  adaptation works the archetype is **as-is**, because nothing needs building that the
  game does not already have. Where it does not, it is marked and said why.
- **A fourth-and-a-half question, new to this sweep: does it embarrass anybody?** Half the
  market is a workplace. A mechanic that has nineteen colleagues rank each other, or that
  surfaces a fact about somebody they did not choose to share, is not unsafe and is not
  unfair, and it is still unshippable to an office. Where this applies it is flagged in
  the row and the drops section explains the three it killed.

### Reading the tables

**Verdict** is the bucket. **Media** is `—` for nothing, `photo` for a still, `video`,
`audio` for a sound asset the pack has to ship, or `draw` for an in-app drawing canvas,
which is not a camera and is much cheaper than one. **Live** is `yes` where the mechanic
genuinely needs several players acting inside the same short window. **Auto** is whether
the app can score it with no human marker and no peer vote.

`[unsourced]` in a row means no source read described that mechanic and it is an inference
from the genre. Three rows carry it — B45, B46 and B89 — and nothing else in this document
does.

## The inventory

### Chain and structure

Shapes and rules, not challenges, in the sense of the first sweep's A99–A102. Every one of
these needs engine support and the chaining document is the argument for them. They are
first because they are what the sweep was for.

| # | Archetype | The mechanic underneath | Verdict | Media | Live | Auto |
| --- | --- | --- | --- | --- | --- | --- |
| B01 | Two Clues in Hand | Clearing a stop hands over the next two, takeable in either order, and the chain reconverges | **As-is** | — | no | yes |
| B02 | Many Paths, One Lock | Several short sequences open at once; each ends in a fragment, and the fragments together open the next stage | **As-is** | — | no | yes |
| B03 | The Meta | A final puzzle whose only inputs are the answers to the week's earlier challenges | **As-is** | — | no | yes |
| B04 | Enough to Go On | The meta becomes solvable from most of its inputs, not all of them — the convention is two thirds to four fifths | **As-is** | — | no | yes |
| B05 | Mercy Release | A locked stage opens anyway once a counter trips: time elapsed, or how many others have passed it | **As-is** | — | no | yes |
| B06 | The Pyramid | Paths feed a meta, which starts a sequence, which opens into paths again, into a meta of metas | **Adapts** | — | no | yes |
| B07 | One Leap Only | A stop contains exactly one intuitive leap; everything else is mechanical once you have it | **As-is** | — | no | yes |
| B08 | Everything Is Used | Nothing on screen is decorative. The hunt convention, and its corollary that all given information is needed | **As-is** | — | no | yes |
| B09 | You'll Know You're Right | Confirmation built into the puzzle's own shape — four blanks for a four-word answer — so the solver can tell being wrong from being broken | **As-is** | — | no | yes |
| B10 | Hints That Come to You | A stall timer pushes a nudge, then a narrowing, then the answer, without being asked | **As-is** | — | no | yes |
| B11 | Earn a Hint | Do a small side task and get a hint token for it | **As-is** | — | no | yes |
| B12 | Pick How Hard | The player declares the experience they want — help freely, hints only, or nothing and a better leaderboard — and may move down mid-run, never up | **As-is** | — | no | yes |
| B13 | Same Puzzle, Different Numbers | Everybody gets the same puzzle shape built from a different seed, so an answer cannot be shared | **Adapts** | — | no | yes |
| B14 | Spend It Later | Something is handed over before it is useful, and pays off several stops on | **As-is** | — | no | yes |
| B15 | One Skip Each | A stop can be passed once per run at the cost of its points, so the chain always terminates | **As-is** | — | no | yes |

B01 is the one to build first and the chaining document is twelve pages of argument for
it. B10 is the one that will be argued about, and *The host as game master* below is where
it ends up once you remember who is delivering the hint. B08 is free and it is the cheapest
insurance in either catalogue.

### Puzzle atoms the first sweep did not have

The first sweep's puzzle family (A17–A36) is good and these are what the escape room and
hunt literature has that it does not. The forty-one finds that merely duplicated it are in
the dedupe section, not here.

| # | Archetype | The mechanic underneath | Verdict | Media | Live | Auto |
| --- | --- | --- | --- | --- | --- | --- |
| B16 | Name Them, Then Take a Letter | Identify a set of things, sort them by something, index into each name, read off the result. The engine of most hunt puzzles | **As-is** | — | no | yes |
| B17 | What They Have in Common | A set of clues whose answers share a hidden property, and the property is what unlocks the rest | **As-is** | — | no | yes |
| B18 | Rules You Work Out | A grid logic puzzle whose rules are a variant of a standard one and are never stated | **As-is** | — | no | yes |
| B19 | Numbers Make a Picture | Row and column counts determine which cells are filled; the picture is the answer | **As-is** | — | no | yes |
| B20 | Who Did What | A constraint grid solved from statements — five people, five facts, one consistent arrangement | **As-is** | — | no | yes |
| B21 | Clues With Two Readings | A clue that means one thing as a sentence and another as an instruction | **As-is** | — | no | yes |
| B22 | Pictures That Say Words | A picture or a typographic arrangement that reads as a phrase | **As-is** | — | no | yes |
| B23 | Look It Up | Numbers index into a text the app supplies: page, line, word | **As-is** | — | no | yes |
| B24 | Line Them Up | Drag two or more layers over each other until something legible appears | **As-is** | — | no | yes |
| B25 | What Comes Next | Continue a sequence; the next terms are the code | **As-is** | — | no | yes |
| B26 | Riddle | A description that names one thing without naming it | **As-is** | — | no | yes |
| B27 | Poke the Machine | A box that takes inputs and gives outputs, and the puzzle is working out its rule | **As-is** | — | no | yes |
| B28 | Type Where You Go | A short text adventure: a few rooms, a few verbs, something hidden | **Adapts** | — | no | yes |
| B29 | Extract From Your Own Answer | Solve the puzzle, then take only the marked cells of your own solution | **As-is** | — | no | yes |
| B30 | Name That Sound | Identify a short sound, or read a rhythm as a code | **Adapts** | audio | no | yes |
| B31 | Research Is Allowed | A puzzle that assumes the solver will look things up, and says so | **As-is** | — | no | yes |
| B32 | Argue Your Case | A brief with a deliberately awkward criterion; submissions are judged on whether they meet it and the player may make the case | **Adapts** | photo | no | no |

B16 deserves a paragraph, because it is the single most reusable puzzle in this document
and the first sweep has nothing like it. Identify, sort, index, solve: give the player
twelve pictures, they work out what each one is, they sort the names by something the
puzzle implies, they take the third letter of each, and the letters spell the answer. It
generalises endlessly — the twelve things can be anything, including **the nineteen other
players** — it is pure text and images, it is automatically scored, and once the component
is built every future pack is a data file. It is the B-list's A21.

B18 and B20 are worth noting together because they are the two that get *better* with
player data. A constraint grid built from five real tribemates and five real facts is
A09's content inside A25's machinery, and it costs nothing more than the plain version.

### The daily puzzle

A family with no equivalent at all in the first sweep, and the one that answers a problem
the first sweep named but could not solve: with 43 automatically-scored archetypes,
"nobody completed it" mostly means "nobody opened the app". This family is about people
opening the app.

| # | Archetype | The mechanic underneath | Verdict | Media | Live | Auto |
| --- | --- | --- | --- | --- | --- | --- |
| B33 | One a Day, Same for Everyone | A small seeded puzzle every player gets at the same hour, playable in a few minutes, with no way to grind ahead | **As-is** | — | no | yes |
| B34 | Six Guesses, Three Colours | A fixed guess budget, and each guess returns right, close or wrong per element | **As-is** | — | no | yes |
| B35 | Group the Sixteen | A grid of items that divides into hidden groups of four, with a small budget of mistakes | **As-is** | — | no | yes |
| B36 | Spoiler-Free Brag | The result renders as a shareable grid that shows how you did without giving the answer away | **As-is** | — | no | yes |
| B37 | Keep the Streak | Consecutive days played is itself a scored asset that can be lost | **As-is** | — | no | yes |
| B38 | Yesterday's Puzzle | A player who missed a day can play it late, for reduced or no points | **As-is** | — | no | yes |
| B39 | Hard Mode | An optional constraint that makes the same puzzle harder and scores more | **As-is** | — | no | yes |
| B40 | How Did You Do Against Us | After the deadline, your result is shown against the group's distribution | **As-is** | — | no | yes |

B36 is the mechanic the whole genre turns on and it is easy to miss what it is doing. The
puzzle is solitary. The *result* is social, and it is designed to be postable without
spoiling anything. We already ship the group chat it would be posted into, which means
B33, B34 and B36 together are a daily engagement loop with no new surface: a puzzle, a
score, and a thing to say about it in the tribe chat before the deadline. The published
figures for the genre are a session of about three minutes and billions of plays a year,
which is a different kind of number from anything in the first sweep.

B34 generalises further than it looks. The guess-and-get-feedback loop does not need to be
about a word. Guess which player the host is describing; guess a number; guess a place.
Each guess narrows it. That is the same component three times.

### Knowing the others

The first sweep's clearest conclusion, and the family it found only thirteen of. Here are
thirty-nine more. None of them needs a location, none needs equipment, and exactly two
need a camera.

| # | Archetype | The mechanic underneath | Verdict | Media | Live | Auto |
| --- | --- | --- | --- | --- | --- | --- |
| B41 | Two True, One Not | Submit three statements about yourself, one false; everyone votes which | **As-is** | — | no | yes |
| B42 | Whose Fact Is This | Everyone submits one obscure true fact; the group matches facts to names | **As-is** | — | no | yes |
| B43 | Guess Who Wrote It | Everyone answers the same prompt; the group attributes the answers to authors | **As-is** | — | no | yes |
| B44 | Speak For Them | Predict how one named player answered a question, and they get to see your guess | **As-is** | — | no | yes |
| B45 | Clues About Me | Submit five clues about yourself, vague to specific; guessers score more for using fewer `[unsourced]` | **As-is** | — | no | yes |
| B46 | Rank and Agree | Rank a list; score on how close your ranking is to the group's `[unsourced]` | **As-is** | — | no | yes |
| B47 | Call the Poll | Before a poll closes, predict the percentage split; score on closeness | **As-is** | — | no | yes |
| B48 | Higher or Lower | One player's numeric guess is shown and the others call it too high or too low | **As-is** | — | no | yes |
| B49 | Bluff the Answer | Everyone writes a plausible wrong answer to an obscure question; the group then picks the true one out of the pile | **As-is** | — | no | yes |
| B50 | Draw and Guess | Draw a given phrase on the phone; others submit guesses; then everyone votes among the guesses including the real one | **Adapts** | draw | no | yes |
| B51 | Five Emojis | Describe something using a fixed handful of emoji; the group guesses what it was | **As-is** | — | no | yes |
| B52 | One Clue Each | Everybody gives a single-word clue towards a word one player cannot see | **As-is** | — | no | yes |
| B53 | Whose Desk | A still photo of a desk, a kitchen or a pair of shoes; the group picks whose it is from a list | **Adapts** | photo | no | yes |
| B54 | Everyone Ranks Everyone | The group ranks the field on a neutral, positive prompt | **Adapts** | — | no | yes |
| B55 | Relay Story | Each player adds one line to a shared story before a deadline | **As-is** | — | no | no |
| B56 | Build the List | The group crowdsources a list; you score for each unique valid entry you added | **As-is** | — | no | yes |
| B57 | The App Pairs You | The engine pairs players by questionnaire overlap or deliberate difference, and the pair gets one task | **As-is** | — | no | yes |
| B58 | Correspondence Duel | A two-player turn-based game played one move at a time over days | **As-is** | — | no | yes |
| B59 | Bingo Card | A card of likely events; mark squares as they happen, claim a line, others verify | **Adapts** | — | no | no |
| B60 | Guess the Group | Predict what the modal answer will be before anybody has answered | **As-is** | — | no | yes |
| B61 | Pass It On | A token, a clue or a job travels from player to player, each one logging it before passing it along | **As-is** | — | no | yes |

B49 is the best-value single archetype in this document and the case for it is the same
case the first sweep made for A58 and A59. Mechanically it is trivial: a question, a text
field, a pile of answers, a vote. Socially it is a lie-detector with a scoreboard, played
by twenty people who are about to vote each other out. It scores twice — for spotting the
truth and for how many people your lie fooled — so the person who is bad at trivia can win
it by being a convincing liar, which is question four answered perfectly. No media, no
equipment, no location, and it gets better every week as people learn each other's tells.

B54 is flagged **adapts** rather than as-is for one reason and it is the embarrassment
question. Ranking colleagues against each other is a popularity contest with a permanent
record, and a workplace organiser should be able to turn the whole mechanic off in one tap
— which the first sweep's hand-over note already proposes a `GameSetup` switch for. Give
every player the option to decline being in the pool.

B58 fixes something the first sweep left broken. A79, A80 and A100 are all one-on-one
games the first sweep could only place in the exile duel, because twenty people taking
asynchronous turns cannot play them. One move a day, with a deadline per move, is how
correspondence games have always worked. That turns the duel from a slot into a format
family, and it is the honest answer to A100's bracket problem.

### Hidden roles and secret agendas

The family the game is most obviously shaped for and has the least of. TeamIsland already
has private chats, a secret weekly vote, eliminations, and a mechanism that keeps
eliminated players in the game. Every one of these runs on that machinery.

| # | Archetype | The mechanic underneath | Verdict | Media | Live | Auto |
| --- | --- | --- | --- | --- | --- | --- |
| B62 | Secret Agenda | Each player holds a private objective achievable through ordinary conversation; nobody is eliminated for it | **As-is** | — | no | yes |
| B63 | The Word You Can't See | Everybody is shown a secret word except one player, who must blend in; afterwards the group votes on who was blind | **As-is** | — | no | yes |
| B64 | The Mole | One player's win condition is the group doing badly, and they score for it | **As-is** | — | no | yes |
| B65 | Propose, Approve, Deliver | A leader proposes a small team; the group votes to approve it; the chosen few privately choose to deliver or sabotage; the result is the count, not the names | **As-is** | — | no | yes |
| B66 | Claim and Challenge | Claim a power you may not hold; anyone may call it; a failed bluff costs you something real | **As-is** | — | no | yes |
| B67 | Three Sides | More than two factions, each with its own win condition, so "us and them" stops being the shape of the game | **Adapts** | — | no | yes |
| B68 | The Hidden Discard | A leader is dealt three options, discards one unseen, and the next player enacts one of the remaining two. Nobody can prove who did what | **As-is** | — | no | yes |
| B69 | Twenty Questions, One Saboteur | The group asks yes-or-no questions towards an answer while a hidden player steers them wrong; then the group names the steerer | **Adapts** | — | no | yes |
| B70 | One Accusation Each | A player may make one formal, public accusation in the whole season, and then never again | **As-is** | — | no | yes |
| B71 | Evidence, Then Trial | Accusations do not count until enough evidence has been tabled to trigger a hearing | **Adapts** | — | no | no |
| B72 | The Ghost Vote | A player whose torch is out keeps one vote for the rest of the season | **As-is** | — | no | yes |
| B73 | Sealed Identity | Players act under a per-season handle, and the mapping to real names is revealed at the end | **Adapts** | — | no | yes |
| B74 | Private Action, Public Result | A choice submitted privately before a deadline and resolved for everybody at a fixed hour | **As-is** | — | no | yes |
| B75 | What You Said in Week Two | The written record is itself a game object: an earlier vote or message can be cited as evidence later | **As-is** | — | no | yes |

B63 is the archetype to build if only one from this family ever ships. Eighteen players see
a word, one does not, everybody writes one clue about it, and then the group votes on who
was guessing. It needs a text field, a vote and a deadline — all of which exist — and it
produces an hour of argument in nineteen private chats, which is the product. It also
scales up rather than down, unlike almost everything in the hidden-role literature, which
mostly says five to ten players and warns that discussion slows above twelve.

B62 is the cheapest content in either catalogue and it is nearly free. One text field, one
private objective, one self-report. Nobody is eliminated by it and nothing has to be
adjudicated. It is the mechanic a season could run every single week without ever repeating
itself, because the objectives are written against whatever happened last week.

B75 is not a challenge and it is in the table because it is the finding from the
asynchronous-play essay that matters most. Written play changes the game: the argument that
matters is the one that stays on the record, not the one that was said fastest, and a slow
reply is itself a tell — but only to somebody who was watching, and timing does not survive
into the transcript. Our game is written play by construction. The record is already there
and we are not yet treating it as a game object.

**On player counts and going quiet.** The hidden-role literature is consistent that most of
these games want five to ten players and start to sag above twelve, which is a real warning
for a twenty-five-player season. The asynchronous essay takes the opposite view for written
play, describing a thirty-two-player game run over eleven days and arguing that more
players means more independent observations on the record. The disagreement is explained by
the medium: crowd size is a problem for live discussion and an asset for written. We are
written. And neither source has a mechanism for a player who simply stops posting — the
essay's only answer is that players commit to finishing — which is a gap we cannot borrow
our way out of, and the first sweep's hand-over note already has the right instinct for it:
aggregate on the best N rather than on everybody.

### Prediction and pools

Nothing like this in the first sweep, and it does something none of the other families do:
it gives the players who are *out* something to play.

| # | Archetype | The mechanic underneath | Verdict | Media | Live | Auto |
| --- | --- | --- | --- | --- | --- | --- |
| B76 | Call the Council | Before the vote closes, predict whose torch goes out; scored after the reveal | **As-is** | — | no | yes |
| B77 | Stake Your Confidence | Rank your predictions and score the rank you assigned to each one you got right | **As-is** | — | no | yes |
| B78 | One Pick, Spent Forever | Back one player each week, never the same one twice; when your pick goes out, you are out of the pool | **As-is** | — | no | yes |
| B79 | Wrong Picks Cost | A wrong prediction subtracts, so the most confident player is not automatically the leader | **As-is** | — | no | yes |
| B80 | Fake-Money Market | Spend play points on outcomes; the prices themselves become public information about what the group believes | **Adapts** | — | no | yes |

B78 is the find. It is the last-one-standing office pool, it is a second game running
alongside the first on
the same data, and it is perfect for us because every pick spends an asset you never get
back — the same shape as the game it rides on. It needs no new content at all: the
outcomes it predicts are the council results the game already produces. And it is the
answer to a question neither sweep has otherwise answered, which is what somebody does for
the four weeks after their torch goes out, besides Exile Island.

B80 must be fake points. Anything else is gambling, in a product sold to sporting clubs and
workplaces, and that is not a design question.

### Quiz and round shapes

Shapes to wrap around a scored challenge, in the sense of A99–A102. The first sweep has
three quiz archetypes; the quiz world has these.

| # | Archetype | The mechanic underneath | Verdict | Media | Live | Auto |
| --- | --- | --- | --- | --- | --- | --- |
| B81 | The Joker | Nominate one challenge in advance; your score on it is doubled | **As-is** | — | no | yes |
| B82 | Points for Answering Early | Clues get easier as the window runs, and answering sooner scores more | **As-is** | — | no | yes |
| B83 | The Connection | A run of answers sharing a hidden link, and you submit the link as well as the answers | **As-is** | — | no | yes |
| B84 | Name as Many as You Can | Score on how many of a known-size set you can name | **As-is** | — | no | yes |
| B85 | Negative Marking | A wrong answer costs, so whether to guess is itself a decision | **As-is** | — | no | yes |
| B86 | Lightning Minute | As many as you can inside sixty seconds, once | **As-is** | — | no | yes |
| B87 | Closest Without Going Over Breaks the Tie | A numeric estimate used to settle a drawn result | **As-is** | — | no | yes |
| B88 | It Rebounds | A question offered to one player; if they miss it, it passes to the next | **Adapts** | — | no | yes |
| B89 | Wager Your Score | Stake a declared portion of your running total on one final answer `[unsourced]` | **As-is** | — | no | yes |
| B90 | The Rollover | An unclaimed prize carries to next week and grows | **As-is** | — | no | yes |

B81 is the one to build, because it is nearly free and it changes how a whole season is
played. A player who knows a memory challenge is coming and nominates it is making a
strategic bet about their own strengths, which is exactly the kind of decision the game is
short of. It also quietly solves a problem: a player who is poor at nine formats and
excellent at one has a route to immunity.

B88 is marked **adapts** because the sequencing is genuinely awkward asynchronously — a
question that passes down a line of twenty people over three days is a bad week for the
twentieth. It is in the table because a short form of it works: offer to three players at
once, first correct answer takes it, which is A16 with a rebound.

B89 carries the `[unsourced]` flag honestly. None of the three quiz sources that could be
read described a wager round; the two commercial round-idea pages that would have returned
404. It is a shape worth having and nobody should cite this document as evidence for it.

### Place and map

The family A97 and A98 sit in, and the one where this sweep found most. The brief here is
harder than it looks: twenty people live at twenty different distances from every stop,
and the PRD's privacy section rightly forbids background tracking. Seven of these twelve
need no travel at all.

| # | Archetype | The mechanic underneath | Verdict | Media | Live | Auto |
| --- | --- | --- | --- | --- | --- | --- |
| B91 | Answer at the Marker | The gate is a question only answerable while standing there — the wording on a plaque, the number on a door | **As-is** | — | no | yes |
| B92 | Guess Where This Is | A photo, and you place a pin on a map; score by how far off you were | **As-is** | — | no | yes |
| B93 | Whose Photo Is This | One player photographs somewhere; everybody else pins it | **Adapts** | photo | no | yes |
| B94 | Hot or Cold | You submit a guessed position and are told how far off you are, never which way | **As-is** | — | no | yes |
| B95 | Score Course | A set of stops with different point values and a time limit; you choose which ones to get | **As-is** | — | no | yes |
| B96 | Your Own Start Time | Each player's window opens at an hour they pick, so the clock is personal rather than shared | **As-is** | — | no | yes |
| B97 | Prove It Without Going | A virtual stop: answer a question about a place from imagery, or submit something that stands in for being there | **As-is** | — | no | yes |
| B98 | Earn the Right | A stop that only opens once you have cleared a given number of others | **As-is** | — | no | yes |
| B99 | First to Find | A visible bonus for whoever reaches a stop first | **As-is** | — | no | yes |
| B100 | Harder and Rougher | Every stop carries two published ratings — how hard to work out, how hard to get to — and the player picks accordingly | **As-is** | — | no | yes |
| B101 | Stage Gives the Stage | Each stop's content yields what you need to find the next one, physically or by calculation | **As-is** | — | no | yes |
| B102 | Pin It Blind | A photo taken with no movement, panning or zooming allowed, which makes a hard guess out of an easy one | **As-is** | — | no | yes |

B92 is the best thing in this family and it is almost embarrassing that neither sweep found
it sooner. A photo of somewhere and a map to drop a pin on. Score by distance. **Nobody
travels anywhere.** The whole town, the whole club, the whole office becomes content, the
organiser can build a round in ten minutes from their own camera roll, and it is a location
challenge that a player with no car, a bad knee or a Tuesday night shift can win. It also
has a per-round scoring shape worth copying wholesale: five rounds, up to five thousand
points each on a distance curve, so being nearly right is worth a lot and being wrong is
worth something.

B91 is the gate the chaining document recommends and the reasoning is there. B96 and B100
together are the fairness answer the PRD needs: a personal start time means the rally is not
a race between people with different evenings, and published difficulty-and-distance
ratings mean a player chooses a route they can actually do.

B97 is geocaching's own answer to the problem we have, arrived at by a community with
twenty years of complaints from players who cannot reach the container. Virtual stops. They
are not a consolation prize; several of its cache types are nothing else.

### The host as game master

Added after the first draft, and the reason is worth recording. The chaining document
originally argued that our hardest constraint was having no game master — that 82% of
escape rooms pay a human to stop people stalling and we had nobody. That was wrong. The
product brief gives us an AI host that announces challenges, scores what it can, reads the
chats, runs tribal council and runs a full week with no human input, and the sweep simply
failed to check the brief against the literature it was reading. The correction is in
[chaining-and-structure.md](./chaining-and-structure.md); these six are the mechanics it
opens up, and they are the only family here that no outside source could have supplied,
because no outside source has an AI host.

| # | Archetype | The mechanic underneath | Verdict | Media | Live | Auto |
| --- | --- | --- | --- | --- | --- | --- |
| B103 | The Host Chases | A private, in-character nudge to a player who has not submitted, at an hour they chose at signup | **As-is** | — | no | yes |
| B104 | Sixteen of Twenty In | A running count of how many have submitted, visible to everybody, with no names attached | **As-is** | — | no | yes |
| B105 | Last Chance | A short window after the deadline where a submission still scores, at a reduced rate rather than zero | **As-is** | — | no | yes |
| B106 | The Host Reads the Room | A stall is detected from behaviour — the same clue re-opened without a submission, no chat activity — rather than from a clock | **Adapts** | — | no | yes |
| B107 | The Host Turns the Dial | Generosity is adjusted mid-challenge for a player who is visibly struggling: an earlier hint, a longer window, a softer gate | **Adapts** | — | no | yes |
| B108 | Well Done, Go to Bed | The host tells a player who thinks they are behind that they are not, with their actual standing and the time remaining | **As-is** | — | no | yes |

B106 is the one with real research behind it, and it is the one thing in this sweep where
we can beat the industry rather than catch up to it. A human game master watches a team on
video and reads two tells: the room goes quiet, and people start re-checking the same
objects over and over. Both of those are inferences from a camera. We get them as events.
Re-opening the same clue six times in ten minutes with nothing submitted *is* the
re-checking tell, exactly, and the host already reads the chats, so the silence tell is
there too. A stall timer is the crude version of this and B10 specifies it because it is
cheap. B106 is the version worth building second.

B107 is the one to be careful with, and it is worth saying why at length because it looks
free and is not. The alternate reality game literature has a well-documented move where the
people running the game adjust it mid-run in response to the players — and in every
documented case the adjustment is to make it *harder*, because the crowd outran the
designers. Nobody writes up the opposite. Quietly making a challenge easier for one player
is a different thing from a hint: it changes the competition without telling the other
nineteen, in a game where the prize is immunity from a vote. *If it ships, it has to be
visible* — the standings already distinguish unaided finishes from helped ones, and a
dialled-down stop belongs in the same column. A secret handicap is not kindness, it is a
rigged result.

B108 is the cheapest line of content in either catalogue and it is the one most likely to
be left out. Every other mechanism here pushes. A host that only ever chases is a worse
game master than no host at all, and the operator survey's description of the job is
explicit that it is as much about leaving people alone as intervening. Telling somebody at
2am that they are third of twenty with a day to go costs one templated sentence and saves a
player.

**And the limit on all six.** The brief is clear that the host does not adjudicate:
judgement calls go to the bunker, and the decisions table says plainly that it is not the
organiser and not the host, who only presents it. None of these six asks it to rule on
anything. The host runs the clock, carries the drama, and chases. It does not decide.

### Dropped, and why

Five, and not one of them for safety. That is the difference between reading a television
programme and reading a puzzle.

| Archetype | Why |
| --- | --- |
| Technical analysis puzzles — spectrograms, file metadata, steganography, writing code | Fails question four completely. A puzzle that is instant for one player in a workplace and impossible for the other nineteen is not a challenge, it is a tax with extra steps. The hunt literature is candid that these appear in hunts with large teams and long durations precisely because somebody on the team will have the skill. We cannot assume that and should not reward it. |
| Physical craft puzzles — origami, knitting, 3D models from supplied parts | Needs materials in the post. Fails the equipment test before anything else. |
| Sensory puzzles — touch, smell, taste, UV light | The operator survey finds these in 12%, 3% and 1% of rooms respectively, which is already low, and all of them need a physical object. Taste also runs straight into the first sweep's reasons for dropping A93. |
| Rank your colleagues on something unflattering | Not unsafe, not unfair and completely unshippable to half the market. The genre's own writing warns that team-building exercises aim to expose problems in how a group interacts, which is a fine aim for a facilitated workshop and a terrible one for an app with no facilitator. B54 is the version that survives and it is positive-prompt only. |
| Night actions that eliminate players | The game already eliminates somebody every week by vote. A second elimination layer competing with the council is not a challenge, it is a different game, and it would make the vote — the emotional centre of the product — one of two ways to lose. B74 keeps the private-choice mechanic and drops the body count. |

The live-only one is a group video round: several of the phone-party mechanics really do
need everybody present, and a quiz where speed of answering is the score is one of them.
It belongs with the first sweep's nine, on a live night with the organiser present.

## What duplicated the first 102

Forty-two finds matched an existing archetype closely enough that a table row would be
dishonest. Listed here as one line each, in the brief's own terms, because knowing what is
*not* new is half the value of a second sweep.

**Straight duplicates, escape room and hunt sources:** shift and symbol-substitution
ciphers and any cipher needing a lookup key → A27, A28. Counting objects in a busy scene →
A26. Weighing or ordering things by a hidden property → A24. Latin-square and
no-repeats-in-a-row grids → A25. Anagrams and letter jumbles → A18. Word searches and
letter grids → A17. Longest word from a fixed set → A20. Jigsaws, edge-matching and
assembling fragments into a picture → A22, A23. Odd-shaped pieces with no picture → A23.
Mazes, including multi-level and table-top ones → A30, A31. Spot-the-difference between two
scenes → A36. Find the one thing matching a brief in a crowded image → A35. Quiz answers
feeding a sum that is the combination → A29. Compass directions taken from a narrative →
A40, A28. Rhythm or beeps read as a code → A28. Searching somewhere cluttered and badly lit
→ A41. Items retrieved from out of reach, searching odd places → A41. Chess-like strategic
thinking → A79, A80. Hand-eye targeting puzzles → A56, A60, A61, A63. Scavenger lists → A38.
Mini-runarounds → A97. A stop built on reaching a decoded spot → A39.

**One more, from the host family:** the host offering something good to whoever gives up
first, applied to a deadline rather than to an endurance hold → A49, which the first sweep
already identified as a reusable layer rather than a challenge. It is the same layer with a
clock instead of a grip, and A49 is right that you build it once.

**The one duplicate worth more than a line:** the operator survey finds **team
communication is the second most common puzzle type in real escape rooms, at 58% of
rooms**, behind only searching for hidden objects. That is A66, One Talks One Does, which
the first sweep correctly singled out as "the one worth building properly". An independent
industry survey putting it second out of thirty-three types is about as strong a
confirmation as research gets. Build it.

**Duplicates, party and team-building sources:** caption an image and vote → A71. Everyone
answers and you score for matching the group → A10. Two players answer independently and
score only when they match → A11. Questions about facts concerning fellow players → A09.
Predicting how the group will answer → A13 (B60 is the stricter modal-answer form and B47
the numeric one; both earned rows, the plain version did not). Questions about what has
already happened this season → A12. Bidding a budget on hidden lots → A76. Guess a hidden
number → A81. A group game whose right answer depends on everybody else's pick → A82. Rapid
true-or-false where a wrong answer ends your run → A15. First correct answer only → A16.
Multiple-choice trivia for points → A14, A15. A bracket of one-on-one rounds → A100 (B58
is the fix for it, not a duplicate of it). Knockout rounds dropping the bottom player →
A99. Choosing which event you are scored on → A102 (B12 is a different thing: it chooses
the difficulty of one format, not which format). A short filmed piece to a brief → A75.
Recreating a known image → A70. Costume from what is at hand → A74.

## What needs a camera

Of the 108 keepers, **three need a photo** and none needs video. One needs an audio asset
the pack has to ship, one needs an in-app drawing canvas, and the other hundred and three
need nothing at all.

| Need | Archetypes |
| --- | --- |
| Photo (a still, taken by the player) | B32, B53, B93 |
| Video | none |
| Audio asset shipped in the pack | B30 — and the audio or music *forms* of B82 and B86, which are the same archetype with a different asset type rather than separate ones |
| In-app drawing canvas | B50 |
| Nothing at all | the other 103 |

Three things follow.

**The consent question from the first sweep gets easier, not harder.** The first sweep
found that `Player.photoConsent` may be doing two jobs — consent to be photographed, and
consent to be shown to the group and ranked by them — and that every peer-voted archetype
needs the second. Only three archetypes here need a camera at all, and only one of them
(B53, whose desk) shows a player's own photo to the group. So this sweep does not add
pressure to that decision. It does the opposite: a whole season could be filled from this
document with no media whatsoever, which makes the strict reading of a single consent flag
survivable rather than expensive.

**Audio is a new media cost that the first sweep did not price.** B30 needs a sound file
shipped in a pack, and B82 and B86 can take one. That is not a camera, a consent flag or a
moderation queue, but it is not free either: it is asset storage, playback and licensing. A
music round in a pub is covered by the venue's licence and a music round in an app is not.
Flagged as open question 6.

**A drawing canvas is a cheap substitute for a camera and should be costed as one.** B50
needs somewhere to draw with a finger. It gives us a creative, peer-voted challenge with no
photo, no consent problem and no moderation queue, which is a much better trade than it
sounds: the first sweep's creative family (A70–A75) is six archetypes and five of them need
a camera.

## What is genuinely new, in one paragraph

All 108 keepers are new as archetypes, which is why they are numbered rather than
cross-referenced. But "new" is doing two different jobs and it is worth separating them.
Sixty-seven are new *content* — mechanics the first sweep's library simply does not
contain, mostly in the social and daily families. Forty-one are new *structure*: shapes,
rules and engine behaviours that the first sweep's A99–A102 gestures at with four entries:
all of B01–B15, B81–B90 and B103–B108, plus the scheduling and gating behaviours scattered
through the daily and place families. The structural
ones are the more valuable half, and they are not a bigger library — they are what makes
the library we already have playable. B01, B10 and B15 together turn A97 and A32 from a
sentence into a feature. B13 decides whether A32 can ship at all. B81 and B12 change how a
whole season is played for almost no code. And B33 with B36 is the only thing in either
document that addresses why somebody opens the app on a day when there is no challenge.

## What this leaves open for Les

Numbered, with a recommendation against each. The first sweep's six are still open and are
not repeated; these are new.

1. **Does a second elimination layer exist?** B62–B75 are a hidden-role family, and the
   game already eliminates somebody every week by vote. The temptation is a secret role
   whose actions remove players, and that competes with the council for the emotional
   centre of the product. *Recommend not.* Keep the vote as the only way a torch goes out,
   and use the hidden-role machinery for information and advantage only: B62 secret
   agendas, B63 the blind player, B65 approve-and-deliver, B68 the hidden discard. All of
   them produce argument, none of them produces a second death.
2. **B63 or nothing.** If only one archetype from this document is built, it should be The
   Word You Can't See. *Recommend building it first*, ahead of anything in the puzzle
   families, on the first sweep's own reasoning: no media, no equipment, no location, and
   it gets better every week. It needs a text field, a vote and a deadline, every one of
   which already exists.
3. **Is a daily puzzle in scope at all?** B33–B40 are a loop that runs on the days when
   nothing else is happening, and the first sweep's sharpest observation was that "nobody
   completed it" usually means "nobody opened the app". This family is the direct answer
   and it is also scope the PRD does not currently have. *Recommend a decision, not a
   build:* if daily puzzles are out of scope, say so now, because B33 changes the shape of
   the engine's scheduler and finding that out later is expensive.
4. **Does the written record become a game object?** B75. Every message, vote and
   submission is already stored. Treating the transcript as citable evidence — searchable,
   quotable, permanent — is a product decision with a privacy dimension, since the PRD
   already commits to deleting media and chats a set time after a season ends. *Recommend
   yes within the season and no after it:* citable while the game runs, deleted with
   everything else at the end.
5. **Fake points, and nothing that looks like money.** B80 is a prediction market and B90 a
   rollover prize. Both are good mechanics and both are one careless step from gambling, in
   a product sold to sporting clubs. *Recommend play points only, no cash prize pool
   anywhere in the engine, and no mechanic whose payout is the organiser's payment.* This
   is a line, not a trade-off.
6. **Audio assets.** Three archetypes need a sound file in a pack, which is new cost the
   first sweep did not price: storage, playback and licensing, and a music round's licence
   is a real question rather than a theoretical one. *Recommend deferring the music form
   and keeping the non-music audio forms*, which are short synthesised or
   organiser-recorded sounds and raise nothing.
7. **Which gate does the rally actually use?** The chaining document's open question 4, and
   it belongs here too because it decides what an organiser has to do at setup. GPS
   proximity, a printed code, or a question only answerable on the spot. *Recommend the
   question*, with the other two as options.
8. **Does B54 exist in a workplace season?** Ranking colleagues against each other is the
   one mechanic in this document that is fine for an adult squad and wrong for an office.
   *Recommend shipping it with a per-season switch defaulted off for the Workplace and
   Corporate packs*, and a per-player decline. The first sweep's hand-over note already
   proposes the switch for peer-voted media; this is the same switch doing a second job.
9. **The paywalled taxonomy.** The one academic attempt at classifying puzzle atoms across
   analog and digital escape rooms is behind a publisher paywall that refused every route
   tried, and it is the only source whose absence actually costs this sweep something.
   *Recommend buying it* before the challenge library is declared closed. One paper, and it
   is about precisely the question these two documents have been circling.
10. **How hard does the host chase, and what happens if you don't finish?** B103–B108 are
    the host acting as a game master, and the brief wants it to: an AI host runs the show so
    no organiser is stuck refereeing. Two things need deciding together, because they are
    the same lever. *On chasing, recommend private nudges by default* — once per stop per
    day, at an hour the player picked, with only an anonymous aggregate count shown to the
    group. A public list of who has not submitted is real urgency and it is also how
    somebody gets piled on in a tribe chat the week before they are voted out, and the
    brief already asks the host to flag bullying rather than generate it. *On the
    consequence, recommend splitting the soft case from the hard one.* Today, repeated
    non-completion routes to *inactive* and then to the organiser's *evacuate*, which costs
    the Exile Island place and the jury seat — the heaviest penalty in the game attached to
    the softest failure, and it lands hardest on shift workers and whoever lives furthest
    from the stops. A setback that keeps somebody in the season, which the host can narrate
    as being sent to Exile Island, is a better consequence than one that removes them, and
    evacuation should stay what the brief says it is for: a genuine quit. **This is the most
    consequential open question in either document**, because it decides whether the stake
    that makes people finish is also the thing that pushes out the players least able to.
11. **There are now 190 keeper archetypes against an MVP target of 24 challenges.** The
    first sweep said the library is not the bottleneck and the engine is. That was true at
    82 and it is embarrassing at 190. *Recommend no third sweep.* The next useful piece of
    work on challenges is not more archetypes; it is a decision on the engine proposal and
    then eight built components — B16, B34, B49, B63, B92, B01, B10 and A66 — which between
    them cover roughly half of everything in both documents.
