1. Sign-in / make an account: eye symbol on the password box to show what was typed.
2. Welcome guide (8 screens): the 'In short' pill at the bottom wraps onto two lines on a phone; keep it on one line. (The 'Hear Finn' button wraps too, seen in the phone-size check.)
3. Links opened inside Messenger, WhatsApp etc: get people out into their real browser (detect the in-app browser; open the real one where the phone allows, otherwise a clear 'open in your browser' screen). Google sign-in is also often refused inside those apps, so this matters for joining, not just looks.
4. Shell Dig (dig for your bandana) opens a season now, test seasons included. Built 26 December 2026.
5. Chats list: nobody can tell the 'Tide' row IS the whole-tribe chat. Rename it (e.g. 'Everyone in Tide'), make it obvious, and make the pick-people part clearly for private chats. 6. To decide: private chats across tribes before the merge. Allowed now (PRD: any two players still in). Keep, or tribe-only until the merge? Good one for Billy.
7. Chat room: the typing box is off the bottom of the page, had to scroll to find it. Pin it in view. Check whether the test-season bar (fixed, plus its spacer) is what covers it, or whether real seasons have it too.
8. Tribes screen ('You're in Ember'): the tiny 'Meet Ember in your tribe chat' link should be a big button at the bottom, 'Meet your tribe' / 'Chat with your tribe'. The screen leaves people unsure where to go next.
9. BIG ONE. There is no season home screen (no /season/[id] page). Build 'Camp': where players land and come back to. What's on now, what's next and when (countdown), their tribe, unread chats, who is still in, latest news. 10. Footer bar in every season: tell players where the game is up to and what happens next, not 'nothing to do right now'.
11. A new challenge should announce itself in Camp as a proper message/banner, not only as the host's line in a chat. 12. A symbol for each kind of challenge: tribe v tribe = the two tribe colours with a V between, like a football match-up. Needs a second symbol for playing against people inside your own tribe (idea: one tribe colour with a single torch or necklace, one person standing out from the group), and one for everybody for themselves after the merge. (Seen on The Long Word, week 1.)
13. The Long Word: screen doesn't explain how it works as a tribe (each plays alone, tribe scores averaged). Every tribe challenge should say 'your score counts towards your tribe' and how. Consider making this one more of a team effort.
14. The Long Word: after a word is accepted it looks finished; the only bright button is 'Send in TEMP'. You can already keep tapping letters, but nothing says so. Add a clear 'Try another word' button, and make sending in the quieter, second choice (it is final).
15. After sending an entry there is no leaderboard until the challenge closes, and the screen should say so. To decide: show who is in / how many are still to go / the live tribe score while it is open, versus keeping scores secret until close (seeing the score to beat helps whoever goes last). Suggestion: show who has played, not their scores, then a proper results reveal at close.
16. When a challenge closes, every phone still on it should move to the results by itself (challenge screens load once and never refresh). Same for other stage changes; don't yank someone out mid-go. 17. The Long Word results: show each player's WORD next to the letter count. Today only the length is sent and saved, not the word, so the entry must carry it, and the computer players need real words from the grid. 18. Bunker reasons must fit the challenge. The list (stamp wrong, outside the window, wrong place, twist not in, not what the brief asks) is written for photo challenges and shows on all of them. For The Long Word: 'Do you dispute this word? Send it to the bunker.' For games the app scores itself, consider no bunker button at all.
19. Photo challenges (seen on Ten Minutes, One Colour): 'Test your camera' button beside Hint, before the clock starts. Gets the camera (and location, where a challenge needs it) permission, shows a live picture, says 'you're ready', and gives plain help if it is blocked. Also offer the same check in the departure lounge so it is sorted before the season starts. (Adds to 12: quick-fire also needs its 'inside your tribe' symbol.)
20. Player selfie: never built. PRD has avatars with the tribe bandana, but players show as an initial in a circle for now. Take a selfie when joining (doubles as the camera check, see 19), then show it with the tribe bandana colour on council, tribes, chats and leaderboards. Needs a fallback for people who don't agree to photos (initial), and stand-in faces for the computer players.
21. (updates 19) A camera practice ALREADY exists in Ten Minutes, One Colour (CameraPractice.tsx, first thing after Start). Les thought it was the real game. Move it out of the Start path: a separate 'Test your camera' button beside Hint, clearly labelled PRACTICE and looking different from the game, ending back on the opening screen. Start then goes straight to the real thing.
22. 'Your entry is in' screen (photo challenge): fill the blank space with the player's own photo and 'Waiting for everybody else'. Pairs with 15: show who has played and who is still to go, on every challenge.
16 again (raised twice, HIGH): every screen moves to the leaderboard when a challenge finishes, for every challenge.
23. (HIGH) Photo challenge results show no photos, so nobody can judge whether to dispute. Show every photo on the leaderboard beside the name, with the bunker button under it. A photo that was the wrong colour still counted, because nothing checks it. Computer players need stand-in photos (some deliberately wrong) so this can be tested. 24. Quick-fire result: tablet (Tide, losing tribe) told it's safe as best in its tribe; phone (Ember) told 'You won!' as best overall. Rule is as designed (best in losing tribe is safe; best in winning tribe gets an idol clue) but reads as two winners. Reword: per-tribe results, no overall 'You won', say what each one won. Les stopped the first test season here, week 1 quick-fire, 23 Dec 2026.
25. (HIGH, updates 24) Fence: a quick-fire before the merge is inside your own tribe. Leaderboard, winner, news and host message show only your own tribe. Nothing about the other tribe.
26. (HIGH, to confirm) Les: only the tribe that LOST the big challenge should play the quick-fire. The PRD Decisions table and the code have both tribes playing it, the winners for an idol clue that is not built. Needs the PRD row, the opening rule, the week's result, the guide's words and the host's lines changed together.
26 settled by Les, 23 Dec 2026: BOTH tribes play the quick-fire, for different prizes, and it must be very clear which. Losing tribe: immunity at council. Winning tribe: its winner gets a secret puzzle; solve it and they get a hidden immunity idol, fail and they do not. Nobody else in the tribe is told either way.

## Second test season, 23 December 2026

27. The camera has no way to swap between front and back, so nobody can take a selfie with it. Wants a swap button in the camera test and in the photo challenges.
28. Tribes screen: on the iPad the two tribes sit side by side and it is confusing. Put your own tribe first, then a clear break and a heading such as "The other tribe" above the other one.
29. Tribes screen: beside your own tribe, a chat symbol with words like "Chat to your tribe before the first challenge drops".
30. Chat list: the tribe's row should read "Everyone in your tribe (Tide)", not "Everyone in Tide".
31. Start a chat: the list of people is the whole game, all 14, not just your tribe. It should be your own tribe. (Goes with item 6, chatting across tribes before the merge, which is a question for Billy.)
32. Chats: two ways to start one. "Start a chat" lists your own tribe (item 31). A second choice at the bottom, "Chat with anybody in the game", lists everybody. So Les wants chatting across tribes kept, which answers item 6.

### Chat screen, started again (replaces 5, 29, 30, 31 and 32 where they differ)

33. When the players are split into their tribes, an image that says "Chat to your tribe". (Les has more to come.)
34. Les's chat screen, five choices in this order:
    1. Open the chat to everybody in your tribe
    2. Select people from your tribe to make a group
    3. Select people from both tribes to make a group
    4. See what the host has to say
    5. Send a message to the game organiser
    Added by Claude, agreed by Les 23 Dec 2026: a "Your chats" list for groups already made; picking one person makes a private chat; bandana colours beside names in choice 3; both host chats behind choice 4; choices 2 and 3 become one after the merge.

35. A Camp button at the top of every season screen, always there, like a home button. Camp is where you go back to and hang out with your tribe between things. (Passed to the Camp session, goes with items 9 and 11.)

36. (HIGH) Big challenge and small challenge are two different things. Small games are played inside one tribe, for immunity or the puzzle. The weekly big challenge before the merge must be a real team game, tribe against tribe. Today the season deals small solo games (Best Caption and others) into the big slot, because they are marked as fit for both.
    Settled by Les, 23 Dec 2026: the three big challenges before the merge are Faraway Friends, Buried Treasure and Letter Hunt. Small games stay out of that spot.
    What was found:
    - Eight small games can ONLY be dealt into the big slot today: Chase the Crab, Odd One Out, Break the Code, The Long Word, Steady Hands, Read the Room, Carry the Fire, Untangle the Ropes. They need to be allowed as small ones. Odd One Out and The Long Word also sit just over the ten-minute limit for a small one.
    - Four can be dealt as either: Who Said What, Lights in Order, Best Caption, Am I Unique. They come out of the big slot before the merge.
    - After the merge the big slot is everybody for themselves, so all of them can still be used there.
    - Don't switch the rule on until all three big ones work, or the big slot has only Faraway Friends to draw from.
    - Faraway Friends and Letter Hunt both use photos, so a season where somebody says no to photos has only Buried Treasure.
    Buried Treasure works in a season now (23 Dec 2026). Letter Hunt is next, then the small games move.
    In a real season of 14, week 1's big challenge runs 11 hours, so none of the three day-long games fits it. Les to decide.
37. "Message the game organiser" reaches nobody when the organiser is also a player, as in the test season.
38. Results tell the other tribe who is safe. Once a week's quick-fire closes, the big challenge's results
    screen shows it to both tribes. Found by the Camp session, 23 Dec 2026, not started. Look at `newsFor` and
    `tribeNews` in `src/lib/firebase/week-server.ts` and `challengeNews` in `src/modules/host/news.ts`. Done =
    only the safe player's own tribe is told, tested from both sides.
39. Selfies still to go on the private chat rows and in the list you pick people from, and a "Take your selfie"
    link on the tribes screen. Not tried yet: a real phone camera.
40. Pages sat on "One moment" for 10 seconds or more on a first load on this computer. Looked into 26 Dec 2026: mostly the hidden test window not drawing. A real cause on phones, waiting for the Google sign-in helper, is fixed for anybody already signed in.
41. Camp not looked at yet for Exile Island, the jury and the finale. Its "Coming up" leaves out digs landing.

## Billy's feedback on the 21 small challenges, 26 December 2026

Billy played all 21 on the challenges page and enjoyed them all.

42. Favourites: Lights in Order (1), Ten Minutes, One Colour (3), Break the Code (9), Carry the Fire (10), Odd One
    Out (14), The Long Word (15), Pairs in the Sand (17), Beat the Light (20).
43. True or Not (18) and Watch and Answer (19) are too similar. Les to decide which one stays.
44. Untangle the Ropes (11) was a bit too hard, "but maybe that's just me".
45. Read the Room (16) and Who's the Target (7) are hard to do without knowing the people you play with. The page
    uses pretend players, so try them again in a season with people who know each other before changing them.

## Difficulty levels, 26 December 2026

46. Les's idea, from Billy's note on the ropes: a challenge has a difficulty that can be changed without rewriting it,
    from feedback or for an under 16s season. Easy, medium and hard to start with, and more later if three isn't enough.

## Letter Hunt, being settled with Les, 26 December 2026

- Nobody is told which letter to find. The tribe works out between them who goes after which letter, in the chat or
  however they like. Les wants it a bit harder that way.
- Two steps. Step one: the tribe sees blanks and a clue and guesses the phrase. Told when it's right, and nobody
  photographs anything until then. Step two: each player finds one letter of it.
- The letter photos go side by side to spell out the phrase. (The box each player draws can be the crop.)
- Claude's phrase ideas, one letter a player: LOW TIDE, HOT SAND (7), PALM TREE, COLD FEET (8), LOST AT SEA,
  SHARK BAIT (9), SINK OR SWIM, TELL NO LIES, BURIED GOLD (10). No J, Q, X or Z. The clue can set the difficulty.
- Anybody in the tribe can guess the phrase. A wrong guess locks the whole tribe out for five minutes.
- One photo each, of the whole sign, with the app's camera. The player then zooms in and puts a square round their
  letter. The square is cropped for the word, and the full photo is kept for the other tribe to check. (Les's version,
  instead of Claude's two shots. The camera needs to ask for a sharper picture, so a zoomed-in letter isn't a blur.)
- No hidden watermark: it can show a photo came from our camera, but not that it isn't a photo of a screen.
- The host decides a challenged photo, and only looks when there is one. Proposed to Les, not settled: the host (AI)
  looks at the full photo plus about two seconds of camera movement saved with it, checks for the right letter, a
  real sign and signs of a screen or printout, and gives the player the benefit of the doubt when it can't tell.
  Test it on real signs and on photos of screens before trusting it.
- Les's idea for checking: save the phone's location with the photo, and check it is within about 50 metres of the
  street on the sign. Works well for street signs, patchy for shop signs. Asked Les: street signs only? The
  location is for the check alone: never shown to players, and deleted when the challenge is over.
- Settled: street signs only, checked against the street with the 50 metre zone. Players are told clearly, before they
  go out and again on the camera, that the camera notes how close they are to the street. Location has to be on to take
  a letter photo (Claude's addition, told to Les), or turning it off would be the way to cheat. The map lookup happens
  only when a photo is challenged. The two seconds of movement is dropped.
- Les: handing your letter to somebody else costs the tribe, and a tribe can hand in the phrase with letters missing,
  for a bigger cost, and still score. Proposed points, waiting on Les: 10 for a letter found by its own player, 5 if
  somebody else had to find it, 5 off for each one missing, 5 extra for handing in first. Level scores go to whoever
  handed in first. No cost for the spare letter in a smaller tribe. At 24 hours it is handed in as it stands.
- Tribe sizes, worked out from the planner, six weeks: 14 players go 7 v 7, 7 v 5, then 5 v 5 or 7 v 3. 20 players go
  10 v 10, 10 v 7, then 7 v 7 or 10 v 4. Proposed, waiting on Les: each tribe gets its own phrase, a letter a player
  (never fewer than five), and the points become a mark out of 100 so sizes don't matter. Different phrases also stop leaks.
- Settled by Les: own phrase for each tribe, one letter a player, marks out of 100, pairs matched for difficulty.
- Claude's defaults, told to Les: if a tribe is stuck, a letter of the phrase shows after two hours and another every
  hour. Somebody who said no to photos or location helps with the phrase, and their letter goes to somebody else at full points.
- Built for the Try it page, 26 December 2026. Being first is worth 3 marks out of 100, not the 5 points first
  suggested: at 5, a tribe that needed help could still beat one that found every letter themselves.
- Open: a wrong challenge costs nothing yet, so a tribe could challenge everything.
- Les: the hint is only about taking the photo. Challenging a photo is explained on the photo you're checking.

## Free the Eels and Hidden Crabs, 26 December 2026

Les saw both ideas in ads and asked for our own versions, for Les and Billy to try online.

- Free the Eels (A112): tap an eel and it swims out if nothing is in front of it. A wrong tap adds 10 seconds, a hint 20.
- Hidden Crabs (A113): one crab in every patch, row and column, and none touching. A wrong dig adds 20 seconds, a hint 45.
- Both have easy, medium and hard. Both are on trial, so no season deals them until Les says so.
- The times are guesses until Les and Billy have played.

## Comments straight on a challenge, 26 December 2026

- Les: somebody trying a challenge should be able to comment on it there and then. The box is open at the foot of each one, and nobody has to sign in. A first name if they like.
- Anybody who has been in a test season can read what was said about a challenge. That covers Les and Billy.
- All the challenges are linked from the challenge packs in setup.
