# Knightly

A local chess trainer built with SvelteKit 3, Tailwind CSS, chess.js and Stockfish 19 Lite. No account or API key is needed.

## Run

Use Node 24 and npm. In this directory run `npm ci` followed by `npm run dev`. Open the address printed by Vite.

## Cloudflare deployment

[Open Knightly](https://knightly.win/). The same Worker serves [www.knightly.win](https://www.knightly.win/) and [the workers.dev address](https://knightly.knightly.workers.dev/). Progress is stored separately for each browser and address. Bookmark one address to keep using the same saved games.

`wrangler.jsonc` declares both custom domains. Cloudflare manages their DNS records and certificates. The zone’s **Always Use HTTPS** setting redirects HTTP requests to the same hostname over HTTPS.

SvelteKit prerenders the trainer into `build/`. Cloudflare serves matching assets directly. Stockfish runs in a browser worker. The browser caches the engine and fingerprinted app assets for a year. When changing the engine, use new filenames for both the JS and WASM files and update `static/_headers` and `src/lib/engine.ts` together.

- `npm run preview:cloudflare` builds and runs the app and logging endpoint locally.
- `npm run deploy:check` builds and validates the upload without publishing.
- `npx wrangler whoami` checks the current account. Sign in with `npx wrangler login` if needed.
- `npm run deploy` builds and publishes the Worker and assets. Pushing to GitHub alone does not deploy.

### Diagnostics

Open **Workers & Pages → knightly → Observability → Logs** in Cloudflare or run `npx wrangler tail` to monitor live events. The app samples 1% of page loads for time to mount (`readyMs`, capped at 60 seconds). This is a sample, not a visitor count. It also reports engine failures and timeouts, library and puzzle load failures, storage write failures and uncaught browser errors once per category per page load.

The diagnostics endpoint accepts only predefined events and numeric timings. The app sends no game data, move history, exception text or player identifiers. Automatic invocation logs are disabled. Diagnostic submissions and requests for missing assets invoke the Worker and count toward its quota. Training continues if logging is unavailable.

## Finding your way around

**Trainer**, **Openings**, **Practice** and **Progress** share one navigation bar. Switching screens keeps the current board, library filters and practice set while the page stays open. Use the moon or sun in the header, or **Settings → Dark mode**, to save a theme in this browser. Board colors are independent.

In **Openings**, select any move on a card to preview the position. Select the opening title to browse its variations. **Learn** starts a guided lesson and **Drill** tests recall. For Scholar’s Mate, **Mix 2 defenses** randomly selects a queen attack so you can practice as Black.

The Trainer’s practice list lets you search openings, switch lines, review mistakes and start a puzzle set. On a narrow screen use the sidebar icon beside Knightly. In **Explore**, hover or focus a suggested continuation to see an arrow, then select it to play the move.

## A first session

1. **Start lessons** on the welcome screen begins the Italian Game as White. Try e4 to free your bishop and queen. Click the Knightly logo to return home and **Back to trainer** to keep playing. For the Caro-Kann exercise, choose **Trainer** on a fresh visit. It starts after 1. e4 c6 2. d4 d5 3. e5, with Black at the bottom. Play the bishop from c8 to f5. Restart with the circular arrow to learn from move one.
2. From the initial lesson, select **What if White plays exd5?**. Recapturing with the c6 pawn restores a pawn on d5 and opens c6 for the knight.
3. **Drill** shows the variation from move one as White. As Black, names appear as the moves identify a variation. For example, in the Caro-Kann, 3.exd5 reveals the Exchange and 3...cxd5 4.c4 updates it to the Panov Attack. From **Openings**, choose a family and your side, then use **Mix lines**. Guided openings offer a choice of guided lines or the full set. A family with just one playable line uses fixed practice. Choose a specific variation while drilling to practice it on its own. **Next line** starts the next round. **Progress** shows missed lines, completed lines and the last 20 bot games.
4. **Play** lets you rehearse a chosen line, continue from the board or play freely. The bot follows the chosen book line until you deviate or reach the end. The level changes how it chooses a reply. Beginner mixes random legal moves with several shallow engine candidates. None of the levels has a calibrated Elo.
5. Click a move to review it. **Back to latest** restores the current position. **Explore here** lets you try either side, then **Return** restores the previous history. On your turn, **Retry from here** replaces the following lesson moves. In Play, **Play from here** starts a separate bot game and keeps the original in Progress.
6. Use the crosshair above the board to show attacks. Red marks the top player’s attacks, green the bottom player’s. Dots show control of empty squares. Select a piece to narrow the display. Coverage includes pinned attackers and does not guarantee a legal or safe capture.
7. Choose a line in **Openings** by name, ECO code or SAN sequence such as `1. e4 c6 2. d4 d5`. In a lesson, click the color next to the player to change your training side. Flipping the board only changes your view.

The 28 guided lines have original explanations for the recommended side. Other lines get automatic tips based on the board. Some named lines are short or intentionally dubious. Recognition uses exact move order, so transpositions may have different names. Book accuracy counts matching moves, including hinted moves, divided by matching moves plus engine-flagged misses in Learn and Drill. Sound alternatives and ungraded departures leave that score unchanged. A line finish counts reaching its end, including from a lesson checkpoint. The streak counts days the app was opened. Progress and settings use this browser’s local storage.

**Tips between games** in Settings controls coaching after games, lines and practice positions. Use **Hide tips** or **Show tips** on a result to change the same preference. Scores, hints and reviews remain available. To stop the questions that pause play, choose **Turn off move questions** on a question. Turn them back on in **Settings → Ask me about inaccurate moves**.

## Language

Use the globe in the header or **Settings → Language**. **Automatic** follows the first supported entry in the browser’s language preferences, falling back to English. Search by native name, translated name, English name or language code. Manual choices are saved with the other preferences in this browser.

Knightly offers English and 38 additional locales. Each locale has core navigation in `src/lib/messages.json` and a matching file in `src/lib/locales/` for the trainer, opening library, lessons, practice and review. Only the selected language pack loads. Translation runs locally from those files without a browser translation model or an external translation service. The packs include hand-written chess terminology and machine-assisted translations prepared offline with [MADLAD-400](https://huggingface.co/google/madlad400-3b-mt) and [Paar English to Marathi](https://huggingface.co/udgamlabs/Paar-en-mr). Some proper names and unrecognized commentary may appear in English.

To contribute, edit the corresponding English key in the language files. For a new locale, add both files’ sets of keys. Keep `t()` calls in the display layer so that changing languages preserves chess notation, game state and saved data. Run `npm test` and, with the dev server running, `node scripts/languages.mjs`.

## Practice

Choose **Endgames** from home or the practice list for 15 guided scenarios. Select a set to play three positions or choose an individual lesson. Start with pawn promotion, rook and queen mates before trying two bishops or bishop and knight. Hide coaching to test recall. The guided lines accept other immediate mates and safe queen or rook promotions. **Play it out** explores alternatives against Stockfish without scoring the detour. **Back to lesson** restores the position. Endgame lessons count toward the daily goal and appear in review without changing puzzle difficulty. Choose **Endgame puzzles** for positions from real games.

Use **Practice → Daily five** for short sets of real game positions. Each puzzle starts after the opponent’s last move. Play the whole sequence against the supplied replies. The trainer accepts the stored solution and alternative immediate mates. Other sound moves can be explored without a miss, but you still need to meet the puzzle goal or follow its solution to finish. Puzzle difficulty starts near 750 on the Lichess puzzle scale, then adapts to unaided solves and misses. It does not estimate a player rating.

**Your mistakes** reconstructs the position before an inaccuracy, mistake or blunder in the last 20 saved bot games. Stockfish rechecks your alternative. A hint, reveal, skip or mistake marks a position for review. Unaided solves schedule another attempt after 1, 3, 7, 14 and eventually 30 days. Progress is local to this browser.

**Openings → Essentials** lists a short repertoire to learn before exploring the larger library. **Mates & traps** covers Scholar’s Mate, Fool’s Mate and the Fried Liver, with guided defenses to the early queen and knight attacks.

## Mixed practice

Any move that continues a line in your mix is accepted. For other moves the board stays in place while Stockfish checks your idea. A good alternative keeps your score and review queue unchanged. A red × and an error sound flag an inaccuracy, mistake or blunder. You can watch a reply or play out the move before returning to the drill.

**Progress → Prioritize missed variations** is on by default. Misses in Drill raise the priority for that line and color, counting each decision once per round. Higher-priority lines appear earlier, with extra reviews between fresh lines for repeated misses or large sets. A clean, unassisted finish from the start lowers priority. Turn the option off to shuffle evenly while retaining your records.

## Controls

Press `?` for the trainer guide. Hover, focus a control with the keyboard, or press and hold on a touch screen for help. In a mixed drill, **Restart** repeats the same variation and **New line** draws another one.

Use `←` and `→` to step through history, `Home` and `End` to jump to the start or latest move, `F` to flip, `A` for attacks and `H` for a hint. Tab into the board to navigate squares with the arrow keys and press Enter or Space to choose a piece or destination. Tab out of the board to use the history shortcuts again.

## Understanding a position

On phones and tablets, **Undo** takes back your move and the reply. In Explore it takes back one move. When an incorrect attempt has already reset the board, **Retry** clears the feedback so you can try the same position again. On supported touch devices, turn on **Settings → Vibrate on moves** for short pulses on moves, captures and retries. Vibration is off by default and works independently of sound.

**Hint** (H) highlights just the piece in blue. **Show move** adds the destination and arrow. Open **Explain position** (I) to compare the last move with the position before it. Select a square to see its attackers and defenders. **What it covers** shows the selected piece’s targets and marks the empty squares it controls. **Plan** previews up to four half-moves from the lesson or engine without playing them. Opening the plan counts as help during a drill.

**Ask me about inaccurate moves** is on by default in Settings. After a move gets an inaccuracy, mistake or blunder grade, the trainer pauses for a question about a concrete effect of the engine’s reply or suggested alternative. Choose an answer or **Show explanation**, then switch between the original move, reply and alternative. The question highlights one feature of the position. A deeper engine search may prefer another line. For a good alternative, Learn explains the two plans. Drill keeps the next move hidden until you ask for help.

When a move identifies a different opening, the coach names it. After 1. e4 e5 2. Nf3 Nc6, the Italian Game lesson explains how 3. Nc3 protects e4 while 3. Bc4 targets f7 and leaves c3 free for a pawn. Use **Watch** when available to preview the opponent’s reply on a separate board, then compare with the lesson move or engine suggestion. The preview leaves your current position intact.

**Progress → Review** opens a bot game at the first flagged move. Use **Retry this move** to practice from the position before the mistake. You can try it as often as you like without changing the saved game.

## Analysis

The worker runs locally. In all four modes, the trainer compares depth-11 evaluations before and after your move. Estimates use a 35, 90 and 200 centipawn loss scale for the boundaries between good moves, inaccuracies, mistakes and blunders. Positive scores favor White. Play strength is separate from review strength. A short search can miss tactics. The bar reflects the position on the board. The coach’s two scores show the position just before and after your move. Click either readout to see its meaning. Learn and Drill grade both book moves and deviations, leaving the original position in place for off-line attempts.

## Checks

- `node scripts/welcome.mjs` checks the entry screen, first lesson, game setup, mobile layout and return to the board with the dev server running.
- `npm run check` runs Svelte and TypeScript checks.
- `npm test` replays all guided and database sequences with chess.js.
- `npm run build` and `npm run preview` build and serve a local production preview.
- For the browser checks, install Chromium with `npx playwright install chromium --only-shell`. With the dev server running on port 5173, run `node scripts/lessons.mjs`, `node scripts/smoke.mjs`, `node scripts/mixed.mjs`, `node scripts/adaptive.mjs`, `node scripts/practice.mjs`, `node scripts/ux.mjs`, `node scripts/guide.mjs`, `node scripts/reflection.mjs`, `node scripts/sidebar.mjs` and `node scripts/screens.mjs`. Set TEST_URL to test a different address.

## Sources and licenses

- [Lichess chess puzzles](https://huggingface.co/datasets/Lichess/chess-puzzles), CC0. The offline set includes 3,537 unique legal positions between 400 and 2,200 puzzle difficulty from the first 4,600 records, with at least 25 plays, popularity of at least 70, rating deviation at most 110 and at most 10 half-moves including the setup.
- Pattern references include [Scholar’s Mate](https://www.chess.com/terms/scholars-mate-chess) and the [Fried Liver Attack](https://www.chess.com/openings/Italian-Game-Fried-Liver-Attack).

- [Lichess opening names and PGNs](https://github.com/lichess-org/chess-openings), CC0. The local TSV combines volumes A–E without their headers. It contains 3,865 rows, including distinct move orders for the same opening.
- [Stockfish](https://github.com/official-stockfish/Stockfish) by the Stockfish contributors. The browser uses the unmodified single-threaded Lite JS and WASM files from [Stockfish.js v19.0.2](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) by Nathan Rugg, under [GPLv3](static/engine/Copying.txt). The two files in static/engine match the files from the locked npm package. If redistributing the engine, provide its corresponding source and comply with the GPL.
- [chess.js](https://github.com/jhlywa/chess.js) for move legality and notation. The board, chess pieces, characters and castle are custom SVGs. The interface uses Lucide, DM Sans and Manrope.
- Additional viewing links to Hikaru and GothamChess are under Settings → Study guides. Lesson text is original.
