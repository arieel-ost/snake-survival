# Technical Foundation Plan

Date: 2026-05-04

## Goal

Move the prototype toward a foundation that can support:

- smooth continuous 2D browser gameplay
- itch.io-ready web builds
- later Steam packaging through an Electron/Tauri-style wrapper if needed
- headless agent play using the same game rules
- future WebSocket multiplayer without rewriting the whole game

The current grid/canvas prototype was useful for validating rough ideas, but the feel is clacky: pickups are awkward to catch and full-screen scrolling makes the playfield hard to read. The next foundation should support a smoother snake/body-defense game while keeping the logic testable.

## Recommendation

Use this stack:

```text
Vite + React shell
PixiJS renderer
Framework-independent TypeScript simulation
MobX for high-level observable app/run state
Agent observation/action adapter over the same simulation
WebSocket-ready input/snapshot boundaries
```

Do not use React or MobX as the per-frame movement engine. React should own menus and HUD. MobX should own coarse observable state. PixiJS should render. The simulation should be plain TypeScript and independent from rendering.

## Why This Foundation

### PixiJS for rendering

PixiJS fits a browser 2D action game with many moving visual objects:

- snake body segments
- enemies
- projectiles
- pickups
- particles
- trails
- damage numbers
- glow/highlight effects

It gives a higher performance ceiling than the current custom Canvas 2D renderer while staying less opinionated than Phaser. That matters because this game has unusual mechanics: snake body as shield/weapon/escort tool, possible agent control, and eventually multiplayer.

### MobX for high-level state

MobX is useful for state that benefits from observability:

- current screen/phase
- score
- core HP
- route progress
- wave/checkpoint
- selected upgrades
- lobby state
- debug/tuning panels
- entity lifecycle events

MobX should not track every `x`, `y`, `vx`, `vy`, and `angle` for every moving object. Those values change every frame and should live in the simulation. Pixi can read them during render sync.

### Plain TypeScript simulation

The simulation is the most important boundary.

It should not import Pixi, React, MobX, DOM, or Canvas APIs. It should expose a small API:

```ts
createWorld(seed, config)
stepWorld(world, inputs, dt)
getSnapshot(world)
applySnapshot(world, snapshot)
getObservation(world, playerId)
```

This makes the game easier to test, tune, run headlessly, replay, and later run on a server.

### Agent support

Agent play should not require a separate "agent game". The agent should observe the same simulation that the player uses.

The visual game can be continuous, while the agent receives a simplified observation:

```ts
{
  core: { x, y, hp },
  snake: { headX, headY, angle, speed, length },
  body: [{ x, y, radius }],
  enemies: [{ x, y, vx, vy, hp, kind }],
  pickups: [{ x, y, kind }],
  routeProgress: 0.42
}
```

For simple bots and tests, also expose a tactical observation:

```ts
{
  nearestEnemyAngle,
  nearestEnemyDistance,
  nearestPickupAngle,
  nearestPickupDistance,
  coreThreatLevel,
  bodyCoverageFront,
  bodyCoverageBack,
  routeProgress
}
```

Agent actions should match human control concepts:

```ts
{
  turn: -1 | 0 | 1,
  throttle: number,
  ability?: 'dash' | 'coil' | 'shield'
}
```

or:

```ts
{
  desiredAngle: number,
  throttle: number
}
```

### Future multiplayer

This foundation can support WebSocket multiplayer if the simulation boundary is designed for it now.

Use a server-authoritative model later:

```text
client sends input
server steps world
server broadcasts snapshots/events
client interpolates and renders
```

Do not sync MobX directly over WebSockets. Use explicit protocol types:

```ts
type PlayerInput = {
  tick: number
  playerId: string
  turn: -1 | 0 | 1
  throttle: number
  ability?: 'dash' | 'coil' | 'shield'
}

type WorldSnapshot = {
  tick: number
  core: CoreSnapshot
  players: PlayerSnapshot[]
  enemies: EnemySnapshot[]
  pickups: PickupSnapshot[]
  projectiles: ProjectileSnapshot[]
  events: GameEvent[]
}
```

