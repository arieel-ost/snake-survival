# Scrolling Core Convoy - Codex Game Design

## Short Pitch

A scrolling convoy-defense roguelite where flying or rolling snakes escort a fragile core through a hostile moving world. The snake formation is weapon, shield, cargo system, and liability.

The core hook:

> Build a strange snake convoy, protect the core, survive escalating scrolling routes, extract, upgrade, repeat.

## Why This Direction

The static nest idea risks turning into circling and camping. A crawling map solves that naturally: the world keeps moving, so the player must keep reshaping the formation.

This direction keeps the best parts of snake tower defense:

- snake body as weapon platform,
- snake body as shield,
- segment upgrades,
- wave pressure,
- route planning,
- co-op roles,
- survival tension.

It also adds a clearer commercial fantasy:

- a visible moving core,
- a convoy under attack,
- obstacles and enemies scrolling into view,
- dramatic saves when the core is exposed,
- readable trailer moments.

## Design Goal

Make the player ask:

> How do I shape and protect this convoy long enough to reach the next checkpoint?

The game should feel like an action-arcade convoy game first, with tower-defense decisions expressed through formation, body segments, lane choice, and upgrade drafting.

## Core Loop

1. **Choose Loadout**
   Pick a core type, snake type, and starting segment module.

2. **Enter The Crawl**
   The map scrolls horizontally, diagonally, or along a set route. The core moves with the convoy.

3. **Shape Formation**
   Snake bodies shield the core, cover lanes, carry weapons, and collect resources.

4. **Survive Threats**
   Blocks, turrets, swarms, mines, gates, and moving enemies force the formation to change.

5. **Harvest**
   Food, repairs, currency, and module pickups appear in risky side lanes or ahead of the convoy.

6. **Draft Upgrades**
   At checkpoints or after set pieces, choose new body modules, core upgrades, and mutations.

7. **Extract Or Boss**
   Survive a route finale, boss, or extraction event, then spend rewards.

## Core Behavior

The core should not be manually dragged all the time. Constant towing risks making movement feel awkward and constrained.

Recommended base rule:

- The core auto-scrolls forward at convoy speed.
- Snakes can orbit, shield, nudge, or briefly tether-pull it.
- The core has shield/armor layers, not instant failure.
- Core damage creates consequences: shield break, exposed weak point, dropped cargo, speed loss, or emergency repair objective.
- Snakes can physically intercept bullets and enemies before they hit the core.

The core should be vulnerable enough that formation matters, but forgiving enough that damage feels recoverable.

## Movement Model

Prototype this first as horizontal scrolling.

- World scrolls from right to left.
- Core stays in a visible convoy zone around the left/middle of the screen.
- Snakes move freely within the play area while the world crawls.
- Falling too far behind causes tether pull, damage, or reduced weapon power.
- Moving ahead is useful for scouting, clearing blocks, and collecting resources.

Later variants:

- vertical climb,
- diagonal routes,
- circular orbit maps,
- branching paths,
- boss arenas where scrolling temporarily slows or loops.

## Body As Convoy System

Snake body segments should be useful in several ways:

- **Shield**: absorb or deflect bullets before they hit the core.
- **Weapon Platform**: carry turrets, lasers, cannons, frost emitters, repair nodes.
- **Wall**: brace temporarily to block a lane or slow enemies.
- **Collector**: reach risky pickups without moving the core.
- **Cargo**: carry resources or unstable modules.
- **Liability**: longer body gives power but is harder to steer and easier to damage.

Longer snake should mean more potential and more responsibility, not pure upside.

## Segment Modules

Each weaponized body segment can hold one module.

| Module | Role | Gameplay Use |
|--------|------|--------------|
| Pea Turret | Basic DPS | Reliable early defense |
| Shield Scale | Protection | Blocks bullets and rams |
| Frost Emitter | Control | Slows swarms near the core |
| Laser Spine | Lane damage | Rewards straight formation lines |
| Cannon Pod | Burst | Clears brutes and blockers |
| Repair Node | Support | Repairs core or nearby segments |
| Collector Hook | Economy | Pulls pickups from risky lanes |
| Booster | Movement | Helps reposition the convoy |
| Spike Scale | Contact damage | Punishes rushers and sappers |
| Cargo Pod | Reward | Carries bonus currency but is fragile |

The player should see the convoy transform from a tiny snake into a strange weaponized serpent train.

## Preserving Tower-Defense Identity

