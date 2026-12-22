# Bridge Tutor: handoff

*Last updated 2026-12-15.*

## The user and what they want
- An **intermediate** player who wants a standalone iPhone tutor for **2/1 Game Force (Standard American)**.
- The app must **adapt to their level**, and its practice should be **varied**: quizzes, puzzles, bidding decisions, whole auctions and playing hands.
- Delivery is an **installable web app (PWA)** on **GitHub Pages**. There's no Mac, so no native build.
- **Baseline system:**
  - 15–17 1NT, Stayman, Jacoby and Texas transfers
  - Forcing 1NT, Jacoby 2NT, splinters
  - Strong 2♣, weak twos, RKCB 1430
  - Negative doubles, takeout doubles, DONT
- **Assess, then introduce** (built in Milestone 4): new minor forcing, fourth suit forcing (GF), Michaels, Unusual 2NT, Lebensohl, support doubles, Gerber, inverted minors, Drury, cue-bid raises. A short probe checks each one: if the user knows it, it's unlocked; if not, it becomes a lesson.
- **Deferred:** a convention-card editor and importing PBN/LIN hands. The rule `convention` tags already make the editor cheap to add.
- **Optional AI:** the user pastes their own Claude API key in Settings for richer explanations. The engine stays the source of truth.
- **Sessions:** a short daily mix of about 8 problems, with spaced repetition of mistakes.

## Status

### Done
**Milestone 1 (foundation)**
- Card, auction and scoring model, and the constrained deal generator.
- The bidding system as rule tables.
- Problem types: concept quiz, "what's your call?", and hand evaluation.
- Per-skill ratings, spaced repetition, the session planner, placement test, skill map, offline PWA and dark mode.

**Milestone 2 (whole auctions)**
- The robot bidder in `src/engine/robot.ts`:
  - Monte Carlo inference of what each call shows.
  - General logic that places the contract when no rule covers the auction.
  - RKCB 1430.
- New rules (`continuations.ts`, `competitive.ts`):
  - Opener's rebids after one-level responses.
  - Opener's replies to Jacoby 2NT.
  - Responder after the forcing 1NT, and follow-ups after Stayman and transfers.
  - Weak-two feature replies.
  - Advancing overcalls, defence to preempts, and balancing.
- New problem types: whole auction with a robot partner, explain the auction, and spot the error. Heavy problems are built just before they're shown.

**Milestone 3 (card play)**
- Our own double-dummy solver, `src/engine/play/dds.ts` (no WASM dependency). It runs in a Web Worker (`client.ts` → `worker.ts` → `tasks.ts`; inline fallback where workers are missing, e.g. tests).
- Opening-lead problems (`lead:<seed>`): South's hand and the robot auction; East declares. Every lead is scored double dummy; the textbook lead (`leads.ts`) must be one of the best and some other suit must be worse, or the deal is rejected.
- 38 declarer puzzles (`pz:<id>`): 22 distinct themes plus 16 suit-renamed variants, each verified double dummy (see "Puzzle pipeline").
- Whole hands (`hand:<seed>`): South declares a robot-bid contract that makes double dummy with at most one trick to spare. Robot defenders (`defender.ts`) lead by the book, then play single-dummy Monte Carlo over layouts consistent with the auction and with shown-out suits. Hint (double-dummy best cards), undo, claim (credits declarer with the double-dummy result from that point) and a trick-by-trick review marking each declarer-side card that cost tricks. Hints or undo turn the hand into practice (recorded as not correct).
- Puzzles use double-dummy defenders and stop once the result is settled; "Try again" is allowed, but only the first attempt is rated.
- New "Card play" skills: `opening-leads`, `declarer-technique`, `declarer-play`. Each session has one card-play slot (lead, puzzle or hand, weighted towards the weakest of the three); the placement test includes one lead problem. Worker-built items are prefetched while the previous problem is on screen.
- `#item=<id>` in the URL opens a one-problem session (for testing and sharing a problem).

**Milestone 4 (conventions)**
- Ten optional conventions as rules in `src/engine/system/conventions.ts`: new minor forcing, fourth suit forcing, Michaels, Unusual 2NT, Lebensohl, support doubles, Gerber, inverted minors, Drury, cue-bid raises. Each has a skill (group "Conventions"), a lesson and 4 probe/practice questions (`content/conventions.ts`, `content/quiz-conventions.ts`) and "what's your call?" scenarios (`Scenario.convention`).
- Rule additions: `off: '<conv>'` turns a natural rule off while a convention replaces it (limit minor raises vs inverted minors); `when(ctx)` is an auction condition; `ctx.passed` / `ctx.partnerPassed` mark passed hands (Drury). In `robot.decide`, a Gerber rule beats the RKCB logic on a 4NT.
- Active conventions live in `bidder.ts` (`setActiveConventions`, default = baseline). `main.tsx` syncs them from the store to the main thread and the play worker (`syncConventions`). Robot inference caches are keyed by the active set. Items rebuilt from an id are identical only under the same convention set.
- Convention check (user asked for this shape): step 1, the user picks which conventions they and their partner play (unpicked ones are switched off); step 2, they mark each picked one **Yes / Some / No**. Yes → 2 harder probe questions, Some → 3 easier ones, No → straight to the lesson. All right → switched on; otherwise "To learn". Home shows the check (after placement) and the next lesson; a lesson ends with "switch it on and practise 3 problems". Settings → Convention card has on/off switches for every convention (baseline included) and a redo of the check.
- Placement is adaptive: quick questions follow a staircase (`placementEstimate`, ±180 shrinking to ±50) driven by `Planned.onResult`.