For now, multiplayer does not need to be implemented. But the single-player architecture should not block it.

## Proposed Directory Structure

```text
src/game/sim/
  world.ts
  step.ts
  movement.ts
  collision.ts
  spawning.ts
  weapons.ts
  observations.ts
  snapshots.ts
  types.ts

src/game/render/
  PixiGameView.ts
  SpriteRegistry.ts
  layers.ts
  effects.ts
  camera.ts

src/game/stores/
  GameStore.ts
  RunStore.ts
  SettingsStore.ts

src/game/input/
  keyboard.ts
  gamepad.ts
  agentController.ts
  types.ts

src/agent/
  heuristic-agent.ts
  training-env.ts
  types.ts

src/ui/
  GameScreen.tsx
  Hud.tsx
  StartMenu.tsx
  UpgradeMenu.tsx
```

## Implementation Plan For Claude

### Phase 1: Add Foundation Dependencies

Install:

```bash
pnpm add pixi.js mobx mobx-react-lite
```

Keep Vite and React. Do not remove the existing grid prototype yet.

Expected files:

- `package.json`
- `pnpm-lock.yaml`

Verification:

```bash
pnpm build
pnpm lint
```

### Phase 2: Create Continuous Simulation Skeleton

Create a new plain TypeScript simulation beside the current game.

Initial scope:

- one core
- one snake
- rope-like body following
- one pickup type
- one enemy type
- fixed timestep update
- circular collisions
- deterministic seeded random
- simple route/progress value

Expected files:

- `src/game/sim/types.ts`
- `src/game/sim/world.ts`
- `src/game/sim/step.ts`
- `src/game/sim/movement.ts`
- `src/game/sim/collision.ts`
- `src/game/sim/observations.ts`
- `src/game/sim/snapshots.ts`

Suggested API:

```ts
export function createWorld(seed: number, config?: Partial<WorldConfig>): World
export function stepWorld(world: World, inputs: PlayerInput[], dtMs: number): StepResult
export function getObservation(world: World, playerId: string): AgentObservation
export function getSnapshot(world: World): WorldSnapshot
export function applySnapshot(world: World, snapshot: WorldSnapshot): void
```

Verification:

```bash
pnpm build
```

Add tests for:

- deterministic world creation with same seed
- snake moves continuously
- body follows head
- pickup collection changes score/body length
- enemy contact damages core
- observation exposes core, snake, enemies, pickups

### Phase 3: Add Pixi Prototype View

Create a separate Pixi-backed prototype view. Do not replace the existing canvas game until the feel is proven.

Initial rendering:

- core as stable central/left object
- snake head and body circles
- enemy circles
- pickup circles
- simple camera following core
- subtle background/parallax, not harsh full-screen grid scrolling

Expected files:

- `src/game/render/PixiGameView.ts`
- `src/game/render/SpriteRegistry.ts`
- `src/game/render/camera.ts`
- `src/ui/PixiPrototypeScreen.tsx`

Renderer rule:

```text
Pixi reads world state each frame and sets display object transforms.
Pixi does not own gameplay state.
```

Avoid MobX `autorun` for every sprite position.

Verification:

```bash
pnpm dev
pnpm build
pnpm lint
```

Manual check:

- game renders
- no console errors
- smooth snake movement
- camera is readable
- pickups feel easier to collect than grid version

### Phase 4: Add MobX Stores

Add MobX only for app/run state.

Expected state:

- screen/phase
- score
- core HP
- route progress
- current upgrade selection
- debug flags
- latest events

Expected files:

- `src/game/stores/GameStore.ts`
- `src/game/stores/RunStore.ts`
- `src/game/stores/SettingsStore.ts`
- `src/ui/Hud.tsx`

Rules:

- MobX may mirror high-level world facts after each simulation step.
- MobX should not be the canonical owner of per-frame entity transforms.
- React HUD should observe MobX stores.

