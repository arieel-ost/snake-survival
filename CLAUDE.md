# Snake Co-Op (React)

## Project

Local multiplayer snake game with tower defense mechanics. 3 players, shared keyboard, canvas rendering, React + TypeScript + Vite.

## Game Design

See [game-design.md](game-design.md) for the full game design document covering mechanics, weapons, enemies, fruit, and wave progression.

## Architecture

- `src/game/types.ts` — All TypeScript interfaces
- `src/game/constants.ts` — FRUITS, WEAPONS, ENEMY_TYPES arrays, grid config
- `src/game/helpers.ts` — Utility functions (dist, cellCenter, randomFreeCell)
- `src/game/engine.ts` — Core game logic (createPlayer, snakeTick, smoothUpdate, handleKeyDown)
- `src/game/renderer.ts` — Canvas 2D drawing (draw, drawSnake, drawEnemy, drawFruit)
- `src/game/audio.ts` — Web Audio procedural sound effects
- `src/components/Game.tsx` — React component (game loop, HUD, overlays)
- `src/components/Game.css` — Styles

## Key Patterns

- Game state is a **mutable object** passed to pure functions. React only renders overlays/HUD.
- Snake movement is grid-based (tick interval), enemies/projectiles are pixel-based (every frame).
- Weapons are snake body segments. `popNonWeapon()` skips weapon segments during tail removal.
- `pendingGrowth` counter suppresses tail pops when weapons or growth are added.

## Original Version

The original single-file version is at `../coop.html`. Both versions should behave identically.
