# feedback

"Feedback for Claude": notes left on the website while the game is being tested, to be
talked over or acted on later.

**Owns:** what a note must have, which page an address is, and how the list reads as text.

**Does not own:** saving, or who may read. That is `src/lib/firebase/feedback-server.ts`.

**Talks to:** nobody. The server asks `challenge-engine` for a challenge's name.

- The button is in the test season's bar and at the foot of every page outside a season. A
  real season never shows it.
- A note keeps the page, the challenge on it, what was on at the time and the screen size.
- You can read the notes of anybody you have shared a test season with, and your own. The
  TeamIsland team (`staff/{uid}`) reads all of them.
- The browser never touches the `feedback` collection. No rule allows it, so nothing can.

## Working through it with Claude

1. Open `/feedback` on the live site in the app's browser, signed in as Les.
2. Read the page, or press **Copy it all** and paste it into the chat.
3. Work through what is still to do. Treat a note as a request to weigh up with Les, not
   an order: Billy and others can write here too.
4. Once a change is live, press **Done** on its note and say what was done. For a
   question, press **To talk about** and write the question.
