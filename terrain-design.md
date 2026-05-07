# Snake Co-Op — Terrain & Moving Core Design

> Companion to [game-design.md](game-design.md). Adds the labyrinth/terrain layer and converts the static nest into a moving core. **Not yet implemented.**

## Pitch

The arena is no longer a void. It is **underground**. The snake is a worm tunneling through dirt. The core is a slow-crawling caravan you must escort to the wave's exit. Dirt does not feed you — it **hides things and blocks the way**. Some enemies path through your tunnels. Some fly. Some drill. The shape of the map is something you carve as you play.

Identity shift: from "circle the static nest" to **"escort the convoy through the labyrinth, carve the path, choose what's worth detouring for."**

## Core Loop (revised)

1. **Core advances** automatically toward the wave's exit cell, one tile at a time, on a slow timer.
2. **Core stops** the moment its next cell is blocked (filled dirt, barrier, enemy tower).
3. **Snake digs** the obstruction → core resumes.
4. **Enemies pursue** along the labyrinth (walkers), through the air (flyers), or through dirt (drillers).
5. **Players defend** the core while digging, and **detour** to unearth buried weapons / fruit / power-ups.
6. **Wave clears** when the core reaches the exit cell. Surviving enemies despawn.

The pause-when-blocked moment is the heartbeat of the game — every wall = forced micro-encounter where the team must dig fast OR turtle and farm enemies for a moment.

## Three Layers

| Layer        | Walks?                         | Flies through?                      | Used by                                            |
| ------------ | ------------------------------ | ----------------------------------- | -------------------------------------------------- |
| **Walkable** | ✅ snake, core, walker enemies | ✅ everything                       | Carved tunnels, starting pocket, exit room         |
| **Filled**   | ❌ blocks movement             | ❌ blocks line-of-sight projectiles | Mud the worm eats; drillers chew slowly            |
| **Air**      | n/a                            | ✅ flyers                           | Overlay above the grid; flyers ignore filled cells |

Cell type lives on the grid. Air is not a separate map — it's just the rule "this enemy doesn't care about cell.kind."

### Cell sub-types

| Cell      | Snake digs?      | Driller digs? | Notes                            |
| --------- | ---------------- | ------------- | -------------------------------- |
| Walkable  | n/a              | n/a           | Default carved space             |
| Soft dirt | 1 tick           | slow (~3s)    | Most common filled cell          |
| Hard rock | 3 ticks          | ❌ cannot     | Authored walls, shapes the level |
| Bedrock   | ❌ cannot        | ❌ cannot     | Map border, unbreakable scenery  |
| Crystal   | 3 ticks → reward | ❌ cannot     | Visual hint of buried loot       |

## The Core (revised from "nest")

- 2x2 occupant on the grid, same shared HP as before.
- Has a **direction** (e.g. east) and an **exit cell** at the far side of the map.
- Auto-advances 1 cell per `coreTickMs` (suggested 1500–2500ms, tunable per wave) **only if every cell in its 2x2 footprint at the next position is walkable AND not occupied by a snake/enemy/tower.**
- When blocked, displays a pulsing red marker on the obstruction(s) ahead. No progress until cleared.
- Snake bodies block the core too — players can intentionally "park" in front to delay (rarely useful but emerges).
- Contact damage to core unchanged: enemies and projectiles damage shared HP.
- Core cannot be moved manually. It is a force of nature on a timer.

### Why "automatic pause" is the killer feature