Verification:

```bash
pnpm build
pnpm lint
```

Manual check:

- HUD updates correctly
- Pixi game remains smooth
- no duplicated source of truth for core HP/score

### Phase 5: Add Agent Adapter For Continuous Sim

Build agent play on the same continuous sim.

Expected files:

- `src/agent/types.ts`
- `src/agent/heuristic-agent.ts`
- `src/agent/training-env.ts`
- `src/game/input/agentController.ts`

Agent should:

- read `getObservation(world, playerId)`
- output the same input shape a human player uses
- run in a headless demo without Pixi

Suggested scripts:

```json
{
  "agent:continuous:test": "node --test agent-tests/continuous/*.test.ts",
  "agent:continuous:demo": "node src/agent/training-env.ts"
}
```

Verification:

```bash
pnpm agent:continuous:test
pnpm agent:continuous:demo
pnpm build
```

### Phase 6: Prepare Multiplayer Boundaries

Do not implement WebSocket multiplayer yet. Add shared protocol types so the code does not need another rewrite later.

Expected files:

- `src/game/net/types.ts`
- `src/game/net/protocol.ts`

Include:

- `PlayerInput`
- `WorldSnapshot`
- `GameEvent`
- snapshot version number
- tick number

Rules:

- Client input should already look like something that can be sent to a server.
- World snapshots should already look like something a server could broadcast.
- Single-player can still run locally with the same types.

Verification:

```bash
pnpm build
pnpm lint
```

## Technical Acceptance Criteria

The new foundation is good enough when:

- continuous prototype runs in browser through PixiJS
- simulation can run without React, Pixi, DOM, or Canvas
- tests can step the world headlessly
- agent can play or at least produce actions against the continuous sim
- React HUD observes MobX state
- Pixi rendering is driven by simulation snapshots/current world state
- no per-frame entity motion is driven through React state
- no per-frame entity motion relies on MobX reactions
- input and snapshot types are compatible with future WebSocket multiplayer

## Gameplay Acceptance Criteria For First Feel Test

The first playable Pixi prototype should answer these questions:

- Does smooth snake movement feel better than grid movement?
- Is catching pickups less clacky?
- Is the camera/core framing easier to read than scrolling the whole grid?
- Is body-as-shield understandable without explanation?
- Does the player make interesting choices between protecting core, chasing pickups, and intercepting enemies?

If these are not true, do not polish. Adjust the mechanic first.

## Risks

### Overengineering too early

Do not build a full engine before the feel is validated. The Pixi/MobX/sim foundation should begin as a small vertical slice.

### MobX misuse

MobX is useful, but per-frame reactive transforms could create performance and debugging problems. Keep hot simulation state plain.

### Divergent agent model

The agent model must not become a separate ruleset. It should be an adapter over the same sim.

### Multiplayer assumptions

Do not implement networking yet, but keep inputs and snapshots explicit. That prevents a future rewrite when WebSocket play is introduced.

### Phaser temptation

Phaser is a good browser game framework, but it would own more of the game structure. For this project, custom simulation plus Pixi rendering is a better fit because agent play, deterministic tests, and future server authority matter.

## Open Design Questions

- Should the core move on rails, drift forward automatically, or be physically pulled by the snake?
- Should the snake body collide as solid circles, soft shield zones, or both?
- Should player input be turn/throttle or direct desired direction?
- Does single-player control one snake only, or can solo swap/command multiple snakes later?
- What is the first upgrade loop: body length, armor, weapons, or core modules?

These are gameplay questions. They do not block the technical foundation, but they should be resolved before adding many enemy/upgrade types.

## Recommended Next Step

Create a new branch/worktree for the foundation prototype:

```powershell
cd F:\work\my_web_work\snake-demo\coop-react
wt pixi-continuous-foundation
```

Then implement Phases 1-3 only.

After that, compare:

- current grid scrolling convoy
- new smooth Pixi continuous convoy

Only migrate the full game if the smooth prototype feels clearly better.
