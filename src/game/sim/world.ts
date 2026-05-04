import { angleDelta, angleTo, clamp, createRng, distance } from './math.ts';
import type {
  AgentObservation,
  BodySegment,
  EnemyState,
  FormationMode,
  GameEvent,
  PickupState,
  PlayerInput,
  ProjectileState,
  SnakePlayer,
  StepResult,
  TacticalObservation,
  World,
  WorldConfig,
  WorldSnapshot,
} from './types.ts';

const BUFF_DURATION_MS = 5000;
const PLAYER_ACCELERATION = 420;
const PLAYER_DECELERATION = 560;
const PLAYER_BRAKE_DECELERATION = 920;
const FORMATION_MIN_SPACING = 0.55;
const FORMATION_MAX_SPACING = 2.35;

const WEAPON_SPECS = {
  pea: {
    range: 190,
    damage: 1,
    cooldownMs: 360,
    projectileSpeed: 360,
    radius: 4,
    color: '#7be66f',
  },
  frost: {
    range: 210,
    damage: 1,
    cooldownMs: 520,
    projectileSpeed: 310,
    radius: 5,
    color: '#72d7ff',
  },
} as const;

const DEFAULT_CONFIG: WorldConfig = {
  width: 960,
  height: 540,
  routeLength: 30000,
  coreSpeed: 34,
  snakeSpeed: 128,
  snakeTurnRate: Math.PI * 1.35,
  segmentSpacing: 18,
  spawnInitialThreats: true,
  enemySpawnBaseMs: 1800,
  pickupSpawnBaseMs: 2600,
  maxEnemies: 9,
  maxPickups: 7,
};

function cloneBody(body: BodySegment[]): BodySegment[] {
  return body.map(segment => ({ ...segment }));
}

function cloneEnemies(enemies: EnemyState[]): EnemyState[] {
  return enemies.map(enemy => ({ ...enemy }));
}

function clonePickups(pickups: PickupState[]): PickupState[] {
  return pickups.map(pickup => ({ ...pickup }));
}

function cloneProjectiles(projectiles: ProjectileState[]): ProjectileState[] {
  return projectiles.map(projectile => ({ ...projectile }));
}

function random(world: World) {
  const rng = createRng(world.rngState);
  const value = rng.next();
  world.rngState = rng.getState();
  return value;
}

function clonePlayer(player: SnakePlayer): SnakePlayer {
  return {
    ...player,
    head: { ...player.head },
    body: cloneBody(player.body),
    buffs: { ...player.buffs },
  };
}

function makeInitialBody(headX: number, headY: number, spacing: number): BodySegment[] {
  return Array.from({ length: 6 }, (_, index) => ({
    x: headX - spacing * (index + 1),
    y: headY,
    radius: 8,
    weapon: index === 0 ? { kind: 'pea', cooldownMs: 0, angle: 0 } : null,
  }));
}

function spawnInitialEnemy(rng: ReturnType<typeof createRng>, config: WorldConfig, index: number): EnemyState {
  const y = 90 + rng.next() * (config.height - 180);
  const roll = rng.next();
  const kind: EnemyState['kind'] = roll > 0.78 ? 'brute' : roll > 0.52 ? 'shooter' : 'chaser';
  const hp = kind === 'brute' ? 7 : kind === 'shooter' ? 3 : 2;
  const speed = kind === 'brute' ? 36 : kind === 'shooter' ? 32 : 54 + rng.next() * 22;
  return {
    id: `enemy-${index}`,
    kind,
    x: config.width * (0.72 + rng.next() * 0.2),
    y,
    vx: 0,
    vy: 0,
    hp,
    maxHp: hp,
    radius: kind === 'brute' ? 18 : kind === 'shooter' ? 14 : 13,
    speed,
    fireCooldownMs: kind === 'shooter' ? 250 + rng.next() * 500 : 0,
  };
}

function spawnInitialPickup(rng: ReturnType<typeof createRng>, config: WorldConfig, index: number): PickupState {
  const kind: PickupState['kind'] = index === 0 ? 'food' : index === 1 ? 'fireSpeed' : rng.next() > 0.5 ? 'shield' : 'weapon';
  return {
    id: `${kind}-${index}`,
    kind,
    x: config.width * (0.45 + rng.next() * 0.35),
    y: 72 + rng.next() * (config.height - 144),
    radius: 12,
    weaponKind: kind === 'weapon' ? 'frost' : undefined,
  };
}

