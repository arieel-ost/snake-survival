# Snake Nest Defense - Codex Game Design

## Short Pitch

A local co-op snake-defense roguelite where your growing body becomes the maze, the wall, and the weapon platform. Slither out for resources, coil paths for the swarm, mount living towers on your spine, then shed and rebuild before the next wave hits.

The commercial hook is not just "snake plus tower defense." The hook is:

> Your body is the maze.

## Design Goal

Make snake movement, tower placement, maze design, and survival all come from one action: routing the snake body through the arena.

The player should not feel like they are circling a nest. The player should feel like they are spending a living body to shape enemy paths, create firing lanes, and buy time.

## Core Loop

1. **Forage**
   Players leave the nest area to collect fruit, weapon seeds, repair nectar, and mutation resources.

2. **Grow**
   Food increases body length. More body means more maze material, more weapon slots, and more risk.

3. **Shape**
   The snake body blocks or slows enemies, creating temporary lanes and kill corridors.

4. **Defend**
   Enemies push toward the nest. Body-mounted weapons fire automatically while players route, intercept, and repair weak points.

5. **Shed**
   After each wave, part of the old body-maze decays, gets eaten, or is converted into upgrades. Players cannot keep one perfect bunker forever.

6. **Mutate**
   Between waves, the team chooses upgrades: longer body, stronger wall segments, better weapon nodes, nest healing, special movement, or co-op synergies.

## Primary Fantasy

The player draws a living maze under pressure.

Good play looks like:

- leaving the nest to gather growth,
- returning before enemies arrive,
- bending enemy paths through armed body segments,
- opening emergency gaps when pressure builds,
- sacrificing tail sections to protect the nest,
- rebuilding a new layout next wave.

Bad play should be:

- sitting in a ring around the nest,
- ignoring pickups,
- trying to create a permanent wall,
- growing without a pathing plan,
- blocking teammates without creating value.

## The Nest

The nest is the emotional anchor and lose condition, not the whole game.

- The nest sits near the center of the map.
- Enemies generally want to reach it.
- If the nest reaches 0 HP, the run ends.
- The nest has visible HP and damage feedback.
- The nest can be repaired, but repair resources spawn away from it.

The nest should pull players back, while resources and threats pull players outward.

## Body As Maze

Snake body segments are temporary living walls.

Recommended base rule:

- Enemies path around snake body when a valid path exists.
- If no valid path exists, enemies chew through body segments instead of getting stuck.
- Body segments are useful but vulnerable.
- Weapon segments are especially valuable and risky because enemies can attack them.

This makes body length a resource, not pure upside.

## Anti-Camping Rules

The game must explicitly prevent "wrap the nest and wait."

Use several of these together:

1. **Nest Access Rule**
   The nest must always have at least two open approach lanes. If a move fully seals the nest, the blocking segment becomes soft/passable or the nest begins overheating.

2. **Chew-Through Rule**
   If enemies cannot path to the nest, they attack the nearest body segment. After enough damage, that segment breaks and opens a breach.

3. **Nest Heat**
   Body segments too close to the nest build heat. A tight ring around the nest causes the nest to lose repair efficiency, spawn fewer rewards, or take heat damage.

4. **Outer Resource Economy**
   Growth, upgrades, repairs, and weapon seeds spawn outside the nest area. Camping means falling behind.

5. **Pressure Enemies**
   Certain enemies punish static layouts:
   - **Chewer**: eats body walls quickly.
   - **Burrower**: ignores body walls and emerges near the nest.
   - **Bomber**: explodes when blocked too long.
   - **Charger**: breaks through straight wall lines.
   - **Flyer/Ghost**: bypasses maze rules but is vulnerable to specific weapons.

6. **Shed Phase**
   Old body-wall structures decay or retract after waves, forcing fresh layouts.

## Combat

Weapons are mounted on body segments and fire automatically.

The interesting decision is not aim. It is body routing.

- Long corridors increase weapon uptime.
- Curves can keep enemies in range longer.
- Tight rings have poor coverage and trigger anti-camping pressure.
- Weapon nodes near the front are easier to aim but riskier.
- Weapon nodes near the tail are safer but may not cover new threats.

Weapon examples:

| Weapon | Role | Maze Interaction |
|--------|------|------------------|
| Pea | Basic DPS | Reliable early defense |
| Frost | Control | Slows enemies in corridors |
| Laser | Lane damage | Rewards straight path layouts |
| Cannon | Breach control | Clears clustered enemies chewing walls |
| Lightning | Chain | Rewards grouped enemies in maze bends |
| Flame | Damage over time | Strong in long corridors |
| Rocket | Emergency | Breaks heavy enemies or blocked pressure points |

## Enemies

Every enemy should force a different body-shaping response.

