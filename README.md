# Yuletide Showdown 🎄

A family Christmas quiz night in the classic answer-and-question format. The AI writes and fact-checks the questions, so even the host doesn't know the answers. No API key? Pick one of the ready-made boards instead.

The board is a pile of wrapped presents under string lights, the scores hang as gift tags on a garland, and the music is all public-domain carols (Jingle Bells, Deck the Halls, Carol of the Bells) played on synthesised celesta, music box and sleigh bells.

**Play it online:** https://yuletide-showdown.vercel.app

## Playing

1. Open **https://yuletide-showdown.vercel.app** in Chrome, Edge or Safari. Or double-click **`Yuletide Showdown.html`** to play from the file; no server or install is needed.
   - The website and the file each keep their own saved boards and games. To move a board between them, use **Back it up**, then **Saved board → Choose board file…**.
2. **Teams:** add each team. A couple is one team; a solo player is a team of one.
3. **Questions:** paste your OpenAI API key, press **Connect**, choose the options (category ideas and topics to avoid are under **More options**), then **Make a list of categories**. You only ever see category names. Edit any of them, or press the dice to roll a new one. Then press **Looks good. Write the clues**. Writing and fact-checking every clue takes a few minutes.
   - Tip: make the board the night before. It's saved in the browser, and **Back it up** saves a copy. That file contains the answers, so don't open it.
   - No key? The **Ready-made** tab has six boards written ahead of time: four for everyone (**Christmas Classics**, **Deck the Halls**, **Winter Wonderland**, **Home for the Holidays**) and two for kids around 8–12 (**Sleigh Ride**, **North Pole Express**). Each is one round with a Final and a tiebreaker, and the Golden Ornament hides somewhere new each time.
   - **Mix it up** deals a new board from all of those categories, for everyone or for kids, one round or two. Categories and Finals you haven't played come first, and boards you've played are tagged **Played**, so repeat game nights stay fresh.
   - New to hosting? Open **How to host** at the top of the setup screen for the one-minute version.
4. Connect the laptop to the TV and press **Let the games begin**. The game goes full screen by itself, hiding the browser's tabs and address bar, and the mouse pointer hides when you're not moving it.
   - If the TV shows a second desktop rather than a copy of the laptop screen, drag the browser window onto the TV first.
   - Press **F** (or the button at the top right) to go in or out of full screen. **Esc** also leaves full screen; press **F** to get back.
   - If the browser won't go full screen, use its own: **Ctrl+Cmd+F** on a Mac, **F11** on Windows.
   - Don't want it? Untick **Go full screen when the game starts** under **House rules** (click it to open).
5. Each round opens with a short intro that unveils the categories one by one. Press **Space** to step through, or **S** to skip.

### How a clue works

| Step | What happens |
|---|---|
| Pick | The team with the ★ on its tag chooses a category and value. Click that present, or the team taps it on a phone. |
| Read | Someone reads the clue aloud, then presses **Space** to open the buzzers. Or let the computer read it (the speaker button, or **R**): the buzzers open by themselves when it finishes. |
| Buzz | Players tap their phones, or slap the table and shout before the string of bulbs goes dark. For table slaps, click the team that was first, or press its number (1, 2, 3…). Each team rings its own bell. |
| Answer | The team says its answer out loud or types it on a phone. If they said it, type it in and press **Enter**. The app checks it without showing the answer (see **Judging** below); **Enter** again confirms. Right answers win the value and take control. Wrong answers lose the value, and the other teams can buzz in. |
| Reveal | The answer and a fun fact appear on the TV and every phone. Press **Space** to go back to the presents, or the team in control picks the next one on its phone. |