function makeEnemy(
  id: string,
  kind: EnemyState['kind'],
  x: number,
  y: number,
  speedMultiplier = 1,
): EnemyState {
  const hp = kind === 'brute' ? 7 : kind === 'shooter' ? 3 : 2;
  const baseSpeed = kind === 'brute' ? 36 : kind === 'shooter' ? 34 : 68;
  return {
    id,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    hp,
    maxHp: hp,
    radius: kind === 'brute' ? 18 : kind === 'shooter' ? 14 : 13,
    speed: baseSpeed * speedMultiplier,
    fireCooldownMs: kind === 'shooter' ? 800 : 0,
  };
}

function pickDirectorEnemyKind(world: World): EnemyState['kind'] {
  const difficulty = Math.min(1, world.routeDistance / 8000);
  const roll = random(world);
  if (roll > 0.84 - difficulty * 0.22) return 'brute';
  if (roll > 0.58 - difficulty * 0.16) return 'shooter';
  return 'chaser';
}

function pickDirectorPickupKind(world: World): PickupState['kind'] {
  const roll = random(world);
  if (roll > 0.84) return 'weapon';
  if (roll > 0.68) return 'shield';
  if (roll > 0.52) return 'fireSpeed';
  return 'food';
}

function spawnDirectedEnemy(world: World) {
  const serial = world.director.spawnSerial++;
  const kind = pickDirectorEnemyKind(world);
  const difficulty = Math.min(1, world.routeDistance / 9000);
  const x = world.core.x + world.config.width * (0.72 + random(world) * 0.28);
  const y = 56 + random(world) * (world.config.height - 112);
  world.enemies.push(makeEnemy(`enemy-run-${serial}`, kind, x, y, 1 + difficulty * 0.28));
}

function spawnDirectedPickup(world: World) {
  const serial = world.director.spawnSerial++;
  const kind = pickDirectorPickupKind(world);
  world.pickups.push({
    id: `${kind}-run-${serial}`,
    kind,
    x: world.core.x + world.config.width * (0.45 + random(world) * 0.42),
    y: 64 + random(world) * (world.config.height - 128),
    radius: 12,
    weaponKind: kind === 'weapon' ? (random(world) > 0.35 ? 'frost' : 'pea') : undefined,
  });
}

export function createWorld(seed: number, configOverrides: Partial<WorldConfig> = {}): World {
  const config = { ...DEFAULT_CONFIG, ...configOverrides };
  const rng = createRng(seed);
  const core = {
    x: config.width * 0.32,
    y: config.height * 0.5,
    hp: 10,
    maxHp: 10,
    radius: 24,
  };
  const head = {
    x: core.x + 92,
    y: core.y,
  };

  const world: World = {
    seed,
    rngState: rng.getState(),
    tick: 0,
    timeMs: 0,
    config,
    core,
    players: [{
      id: 'p1',
      head,
      angle: 0,
      speed: 0,
      radius: 10,
      formationMode: 'follow',
      body: makeInitialBody(head.x, head.y, config.segmentSpacing),
      buffs: {
        shieldStacks: 0,
        fireSpeedMs: 0,
      },
    }],
    enemies: [],
    pickups: [],
    projectiles: [],
    director: {
      enemySpawnMs: 1000,
      pickupSpawnMs: 1400,
      spawnSerial: 0,
    },
    score: 0,
    routeDistance: 0,
    routeProgress: 0,
  };

  if (config.spawnInitialThreats) {
    world.enemies = [spawnInitialEnemy(rng, config, 0), spawnInitialEnemy(rng, config, 1), spawnInitialEnemy(rng, config, 2)];
    world.pickups = [
      spawnInitialPickup(rng, config, 0),
      spawnInitialPickup(rng, config, 1),
      spawnInitialPickup(rng, config, 2),
    ];
  }

  world.rngState = rng.getState();
  return world;
}

function stepDirector(world: World, dtMs: number) {
  const difficulty = Math.min(1, world.routeDistance / 10000);
  world.director.enemySpawnMs -= dtMs;
  world.director.pickupSpawnMs -= dtMs;

  if (world.director.enemySpawnMs <= 0 && world.enemies.length < world.config.maxEnemies) {
    spawnDirectedEnemy(world);
    const jitter = 0.75 + random(world) * 0.55;
    world.director.enemySpawnMs = world.config.enemySpawnBaseMs * jitter * (1 - difficulty * 0.35);
  }

  if (world.director.pickupSpawnMs <= 0 && world.pickups.length < world.config.maxPickups) {
    spawnDirectedPickup(world);
    const jitter = 0.8 + random(world) * 0.65;
    world.director.pickupSpawnMs = world.config.pickupSpawnBaseMs * jitter;
  }
}

