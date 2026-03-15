# Tiny Game Hub

A Vite + vanilla JavaScript web game hub with three playable games:

- Snake
- Tetris
- Minesweeper

## Features

- Multi-route lobby and game pages:
  - `/` lobby
  - `/snake`
  - `/tetris`
  - `/minesweeper`
- Shared game shell with:
  - Back to lobby
  - Difficulty switch (`easy` / `normal` / `hard`)
  - Pause / resume
  - Restart
  - Touch controls
- Local best records in `localStorage` key:
  - `tinygame.records.v1`

## Run

```bash
npm install
npm run dev
```

Open: `http://127.0.0.1:5173`

## Build

```bash
npm run build
```

## Project Structure

```text
src/
  core/        # router, storage, shared config
  games/       # snake, tetris, minesweeper implementations
  ui/          # lobby and shared game shell
  main.js      # route handling and app composition
  style.css    # global styles
```

## Notes

- Each game exposes `render_game_to_text()` and `advanceTime(ms)` on `window` for automated checks.
- Playwright helper scripts are under `scripts/`.
- Generated screenshots/state outputs are under `output/web-game/`.
