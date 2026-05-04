# Snake Co-Op — Game Design

## Concept

1-3 player local co-op snake game with tower defense elements. Players control snakes on a shared grid, collect fruit, and fight waves of enemies using auto-firing weapons attached to their snake bodies.

## Core Loop

1. **Defend the nest** — A 2x2 nest sits in the center of the grid. Enemies path toward it and damage it on contact.
2. **Move** — Each snake moves on a 26x26 grid (CELL=25px, 650px canvas). Wraps around edges.
3. **Eat fruit** — Collect fruit to earn points and trigger effects (grow, speed, heal, debuffs).
4. **Kill enemies** — Weapons on snake bodies auto-fire at nearby enemies, making the snake body a moving tower line.
5. **Earn weapons** — Some enemy kills spawn a weapon pickup on the map.
6. **Advance waves** — Clear every hostile wave target before the nest falls. 10 waves total.

## Defend-Nest Prototype

- The nest is the defended objective and has shared team HP.
- Enemies primarily move toward the nest instead of chasing player heads.
- Contact with a snake still damages both the snake and enemy, so players can intercept or body-block.
- Enemy projectiles can damage the nest.
- Snakes cannot move through the nest cells.
- Single player works as an interceptor/orbit role: enemies attack the nest, while the solo snake routes around it and uses body-mounted weapons to create a moving perimeter.
- Wave 1 avoids bombs, barriers, and static towers so the objective is readable before extra hazards appear.

## Players

| Player | Color  | Controls         |
|--------|--------|------------------|
| P1     | Orange | Arrow keys       |
| P2     | Blue   | W A S D          |
| P3     | Green  | Numpad 8 4 5 6   |

- The start screen selects how many snakes are active: 1, 2, or 3.
- Only selected players spawn, receive controls, count in the HUD, and count for game over.
- If exactly one player is selected, that snake uses WASD instead of arrow keys.
- More selected players increase fruit spawns.
- More selected players also slightly increase the amount of food on the field.
- Each snake starts with 5 segments, 4 health, and 1 Erbse (pea shooter) weapon on segment 1.
- Enemy damage reduces health first. At 0 health the snake loses one tail block and health refills. If only the head is left, the player dies.
- Death = all tail blocks lost. Dead players respawn at next wave with 5 segments + Erbse.
- Game over when all selected snakes are dead simultaneously.

## Weapons

Weapons are installed onto **empty body segments** on the snake. They move with the snake, trail behind the head, and auto-fire at the nearest enemy in range. Main segments show a turret (circle + barrel), sub-segments show a ring.

| Weapon  | Seg | Damage | Rate   | Special              | Unlocks |
|---------|-----|--------|--------|----------------------|---------|
| Erbse   | 1   | 1      | 350ms  | —                    | Wave 1  |
| Doppel  | 1   | 1      | 250ms  | Double shot          | Wave 2  |
| Laser   | 2   | 2      | 600ms  | Pierce               | Wave 3  |
| Kanone  | 3   | 5      | 1100ms | Splash (1.5 cells)   | Wave 5  |
| Frost   | 1   | 1      | 450ms  | Slows enemies        | Wave 2  |
| Rakete  | 4   | 6      | 1800ms | Homing + splash      | Wave 7  |
| Blitz   | 2   | 2      | 300ms  | Chain (2 targets)    | Wave 5  |
| Flamme  | 2   | 1      | 80ms   | DOT (burn)           | Wave 3  |

- Weapon pickups are collected from the map.
- Installation scans from the head outward: segment 1, then 2, then 3, etc.
- A weapon only installs when enough empty body blocks are available.
- Hard invariant: after every movement, growth, shrink, or damage event, all weapon cells are packed from the head toward the tail. Weapons must never drift into the tail while earlier body cells are empty.
- Most weapons prioritize enemies and static towers. Laser, Kanone, and Rakete prioritize barriers first, then hostile targets if no barrier is in range.

## Enemies