function cleanupRunObjects(world: World) {
  const backLimit = world.core.x - 420;
  world.pickups = world.pickups.filter(pickup => pickup.x > backLimit);
  world.enemies = world.enemies.filter(enemy => enemy.x > backLimit && enemy.y > -120 && enemy.y < world.config.height + 120);
  world.projectiles = world.projectiles.filter(projectile => projectile.x > backLimit && projectile.y > -160 && projectile.y < world.config.height + 160);
}

function findInput(inputs: PlayerInput[], playerId: string): PlayerInput {
  return inputs.find(input => input.playerId === playerId) ?? {
    playerId,
    turn: 0,
    throttle: 0,
    formation: 'follow',
  };
}

function moveBody(player: SnakePlayer, spacing: number) {
  let leader = player.head;
  for (const segment of player.body) {
    const gap = distance(leader, segment);
    if (gap > spacing) {
      const pull = (gap - spacing) / gap;
      segment.x += (leader.x - segment.x) * pull;
      segment.y += (leader.y - segment.y) * pull;
    }
    leader = segment;
  }
}

function applyFormation(world: World, player: SnakePlayer, formation: FormationMode, dt: number) {
  if (formation === 'follow' || player.body.length === 0) return;

  const ease = Math.min(1, dt * 16);
  const count = player.body.length;
  const radius = Math.max(
    world.core.radius + 64,
    (count * world.config.segmentSpacing) / Math.PI,
  );

  for (let index = 0; index < count; index++) {
    const t = count === 1 ? 0.5 : index / (count - 1);
    const angle = formation === 'circle'
      ? Math.PI * 2 * (index / count) - Math.PI * 0.5
      : -Math.PI * 0.42 + Math.PI * 0.84 * t;
    const targetX = world.core.x + Math.cos(angle) * radius;
    const targetY = world.core.y + Math.sin(angle) * radius;
    const segment = player.body[index];
    segment.x += (targetX - segment.x) * ease;
    segment.y += (targetY - segment.y) * ease;
  }
}

function preserveFormationSpacing(player: SnakePlayer, spacing: number) {
  const minGap = spacing * FORMATION_MIN_SPACING;
  const maxGap = spacing * FORMATION_MAX_SPACING;

  for (let index = 1; index < player.body.length; index++) {
    const leader = player.body[index - 1];
    const segment = player.body[index];
    const gap = distance(leader, segment);
    if (gap === 0) {
      segment.x = leader.x - spacing;
      segment.y = leader.y;
      continue;
    }

    if (gap > maxGap || gap < minGap) {
      const targetGap = clamp(gap, minGap, maxGap);
      const scale = targetGap / gap;
      segment.x = leader.x + (segment.x - leader.x) * scale;
      segment.y = leader.y + (segment.y - leader.y) * scale;
    }
  }
}

function growBody(player: SnakePlayer) {
  const tail = player.body[player.body.length - 1];
  player.body.push({ ...tail, weapon: null });
}

function stepPlayers(world: World, inputs: PlayerInput[], dt: number) {
  const routeMaxX = world.config.width + world.config.routeLength;
  for (const player of world.players) {
    const input = findInput(inputs, player.id);
    const throttle = clamp(input.throttle, 0, 1);
    const dashMultiplier = input.ability === 'dash' ? 1.45 : 1;
    const formation = input.formation ?? 'follow';
    const targetSpeed = world.config.snakeSpeed * throttle * dashMultiplier;
    const speedDelta = targetSpeed - player.speed;
    const speedRate = targetSpeed === 0
      ? PLAYER_BRAKE_DECELERATION
      : speedDelta > 0
        ? PLAYER_ACCELERATION
        : PLAYER_DECELERATION;
    const speedStep = Math.min(Math.abs(speedDelta), speedRate * dt);
    player.formationMode = formation;
    player.angle += clamp(input.turn, -1, 1) * world.config.snakeTurnRate * dt;
    player.speed += Math.sign(speedDelta) * speedStep;
    player.head.x += Math.cos(player.angle) * player.speed * dt;
    player.head.y += Math.sin(player.angle) * player.speed * dt;
    player.head.x = clamp(player.head.x, 24, routeMaxX - 24);
    player.head.y = clamp(player.head.y, 24, world.config.height - 24);
    moveBody(player, world.config.segmentSpacing);
    applyFormation(world, player, formation, dt);
    if (formation !== 'follow') {
      preserveFormationSpacing(player, world.config.segmentSpacing);
    }
  }
}