| Enemy | Purpose | Player Response |
|-------|---------|-----------------|
| Runner | Tests gaps | Intercept early or slow with curves |
| Tank | Tests DPS | Route through long weapon exposure |
| Chewer | Attacks walls | Defend or sacrifice segments |
| Shooter | Punishes camping | Keep moving, use cover, kill quickly |
| Bomber | Punishes tight clusters | Open space, lure away, kill at range |
| Splitter | Punishes sloppy splash | Use control or isolate |
| Burrower | Anti-ring | Keep patrol near nest, use detection weapon |
| Boss | Changes rules | Forces redesign of the maze |

Avoid enemies that only mean "more HP." Each enemy needs a behavior reason.

## Solo Mode

Solo must be a complete game, not a weaker co-op mode.

Solo design principles:

- One snake, simple controls, auto-firing weapons.
- Slower early waves and clear spawn telegraphs.
- Fewer simultaneous enemy types.
- Strong planning windows between waves.
- Optional path preview so the player understands where enemies will go.
- Nest has a weak built-in pea turret so the player can leave briefly.

Solo fun:

> Can I draw a good enough living maze, leave to gather upgrades, and return before the next breach?

Solo should not require micromanaging towers. The player steers, grows, routes, and chooses upgrades.

## Co-Op Mode

Co-op should create roles without forcing rigid classes.

Natural roles:

- **Router**: shapes lanes and redirects enemies.
- **Forager**: collects food, repairs, and weapon seeds.
- **Interceptor**: handles runners, burrowers, and emergencies.
- **Builder**: focuses on long body and weapon-heavy routes.

Co-op mechanics worth exploring:

- Crossing two snake bodies creates a temporary electric gate.
- Parallel snake bodies create a zap lane.
- Head-to-tail contact transfers repair energy or revives a dead player.
- One player can hold a breach while another gathers repair nectar.
- Shared upgrade choices create team strategy between waves.

Friendly collision should be readable and funny, but not constantly run-ending.

## Wave Structure

Recommended wave rhythm:

1. **Planning Window**
   Short pause. Show enemy spawn lanes and resource zones.

2. **Forage Start**
   Food and weapon seeds appear away from the nest. Players decide how far to risk.

3. **Enemy Push**
   Enemies start moving toward the nest through predicted lanes.

4. **Breach Pressure**
   Chewers, runners, or shooters force players to adjust the living maze.

5. **Wave Clear**
   Surviving body sections either compress into armor, convert into resources, or decay.

6. **Mutation Draft**
   Pick one of three upgrades before the next wave.

## Progression

Good upgrades change how the player routes the body.

Upgrade categories:

- **Body**
  Longer body, armored scales, faster turning, temporary anchor segments.

- **Maze**
  Stronger wall segments, sticky slime trail, gates, decoy eggs, body strain reduction.

- **Weapons**
  New weapon nodes, upgraded fire rate, elemental effects, longer range.

- **Nest**
  More HP, slow aura, weak turret, repair pulse, heat tolerance.

- **Co-Op**
  revive link, shared shield, combo gates, team pickup sharing.

Avoid upgrades that are only invisible stat bumps. Prefer upgrades that change pathing, risk, or routing decisions.

## Maps

Map variation matters for replayability.

Map ideas:

- **Garden Ring**: simple central nest, good tutorial map.
- **Four Roots**: four open lanes into the nest, teaching lane control.
- **Broken Orchard**: obstacles create natural maze anchors.
- **Flooded Grid**: temporary water blocks alter routes.
- **Two Nests**: advanced mode where the team protects two objectives.

For itch.io, one strong map plus modifiers is enough. For Steam, multiple maps become important.

## Run Length

Target run length:

- itch.io prototype: 8-12 minutes.
- polished itch.io release: 12-20 minutes.
- Steam version: 20-35 minutes, plus challenge/endless modes.

The game should show its core hook within the first 60 seconds.

## Minimum Prototype To Test This Design

Build only enough to answer whether the mechanic is fun.

Required prototype:

1. Enemies path to nest while treating snake body as blocked cells.
2. If fully blocked, enemies chew through body instead of freezing.
3. Nest cannot be fully enclosed without heat or soft-wall penalty.
4. Food/repair/weapon pickups spawn outside the nest area.
5. One weapon type with clear corridor value, such as Laser or Frost.
6. One anti-wall enemy, such as Chewer or Bomber.
7. Path preview or simple arrows showing enemy route to nest.

Success criteria:

- Player does not want to simply circle the nest.
- Player leaves the nest area voluntarily to get stronger.
- Body shape visibly changes enemy movement.
- Enemies create emergency breaches.
- Solo mode feels like routing and rebuilding, not babysitting.
- Co-op creates useful division of labor.

## Current Recommendation

Do not continue with a pure "defend the nest by intercepting enemies" prototype. It risks becoming rotation/camping.

The better direction is:

> Venture out, grow, route enemies with your body, survive the wave, mutate, shed, and rebuild.

The nest should remain, but the main game is mobile maze defense. The snake body is not just HP or a turret rack. It is temporary level geometry under attack.

