import { createRng } from './math.ts';
import { findTerrainSpawn } from './terrain.ts';
import type { EnemyState, GameEvent, PickupState, WeaponKind, World, WorldConfig } from './types.ts';

const WEAPON_POOL: WeaponKind[] = ['pea', 'frost', 'laser', 'kanone', 'blitz', 'rakete'];
const OPENING_RAMP_MS = 30000;
const SURVIVAL_CLEAR_GRACE_MS = 800;

export function random(world: World) {
  const rng = createRng(world.rngState);
  const value = rng.next();
  world.rngState = rng.getState();
  return value;
}

const ENEMY_STATS: Record<EnemyState['kind'], { hp: number; speed: number; radius: number; fireCooldownMs: number; mobility: EnemyState['mobility'] }> = {
  chaser:   { hp: 2, speed: 68, radius: 13, fireCooldownMs: 0,   mobility: 'ground' },
  shooter:  { hp: 3, speed: 34, radius: 14, fireCooldownMs: 800, mobility: 'ground' },
  brute:    { hp: 7, speed: 36, radius: 18, fireCooldownMs: 0,   mobility: 'drill' },
  schwarm:  { hp: 1, speed: 96, radius: 9,  fireCooldownMs: 0,   mobility: 'ground' },
  bomber:   { hp: 4, speed: 52, radius: 16, fireCooldownMs: 0,   mobility: 'air' },
  geist:    { hp: 2, speed: 44, radius: 12, fireCooldownMs: 0,   mobility: 'air' },
  splitter: { hp: 4, speed: 42, radius: 16, fireCooldownMs: 0,   mobility: 'ground' },
};

export function enemyMobility(enemy: Pick<EnemyState, 'kind' | 'mobility'>) {
  return enemy.mobility ?? ENEMY_STATS[enemy.kind].mobility;
}

export function makeEnemy(
  id: string,
  kind: EnemyState['kind'],
  x: number,
  y: number,
  speedMultiplier = 1,
): EnemyState {
  const stats = ENEMY_STATS[kind];
  return {
    id,
    kind,
    mobility: stats.mobility,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: stats.hp,
    maxHp: stats.hp,
    radius: stats.radius,
    speed: stats.speed * speedMultiplier,
    fireCooldownMs: stats.fireCooldownMs,
    slowMs: 0,
    slowFactor: 1,
  };
}

export function spawnInitialEnemy(rng: ReturnType<typeof createRng>, config: WorldConfig, index: number): EnemyState {
  const y = 90 + rng.next() * (config.height - 180);
  const roll = rng.next();
  const kind: EnemyState['kind'] = roll > 0.78 ? 'brute' : roll > 0.52 ? 'shooter' : 'chaser';
  const hp = kind === 'brute' ? 7 : kind === 'shooter' ? 3 : 2;
  const speed = kind === 'brute' ? 36 : kind === 'shooter' ? 32 : 54 + rng.next() * 22;
  return {
    id: `enemy-${index}`,
    kind,
    mobility: ENEMY_STATS[kind].mobility,
    x: config.width * (0.72 + rng.next() * 0.2),
    y,
    vx: 0,
    vy: 0,
    hp,
    maxHp: hp,
    radius: kind === 'brute' ? 18 : kind === 'shooter' ? 14 : 13,
    speed,
    fireCooldownMs: kind === 'shooter' ? 250 + rng.next() * 500 : 0,
    slowMs: 0,
    slowFactor: 1,
  };
}