function stepBuffs(world: World, dtMs: number) {
  for (const player of world.players) {
    player.buffs.fireSpeedMs = Math.max(0, player.buffs.fireSpeedMs - dtMs);
  }
}

function stepCore(world: World, dt: number) {
  const routeEndX = world.config.width * 0.32 + world.config.routeLength;
  world.core.x = Math.min(routeEndX, world.core.x + world.config.coreSpeed * dt);
  const targetY = world.config.height * 0.5;
  world.core.y += (targetY - world.core.y) * Math.min(1, dt * 1.5);
  world.routeDistance = Math.min(world.config.routeLength, world.routeDistance + world.config.coreSpeed * dt);
  world.routeProgress = world.routeDistance / world.config.routeLength;
}

function stepEnemies(world: World, dt: number) {
  for (const enemy of world.enemies) {
    const angle = angleTo(enemy, world.core);
    enemy.vx = Math.cos(angle) * enemy.speed;
    enemy.vy = Math.sin(angle) * enemy.speed;
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
  }
}

function spawnProjectile(
  world: World,
  x: number,
  y: number,
  angle: number,
  speed: number,
  damage: number,
  radius: number,
  friendly: boolean,
  color: string,
) {
  world.projectiles.push({
    id: `proj-${world.tick}-${world.projectiles.length}-${Math.floor(world.timeMs)}`,
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius,
    damage,
    friendly,
    color,
    lifeMs: 1400,
  });
}

function findNearestEnemy(origin: BodySegment, enemies: EnemyState[], range: number) {
  let nearest: EnemyState | null = null;
  let nearestDistance = range;
  for (const enemy of enemies) {
    const candidate = distance(origin, enemy);
    if (candidate <= nearestDistance) {
      nearest = enemy;
      nearestDistance = candidate;
    }
  }
  return nearest;
}

function stepWeapons(world: World, events: GameEvent[], dtMs: number) {
  for (const player of world.players) {
    const fireSpeedMultiplier = player.buffs.fireSpeedMs > 0 ? 0.55 : 1;
    for (const segment of player.body) {
      const weapon = segment.weapon;
      if (!weapon) continue;

      const spec = WEAPON_SPECS[weapon.kind];
      weapon.cooldownMs = Math.max(0, weapon.cooldownMs - dtMs);
      if (weapon.cooldownMs > 0) continue;

      const target = findNearestEnemy(segment, world.enemies, spec.range);
      if (!target) continue;

      weapon.angle = angleTo(segment, target);
      weapon.cooldownMs = spec.cooldownMs * fireSpeedMultiplier;
      spawnProjectile(
        world,
        segment.x,
        segment.y,
        weapon.angle,
        spec.projectileSpeed,
        spec.damage,
        spec.radius,
        true,
        spec.color,
      );
      events.push({ type: 'weapon_fired', playerId: player.id, weaponKind: weapon.kind });
    }
  }
}

function stepEnemyWeapons(world: World, dtMs: number) {
  for (const enemy of world.enemies) {
    if (enemy.kind !== 'shooter') continue;
    enemy.fireCooldownMs = Math.max(0, enemy.fireCooldownMs - dtMs);
    if (enemy.fireCooldownMs > 0 || distance(enemy, world.core) > 360) continue;

    enemy.fireCooldownMs = 1500;
    spawnProjectile(world, enemy.x, enemy.y, angleTo(enemy, world.core), 220, 1, 5, false, '#ff9b48');
  }
}

