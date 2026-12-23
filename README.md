# Yuletide Showdown 🎄

A family Christmas quiz night in the classic answer-and-question format. The AI writes and fact-checks the questions, so even the host doesn't know the answers.

The board is a pile of wrapped presents under string lights, the scores hang as gift tags on a garland, and the music is all public-domain carols (Jingle Bells, Deck the Halls, Carol of the Bells) played on synthesised celesta, music box and sleigh bells.

**Play it online:** https://yuletide-showdown.vercel.app

## Playing

1. Open **https://yuletide-showdown.vercel.app** in Chrome, Edge or Safari. Or double-click **`Yuletide Showdown.html`** to play from the file; no server or install is needed.
   - The website and the file each keep their own saved boards and games. To move a board between them, use **Back it up**, then **Saved board → Choose board file…**.
2. **Teams:** add each team. A couple is one team; a solo player is a team of one.
3. **Questions:** paste your OpenAI API key, press **Connect**, choose the options (category ideas and topics to avoid are under **More options**), then **Make a list of categories**. You only ever see category names. Edit any of them, or press the dice to roll a new one. Then press **Looks good. Write the clues**. Writing and fact-checking every clue takes a few minutes.
   - Tip: make the board the night before. It's saved in the browser, and **Back it up** saves a copy. That file contains the answers, so don't open it.
   - No key handy? The **Practice** tab has a built-in board for a rehearsal.
4. Connect the laptop to the TV and press **Let the games begin**. The game goes full screen by itself, hiding the browser's tabs and address bar, and the mouse pointer hides when you're not moving it.
   - If the TV shows a second desktop rather than a copy of the laptop screen, drag the browser window onto the TV first.
   - Press **F** (or the button at the top right) to go in or out of full screen. **Esc** also leaves full screen; press **F** to get back.
   - If the browser won't go full screen, use its own: **Ctrl+Cmd+F** on a Mac, **F11** on Windows.
   - Don't want it? Untick **Go full screen when the game starts** under **House rules** (click it to open).
5. Each round opens with a short intro that unveils the categories one by one. Press **Space** to step through, or **S** to skip.

### How a clue works

| Step | What happens |
|---|---|
| Pick | The team with the ★ on its tag chooses a category and value. Click that present. |
| Read | Someone reads the clue aloud (or press the speaker button, or **R**). Then press **Space** to open the buzzers. |
| Buzz | Players slap the table or shout before the string of bulbs goes dark. Click the team that was first, or press its number (1, 2, 3…). Each team rings its own bell. |
| Answer | Type what they said and press **Enter**. The app checks it without showing the answer, then **Enter** again confirms. Right answers win the value and take control. Wrong answers lose the value, and the other teams can buzz in. |
| Reveal | The answer and a fun fact appear. Press **Space** to go back to the presents. |

- **Golden Ornament** (hidden on 1 clue in round 1 and 2 in round 2): only the team that found it plays. They wager from $5 up to their score, or up to the round's top value if that's higher.
- **Round 2:** values double, and the lowest-scoring team picks first.
- **Final:** only teams above $0 play, and nobody but the host touches the laptop. Teams use their phones, or paper and pens.
  1. The category appears. Each team secretly locks in its wager (from $0 up to its score) on a phone, or writes it on paper and keeps it hidden.
  2. Press **Reveal the Final clue**, read it out and start the clock. Teams type their answer on a phone, or write it under their wager.
  3. Teams are revealed from lowest score to highest. Rule each answer right or wrong, then enter the wager, and their score moves. Answers and wagers sent from phones are already filled in; for paper, type in what they wrote.
- **Ties:** play the tiebreaker clue, or share the win.

### Phones as buzzers

Players can buzz in from their own phones. There's no app to install.

- Before Round One the TV shows a QR code and a four-letter room code. Each player scans it (or goes to **yuletide-showdown.vercel.app** and types the code) and taps their team. A little phone appears on each team's tag once someone has joined.
- When you press **Space** to open the buzzers, the ornament on every phone lights up, and the first tap to reach the TV wins. Tapping before the lights come on locks that phone out for a moment.
- The team that finds a **Golden Ornament** types its wager on a phone.
- In the **Final**, teams lock in a secret wager and type their answer on a phone (see above).
- Number keys and clicking a tag still work at the same time, so a player without a phone can still slap the table.
- Latecomers: the phone button at the top of the TV shows the code again. Its dot is green when the phones are connected.
- To play without phones, untick **Players can buzz in from their phones** under **House rules** (or in **Menu**).

Phones and the TV both need the internet for this. Buzzes, wagers and answers travel through Supabase Realtime and nothing is stored there.

### When something goes wrong

- **Mis-click:** use the undo button (or ⌘Z / Ctrl+Z). Undo works on everything, including scores.
- **Bad or disputed clue:** click the little flag in the corner (**Problem with this clue?**) to swap in a spare, write a new one with AI, or throw it out. Any points from it are reversed.
- **Family ruling:** **Menu → Fix a score, or change who picks next**.
- **Too loud?** The bell button mutes everything; **Menu** has a volume slider.
- **Browser closed or refreshed:** just reopen the file. The game resumes where you left off.
- **No internet mid-game:** the game keeps working, but phones can't buzz in: use the number keys instead. Exact and near-exact answers are still recognised; for anything else, use **Show the answer** and decide together.
- **A phone shows "Reconnecting…":** it usually fixes itself within a few seconds. If not, refresh the page on that phone; it remembers its team.

Your API key, boards and game are stored only in this browser, for this file. Keep the HTML file in one place: some browsers treat a moved file as a new site.

## For developers

Needs Node.js 20+.

```bash
npm install
npm test          # game-rule, answer-matching and AI-wrapper tests
npm run dev       # live-reloading dev server
npm run build     # builds dist/index.html (single self-contained file)
```

Every push to `main` deploys to https://yuletide-showdown.vercel.app automatically (Vercel runs `npm run build` and serves `dist`). To refresh the offline copy too, copy `dist/index.html` over `Yuletide Showdown.html` after building.

- `src/engine/` holds the game rules as a pure, tested state machine. Every action is an event; the state is rebuilt by replaying events, which gives undo and refresh-safety.
- `src/ai/` contains the OpenAI calls (Structured Outputs), prompts, and the generate → fact-check → fix pipeline.
- `src/judge/match.ts` is the offline answer matcher.
- `src/ui/` contains the React screens.
- `src/phones/` holds phone play: `protocol.ts` decides what phones see (never an answer) and checks everything they send; `link.ts` is the Supabase Realtime channel; `PhoneApp.tsx` is the phone's screen (any URL with `?join=CODE`).

Phone play needs a Supabase project. Only its address and public (publishable) key go into the page, at build time:

```bash
# .env.local (git ignores it)
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

On Vercel these come from the Supabase integration. Without them, the build still works and phone play is hidden. It uses Realtime Broadcast and Presence only, with no tables. A free Supabase project pauses after a long quiet spell; if phones can't connect, restore it from the Supabase dashboard.