Enemies spawn from screen edges in waves. They chase the nearest snake.

| Enemy    | HP | Speed | Special                        |
|----------|----|-------|--------------------------------|
| Kriecher | 2  | 1.0   | Basic melee                    |
| Schuetze | 3  | 0.5   | Shoots projectiles             |
| Panzer   | 8  | 0.3   | Tanky hexagon                  |
| Schwarm  | 1  | 1.6   | Fast, low HP                   |
| Riese    | 20 | 0.2   | Boss, shoots, large            |
| Bomber   | 4  | 0.7   | Explodes on death (2.5 cells)  |
| Geist    | 3  | 0.9   | Phases in/out (invulnerable)   |
| Splitter | 5  | 0.45  | Splits into 2 Kriecher on death|
| Nacht-Einhorn | 42 | 0.26 | Boss after wave 3, shoots hard |

- A small opening group spawns at the start, then the rest of the finite enemy queue trickles in on a timer.
- Enemies keep spawning throughout the wave until the wave enemy queue is empty.
- The wave finishes only after the queued enemies and static enemy towers have all spawned and been destroyed.
- After wave 3, wave 4 starts with the Nacht-Einhorn boss: a black/purple evil unicorn with red eyes.
- During the boss wave, no extra enemy towers spawn.
- Strong enemy kills and tower kills can sometimes drop weapon pickups or a temporary power pickup.
- Power pickups grant either a temporary shield or a temporary fire-speed boost.
- Contact with a snake deals 1 damage (removes 1 tail segment).
- Weapon pickup drop chance: low flat chance per kill, no guaranteed drops.

## Barriers

- Gray barriers spawn on the grid at wave start.
- Barriers keep spawning during the wave.
- Barriers show a red X so they read as blocking danger cells.
- They are attackable and have health bars.
- Running into a barrier damages the snake and the barrier, but does not move the snake into that cell.

## Static Enemy Towers

- Enemy towers are stationary hostile turrets on grid cells.
- They spawn during the wave from a finite per-wave tower budget.
- They shoot at the nearest living snake and can be destroyed by player weapons.
- Static enemy towers count as hostile wave targets.

## Fruit

| Fruit        | Points | Effect                          |
|--------------|--------|---------------------------------|
| Apfel        | 1      | None                            |
| Banane       | 1      | Speed buff (5s)                 |
| Traube       | 3      | Bonus: all OTHER snakes grow    |
| Orange       | 2      | None                            |
| Kirsche      | 1      | Grow (+1 segment)               |
| Zitrone      | 1      | Slow movement (5s, debuff)      |
| Blaubeere    | 1      | Shrink (lose 2 segments)        |
| Wassermelone | 2      | Grow (+3 segments)              |
| Herz         | 0      | Heal (+3 to self, +1 to others) |

## Hazards

- **Bombs** spawn on the grid with a visible timer. Touching one = instant death.
- **Barriers** and **enemy towers** occupy grid cells and can be shot or rammed.
- Bomb spawn rate increases with wave number.

## Wave Progression

- 10 waves total. Score does not advance waves.
- Speed increases each wave: `max(75, 150 - (wave-1) * 8)` ms per tick.
- Enemy count per wave: `8 + wave * 4`, plus a finite static tower budget.
- Wave 4 adds the Nacht-Einhorn boss as an extra required target.
- After each cleared wave, surviving snakes compress their tail into a stronger block that is harder to break.
- Higher waves unlock harder enemy types and better weapon drops.
- Completing all 10 waves = victory.
- The displayed "Neuer Wellen-Rekord" appears only when the player reaches a higher wave than the stored best wave.

## Technical Notes

- Grid-based snake movement, pixel-based enemies/projectiles.
- Game state is a mutable object passed to pure functions (not React state).
- React handles overlays, HUD (~10fps throttled), and canvas ref only.
- Game loop runs via `requestAnimationFrame` at 60fps.
- Snake ticks happen at `speed` interval (150ms base), smooth updates every frame.