function stepProjectiles(world: World, events: GameEvent[], dtMs: number) {
  const dt = dtMs / 1000;
  for (let projectileIndex = world.projectiles.length - 1; projectileIndex >= 0; projectileIndex--) {
    const projectile = world.projectiles[projectileIndex];
    projectile.x += projectile.vx * dt;
    projectile.y += projectile.vy * dt;
    projectile.lifeMs -= dtMs;

    if (projectile.lifeMs <= 0) {
      world.projectiles.splice(projectileIndex, 1);
      continue;
    }

    if (projectile.friendly) {
      let hit = false;
      for (let enemyIndex = world.enemies.length - 1; enemyIndex >= 0; enemyIndex--) {
        const enemy = world.enemies[enemyIndex];
        if (distance(projectile, enemy) > projectile.radius + enemy.radius) continue;

        enemy.hp -= projectile.damage;
        world.projectiles.splice(projectileIndex, 1);
        hit = true;
        if (enemy.hp <= 0) {
          world.enemies.splice(enemyIndex, 1);
          world.score += enemy.kind === 'brute' ? 90 : enemy.kind === 'shooter' ? 60 : 40;
          events.push({ type: 'enemy_destroyed', enemyId: enemy.id });
        }
        break;
      }
      if (hit) continue;
    } else {
      let intercepted = false;
      for (const player of world.players) {
        const segmentIndex = player.body.findIndex(segment => distance(segment, projectile) <= segment.radius + projectile.radius);
        if (segmentIndex === -1) continue;

        world.projectiles.splice(projectileIndex, 1);
        if (player.buffs.shieldStacks > 0) {
          player.buffs.shieldStacks -= 1;
        } else {
          player.body.pop();
        }
        events.push({ type: 'body_intercepted_projectile', playerId: player.id, projectileId: projectile.id });
        intercepted = true;
        break;
      }

      if (intercepted) continue;

      if (distance(projectile, world.core) <= projectile.radius + world.core.radius) {
        world.projectiles.splice(projectileIndex, 1);
        world.core.hp = Math.max(0, world.core.hp - projectile.damage);
        events.push({ type: 'core_damaged', enemyId: projectile.id, damage: projectile.damage });
      }
    }
  }
}

function mountWeapon(player: SnakePlayer, kind: 'pea' | 'frost') {
  const segment = player.body.find(candidate => !candidate.weapon);
  if (!segment) return false;
  segment.weapon = { kind, cooldownMs: 0, angle: 0 };
  return true;
}

function resolvePickups(world: World, events: GameEvent[]) {
  for (const player of world.players) {
    for (let index = world.pickups.length - 1; index >= 0; index--) {
      const pickup = world.pickups[index];
      if (distance(player.head, pickup) <= player.radius + pickup.radius) {
        world.pickups.splice(index, 1);
        if (pickup.kind === 'food') {
          world.score += 25;
          growBody(player);
          events.push({ type: 'pickup_collected', playerId: player.id, pickupId: pickup.id });
        } else if (pickup.kind === 'shield') {
          player.buffs.shieldStacks = 3;
          events.push({ type: 'buff_applied', playerId: player.id, pickupId: pickup.id, buff: 'shield' });
        } else if (pickup.kind === 'fireSpeed') {
          player.buffs.fireSpeedMs = BUFF_DURATION_MS;
          events.push({ type: 'buff_applied', playerId: player.id, pickupId: pickup.id, buff: 'fireSpeed' });
        } else {
          const weaponKind = pickup.weaponKind ?? 'frost';
          if (mountWeapon(player, weaponKind)) {
            events.push({ type: 'weapon_mounted', playerId: player.id, pickupId: pickup.id, weaponKind });
          }
        }
      }
    }
  }
}

