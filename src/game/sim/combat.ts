import { angleTo, distance } from './math.ts';
import { makeEnemy } from './director.ts';
import type { BodySegment, EnemyState, GameEvent, ProjectileState, SnakePlayer, WeaponKind, World } from './types.ts';

export type WeaponSpec = {
  range: number;
  damage: number;
  cooldownMs: number;
  projectileSpeed: number;
  radius: number;
  color: string;
  pierce?: number;
  splash?: number;
  slowFactor?: number;
  slowDurationMs?: number;
  chain?: number;
  chainRange?: number;
  homing?: number;
};

export const WEAPON_SPECS: Record<WeaponKind, WeaponSpec> = {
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
    slowFactor: 0.35,
    slowDurationMs: 2000,
  },
  laser: {
    range: 260,
    damage: 1,
    cooldownMs: 280,
    projectileSpeed: 520,
    radius: 3,
    color: '#ff4466',
    pierce: 3,
  },
  kanone: {
    range: 200,
    damage: 2,
    cooldownMs: 900,
    projectileSpeed: 280,
    radius: 8,
    color: '#ffaa22',
    splash: 48,
  },
  blitz: {
    range: 180,
    damage: 1,
    cooldownMs: 700,
    projectileSpeed: 440,
    radius: 4,
    color: '#ddaaff',
    chain: 3,
    chainRange: 120,
  },
  rakete: {
    range: 280,
    damage: 3,
    cooldownMs: 1400,
    projectileSpeed: 200,
    radius: 6,
    color: '#ff6644',
    homing: 2.8,
  },
};

let killSerial = 0;

function killEnemy(world: World, enemy: EnemyState, enemyIndex: number, events: GameEvent[]) {
  world.enemies.splice(enemyIndex, 1);
  world.score += enemy.kind === 'brute' ? 90 : enemy.kind === 'bomber' ? 70 : enemy.kind === 'splitter' ? 50 : enemy.kind === 'shooter' ? 60 : 40;
  events.push({ type: 'enemy_destroyed', enemyId: enemy.id });

  if (enemy.kind === 'splitter') {
    const offset = enemy.radius * 0.8;
    const child1 = makeEnemy(`split-${killSerial++}`, 'schwarm', enemy.x - offset, enemy.y - offset);
    const child2 = makeEnemy(`split-${killSerial++}`, 'schwarm', enemy.x + offset, enemy.y + offset);
    world.enemies.push(child1, child2);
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
  extras?: Partial<Pick<ProjectileState, 'pierce' | 'splash' | 'slowFactor' | 'slowDurationMs' | 'chain' | 'chainRange' | 'homing' | 'targetId'>>,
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
    ...extras,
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

export function growBody(player: SnakePlayer) {
  const tail = player.body[player.body.length - 1];
  player.body.push({ ...tail, weapon: null, cargoGold: 0, hp: 1, maxHp: 1 });
}

function destroySegment(player: SnakePlayer, segmentIndex: number, events: GameEvent[]) {
  const segment = player.body[segmentIndex];
  const hadWeapon = !!segment.weapon;
  if (hadWeapon) {
    events.push({ type: 'weapon_lost', playerId: player.id, weaponKind: segment.weapon!.kind });
  }
  events.push({ type: 'body_segment_destroyed', playerId: player.id, segmentIndex, hadWeapon });
  player.body.splice(segmentIndex, 1);
}

export function mountWeapon(player: SnakePlayer, kind: WeaponKind) {
  const segment = player.body.find(candidate => !candidate.weapon && (candidate.cargoGold ?? 0) <= 0);
  if (!segment) return false;
  segment.weapon = { kind, cooldownMs: 0, angle: 0 };
  return true;
}

export function stepWeapons(world: World, events: GameEvent[], dtMs: number) {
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
        {
          pierce: spec.pierce,
          splash: spec.splash,
          slowFactor: spec.slowFactor,
          slowDurationMs: spec.slowDurationMs,
          chain: spec.chain,
          chainRange: spec.chainRange,
          homing: spec.homing,
          targetId: spec.homing ? target.id : undefined,
        },
      );
      events.push({ type: 'weapon_fired', playerId: player.id, weaponKind: weapon.kind });
    }
  }
}

export function stepEnemyWeapons(world: World, dtMs: number) {
  for (const enemy of world.enemies) {
    if (enemy.kind !== 'shooter') continue;
    enemy.fireCooldownMs = Math.max(0, enemy.fireCooldownMs - dtMs);
    if (enemy.fireCooldownMs > 0 || distance(enemy, world.core) > 360) continue;

    enemy.fireCooldownMs = 1500;
    spawnProjectile(world, enemy.x, enemy.y, angleTo(enemy, world.core), 220, 1, 5, false, '#ff9b48');
  }
}

function applySlowToEnemy(enemy: EnemyState, factor: number, durationMs: number) {
  enemy.slowMs = Math.max(enemy.slowMs, durationMs);
  enemy.slowFactor = Math.min(enemy.slowFactor, factor);
}

function applySplashDamage(world: World, x: number, y: number, splash: number, damage: number, events: GameEvent[], excludeId?: string) {
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const enemy = world.enemies[i];
    if (enemy.id === excludeId) continue;
    if (distance({ x, y }, enemy) > splash) continue;
    enemy.hp -= damage;
    if (enemy.hp <= 0) {
      killEnemy(world, enemy, i, events);
    }
  }
}