This cannot become only a scrolling shooter.

Tower-defense identity comes from:

- visible enemy spawn warnings,
- route/lane decisions,
- segment loadout choices,
- convoy formation,
- timed waves,
- tradeoffs between damage, shielding, economy, and repair,
- set-piece chokepoints,
- enemies that test specific defensive layouts.

Good threats ask formation questions:

- Can I block this lane?
- Should I send the head forward to destroy that turret?
- Should I shield the core or collect the repair pickup?
- Do I need burst damage, slow, or armor here?

Avoid making the main skill manual aiming. Weapons should mostly auto-fire so the player focuses on positioning.

## Anti-Passive Rules

Scrolling already prevents camping, but the game still needs pressure against static optimal formations.

- **Convoy Zone**
  The core has a visible active zone. Snake modules lose power outside it.

- **Rear Pressure**
  Hazards, enemies, or collapsing terrain erase old safe space.

- **Forward Rewards**
  Repairs, currency, route switches, and modules appear ahead or in risky side lanes.

- **Overheat**
  Weapon segments lose efficiency if firing too long from one position, but gain a short bonus after repositioning.

- **Obstacle Deadlines**
  Gates, blockers, beams, minefields, and bridges require decisions before the screen reaches them.

- **Enemy Adaptation**
  Repeated static blocking triggers sappers, artillery, EMP units, burrowers, or shield-breakers.

## Enemies

Enemies should test formations, not only DPS.

| Enemy | Purpose | Player Response |
|-------|---------|-----------------|
| Swarmer | Tests area coverage | Use frost, spikes, or body blocking |
| Runner | Targets core directly | Guard lanes and intercept |
| Brute | Slow high-HP pressure | Sustain fire with good formation |
| Sapper | Attacks body segments | Defend valuable modules |
| Shieldbearer | Protects packs | Attack from side or break shield |
| Artillery | Shoots over lanes | Dive forward or move core |
| EMP Drone | Disables modules | Prioritize quickly |
| Pickup Thief | Steals resources | Creates risk/reward chase |
| Burrower | Bypasses body shields | Keep detection/support near core |
| Boss | Set-piece threat | Forces temporary formation redesign |

## Obstacles And Route Features

Use terrain to create decisions.

- breakable debris,
- turret nests,
- mine rows,
- crusher gates,
- narrow bridges,
- hazard lanes,
- repair stations,
- switch gates,
- resource side pockets,
- moving blocks,
- destructible walls,
- boss doors.

Important: every obstacle should have at least two responses when possible:

- dodge,
- shield,
- destroy,
- route around,
- take damage for reward,
- send one player ahead.

## Solo Mode

Solo should be the first target. It is easier to tune and easier to pitch on itch.io.

Solo rules:

- One snake escorts one core.
- Core has a weak built-in auto turret.
- Early waves are slower and more readable.
- Enemy counts scale by lane width and role count, not only HP.
- The player gets planning windows at checkpoints.
- Modules auto-fire.
- Optional stance controls can help:
  - tight follow,
  - spread shield,
  - forward scout,
  - guard core.

Solo fantasy:

> I am the ace escort pilot, shaping a living weapon around a fragile core.

Solo should not feel like doing four jobs at once.

## Co-Op Mode

Co-op should come after the solo loop feels good.

Avoid making co-op depend on perfect coordination. Roles should emerge naturally.

Possible roles:

- **Point Player**: clears blocks and turrets ahead.
- **Bodyguard**: stays close to the core and blocks shots.
- **Harvester**: risks side lanes for food and modules.
- **Disruptor**: dives into spawners and artillery.
- **Support**: repairs core, revives players, triggers shields.

Co-op mechanics:

- Two snakes overlapping shield fields create a stronger barrier.
- Parallel bodies create electric lanes.
- A player can tether-pull the core while another blocks.
- Head-to-tail contact transfers repair energy.
- Dead players respawn as small support drones until the next checkpoint.

Friendly collision should be readable but not constantly punishing.

## Route And Run Structure

Recommended run structure:

1. **Launch**
   Pick core/snake/loadout.

2. **Route Segment**
   2-4 minutes of scrolling threats and pickups.

3. **Checkpoint Draft**
   Choose one of three upgrades, repair, and optionally reroute.

4. **Route Choice**
   Safe lane, resource lane, boss lane, rescue lane, or shortcut.