export function spawnInitialPickup(rng: ReturnType<typeof createRng>, config: WorldConfig, index: number): PickupState {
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

function pickDirectorEnemyKind(world: World): EnemyState['kind'] {
  if (world.timeMs < OPENING_RAMP_MS) return 'chaser';

  const difficulty = Math.min(1, world.routeDistance / 8000);
  const roll = random(world);
  if (difficulty > 0.3 && roll > 0.92) return 'splitter';
  if (difficulty > 0.2 && roll > 0.86) return 'geist';
  if (difficulty > 0.4 && roll > 0.80) return 'bomber';
  if (roll > 0.72 - difficulty * 0.12) return 'schwarm';
  if (roll > 0.56 - difficulty * 0.18) return 'brute';
  if (roll > 0.34 - difficulty * 0.12) return 'shooter';
  return 'chaser';
}

function pickDirectorPickupKind(world: World): PickupState['kind'] {
  const roll = random(world);
  if (roll > 0.84) return 'weapon';
  if (roll > 0.68) return 'shield';
  if (roll > 0.52) return 'fireSpeed';
  return 'food';
}

export function spawnDirectedEnemy(world: World) {
  const serial = world.director.spawnSerial++;
  const kind = pickDirectorEnemyKind(world);
  const difficulty = Math.min(1, world.routeDistance / 9000);
  const mobility = ENEMY_STATS[kind].mobility;
  const spawn = findTerrainSpawn(world, mobility, () => random(world));
  if (!spawn) {
    const fallback = findTerrainSpawn(world, 'drill', () => random(world));
    if (!fallback) return;
    world.enemies.push(makeEnemy(`enemy-run-${serial}`, 'brute', fallback.x, fallback.y, 1 + difficulty * 0.28));
    return;
  }
  world.enemies.push(makeEnemy(`enemy-run-${serial}`, kind, spawn.x, spawn.y, 1 + difficulty * 0.28));
}

function pickSurvivalEnemyKind(world: World): EnemyState['kind'] {
  const wave = world.survivalWave;
  const roll = random(world);
  if (wave >= 3 && roll > 0.84) return 'bomber';
  if (wave >= 2 && roll > 0.72) return 'shooter';
  if (roll > 0.62) return 'schwarm';
  return 'chaser';
}

function spawnSurvivalEnemy(world: World) {
  const serial = world.director.spawnSerial++;
  const kind = pickSurvivalEnemyKind(world);
  const lanes = [0, Math.PI, Math.PI * 0.5, Math.PI * 1.5];
  const angle = lanes[serial % lanes.length] + (random(world) - 0.5) * 0.34;
  const radius = 300 + random(world) * 80;
  const x = world.core.x + Math.cos(angle) * radius;
  const y = Math.max(42, Math.min(world.config.height - 42, world.core.y + Math.sin(angle) * radius));
  const difficulty = Math.min(0.65, world.survivalWave * 0.08 + world.routeDistance / 25000);
  world.enemies.push(makeEnemy(`anchor-${world.survivalWave}-${serial}`, kind, x, y, 0.68 + difficulty));
}

export function spawnDirectedPickup(world: World) {
  const serial = world.director.spawnSerial++;
  const kind = pickDirectorPickupKind(world);
  const spawn = findTerrainSpawn(world, 'ground', () => random(world))
    ?? findTerrainSpawn(world, 'air', () => random(world));
  if (!spawn) return;
  world.pickups.push({
    id: `${kind}-run-${serial}`,
    kind,
    x: spawn.x,
    y: spawn.y,
    radius: 12,
    weaponKind: kind === 'weapon' ? WEAPON_POOL[Math.floor(random(world) * WEAPON_POOL.length)] : undefined,
  });
}

export function stepDirector(world: World, dtMs: number, events: GameEvent[] = []) {
  if (world.runPhase === 'survival') {
    world.director.survivalSpawnMs -= dtMs;
    if (world.survivalSpawnRemaining > 0 && world.director.survivalSpawnMs <= 0) {
      spawnSurvivalEnemy(world);
      world.survivalSpawnRemaining -= 1;
      world.director.survivalSpawnMs = 620 + random(world) * 420;
    }

    if (world.survivalSpawnRemaining <= 0 && world.enemies.length === 0) {
      world.survivalClearMs += dtMs;
      if (world.survivalClearMs >= SURVIVAL_CLEAR_GRACE_MS) {
        events.push({ type: 'survival_clear', wave: world.survivalWave });
        world.runPhase = 'crawl';
        world.survivalClearMs = 0;
        world.nextSurvivalDistance += world.config.survivalStopInterval;
      }
    } else {
      world.survivalClearMs = 0;
    }
    return;
  }

  const difficulty = Math.min(1, world.routeDistance / 10000);
  const openingRamp = world.timeMs < OPENING_RAMP_MS;
  const enemyLimit = openingRamp ? Math.min(3, world.config.maxEnemies) : world.config.maxEnemies;
  world.director.enemySpawnMs -= dtMs;
  world.director.pickupSpawnMs -= dtMs;

  if (world.director.enemySpawnMs <= 0 && world.enemies.length < enemyLimit) {
    spawnDirectedEnemy(world);
    const jitter = 0.75 + random(world) * 0.55;
    const openingMultiplier = openingRamp ? 1.85 : 1;
    world.director.enemySpawnMs = world.config.enemySpawnBaseMs * jitter * openingMultiplier * (1 - difficulty * 0.35);
  }

  if (world.director.pickupSpawnMs <= 0 && world.pickups.length < world.config.maxPickups) {
    spawnDirectedPickup(world);
    const jitter = 0.8 + random(world) * 0.65;
    world.director.pickupSpawnMs = world.config.pickupSpawnBaseMs * jitter;
  }
}