**Answer explainers (from Rohan's phone testing):** bidding answers have a collapsible "Why?" (`ui/Explainers.tsx`, `contextOptions` in `bidder.ts`) listing each option in the spot and whether the hand qualifies; wrong answers get "Read more" (`content/notes.ts`, lessons for optional conventions); "I don't know this yet" counts as a miss; Settings shows the build version (`__APP_VERSION__`).

**Re-checks and players:**
- "Re-check my level" (Settings → Your level, and a home nudge 30 days after the last check once 40+ problems have been answered since) runs a 12-problem placement and shows before → after (`levelChecks` in the store, `adaptive/reminders.ts`).
- A convention switched on 21+ days ago gets a one-off "Quick refresher" on home (2 probe questions; a miss opens the lesson). `convOnAt` / `refreshed` in the store.
- Players on this device (Settings): each profile stores its data under its own localStorage key (`state/profiles.ts`; the first player keeps `bridge-tutor-v1`, so existing progress becomes "Player 1"). Switching repoints the persist key and rehydrates.

- Rating explainer ("What does my rating mean?" on home, the Skill map and the level-check result): chess-style rating in plain words plus the level bands (`LEVELS` in `adaptive/rating.ts`, `RatingInfo` in `ui/Explainers.tsx`).
- Unfinished daily sessions are saved (`openSession` in the store: position, score, the problem on screen). Home then offers "Carry on" (that problem rebuilt from its id, plus fresh problems for the rest) or "Start fresh". Placement, re-checks and lesson practice aren't saved.

- Base system choice: 2/1 Game Force (default) or SAYC, picked at the top of the convention check and the convention card. Stored as the `two-over-one` status (`off` = SAYC); `activeList` then drops `two-over-one` and `forcing-1nt` and adds the `sayc` tag. SAYC rules live in `engine/system/sayc.ts` (two-level response 11+ forcing one round, natural non-forcing 1NT 6–10, opener's rebids after each). Skills `sayc-two-level`/`sayc-rebids` and the 2/1 skills are gated by those tags. The home subtitle shows the base system plus the chosen extra conventions.

**Tests:** 299 Vitest tests pass (solver against brute force on random endings, every puzzle's double-dummy target, item rebuilds, a full robot-defended hand). Playwright in iPhone 15 emulation plays a puzzle, a lead problem and a whole hand (with hint, undo and review) with no console errors.

### Next
- Check solver speed on a real iPhone. In Node, a full notrump deal averages ~0.75 s (worst ~4–5 s); suit contracts ~0.3 s. Robot defenders cap their sampling with a node budget (`DEFAULT_BUDGET` in `defender.ts`, ≥2 layouts), so an early notrump defender card takes up to ~2 s in Node. Lower the budget if the phone feels sluggish.
- More puzzle themes (the specs for an unblock, a Bath coup and a count-based squeeze were dropped because their trap lines still worked; see `scripts/puzzle-specs.ts`).
- Defender play: signalling and discarding conventions are not modelled; the robots just optimise double-dummy tricks over sampled layouts.

### Later
- **Milestone 4 follow-ups:** deeper continuations for the new conventions (e.g. responder after NMF/4SF replies, opener after a direct Lebensohl 3NT, minors for cue-bid raises); whole-auction problems that target a convention; feedback from Rohan on the check flow.
- **Milestone 5:** optional Claude API explanations (check the current model id first), backup export/import, haptics, and an accessibility pass.

## Architecture (`src/`)

**`engine/`**
- `cards.ts`: cards, hands and evaluation (HCP, losing-trick count, support points).
- `auction.ts`: calls, legality, contract resolution, scoring.
- `dealer.ts`: seeded RNG and constrained deals.
- `system/*.ts`: the rules.
- `bidder.ts`: pattern matching and the rule cache.
- `robot.ts`:
  - `decide()` tries RKCB first, then the highest-priority rule, then the general fallback logic.
  - `runAuction()` lets robots bid any or all seats to the end.
  - `picture()` and `showsOf()` give the inference.

**`engine/play/`**
- `dds.ts`: the double-dummy solver. Null-window alpha-beta ("can NS take ≥ n?") inside a binary search; moves are generated per run of equivalent cards; quick-trick lower bounds; a partition-search transposition table at trick starts (entries record only the top cards that mattered, so they match many positions); best-move hints. `solve()` returns NS tricks remaining (the trick in progress included); `analyse()` values every legal card.
- `game.ts`: `PlayState` (deal, trump, declarer, optional first leader, cards played) and helpers (tricks, legal cards, score, undo).
- `leads.ts`: textbook opening leads with a reason. `defender.ts`: double-dummy defence (puzzles) and Monte Carlo robot defence (hands).
- `client.ts` / `worker.ts` / `tasks.ts`: the worker job runner; `run('defend', …)`, `run('buildItem', id)`, etc.

**`content/`**
- `play.ts`: lead, puzzle and whole-hand items. `puzzles.ts` is **generated** — edit `scripts/puzzle-specs.ts` and run `npm run puzzles`.
- `quiz.ts`: about 30 hand-written questions.
- `items.ts`: the problem model, the "what's your call?" scenarios, evaluation problems, and `itemFromId`.
- `auctions.ts`: whole-auction, explain and spot generators.
- `skills.ts`: the skill catalogue.

**`adaptive/`**
- `rating.ts`: Elo-style per-skill ratings, starting at 1100 and targeting 75% success.
- `srs.ts`: review intervals of 1, 3, 7, 16 and 35 days.
- `composer.ts`: plans each session.

**`state/store.ts`:** Zustand state persisted to localStorage. Dexie is installed but not used yet.

**`ui/`:**
- `ItemView.tsx`, `AuctionViews.tsx` and `PlayViews.tsx` (lead problems, the play table, review): one view per problem type.
- `components/Cards.tsx`: hand display, auction table and bidding box.
- `App.tsx`: the screens.

### Puzzle pipeline
`scripts/puzzle-specs.ts` holds each puzzle: North-South hands (and any defender cards that matter), the lead, the trick target, text, plus a *key* line that must work and a *trap* line that must fail. `npm run puzzles [id]` deals the unspecified defender cards from seeds until the deal checks out double dummy (target exactly reached, unless `loose`; key ≥ target; trap < target) and writes `src/content/puzzles.ts`. `DEBUG=1` prints failing seeds. Line syntax: `CK` play exactly, `*` declarer's double-dummy best, `~CK` play if legal, `^CK` play if that hand is on lead; defenders always reply double dummy. `variant()` makes suit-renamed copies (text included).

### Rule pattern syntax
- Context keys look like `W:1S P 2C P` (we opened) or `T:1H` (they opened). `-` means nothing has been bid yet.
- Suit variables: `M` = a major, `m` = a minor, `x`, `Y` and `Z` = any suit that isn't already bound, `O` = the other major.
- Higher `priority` wins when several rules match.

## Gotchas
- Inference (`sampleAt` in `robot.ts`) reads a call from sampled hands that would also have made the same seat's earlier calls (topped up with extra draws, at least 6 hands, else all hands). Without this, a 1NT rebid after 1♦ was read as 11–20, and the robot jumped to 3NT with 10 HCP opposite 12–14.
- The captain treats a narrow partner range (≤4 HCP wide) by its ends: game when it's there opposite partner's minimum, invite when only opposite the maximum, accept an invitation when partner's maximum makes game.
- Robot inference is seeded per auction prefix, so keep it deterministic. Problem ids must rebuild identically, and that's tested.
- The robot fallback logic must never choose a forced 4NT. In inference, when two calls disagree, the earlier call's picture wins.
- Card-play items and robot card play always go through `run()` (the worker); never call the solver on the main thread in the app.
- Generating an item takes about 200–300 ms in the browser on a warm cache, measured in Chromium emulation, not on a real iPhone. Move generation to a Web Worker if it feels slow on the device.
- Deploy runs can be read with `gh api repos/statler2/bridge-tutor/actions/runs`. The first publish needed a manual "Run workflow" in the GitHub Actions tab after Pages was switched to the Actions source.
- Pages source is set to **GitHub Actions**. A push to `main` deploys.

## Known limitations
- Bidding contracts are still judged against the system's auction, not double-dummy par; the solver could now support that.
- Robot defenders use a node budget, and node counts depend on the solver's cache, so replaying a position can occasionally get a different (equally reasonable) defender card.
- Robots are basic in long competitive auctions and deep slam sequences: no control cue bids, and no queen or king asks.
- An off-system user bid is treated as natural.
- SAYC covers only the differences after a 1♥/1♠ opening. Still 2/1-style in SAYC mode: 1m–2NT is 11–12 (SAYC book: 13–15) and 1m–3NT 13–15 (book: 16–17).
- A flat 4-3-3-3 with 10+ HCP opposite 1NT bids 3NT rather than Stayman. That's a style choice; consider making it a setting.