- **Golden Ornament** (hidden on 1 clue in round 1 and 2 in round 2): only the team that found it plays. They wager from $1 up to their score, or up to the round's top value if that's higher.
- **Values:** round 1 clues are worth $1, $5, $10, $20 and $30.
- **Round 2:** values double ($2, $10, $20, $40 and $60), and the lowest-scoring team picks first.
- **Final:** only teams above $0 play, and nobody but the host touches the laptop. Teams use their phones, or paper and pens.
  1. The category appears. Each team secretly locks in its wager (from $0 up to its score) on a phone, or writes it on paper and keeps it hidden. If a team with a phone hasn't locked in yet, the TV says so before the clue goes up.
  2. Press **Reveal the Final clue**, read it out and start the clock. Teams type their answer on a phone (it reaches the TV by itself as they type, no button needed), or write it under their wager.
  3. Teams are revealed from lowest score to highest. Rule each answer right or wrong, then enter the wager, and their score moves. Answers and wagers sent from phones are already filled in; for paper, type in what they wrote.
- **Ties:** play the tiebreaker clue, or share the win.
- **The end:** the winners get confetti, and the TV hands out awards: quickest on the buzzer, most right answers, Golden touch and bravest Final wager.

### Judging

- An answer that matches the answer card (or a listed alternate) counts at once, give or take "What is…", articles, plurals and number words.
- **With an OpenAI key connected**, anything else goes to the AI judge, on ready-made boards too. It accepts misspellings and other ways of saying it, and rejects a different word even when it's spelled almost the same ("Mitten" for "Kitten").
- **Without a key**, the answer card decides. It forgives harmless slips (a missing or swapped vowel, doubled letters, two letters the wrong way round) but not a different first letter, a different number, or (in shorter answers) one consonant swapped for another. Anything else shows **That's not on the answer card**.
- Either way the host has the last word: **Correct** and **Wrong** always work, and ⌘Z / Ctrl+Z undoes a ruling.

### Phones as buzzers

Players can buzz in from their own phones. There's no app to install.

- Players can join while you're still on the setup screen: the **Who's playing?** card shows a QR code and a four-letter room code, and the teams appear on the phones as you type them. Each player scans the code (or goes to **yuletide-showdown.vercel.app** and types the code) and taps their team. The TV plays a sleigh bell for each new phone, and a little phone appears by the team's name. To switch teams, tap **Pick a different team** while waiting, or the team's name at the top of the phone at any time. A phone remembers its team for 3 hours, so a reload mid-game drops it straight back in; after that it asks again.
- Before Round One the TV shows the code again, big, with a one-line how-to. When every team has a phone, the button says **Everyone's in**.
- When the buzzers open, the ornament on every phone lights up. Each phone measures how quickly its player tapped, and the TV waits a quarter of a second after the first buzz so a slower connection doesn't cost anyone: the quickest reaction wins. The TV and phones show the time, e.g. "0.42 s · 0.09 s ahead of Team Jingle". Tapping before the lights come on freezes that phone for a quarter of a second.
- The team in control picks the next present on its phone. The team that buzzed in can type its answer there; the TV fills it in and checks it, and the host just confirms.
- Phones show the answer and fun fact after each clue, and pop up "+$10" when the team's score changes.
- The team that finds a **Golden Ornament** locks in its wager on a phone, with one-tap amounts (the minimum, half, or all in).
- In the **Final**, teams lock in a secret wager and type their answer on a phone (see above). The TV checks each phone answer as it's revealed.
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
- `src/judge/match.ts` is the offline answer matcher: exact answers plus only the spelling slips that can't make a different word.
- `src/boards/` holds the ready-made boards (`family.ts`, `kids.ts`; the original practice board is in `src/practiceBoard.ts`) and `pool.ts`, which builds them and deals **Mix it up** boards. `boards.test.ts` checks every clue: five per category plus a spare, no clue that contains its own answer, and no answer repeated within the family or kids collection. Spoilers, obviously.
- `src/ui/` contains the React screens.
- `src/phones/` holds phone play: `protocol.ts` decides what phones see (never an answer before the TV reveals it) and checks everything they send; `link.ts` is the Supabase Realtime channel; `PhoneApp.tsx` is the phone's screen (any URL with `?join=CODE`).

Phone play needs a Supabase project. Only its address and public (publishable) key go into the page, at build time:

```bash
# .env.local (git ignores it)
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

On Vercel these come from the Supabase integration. Without them, the build still works and phone play is hidden. It uses Realtime Broadcast and Presence only, with no tables. A free Supabase project pauses after a long quiet spell; if phones can't connect, restore it from the Supabase dashboard.
