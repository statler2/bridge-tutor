# Bridge Tutor — notes for Claude

Adaptive bridge tutor for **2/1 Game Force (Standard American)**, an installable iPhone PWA hosted on GitHub Pages (`https://statler2.github.io/bridge-tutor/`). Read `docs/HANDOFF.md` for status, decisions and next steps before starting work.

## Commands
- `npm ci` – install
- `npx vitest run` – all tests (add `--silent=false` to see `console.log` output)
- `npm run build` – type-check + production build (base path `/bridge-tutor/`; `BASE=/` overrides)
- `npx vite preview --port 4173` → `http://localhost:4173/bridge-tutor/`
- Pushing to `main` deploys via `.github/workflows/deploy.yml` (tests → build → Pages).

## Conventions
- The user always sits **South**; partner is North.
- The bidding system is **data**: rules in `src/engine/system/*.ts` (`Rule` in `types.ts`). Add behaviour by adding rules, not special cases. Every rule has a `convention` tag (`core` is always on) and a `skill` id from `src/content/skills.ts`.
- `src/engine/robot.ts` must stay deterministic: inference sampling is seeded per auction prefix, so items can be rebuilt from their id for spaced repetition. Don't introduce `Math.random` into the engine.
- Item ids encode generator + seed (`r1S:123`, `auc-game:5`, `exp:9`, `spot:4`, `eval-ltc:7`, or a quiz id); `itemFromId` must rebuild them identically (tested).
- When changing rules, run the engine tests and the robot sanity test (`src/engine/robot.test.ts`); check sample auctions read sensibly.
- No TypeScript `enum`s (`erasableSyntaxOnly`). Mobile-first UI; test in Playwright with `devices['iPhone 15']`.
