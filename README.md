# Bridge Tutor

An adaptive bridge tutor for **2/1 Game Force (Standard American)**, built as an installable iPhone web app (PWA).

## Install on iPhone
Open the GitHub Pages URL in **Safari** → Share → **Add to Home Screen**. It runs full-screen and offline.

## Develop
```
npm install
npm run dev        # local dev server
npx vitest run     # engine + content tests
npm run build      # production build (base path /bridge-tutor/; override with BASE=/)
```

## Layout
- `src/engine` – cards, auctions, scoring, constrained dealer, rule-table bidding system (`system/`), the rule matcher (`bidder.ts`) and the robot bidder (`robot.ts`: Monte Carlo inference of what each call shows, general contract-placing logic, RKCB 1430)
- `src/content` – authored concept questions, procedural bidding/evaluation generators, whole-auction / explain-the-auction / spot-the-error generators (`auctions.ts`), skill catalogue
- `src/adaptive` – per-skill Elo ratings, spaced repetition, session composer
- `src/ui`, `src/App.tsx` – screens and components
