# Snake Survival

A browser prototype for a continuous snake-survival game: escort a moving core, grow and shape the snake tail, mount weapons on body segments, intercept enemies/projectiles, and survive an ongoing side-scrolling route.

This repo was split out from the `codex/defend-nest-prototype` branch of `snake-demo/coop-react` so it can evolve as a proper standalone project.

## Run

```powershell
pnpm install
pnpm dev
```

## Scripts

```powershell
pnpm build
pnpm lint
pnpm agent:test
pnpm agent:continuous:test
pnpm agent:continuous:demo
```

## Current Prototype

- Default mode: continuous Pixi convoy prototype.
- Controls: WASD/arrows move, Space brakes, Shift dashes.
- Tail perks: hold Q for circle formation, hold E for front arc formation.
- Pickups: grow body, mount weapon, shield hits, fast fire.
- Agent-facing sim: deterministic snapshots, observations, and continuous regression tests.

## Useful Docs

- `docs/continuous-convoy-status-quo.md`
- `docs/plans/2026-05-04-technical-foundation.md`
- `gamedesign-scrolling-core-codex.md`
- `gamedesign-codex.md`