5. **Set Piece**
   Turret room, bridge, swarm tunnel, minefield, or mini-boss.

6. **Extraction**
   Survive a final push and bank rewards.

Target run length:

- prototype: 5-8 minutes,
- itch.io demo: 12-20 minutes,
- Steam version: 20-35 minutes.

## Upgrade Economy

Build variety should drive replayability.

Upgrade categories:

- **Core**
  more shield, repair pulse, turret, cargo capacity, emergency blink, magnet.

- **Snake Body**
  length, armor, faster turning, segment health, tether strength.

- **Weapons**
  new modules, fire rate, range, element, piercing, cooldown reduction.

- **Economy**
  collector hooks, bonus cargo, better drops, route rewards.

- **Support**
  revive drone, shield burst, repair aura, slow field.

Use limited module slots. The player should choose between damage, protection, utility, and economy.

## Core Types

Different cores can create different runs.

| Core | Identity | Tradeoff |
|------|----------|----------|
| Egg Cluster | Fragile but high reward | Needs shielding |
| Reactor | Powerful turret | Overheats under damage |
| Mobile Forge | Better upgrades | Slower convoy speed |
| Cursed Relic | Strong mutations | Attracts harder enemies |
| Seed Ark | Repairs over time | Weak to fire/hazards |

## Snake Archetypes

Keep controls simple, but let archetypes change strategy.

| Snake | Identity | Tradeoff |
|-------|----------|----------|
| Flying | Agile | Fragile body |
| Rolling | Armored | Wider turns |
| Magnetic | Pulls pickups | Weaker weapons |
| Spined | Contact damage | Poor support |
| Engineer | Better modules | Slower growth |

Do not add complex movement modes until the base convoy is fun.

## Visual And Trailer Goals

The game must read instantly in a GIF.

Trailer moments to design for:

- small snake escorting a glowing core,
- segment modules snapping onto body,
- a swarm hitting the convoy,
- snake body blocking a huge beam,
- core shield breaking and being saved at the last second,
- player diving forward to destroy a turret,
- long upgraded serpent train crossing a hostile battlefield,
- boss tearing segments away while the player reforms formation.

Avoid visual clutter. The player must always understand:

- where the core is,
- what will hit it,
- which segments are damaged,
- what pickups matter,
- where the route is going.

## What To Avoid

- Pure escort frustration where core damage feels unavoidable.
- Generic auto-shooter where the snake body does not matter.
- Manual dragging as the default core interaction.
- Co-op-first complexity before solo is fun.
- Huge open maps that dilute the convoy fantasy.
- Too many enemy types at once.
- Upgrades that are only invisible stat bumps.
- Long runs before the game proves the hook.

## Minimum Prototype

Build only enough to test whether this direction is fun.

Required prototype:

1. Horizontal scrolling arena.
2. One snake and one auto-scrolling core.
3. Core shield/HP and visible damage feedback.
4. Snake body blocks bullets/enemies and can lose segments.
5. One body-mounted auto-fire weapon.
6. Obstacles scrolling from the right.
7. One stationary telegraphed turret.
8. One enemy that rushes the core.
9. Pickups in risky positions away from the safest path.
10. Short 3-5 minute route with extraction or mini-boss.

Success criteria:

- The player moves because the world demands it, not because a rule says so.
- Protecting the core feels heroic, not annoying.
- Snake body positioning clearly matters.
- Pickups create real risk/reward decisions.
- The game is understandable in one screenshot or GIF.
- Solo feels complete before adding co-op.

## Recommendation

This direction is stronger than static nest defense for a first commercial prototype.

It solves the camping problem, gives the game a moving visual identity, improves solo play, and creates better trailer moments.

Best next design target:

> A solo-first scrolling convoy-defense prototype where the core auto-crawls, the snake body shields and carries weapons, and the player survives by shaping a moving formation through hazards and enemy waves.

## Implemented Prototype Snapshot

The current `codex/defend-nest-prototype` worktree now has a first version of this direction:

- horizontal route crawl,
- left-side auto-convoy core,
- no edge wrapping,
- right-side enemy, obstacle, pickup, and turret pressure,
- snake body intercepts enemy projectiles before the core,
- body/enemy contact damages both sides,
- route progress replaces static wave progress in the HUD,
- solo start works with WASD,
- the route can be completed by reaching the route distance goal.

This is still a mechanics prototype, not a balanced game. The next test should focus on whether active movement and shielding feel better than the static nest loop.