function resolveEnemyBodyBlocks(world: World, events: GameEvent[]) {
  for (let enemyIndex = world.enemies.length - 1; enemyIndex >= 0; enemyIndex--) {
    const enemy = world.enemies[enemyIndex];
    let blocked = false;
    for (const player of world.players) {
      const segmentIndex = player.body.findIndex(segment => distance(segment, enemy) <= segment.radius + enemy.radius);
      if (segmentIndex >= 0) {
        if (player.buffs.shieldStacks > 0) {
          player.buffs.shieldStacks -= 1;
        } else {
          player.body.pop();
        }
        world.enemies.splice(enemyIndex, 1);
        events.push({ type: 'enemy_blocked', enemyId: enemy.id, playerId: player.id });
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
  }
}

function resolveCoreHits(world: World, events: GameEvent[]) {
  for (let index = world.enemies.length - 1; index >= 0; index--) {
    const enemy = world.enemies[index];
    if (distance(enemy, world.core) <= enemy.radius + world.core.radius) {
      world.enemies.splice(index, 1);
      world.core.hp = Math.max(0, world.core.hp - 1);
      events.push({ type: 'core_damaged', enemyId: enemy.id, damage: 1 });
    }
  }
}

export function stepWorld(world: World, inputs: PlayerInput[], dtMs: number): StepResult {
  const dt = Math.min(0.05, Math.max(0, dtMs / 1000));
  const events: GameEvent[] = [];

  world.tick += 1;
  world.timeMs += dtMs;
  stepBuffs(world, dtMs);
  stepCore(world, dt);
  stepDirector(world, dtMs);
  stepPlayers(world, inputs, dt);
  resolvePickups(world, events);
  stepEnemies(world, dt);
  stepEnemyWeapons(world, dtMs);
  stepWeapons(world, events, dtMs);
  stepProjectiles(world, events, dtMs);
  resolveCoreHits(world, events);
  resolveEnemyBodyBlocks(world, events);
  cleanupRunObjects(world);

  return {
    events,
    snapshot: getSnapshot(world),
  };
}

export function getSnapshot(world: World): WorldSnapshot {
  return {
    version: 1,
    seed: world.seed,
    rngState: world.rngState,
    tick: world.tick,
    timeMs: world.timeMs,
    config: { ...world.config },
    core: { ...world.core },
    players: world.players.map(clonePlayer),
    enemies: cloneEnemies(world.enemies),
    pickups: clonePickups(world.pickups),
    projectiles: cloneProjectiles(world.projectiles),
    director: { ...world.director },
    score: world.score,
    routeDistance: world.routeDistance,
    routeProgress: world.routeProgress,
  };
}

export function applySnapshot(world: World, snapshot: WorldSnapshot) {
  world.seed = snapshot.seed;
  world.rngState = snapshot.rngState;
  world.tick = snapshot.tick;
  world.timeMs = snapshot.timeMs;
  world.config = { ...snapshot.config };
  world.core = { ...snapshot.core };
  world.players = snapshot.players.map(clonePlayer);
  world.enemies = cloneEnemies(snapshot.enemies);
  world.pickups = clonePickups(snapshot.pickups);
  world.projectiles = cloneProjectiles(snapshot.projectiles);
  world.director = { ...snapshot.director };
  world.score = snapshot.score;
  world.routeDistance = snapshot.routeDistance;
  world.routeProgress = snapshot.routeProgress;
}

function nearestAngleAndDistance(origin: { x: number; y: number; angle: number }, targets: { x: number; y: number }[]) {
  if (targets.length === 0) {
    return { angle: 0, distance: Number.POSITIVE_INFINITY };
  }

  let nearest = targets[0];
  let nearestDistance = distance(origin, nearest);
  for (const target of targets.slice(1)) {
    const candidate = distance(origin, target);
    if (candidate < nearestDistance) {
      nearest = target;
      nearestDistance = candidate;
    }
  }

  return {
    angle: angleDelta(origin.angle, angleTo(origin, nearest)),
    distance: nearestDistance,
  };
}

function getTacticalObservation(world: World, player: SnakePlayer): TacticalObservation {
  const enemy = nearestAngleAndDistance({ ...player.head, angle: player.angle }, world.enemies);
  const pickup = nearestAngleAndDistance({ ...player.head, angle: player.angle }, world.pickups);
  const closeEnemies = world.enemies.filter(target => distance(target, world.core) < 180).length;
  const frontBody = player.body.filter(segment => segment.x > world.core.x).length / Math.max(1, player.body.length);

  return {
    nearestEnemyAngle: enemy.angle,
    nearestEnemyDistance: enemy.distance,
    nearestPickupAngle: pickup.angle,
    nearestPickupDistance: pickup.distance,
    coreThreatLevel: closeEnemies,
    bodyCoverageFront: frontBody,
    bodyCoverageBack: 1 - frontBody,
    routeProgress: world.routeProgress,
  };
}

export function getObservation(world: World, playerId: string): AgentObservation {
  const player = world.players.find(candidate => candidate.id === playerId) ?? world.players[0];

  return {
    playerId: player.id,
    core: { ...world.core },
    snake: {
      headX: player.head.x,
      headY: player.head.y,
      angle: player.angle,
      speed: player.speed,
      length: player.body.length + 1,
      formationMode: player.formationMode,
    },
    body: cloneBody(player.body),
    enemies: cloneEnemies(world.enemies),
    pickups: clonePickups(world.pickups),
    projectiles: cloneProjectiles(world.projectiles),
    routeProgress: world.routeProgress,
    tactical: getTacticalObservation(world, player),
  };
}