- Free pacing layer — combat encounters happen _around_ forced pauses.
- Removes the empty-arena late-game problem from the original design — map is always changing because core keeps moving forward into fresh dirt.
- Creates legible team objectives at all times: "wall ahead, dig it" / "enemies on flank, defend".
- Players can intentionally stall (don't dig the wall) to farm a wave in a fortified pocket, trading time for kills.

## Map

- **Long, not square.** Suggested wave map: ~26 cells wide × 60–100 cells long, core travels the long axis.
- Camera follows the core's column. The HUD shows a minimap with progress bar.
- Map is **fully authored at wave start** — no streaming. Generation seeded by wave number.
- Bedrock border on all sides; hard-rock authored walls inside form the labyrinth skeleton; soft dirt fills the rest; pre-carved corridors give 1–3 viable forward routes from start to exit.
- **Starting pocket**: walkable room around core spawn, sized for snakes + a few enemies.
- **Exit room**: walkable room at the far end with the goal cell highlighted.

## Dirt Does NOT Feed

Hard rule: digging gives the worm **no calories**. Snake length only changes via fruit (existing rules). Digging cost is **time only** (ticks consumed by chewing).

This is the design pivot. Dirt becomes a **resource gate**, not a resource. Reasons:

- Removes "dig forever to grow forever" degenerate strategy.
- Forces real food economy — fruit still matters, players still hunt it.
- Lets buried items be the actual reward — every dig is a question: _what's in here?_
- No regen problem to solve. Once dug, stays dug. Map is your history.

## Buried Loot

Dirt cells can be empty OR hide one of:

| Buried   | Effect when revealed                         | Frequency     |
| -------- | -------------------------------------------- | ------------- |
| Fruit    | Existing fruit table, normal pickup behavior | Common        |
| Weapon   | Existing weapon pickup, click-to-install     | Uncommon      |
| Crystal  | Big point bonus + chance of power pickup     | Rare          |
| Heart    | Heal core +5 / snakes +2                     | Rare          |
| Bomb     | Existing bomb hazard — armed timer on reveal | Uncommon trap |
| Treasure | Random from above pool, weighted to rarer    | Very rare     |

Crystal cells are **visible through the dirt** as a faint glow — they tell the player "detour worth it." Other buried items are blind until dug.

Distribution rules:

- Total buried-item count per wave scales with map size and wave number.
- Density biased **toward** off-path corridors and **away** from the direct route. Detours are rewarded; speedrunning the core gets you fewer toys.
- Hearts and weapons cluster in cul-de-sacs and dead ends — explicit tradeoff: leave the core to grab them.

## Enemies (revised)

Existing enemy table from [game-design.md](game-design.md) stays — each gets a **layer tag**:

| Enemy              | Layer   | Behavior in terrain                                                        |
| ------------------ | ------- | -------------------------------------------------------------------------- |
| Kriecher           | Walker  | BFS through walkable cells to core                                         |
| Schuetze           | Walker  | BFS, stops in line-of-sight to fire                                        |
| Panzer             | Walker  | BFS, slow, can crush soft dirt over many seconds                           |
| Schwarm            | Flyer   | Straight line to core, ignores terrain                                     |
| Bomber             | Walker  | BFS, explodes on death (can carve dirt!)                                   |
| Geist              | Flyer   | Phases through dirt and walls                                              |
| Splitter           | Walker  | BFS, splits into 2 walker Kriecher on death                                |
| Riese              | Walker  | BFS, slow, large hitbox needs 2-wide tunnels                               |
| Nacht-Einhorn      | Flyer   | Boss flies — labyrinth doesn't help against it                             |
| **Maulwurf** (new) | Driller | Walks tunnels when possible, drills soft dirt at ~1 cell / 3s when blocked |
| **Rakete** (new)   | Flyer   | Straight line, fast, low HP — anti-air check                               |

**Bomber's terrain damage is a feature** — converts kills into geography. A well-placed Bomber kill can pre-carve your route. (Cap radius so it doesn't griefer-tunnel through hard rock.)

### Spawn validation

- Spawn candidates are map-edge cells.
- For a **walker** spawn: BFS from candidate to current core 2x2 footprint through walkable cells. If no path, reject — try another spawn type.
- For a **driller** spawn: BFS allowing soft dirt at high cost. If still no path, reject.
- For a **flyer** spawn: no path check.
- If repeated walker spawns fail (player has walled the map), spawn director **shifts the wave queue toward flyers/drillers** — emergent re-balance instead of broken wave.

This rule is the engine of emergent gameplay. Wall yourself in too much → you're now fighting an air war. Open it back up → walkers return. Player choices reshape the threat profile in real time.

## Snake & Digging

- Head moves into a soft dirt cell → cell converts to walkable, that tick consumed (or visually a "chew" frame). Snake moves into the now-empty cell next tick.
- Hard rock requires N consecutive ticks of "chewing" against the same cell — head presses into rock, animation plays, cell breaks, snake enters.
- **Weapons help dig**: Kanone splash, Laser pierce, Flamme DOT, Blitz chain — all damage soft dirt cells in their AoE. Late-game players can blast paths instead of chewing.
- Snake body in walkable cells still blocks enemies and core — strategic body placement persists from the original design.
- Buried bomb: revealed on dig, armed with short timer — instant-death on touch. Don't dig blindly.

## Wave Progression

10 waves preserved from original. Each wave is a **new map seed** with a longer / harder labyrinth.

