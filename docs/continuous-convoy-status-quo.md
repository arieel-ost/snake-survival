# Continuous Convoy Status Quo

Date: 2026-05-04

## Current Prototype Identity

The current best-feeling direction is no longer the static defend-nest game. It is a continuous arcade convoy-defense prototype:

> Escort a fragile core with a weaponized snake body. Every hit costs your tail.

The prototype is playable in the default **Continuous Pixi** mode. The older grid convoy remains available through the **Grid Convoy** mode switch for comparison.

## What Is Working

- Smooth continuous movement feels better than the grid movement for this idea.
- The core creates a readable escort objective.
- The snake body has a meaningful role:
  - shield against enemies,
  - shield against hostile projectiles,
  - weapon platform,
  - health/body economy.
- Damage now comes from the tail, so the body is not cut apart in the middle.
- Pickups are clearer after adding icons and a legend.
- The run starts in a ready state instead of killing the core before the player acts.
- Ongoing spawns make the prototype playable beyond the first few seconds.

## Current Core Loop

1. Press Start or move to begin.
2. Escort the core as it crawls forward.
3. Use the snake body to intercept enemies and hostile shots.
4. Collect pickups ahead of the convoy.
5. Mounted weapons auto-fire from body segments.
6. Losing body means losing tail length and possibly future weapon capacity.
7. Survive as long as possible while score and distance increase.

## Implemented Continuous Mechanics

### Core

- The core moves forward automatically.
- The camera follows a blend of the core and snake head.
- Core HP is shown in the HUD.
- Hostile projectiles and enemies damage the core if not intercepted.

### Snake Body

- The snake uses continuous directional controls.
- Body segments follow the head with rope-like spacing.
- Body segments intercept enemies and hostile projectiles.
- Interception removes the threat/projectile.
- If shield stacks are available, shield absorbs the interception damage.
- Otherwise damage removes one tail segment.

### Weapons

- The first body segment starts with a `pea` weapon.
- Weapon pickups can mount more guns onto body segments.
- Current weapon kinds:
  - `pea`
  - `frost`
- Weapons auto-target enemies in range.
- Friendly projectiles damage enemies and award score on kill.

### Pickups

Current pickup types:

- `food`: grows body.
- `weapon`: mounts a weapon.
- `shield`: gives shield stacks.
- `fireSpeed`: temporarily increases weapon fire rate.

In-world pickup icons and the HUD legend now explain these effects.

### Enemies

Current enemy types:

- `chaser`: basic core-seeking enemy.
- `shooter`: fires hostile projectiles at the core.
- `brute`: slower and tougher enemy.

The run director keeps spawning enemies and pickups ahead of the convoy, with a basic distance-based difficulty ramp.

## Current Controls

- WASD or arrows: steer toward that screen direction.
- Release movement: low forward crawl.
- Space: true brake.
- Shift: dash.

The current movement model steers toward screen directions but keeps worm-like momentum through analog turn strength, speed easing, and a low crawl when input is released.

## Agentic / Headless Support

The continuous sim is framework-independent and can run without Pixi, React, MobX, DOM, or Canvas.

Current scripts:

```bash
pnpm agent:continuous:test
pnpm agent:continuous:demo
```

The tests cover:

- deterministic world creation,
- movement,
- route progression,
- long-run spawning,
- pickups,
- weapons,
- enemy projectiles,
- body interception,
- tail damage,
- snapshots,
- agent observations.

The next useful agent script would be:

```bash
pnpm agent:continuous:eval
```

It should compare policies such as idle, forward-only, core guard, pickup greed, enemy hunter, random, and balanced heuristic.

## Current Design Assessment

### Strongest Hook

The strongest hook is:

> The snake body is the escort shield and weapon platform, and damage consumes your tail.

This is more compelling than "snake plus tower defense" because it is visible, physical, and easy to understand in a GIF.

### Most Promising Moment

The most promising moment is steering the snake body between the core and incoming danger, blocking the shot/enemy, and seeing the tail pay the cost.

### Main Risk

The main risk is that optimal play becomes hovering near the core forever. The game needs enough pressure to make the player leave safety for pickups, positioning, and weapon value.

### Secondary Risk

Weapons currently auto-fire and are not yet a deep formation decision. The next design step should make body shape affect weapon performance more clearly.

## Highest-Priority Next Design Questions

1. **Can core camping be beaten?**  
   If staying near the core is always best, the convoy fantasy becomes static defense.

2. **Do pickups create real risk/reward?**  
   Pickups should pull players away from perfect defense at meaningful moments.

3. **Does weapon placement matter?**  
   The player should care where weapons sit on the body, not only how many guns exist.

4. **Is tail loss visible enough?**  
   Tail damage is mechanically correct, but it should become emotionally and visually obvious.

5. **What makes the first two minutes evolve?**  
   The first pattern is body shielding. The second pattern should be formation/weapon positioning.

## Recommended Next Prototype Changes

### 1. Add Tail-Loss Feedback

Make body damage obvious:

- short tail pop animation,
- small damage text,
- body-loss sound,
- brief red pulse on the snake,
- HUD event such as `Tail lost blocking shot`.

Validation:

- A new player should explain why the body shrank after one hit.

### 2. Add Agent Evaluation

Create `pnpm agent:continuous:eval`.

Compare:

- idle,
- forward-only,
- core guard,
- pickup greed,
- enemy hunter,
- random,
- balanced heuristic.

Metrics:

- distance,
- score,
- core HP,
- pickups collected,
- enemies killed,
- body lost,
- weapon count,
- interceptions,
- cause of death.

Validation:

- balanced play should beat simple strategies.
- idle and forward-only should fail quickly.
- core guard should survive but score/progress worse than balanced play.

### 3. Make Weapon Positioning Matter

Prototype one directional constraint:

- mounted guns fire from the segment's local orientation,
- or guns have side/forward arcs,
- or weapon range is stronger when the body is stretched/formed well.

Validation:

- better body positioning should improve kill rate and reduce core damage.

### 4. Add Anti-Camping Pressure

Prototype a threat that punishes dense core hugging:

- artillery shot at the core area,
- enemy that bypasses body if too close,
- pickup value that decays if ignored,
- danger lane that forces moving away from the core.

Validation:

- `CoreGuardAgent` should no longer be obviously dominant.

## Current Technical Foundation

The current architecture direction remains good:

- Vite + React shell,
- PixiJS renderer,
- MobX run/HUD state,
- plain TypeScript simulation,
- headless agent adapter,
- snapshot-friendly network boundaries.

Important rule:

> Pixi renders; MobX mirrors high-level state; the simulation owns gameplay truth.

## Verification Status

Last verified before this document:

```bash
pnpm agent:continuous:test
pnpm agent:test
pnpm lint
pnpm build
```

All passed. The build still reports the expected Pixi bundle-size warning.