function chainToNextEnemy(world: World, projectile: ProjectileState, hitEnemy: EnemyState) {
  const chainsLeft = (projectile.chain ?? 0) - 1;
  if (chainsLeft <= 0) return;
  const chainRange = projectile.chainRange ?? 120;

  let nearest: EnemyState | null = null;
  let nearestDist = chainRange;
  for (const enemy of world.enemies) {
    if (enemy.id === hitEnemy.id) continue;
    const d = distance(hitEnemy, enemy);
    if (d < nearestDist) {
      nearest = enemy;
      nearestDist = d;
    }
  }
  if (!nearest) return;

  const angle = angleTo(hitEnemy, nearest);
  spawnProjectile(
    world, hitEnemy.x, hitEnemy.y, angle,
    440, projectile.damage, projectile.radius, true, projectile.color,
    { chain: chainsLeft, chainRange },
  );
}

function applyHoming(projectile: ProjectileState, world: World, dt: number) {
  if (!projectile.homing || !projectile.targetId) return;
  const target = world.enemies.find(e => e.id === projectile.targetId);
  if (!target) {
    projectile.homing = 0;
    return;
  }
  const desired = angleTo(projectile, target);
  const current = Math.atan2(projectile.vy, projectile.vx);
  const speed = Math.hypot(projectile.vx, projectile.vy);
  let diff = desired - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const maxTurn = projectile.homing * dt;
  const turn = Math.max(-maxTurn, Math.min(maxTurn, diff));
  const newAngle = current + turn;
  projectile.vx = Math.cos(newAngle) * speed;
  projectile.vy = Math.sin(newAngle) * speed;
}

export function stepProjectiles(world: World, events: GameEvent[], dtMs: number) {
  const dt = dtMs / 1000;
  for (let projectileIndex = world.projectiles.length - 1; projectileIndex >= 0; projectileIndex--) {
    const projectile = world.projectiles[projectileIndex];

    applyHoming(projectile, world, dt);
    projectile.x += projectile.vx * dt;
    projectile.y += projectile.vy * dt;
    projectile.lifeMs -= dtMs;

    if (projectile.lifeMs <= 0) {
      world.projectiles.splice(projectileIndex, 1);
      continue;
    }

    if (projectile.friendly) {
      let consumed = false;
      for (let enemyIndex = world.enemies.length - 1; enemyIndex >= 0; enemyIndex--) {
        const enemy = world.enemies[enemyIndex];
        if (distance(projectile, enemy) > projectile.radius + enemy.radius) continue;

        enemy.hp -= projectile.damage;

        if (projectile.slowFactor && projectile.slowDurationMs) {
          applySlowToEnemy(enemy, projectile.slowFactor, projectile.slowDurationMs);
        }

        if (projectile.splash) {
          applySplashDamage(world, projectile.x, projectile.y, projectile.splash, Math.max(1, Math.floor(projectile.damage * 0.6)), events, enemy.id);
        }

        if (enemy.hp <= 0) {
          if (projectile.chain) {
            chainToNextEnemy(world, projectile, enemy);
          }
          killEnemy(world, enemy, enemyIndex, events);
        } else if (projectile.chain) {
          chainToNextEnemy(world, projectile, enemy);
        }

        if (projectile.pierce && projectile.pierce > 1) {
          projectile.pierce -= 1;
          projectile.damage = Math.max(1, projectile.damage);
        } else {
          world.projectiles.splice(projectileIndex, 1);
          consumed = true;
        }
        break;
      }
      if (consumed) continue;
    } else {
      let intercepted = false;
      for (const player of world.players) {
        const segmentIndex = player.body.findIndex(segment => distance(segment, projectile) <= segment.radius + projectile.radius);
        if (segmentIndex === -1) continue;

        world.projectiles.splice(projectileIndex, 1);
        if (player.buffs.shieldStacks > 0) {
          player.buffs.shieldStacks -= 1;
        } else {
          const segment = player.body[segmentIndex];
          segment.hp -= projectile.damage;
          if (segment.hp <= 0) {
            destroySegment(player, segmentIndex, events);
          }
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

export function resolvePickups(world: World, events: GameEvent[]) {
  const BUFF_DURATION_MS = 5000;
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

export function resolveEnemyBodyBlocks(world: World, events: GameEvent[]) {
  for (let enemyIndex = world.enemies.length - 1; enemyIndex >= 0; enemyIndex--) {
    const enemy = world.enemies[enemyIndex];
    if (enemy.kind === 'geist') continue;
    let blocked = false;
    for (const player of world.players) {
      const segmentIndex = player.body.findIndex(segment => distance(segment, enemy) <= segment.radius + enemy.radius);
      if (segmentIndex >= 0) {
        if (player.buffs.shieldStacks > 0) {
          player.buffs.shieldStacks -= 1;
        } else {
          const segment = player.body[segmentIndex];
          segment.hp -= 1;
          if (segment.hp <= 0) {
            destroySegment(player, segmentIndex, events);
          }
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

export function resolveCoreHits(world: World, events: GameEvent[]) {
  for (let index = world.enemies.length - 1; index >= 0; index--) {
    const enemy = world.enemies[index];
    if (distance(enemy, world.core) <= enemy.radius + world.core.radius) {
      world.enemies.splice(index, 1);
      const damage = enemy.kind === 'bomber' ? 3 : 1;
      world.core.hp = Math.max(0, world.core.hp - damage);
      events.push({ type: 'core_damaged', enemyId: enemy.id, damage });
    }
  }
}