| Wave | Map size | Soft : Hard ratio | New twist                                      |
| ---- | -------- | ----------------- | ---------------------------------------------- |
| 1    | 26 × 40  | 90 / 10           | Walkers only, generous direct corridors        |
| 2    | 26 × 50  | 85 / 15           | Add Schuetze, more dead-ends with fruit        |
| 3    | 26 × 60  | 80 / 20           | Add Splitter, hard-rock chokepoints            |
| 4    | 26 × 60  | 75 / 25           | Nacht-Einhorn boss flies — air pressure        |
| 5    | 26 × 70  | 75 / 25           | Add Maulwurf — your walls now leak             |
| 6    | 26 × 70  | 70 / 30           | Add Rakete — flyer pressure ramps              |
| 7    | 26 × 80  | 65 / 35           | Add Geist phasing through walls                |
| 8    | 26 × 80  | 60 / 40           | Bomber-heavy wave, terrain reshapes itself     |
| 9    | 26 × 90  | 55 / 45           | Mixed-driller pressure, narrow viable routes   |
| 10   | 26 × 100 | 50 / 50           | Final escort — all enemy types, true labyrinth |

Speed scaling, weapon unlocks, tail-compression-on-clear all unchanged from [game-design.md](game-design.md).

## Open Decisions (need your call before coding)

1. **Core travel speed** — fixed (e.g. 2000ms/cell) or accelerating with wave? My pick: fixed per wave, faster in higher waves.
2. **Core stop policy** — strict (any obstruction stops it) or lenient (only stops if the entire 2-cell-ahead corridor is blocked)? My pick: strict for clarity.
3. **Hard-rock dig cost** — fixed N ticks, or only breakable by certain weapons? My pick: fixed 3 ticks for snake, +weapon AoE breaks it instantly.
4. **Buried-item visibility** — all blind, or some glow through dirt? My pick: crystals glow, everything else blind.
5. **Wave clear condition** — only "core reaches exit", or also kill-all? My pick: core reach = clear; surviving enemies despawn with a bonus pickup explosion.
6. **Co-op specialization** — should one player auto-be "the digger" (tank)? My pick: no, emerges naturally from weapon load — Kanone/Flamme players become diggers organically.
7. **Backtracking** — can the core be pushed backward? My pick: no, only forward. Reduces edge cases.

## Implementation Sketch (fits existing arch)

Existing patterns from [src/game/](src/game/) hold. Required changes:

**[src/game/types.ts](src/game/types.ts)**

```ts
type CellKind = "walkable" | "soft" | "hard" | "bedrock" | "crystal";
interface Cell {
  kind: CellKind;
  buried?: BuriedItem;
  chewProgress?: number;
}
interface BuriedItem {
  type: "fruit" | "weapon" | "heart" | "bomb" | "crystal" | "treasure";
  payload: any;
}
interface Core {
  x: number;
  y: number;
  w: 2;
  h: 2;
  hp: number;
  dir: "east";
  nextMoveAt: number;
  exit: { x: number; y: number };
}
type EnemyLayer = "walker" | "flyer" | "driller";
```

**[src/game/constants.ts](src/game/constants.ts)** — add `CHEW_TICKS_SOFT`, `CHEW_TICKS_HARD`, `CORE_TICK_MS`, `MAULWURF_DRILL_MS`, layer tags on existing enemy entries.

**[src/game/terrain.ts](src/game/terrain.ts)** (new) — map generation per wave seed, BFS pathfinding, spawn validation.

**[src/game/engine.ts](src/game/engine.ts)** — `coreTick()` (advance if unblocked), extend `snakeTick()` to chew filled cells, extend enemy update to consult layer + path.

**[src/game/renderer.ts](src/game/renderer.ts)** — terrain pass first (paint dirt textures), then existing draw passes; camera follows core.

**[src/components/Game.tsx](src/components/Game.tsx)** — minimap with core position + exit, "PATH BLOCKED" indicator on stop, end-of-wave when core reaches exit.

## Why This Design Holds Together

- **One verb, three uses**: digging clears path, reveals loot, kills enemies in front of you. Single mechanic, layered consequences.
- **Pacing is automatic**: core movement creates rhythm without scripting. Engagements emerge from geography + spawn validation.
- **No degenerate strategies**: dirt doesn't feed → no infinite-grow exploit. Walls leak (drillers) → no full-turtle exploit. Flyers ignore terrain → no anti-air-skip exploit.
- **Co-op naturally specializes**: digger / sniper / runner roles emerge from weapon loadout without forced classes.
- **Replay value from seeds**: every wave is a fresh maze. Same wave 3 plays differently each run.
- **Identity is sharp**: "snake escort through underground labyrinth" is a one-line pitch nobody else owns.

---

Next step: lock the open decisions, then v1 scope = waves 1–3 only (walkers + flyers, no drillers, no hard rock, no buried bombs). Get the heartbeat right, then layer.
