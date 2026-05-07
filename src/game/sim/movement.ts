import { angleTo, clamp, distance } from './math.ts';
import { loadCargoFromDugTerrain } from './cargo.ts';
import { enemyMobility } from './director.ts';
import {
  coreTerrainPressure,
  digTerrainAt,
  getTerrainPathY,
  hasSolidTerrainInDisc,
  isTerrainSolidAtPoint,
  terrainAwareEnemyAngle,
} from './terrain.ts';
import type { FormationMode, GameEvent, PlayerInput, SnakePlayer, World } from './types.ts';

const PLAYER_ACCELERATION = 420;
const PLAYER_DECELERATION = 560;
const PLAYER_BRAKE_DECELERATION = 920;
const FORMATION_MIN_SPACING = 0.55;
const FORMATION_MAX_SPACING = 2.35;
const PLAYER_DIG_POWER_PER_SECOND = 12;
const CORE_DIG_POWER_PER_SECOND = 2.5;
const DRILL_ENEMY_DIG_POWER_PER_SECOND = 5;
const TERRAIN_CHEW_SPEED_FACTOR = 0.2;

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

export function stepPlayers(world: World, inputs: PlayerInput[], dt: number, events: GameEvent[] = []) {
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
    const digRadius = player.radius + world.config.terrainCellSize * 0.42 + world.upgrades.digRadiusBonus;
    const fullStepX = Math.cos(player.angle) * player.speed * dt;
    const fullStepY = Math.sin(player.angle) * player.speed * dt;
    const chewingTerrain = hasSolidTerrainInDisc(world, player.head.x, player.head.y, digRadius)
      || hasSolidTerrainInDisc(world, player.head.x + fullStepX, player.head.y + fullStepY, digRadius);
    const terrainSpeedFactor = chewingTerrain ? TERRAIN_CHEW_SPEED_FACTOR : 1;
    player.head.x += fullStepX * terrainSpeedFactor;
    player.head.y += fullStepY * terrainSpeedFactor;
    player.head.x = clamp(player.head.x, 24, routeMaxX - 24);
    player.head.y = clamp(player.head.y, 24, world.config.height - 24);
    const dug = digTerrainAt(
      world,
      player.head.x,
      player.head.y,
      digRadius,
      PLAYER_DIG_POWER_PER_SECOND * dt,
    );
    if (dug.cells > 0 && input.playerId === player.id) {
      events.push({ type: 'terrain_dug', playerId: player.id, cells: dug.cells });
      loadCargoFromDugTerrain(player, dug.cells, dug.gold, world.upgrades.wagonCapacity, events);
    }
    moveBody(player, world.config.segmentSpacing);
    applyFormation(world, player, formation, dt);
    if (formation !== 'follow') {
      preserveFormationSpacing(player, world.config.segmentSpacing);
    }
  }
}

export function stepBuffs(world: World, dtMs: number) {
  for (const player of world.players) {
    player.buffs.fireSpeedMs = Math.max(0, player.buffs.fireSpeedMs - dtMs);
  }
}

export function stepCore(world: World, dt: number) {
  if (world.runPhase !== 'crawl') {
    world.routeProgress = world.routeDistance / world.config.routeLength;
    return;
  }

  const routeEndX = world.config.width * 0.32 + world.config.routeLength;
  const blocked = coreTerrainPressure(world);
  const effectiveSpeed = world.config.coreSpeed * (blocked ? 0.16 : 1);
  world.core.x = Math.min(routeEndX, world.core.x + effectiveSpeed * dt);
  const targetY = getTerrainPathY(world, world.core.x + world.config.terrainCellSize * 2);
  world.core.y += (targetY - world.core.y) * Math.min(1, dt * (blocked ? 0.55 : 1.8));
  if (blocked) {
    digTerrainAt(
      world,
      world.core.x + world.core.radius + world.config.terrainCellSize * 0.35,
      world.core.y,
      world.core.radius * 0.42,
      CORE_DIG_POWER_PER_SECOND * dt,
    );
  }
  world.routeDistance = Math.min(world.config.routeLength, world.routeDistance + effectiveSpeed * dt);
  world.routeProgress = world.routeDistance / world.config.routeLength;
}

export function stepEnemies(world: World, dt: number, dtMs: number) {
  for (const enemy of world.enemies) {
    if (enemy.slowMs > 0) {
      enemy.slowMs = Math.max(0, enemy.slowMs - dtMs);
      if (enemy.slowMs === 0) enemy.slowFactor = 1;
    }
    const mobility = enemyMobility(enemy);
    const drilling = mobility === 'drill' && isTerrainSolidAtPoint(world, enemy.x, enemy.y);
    if (mobility === 'drill') {
      digTerrainAt(
        world,
        enemy.x,
        enemy.y,
        enemy.radius + world.config.terrainCellSize * 0.32,
        DRILL_ENEMY_DIG_POWER_PER_SECOND * dt,
      );
    }
    const angle = mobility === 'ground'
      ? terrainAwareEnemyAngle(world, { ...enemy, mobility })
      : angleTo(enemy, world.core);
    const effectiveSpeed = enemy.speed * enemy.slowFactor;
    const terrainFactor = drilling ? 0.42 : 1;
    enemy.vx = Math.cos(angle) * effectiveSpeed * terrainFactor;
    enemy.vy = Math.sin(angle) * effectiveSpeed * terrainFactor;
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
  }
}
