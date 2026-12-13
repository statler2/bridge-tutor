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
- `src/engine` – cards, auctions, scoring, constrained dealer, rule-table bidding system (`system/`) and the rule matcher (`bidder.ts`)
- `src/content` – authored concept questions, procedural bidding/evaluation generators, skill catalogue
- `src/adaptive` – per-skill Elo ratings, spaced repetition, session composer
- `src/ui`, `src/App.tsx` – screens and components
