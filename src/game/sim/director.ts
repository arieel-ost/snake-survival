import { createRng } from './math.ts';
import type { EnemyState, PickupState, WeaponKind, World, WorldConfig } from './types.ts';

const WEAPON_POOL: WeaponKind[] = ['pea', 'frost', 'laser', 'kanone', 'blitz', 'rakete'];

export function random(world: World) {
  const rng = createRng(world.rngState);
  const value = rng.next();
  world.rngState = rng.getState();
  return value;
}

const ENEMY_STATS: Record<EnemyState['kind'], { hp: number; speed: number; radius: number; fireCooldownMs: number }> = {
  chaser:   { hp: 2, speed: 68, radius: 13, fireCooldownMs: 0 },
  shooter:  { hp: 3, speed: 34, radius: 14, fireCooldownMs: 800 },
  brute:    { hp: 7, speed: 36, radius: 18, fireCooldownMs: 0 },
  schwarm:  { hp: 1, speed: 96, radius: 9,  fireCooldownMs: 0 },
  bomber:   { hp: 4, speed: 52, radius: 16, fireCooldownMs: 0 },
  geist:    { hp: 2, speed: 44, radius: 12, fireCooldownMs: 0 },
  splitter: { hp: 4, speed: 42, radius: 16, fireCooldownMs: 0 },
};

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
    weaponKind: kind === 'weapon' ? WEAPON_POOL[Math.floor(random(world) * WEAPON_POOL.length)] : undefined,
  });
}

export function stepDirector(world: World, dtMs: number) {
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
