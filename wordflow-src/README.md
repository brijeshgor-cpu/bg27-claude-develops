# BG27 WordFlow: source

A themed letter-grid game (6×8 board, theme words plus a spangram). It's live at https://bg27-wordflow.pages.dev.

This branch only stores the source. Nothing here is deployed automatically.

## Layout
- `game/template.html`: the whole page (HTML, CSS and JS). `/*DATA*/` is replaced with the puzzles.
- `game/build.js`: merges the puzzle sets in daily order and writes three files:
  - `site/public/index.html`: the live page, with `TEST = false`.
  - `site/functions/_puzzles.js`: the theme words, which the server uses to check scores.
  - `game/preview.html`: a test build where every puzzle is open.
- `game/gen.js` and `game/gen2.js`: puzzle generators. They need `npm i wordlist-english`.
- `site/`: the Cloudflare Pages project `bg27-wordflow`.
  - `src/worker.js` serves the page plus `/api/board` and `/api/score`.
  - Leaderboard scores are stored in the KV namespace bound as `WF`.

## Rotation
- Launch is 4 Dec 2026, which is puzzle #1, "Down on the farm".
- After that the puzzle number is `(day − launch) mod 94`, and the puzzle changes at midnight UTC.
- `LAUNCH` is set in both `game/template.html` and `site/functions/_lib.js`. Keep the two in step.

## Deploy
```
node game/build.js
cd site && npm install && ./deploy.sh
```
`deploy.sh` uploads a single `_worker.js` through the Cloudflare API. It needs a Cloudflare API token, which the Claude environment's proxy adds automatically. No token is stored in this repo.
