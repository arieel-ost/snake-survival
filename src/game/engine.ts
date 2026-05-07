import type {
  GameState,
  Player,
  Enemy,
  EnemyType,
  Segment,
  Projectile,
  WeaponType,
  Barrier,
  EnemyTower,
  PowerPickupType,
} from "./types";
import {
  CELL,
  COLS,
  ROWS,
  BASE_SPEED,
  MAX_WAVES,
  BUFF_DURATION,
  CANVAS_SIZE,
  WEAPONS,
  ENEMY_TYPES,
  PLAYER_MAX_HEALTH,
  NEST_MAX_HEALTH,
  CONVOY_SCROLL_MS,
  ROUTE_GOAL_CELLS,
  POWER_DROP_CHANCE,
  BARRIER_HP,
  ENEMY_TOWER_HP,
  ENEMY_TOWER_FIRE_RATE,
  ENEMY_TOWER_LIMIT,
  EVIL_UNICORN_BOSS,
  DEATH_WALL_ADVANCE_MS,
  DEATH_WALL_START_X,
  DEATH_WALL_MIN_X,
  DEATH_WALL_SNAKE_DMG,
  DEATH_WALL_CORE_DMG,
  CHEW_TICKS_SOFT,
  CHEW_TICKS_MEDIUM,
  CHEW_TICKS_HARD,
  CHEW_TICKS_CRYSTAL,
  CRYSTAL_WEAPON_COLOR,
  CRYSTAL_FRUIT_COLOR,
  POI_GUARD_CHANCE,
  WAVE_ROUTE_LENGTH,
} from "./constants";
import {
  randomFreeCell,
  pickFruit,
  dist,
  cellCenter,
  isCellOccupied,
} from "./helpers";
import {
  initTerrain,
  rebuildFlowField,
  shiftTerrainLeft,
  isCoreBlocked,
  isWalkable,
  isFilled,
  digCell,
  flowAt,
  findWalkerSpawnRow,
  plowNestSoftCells,
} from "./terrain";
import * as audio from "./audio";

// ============================================================
// SPAWNING
// ============================================================

function isNestCell(state: GameState, x: number, y: number) {
  return (
    x >= state.nest.x &&
    x < state.nest.x + state.nest.size &&
    y >= state.nest.y &&
    y < state.nest.y + state.nest.size
  );
}

function nestCenter(state: GameState) {
  return {
    x: (state.nest.x + state.nest.size / 2) * CELL,
    y: (state.nest.y + state.nest.size / 2) * CELL,
  };
}

function isTerrainWalkable(state: GameState, x: number, y: number) {
  return isWalkable(state.terrain[y]?.[x]);
}

function randomFreeGameCell(state: GameState) {
  let pos = randomFreeCell(
    state.players,
    state.foods,
    state.bombs,
    state.barriers,
    state.enemyTowers,
    state.weaponPickups,
    state.powerPickups,
  );
  let tries = 0;
  while (
    (isNestCell(state, pos.x, pos.y) ||
      !isTerrainWalkable(state, pos.x, pos.y)) &&
    tries < 200
  ) {
    pos = randomFreeCell(
      state.players,
      state.foods,
      state.bombs,
      state.barriers,
      state.enemyTowers,
      state.weaponPickups,
      state.powerPickups,
    );
    tries++;
  }
  return pos;
}

function clampToArena(x: number, y: number) {
  return {
    x: Math.max(0, Math.min(COLS - 1, x)),
    y: Math.max(0, Math.min(ROWS - 1, y)),
  };
}

function randomRightEdgeCell(state: GameState, minX = COLS - 1) {
  let pos = { x: minX, y: Math.floor(Math.random() * ROWS) };
  let tries = 0;
  while (
    (isNestCell(state, pos.x, pos.y) ||
      !isTerrainWalkable(state, pos.x, pos.y) ||
      isCellOccupied(
        pos.x,
        pos.y,
        state.players,
        state.foods,
        state.bombs,
        state.barriers,
        state.enemyTowers,
        state.weaponPickups,
        state.powerPickups,
      )) &&
    tries < 80
  ) {
    pos = { x: minX, y: Math.floor(Math.random() * ROWS) };
    tries++;
  }
  return pos;
}

function spawnFood(state: GameState) {
  const pos = randomRightEdgeCell(
    state,
    COLS - 1 - Math.floor(Math.random() * 5),
  );
  const fruit = pickFruit();
  const isBonus = fruit.effect === "bonus";
  state.foods.push({ ...pos, fruit, age: 0, maxAge: isBonus ? 80 : 999 });
}

function spawnBomb(state: GameState) {
  const pos = randomRightEdgeCell(state);
  state.bombs.push({ ...pos, age: 0, maxAge: 60 + Math.random() * 80 });
}

function pickWeaponForWave(wave: number) {
  const available = [WEAPONS[0]];
  if (wave >= 2) available.push(WEAPONS[1], WEAPONS[4]);
  if (wave >= 3) available.push(WEAPONS[2], WEAPONS[7]);
  if (wave >= 5) available.push(WEAPONS[3], WEAPONS[6]);
  if (wave >= 7) available.push(WEAPONS[5]);
  return available[Math.floor(Math.random() * available.length)];
}

function spawnEnemy(state: GameState, type: EnemyType): boolean {
  const ex = CANVAS_SIZE + CELL;
  let ey = CELL / 2 + Math.random() * (CANVAS_SIZE - CELL);

  // Walkers must enter via a row where the right-edge cell is walkable AND
  // has a flow-field path to the nest. If no row qualifies, this spawn is
  // rejected — director re-rolls the queue toward flyers.
  if (type.layer === "walker") {
    const row = findWalkerSpawnRow(state);
    if (row === null) return false;
    ey = row * CELL + CELL / 2;
  }

  state.enemies.push({
    x: ex,
    y: ey,
    type,
    hp: type.hp,
    maxHp: type.hp,
    fireCooldown: type.shoots ? type.fireRateMs! * 0.5 : 0,
    contactCooldown: 0,
    slowed: false,
    slowTimer: 0,
    flashTimer: 0,
  });
  return true;
}

/** Spawn an enemy at a specific cell — used for POI guards that must sit on
 *  a known walkable cell adjacent to a crystal. Counts toward wave targets. */
function spawnEnemyAtCell(
  state: GameState,
  type: EnemyType,
  cellX: number,
  cellY: number,
) {
  state.enemies.push({
    x: cellX * CELL + CELL / 2,
    y: cellY * CELL + CELL / 2,
    type,
    hp: type.hp,
    maxHp: type.hp,
    fireCooldown: type.shoots ? type.fireRateMs! * 0.5 : 0,
    contactCooldown: 0,
    slowed: false,
    slowTimer: 0,
    flashTimer: 0,
  });
  state.waveTargetsTotal++;
}

/** After wave terrain init, plant stationary Waechter guards adjacent to a
 *  fraction of crystal POIs. Visible loot becomes a real risk-reward decision. */
function placePOIGuards(state: GameState) {
  const waechter = ENEMY_TYPES.find((e) => e.name === "Waechter");
  if (!waechter) return;
  const NEIGHBORS = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const cell = state.terrain[y]?.[x];
      if (!cell || cell.kind !== "crystal") continue;
      if (Math.random() >= POI_GUARD_CHANCE) continue;

      // Pick a random adjacent walkable cell that isn't on the nest or starting pocket.
      const order = [...NEIGHBORS].sort(() => Math.random() - 0.5);
      for (const n of order) {
        const nx = x + n.dx;
        const ny = y + n.dy;
        if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
        if (!isWalkable(state.terrain[ny]?.[nx])) continue;
        if (isNestCell(state, nx, ny)) continue;
        // Don't put a guard right on top of player spawn columns.
        if (nx < 12) continue;
        spawnEnemyAtCell(state, waechter, nx, ny);
        break;
      }
    }
  }
}

function spawnWeaponPickup(
  state: GameState,
  weapon: WeaponType,
  x?: number,
  y?: number,
) {
  let pos =
    x !== undefined && y !== undefined
      ? {
          x: Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL))),
          y: Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL))),
        }
      : randomFreeGameCell(state);

  if (
    isNestCell(state, pos.x, pos.y) ||
    isCellOccupied(
      pos.x,
      pos.y,
      state.players,
      state.foods,
      state.bombs,
      state.barriers,
      state.enemyTowers,
      state.weaponPickups,
      state.powerPickups,
    )
  ) {
    pos = randomFreeGameCell(state);
  }

  state.weaponPickups.push({ ...pos, weapon, age: 0, maxAge: 450 });
}

function spawnPowerPickup(
  state: GameState,
  type: PowerPickupType,
  x?: number,
  y?: number,
) {
  let pos =
    x !== undefined && y !== undefined
      ? {
          x: Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL))),
          y: Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL))),
        }
      : randomFreeGameCell(state);

  if (
    isNestCell(state, pos.x, pos.y) ||
    isCellOccupied(
      pos.x,
      pos.y,
      state.players,
      state.foods,
      state.bombs,
      state.barriers,
      state.enemyTowers,
      state.weaponPickups,
      state.powerPickups,
    )
  ) {
    pos = randomFreeGameCell(state);
  }

  state.powerPickups.push({ ...pos, type, age: 0, maxAge: 450 });
}

function spawnBarrier(state: GameState) {
  const pos = randomRightEdgeCell(state);
  const hp = BARRIER_HP + Math.floor(state.wave * 1.5);
  state.barriers.push({ ...pos, hp, maxHp: hp, flashTimer: 0 });
}

function spawnEnemyTower(state: GameState) {
  const pos = randomRightEdgeCell(state);
  const hp = ENEMY_TOWER_HP + Math.floor(state.wave * 1.8);
  state.enemyTowers.push({
    ...pos,
    hp,
    maxHp: hp,
    fireCooldown: ENEMY_TOWER_FIRE_RATE * (0.5 + Math.random() * 0.5),
    flashTimer: 0,
  });
}

function pickEnemyTypeForWave(waveNum: number): EnemyType {
  const r = Math.random();
  if (waveNum <= 2) {
    return r < 0.7 ? ENEMY_TYPES[0] : ENEMY_TYPES[3];
  }
  if (waveNum <= 4) {
    return r < 0.35
      ? ENEMY_TYPES[0]
      : r < 0.55
        ? ENEMY_TYPES[3]
        : r < 0.8
          ? ENEMY_TYPES[1]
          : ENEMY_TYPES[5];
  }
  if (waveNum <= 7) {
    return r < 0.2
      ? ENEMY_TYPES[0]
      : r < 0.35
        ? ENEMY_TYPES[3]
        : r < 0.5
          ? ENEMY_TYPES[1]
          : r < 0.65
            ? ENEMY_TYPES[2]
            : r < 0.75
              ? ENEMY_TYPES[5]
              : r < 0.85
                ? ENEMY_TYPES[6]
                : ENEMY_TYPES[7];
  }
  return r < 0.12
    ? ENEMY_TYPES[4]
    : r < 0.25
      ? ENEMY_TYPES[2]
      : r < 0.38
        ? ENEMY_TYPES[1]
        : r < 0.5
          ? ENEMY_TYPES[7]
          : r < 0.62
            ? ENEMY_TYPES[6]
            : r < 0.75
              ? ENEMY_TYPES[5]
              : r < 0.88
                ? ENEMY_TYPES[3]
                : ENEMY_TYPES[0];
}

function buildWaveEnemyQueue(waveNum: number): EnemyType[] {
  const count = 8 + waveNum * 4;
  const queue: EnemyType[] = [];
  if (waveNum === 4) queue.push(EVIL_UNICORN_BOSS);
  for (let i = 0; i < count; i++) {
    queue.push(pickEnemyTypeForWave(waveNum));
  }
  return queue;
}

function getWaveTowerBudget(waveNum: number) {
  if (waveNum === 4) return 0;
  return Math.min(ENEMY_TOWER_LIMIT, 1 + Math.floor((waveNum - 1) / 2));
}

function getFoodCap(state: GameState) {
  return Math.min(
    2 + Math.floor(state.wave / 5) + Math.max(0, state.players.length - 1),
    6,
  );
}

function getFireSpeedMultiplier(player: Player) {
  return player.buffs.fireSpeed?.multiplier || 1;
}

function maybeDropLoot(
  state: GameState,
  x: number,
  y: number,
  hard: boolean,
  tower: boolean,
) {
  if (!hard && !tower) return;
  const dropChance = tower ? 0.35 : POWER_DROP_CHANCE + (hard ? 0.08 : 0);
  if (Math.random() >= dropChance) return;

  const wantsPower = Math.random() < 0.45 || tower;
  if (wantsPower) {
    spawnPowerPickup(state, Math.random() < 0.5 ? "shield" : "fireSpeed", x, y);
  } else {
    spawnWeaponPickup(state, pickWeaponForWave(state.wave), x, y);
  }
}

function collectPowerPickup(
  state: GameState,
  player: Player,
  x: number,
  y: number,
) {
  const pi = state.powerPickups.findIndex((p) => p.x === x && p.y === y);
  if (pi === -1) return;

  const pickup = state.powerPickups[pi];
  const now = Date.now();
  if (pickup.type === "shield") {
    audio.buffSound();
    player.buffs.shield = {
      expires: now + BUFF_DURATION,
      desc: "Schild",
      stacks: 3,
    };
    spawnDmgNumber(
      state,
      x * CELL + CELL / 2,
      y * CELL - 5,
      "+Shield",
      "#66ccff",
    );
  } else {
    audio.buffSound();
    player.buffs.fireSpeed = {
      expires: now + BUFF_DURATION,
      desc: "Schnellere Schuesse",
      multiplier: 1.7,
    };
    spawnDmgNumber(
      state,
      x * CELL + CELL / 2,
      y * CELL - 5,
      "+Fire",
      "#ffcc44",
    );
  }
  state.powerPickups.splice(pi, 1);
}

function compressPlayerForNextWave(player: Player) {
  if (player.snake.length <= 3) return;
  player.snake.pop();
  const tail = player.snake[player.snake.length - 1];
  tail.armor = Math.min(3, (tail.armor || 1) + 1);
  compactWeaponsFromHead(player);
}

// ============================================================
// PARTICLES
// ============================================================

function spawnParticles(
  state: GameState,
  x: number,
  y: number,
  color: string,
  count = 8,
) {
  for (let i = 0; i < count; i++) {
    const a = ((Math.PI * 2) / count) * i + Math.random() * 0.5;
    state.particles.push({
      x,
      y,
      dx: Math.cos(a) * (1.5 + Math.random() * 3),
      dy: Math.sin(a) * (1.5 + Math.random() * 3),
      life: 20 + Math.random() * 15,
      color,
      size: 2 + Math.random() * 3,
    });
  }
}

function spawnDmgNumber(
  state: GameState,
  x: number,
  y: number,
  text: string,
  color: string,
) {
  state.particles.push({
    x,
    y,
    dx: Math.random() - 0.5,
    dy: -2,
    life: 30,
    color,
    size: 0,
    text,
  });
}

// ============================================================
// PLAYER
// ============================================================

export function createPlayer(
  startX: number,
  startY: number,
  dirX: number,
  dirY: number,
  color: { body: [number, number, number]; glow: string; name: string },
  idx: number,
): Player {
  const snake: Segment[] = [];
  for (let i = 0; i < 5; i++) {
    snake.push({ x: startX - dirX * i, y: startY - dirY * i, weapon: null });
  }
  snake[1].weapon = { type: WEAPONS[0], cooldown: 0, angle: 0, main: true };
  return {
    snake,
    dir: { x: dirX, y: dirY },
    nextDir: { x: dirX, y: dirY },
    alive: true,
    health: PLAYER_MAX_HEALTH,
    maxHealth: PLAYER_MAX_HEALTH,
    color,
    idx,
    respawnTimer: 0,
    buffs: {},
    pendingGrowth: 0,
    _slowTick: 0,
    _fastTick: 0,
  };
}

function respawnPlayer(state: GameState, player: Player) {
  const pos = randomFreeGameCell(state);
  player.snake = [];
  for (let i = 0; i < 5; i++) {
    player.snake.push({ x: pos.x - i, y: pos.y, weapon: null });
  }
  player.snake[1].weapon = {
    type: WEAPONS[0],
    cooldown: 0,
    angle: 0,
    main: true,
  };
  player.dir = { x: 1, y: 0 };
  player.nextDir = { x: 1, y: 0 };
  player.alive = true;
  player.health = player.maxHealth;
  player.respawnTimer = 30;
  player.buffs = {};
  player.pendingGrowth = 0;
}

function growTail(player: Player, amount: number) {
  for (let g = 0; g < amount; g++) {
    const t = player.snake[player.snake.length - 1];
    player.snake.push({ x: t.x, y: t.y, weapon: null });
  }
  compactWeaponsFromHead(player);
}

// Hard invariant: weapons are packed from segment 1 outward. They never drift
// toward the tail during movement; the snake body is built head-to-tail.
function compactWeaponsFromHead(player: Player) {
  const weapons = player.snake
    .slice(1)
    .map((seg) => seg.weapon)
    .filter(Boolean);
  player.snake.slice(1).forEach((seg) => {
    seg.weapon = null;
  });
  weapons
    .slice(0, Math.max(0, player.snake.length - 1))
    .forEach((weapon, idx) => {
      player.snake[idx + 1].weapon = weapon;
    });
}

function installWeaponFromHead(
  player: Player,
  weaponType: WeaponType,
): boolean {
  compactWeaponsFromHead(player);
  const lastStart = player.snake.length - weaponType.segSize;
  for (let start = 1; start <= lastStart; start++) {
    const block = player.snake.slice(start, start + weaponType.segSize);
    if (block.every((seg) => !seg.weapon)) {
      block.forEach((seg, idx) => {
        seg.weapon = {
          type: weaponType,
          cooldown: 0,
          angle: 0,
          main: idx === 0,
        };
      });
      return true;
    }
  }
  return false;
}

function pickupWeapon(
  state: GameState,
  player: Player,
  weaponType: WeaponType,
) {
  if (!player.alive) return false;
  const head = player.snake[0];
  const installed = installWeaponFromHead(player, weaponType);
  if (!installed) {
    spawnDmgNumber(
      state,
      head.x * CELL + CELL / 2,
      head.y * CELL - 5,
      "Kein Platz",
      "#ff6688",
    );
    audio.debuffSound();
    return false;
  }

  audio.weaponSound();
  spawnDmgNumber(
    state,
    head.x * CELL + CELL / 2,
    head.y * CELL - 5,
    `+${weaponType.name}`,
    weaponType.color,
  );
  return true;
}

function tryCollectWeaponPickup(
  state: GameState,
  player: Player,
  x: number,
  y: number,
) {
  const wi = state.weaponPickups.findIndex((w) => w.x === x && w.y === y);
  if (wi === -1) return;

  const pickup = state.weaponPickups[wi];
  if (pickupWeapon(state, player, pickup.weapon)) {
    state.weaponPickups.splice(wi, 1);
  }
}

function damageSnake(state: GameState, player: Player, amount: number) {
  // Hitstop on player damage — pauses everything for ~60ms per hit so the
  // impact reads. Capped so multi-damage events don't lock the game.
  state.hitstopMs = Math.min(120, (state.hitstopMs || 0) + 60);
  for (let i = 0; i < amount; i++) {
    if (player.buffs.shield && player.buffs.shield.expires > Date.now()) {
      player.buffs.shield.stacks = (player.buffs.shield.stacks || 0) - 1;
      spawnDmgNumber(
        state,
        player.snake[0].x * CELL + CELL / 2,
        player.snake[0].y * CELL - 8,
        "Schild",
        "#66ccff",
      );
      spawnParticles(
        state,
        player.snake[0].x * CELL + CELL / 2,
        player.snake[0].y * CELL + CELL / 2,
        "#66ccff",
        5,
      );
      if ((player.buffs.shield.stacks || 0) <= 0) delete player.buffs.shield;
      audio.hitSound();
      continue;
    }
    player.health--;
    if (player.health > 0) continue;

    if (player.snake.length <= 1) {
      player.alive = false;
      audio.dieSound();
      return;
    }

    // Prefer to lose the LAST NON-WEAPON segment first — turret-bearing blocks
    // are precious. Only sacrifice a weapon segment if there's no plain body
    // left to absorb the hit. Head (segment 0) is never popped here.
    let removeIdx = -1;
    for (let s = player.snake.length - 1; s > 0; s--) {
      if (!player.snake[s].weapon) {
        removeIdx = s;
        break;
      }
    }
    if (removeIdx === -1) removeIdx = player.snake.length - 1;
    const [removed] = player.snake.splice(removeIdx, 1);
    if ((removed.armor || 1) > 1) {
      removed.armor = (removed.armor || 1) - 1;
      player.health = player.maxHealth;
      spawnDmgNumber(
        state,
        removed.x * CELL + CELL / 2,
        removed.y * CELL - 8,
        "Hart",
        "#d06bff",
      );
      audio.hitSound();
      continue;
    }
    const { px, py } = cellCenter(removed.x, removed.y);
    spawnParticles(
      state,
      px,
      py,
      removed.weapon?.type.color || player.color.glow,
      removed.weapon ? 7 : 4,
    );
    spawnDmgNumber(state, px, py - 8, "-Block", player.color.glow);
    compactWeaponsFromHead(player);
    player.health = player.maxHealth;
  }
  audio.hitSound();
}

function damageBarrier(
  state: GameState,
  barrier: Barrier,
  amount: number,
  color = "#cccccc",
) {
  barrier.hp -= amount;
  barrier.flashTimer = 90;
  const { px, py } = cellCenter(barrier.x, barrier.y);
  spawnDmgNumber(state, px, py - 15, `-${amount}`, color);
  if (barrier.hp <= 0) {
    spawnParticles(state, px, py, "#8888aa", 10);
    const idx = state.barriers.indexOf(barrier);
    if (idx !== -1) state.barriers.splice(idx, 1);
  }
}

function damageEnemyTower(
  state: GameState,
  tower: EnemyTower,
  amount: number,
  color = "#cccccc",
) {
  if (tower.hp <= 0) return;
  tower.hp -= amount;
  tower.flashTimer = 90;
  const { px, py } = cellCenter(tower.x, tower.y);
  spawnDmgNumber(state, px, py - 15, `-${amount}`, color);
  if (tower.hp <= 0) {
    state.teamScore += 2;
    state.waveTargetsDestroyed++;
    spawnParticles(state, px, py, "#ff4466", 12);
    spawnDmgNumber(state, px, py - 25, "+2", "#ffff44");
    maybeDropLoot(state, px, py, true, true);
    const idx = state.enemyTowers.indexOf(tower);
    if (idx !== -1) state.enemyTowers.splice(idx, 1);
  }
}

function damageNest(state: GameState, amount: number, x?: number, y?: number) {
  if (state.nest.hp <= 0) return;
  state.nest.hp = Math.max(0, state.nest.hp - amount);
  state.nest.flashTimer = 220;
  const center = nestCenter(state);
  spawnDmgNumber(
    state,
    x ?? center.x,
    (y ?? center.y) - 18,
    `Nest -${amount}`,
    "#ff6688",
  );
  spawnParticles(state, center.x, center.y, "#ff6688", 8);
  audio.hitSound();
}

function shiftCellObjectsLeft<T extends { x: number }>(
  items: T[],
  keep = (item: T) => item.x >= 0,
) {
  items.forEach((item) => {
    item.x -= 1;
  });
  return items.filter(keep);
}

function advanceConvoy(state: GameState) {
  // The core (nest) is the moving objective. If filled dirt is in the column
  // about to enter the nest's footprint, the convoy stalls — players must dig.
  if (isCoreBlocked(state)) {
    state.coreBlocked = true;
    return;
  }
  state.coreBlocked = false;

  state.routeDistance++;

  // Convoy progress pushes the death wall back. Forward motion is safety.
  state.deathWallX = Math.max(DEATH_WALL_MIN_X, state.deathWallX - 1);

  // Shift the terrain layer along with all entity positions; generate fresh
  // dirt at the right edge.
  shiftTerrainLeft(state);

  // Convoy plows any soft dirt that ended up inside the nest's footprint.
  // Combat is the focus; soft dirt should never STOP the convoy — it just
  // gets dust-clouded as the core rolls over it.
  const plowed = plowNestSoftCells(state);
  for (const p of plowed) {
    spawnParticles(
      state,
      p.x * CELL + CELL / 2,
      p.y * CELL + CELL / 2,
      "#7a4a2a",
      4,
    );
  }

  state.foods = shiftCellObjectsLeft(state.foods);
  state.bombs = shiftCellObjectsLeft(state.bombs);
  state.barriers = shiftCellObjectsLeft(state.barriers);
  state.enemyTowers = shiftCellObjectsLeft(state.enemyTowers, (tower) => {
    if (tower.x >= 0) return true;
    if (tower.hp > 0) state.waveTargetsDestroyed++;
    return false;
  });
  state.weaponPickups = shiftCellObjectsLeft(state.weaponPickups);
  state.powerPickups = shiftCellObjectsLeft(state.powerPickups);

  state.enemies.forEach((e) => {
    e.x -= CELL;
  });
  state.enemies = state.enemies.filter((e) => e.x > -CELL * 2);
  state.projectiles.forEach((p) => {
    p.x -= CELL;
  });
  state.projectiles = state.projectiles.filter((p) => p.x > -CELL * 2);

  for (let bi = state.barriers.length - 1; bi >= 0; bi--) {
    const barrier = state.barriers[bi];
    if (isNestCell(state, barrier.x, barrier.y)) {
      damageNest(
        state,
        2,
        barrier.x * CELL + CELL / 2,
        barrier.y * CELL + CELL / 2,
      );
      state.barriers.splice(bi, 1);
      continue;
    }
    for (const player of state.players) {
      if (!player.alive || player.respawnTimer > 0) continue;
      if (
        player.snake.some((seg) => seg.x === barrier.x && seg.y === barrier.y)
      ) {
        damageSnake(state, player, 1);
        damageBarrier(state, barrier, 2, player.color.glow);
        break;
      }
    }
  }

  for (let ti = state.enemyTowers.length - 1; ti >= 0; ti--) {
    const tower = state.enemyTowers[ti];
    if (isNestCell(state, tower.x, tower.y)) {
      damageNest(
        state,
        3,
        tower.x * CELL + CELL / 2,
        tower.y * CELL + CELL / 2,
      );
      state.waveTargetsDestroyed++;
      state.enemyTowers.splice(ti, 1);
    }
  }

  // Shift the snake along with the rest of the world so the body doesn't
  // appear to drift right relative to terrain on each scroll. Player must
  // actively push forward (chew or move east) to make real progress.
  state.players.forEach((player) => {
    if (!player.alive) return;
    for (const seg of player.snake) {
      seg.x -= 1;
    }
  });

  // Off-screen left = the death wall has consumed you. Damage applied here
  // is a safety net; the death wall column already does the heavy lifting.
  state.players.forEach((player) => {
    if (!player.alive || player.respawnTimer > 0) return;
    if (player.snake[0].x < 0) {
      damageSnake(state, player, 1);
      spawnDmgNumber(
        state,
        Math.max(0, player.snake[0].x) * CELL + CELL / 2,
        player.snake[0].y * CELL - 8,
        "Zu weit hinten",
        "#ff6688",
      );
    }
  });

  // Walker pathing depends on terrain — flow field is invalidated by the shift.
  rebuildFlowField(state);
}

// ============================================================
// KILL ENEMY
// ============================================================

function killEnemy(state: GameState, e: Enemy) {
  if (!state.enemies.includes(e)) return;
  state.teamScore += e.type.score;
  // Scaled kill payoff: heavier enemies = bigger pop. Particle count scales
  // with score (1 → 10 particles, 6 → 30 particles for boss-tier).
  const burst = 6 + Math.round(e.type.score * 4);
  spawnParticles(state, e.x, e.y, e.type.color, burst);
  // Bonus radial flash for heavy enemies (score >= 3) so kills feel weighty.
  if (e.type.score >= 3) {
    spawnParticles(state, e.x, e.y, "#ffffff", 4);
    // Hitstop scales with weight: 30ms heavy, 60ms boss-tier (Riese/boss).
    const stop = e.type.hp >= 20 ? 60 : 30;
    state.hitstopMs = Math.min(120, (state.hitstopMs || 0) + stop);
  }
  spawnDmgNumber(state, e.x, e.y - 10, `+${e.type.score}`, "#ffff44");
  audio.killSound();
  state.waveTargetsDestroyed++;

  // Bomber explodes on death
  if (e.type.explodes) {
    const r = e.type.explodeRadius! * CELL;
    spawnParticles(state, e.x, e.y, "#ffaa00", 15);
    state.players.forEach((p) => {
      if (!p.alive || p.respawnTimer > 0) return;
      for (const seg of p.snake) {
        const { px, py } = cellCenter(seg.x, seg.y);
        if (dist(e.x, e.y, px, py) < r) {
          damageSnake(state, p, e.type.explodeDmg!);
          break;
        }
      }
    });
    state.enemies.forEach((e2) => {
      if (e2 === e) return;
      if (dist(e.x, e.y, e2.x, e2.y) < r) {
        e2.hp -= e.type.explodeDmg!;
        e2.flashTimer = 100;
      }
    });
  }

  // Splitter spawns 2 smaller enemies
  if (e.type.splits) {
    state.waveTargetsTotal += 2;
    for (let i = 0; i < 2; i++) {
      const angle = Math.random() * Math.PI * 2;
      state.enemies.push({
        x: e.x + Math.cos(angle) * 15,
        y: e.y + Math.sin(angle) * 15,
        type: ENEMY_TYPES[0],
        hp: 2,
        maxHp: 2,
        fireCooldown: 0,
        contactCooldown: 0,
        slowed: false,
        slowTimer: 0,
        flashTimer: 0,
      });
    }
  }

  // Weapon pickup drop. Players must collect it and have empty body cells.
  maybeDropLoot(
    state,
    e.x,
    e.y,
    e.type.score >= 3 ||
      e.type.hp >= 8 ||
      !!e.type.shoots ||
      !!e.type.explodes ||
      !!e.type.splits,
    false,
  );

  const idx = state.enemies.indexOf(e);
  if (idx !== -1) state.enemies.splice(idx, 1);
}

// ============================================================
// WAVE
// ============================================================

function startWave(state: GameState) {
  audio.waveSound();
  state.speed = Math.max(75, BASE_SPEED - (state.wave - 1) * 8);
  state.bombs = [];
  state.foods = [];
  state.barriers = [];
  state.enemyTowers = [];
  state.powerPickups = [];
  state.projectiles = [];

  // Each wave is a fresh labyrinth seed.
  state.terrainSeed = (Math.random() * 0xffffffff) >>> 0;
  const fresh = initTerrain(state.terrainSeed, state.nest);
  state.terrain = fresh.terrain;
  state.coreBlocked = false;
  rebuildFlowField(state);

  // Plant Waechter guards adjacent to some crystal POIs — opening a POI is risky.
  placePOIGuards(state);

  // Reset death wall each wave (player gets a breather on wave start).
  state.deathWallX = DEATH_WALL_START_X;
  state.nextDeathWallTick = Date.now() + DEATH_WALL_ADVANCE_MS * 1.5;

  // Per-wave route checkpoint — wave clears when convoy advances WAVE_ROUTE_LENGTH
  // cells beyond this OR all enemies die (whichever first). Restores the
  // escort-fantasy "destination" rhythm the design called for.
  state.waveRouteStart = state.routeDistance;
  state.hitstopMs = 0;
  const foodCount = Math.min(
    1 + Math.floor(state.wave / 4) + Math.max(0, state.players.length - 1),
    5,
  );
  for (let i = 0; i < foodCount; i++) spawnFood(state);
  const barrierCount = state.wave === 1 ? 0 : 1;
  for (let i = 0; i < barrierCount; i++) spawnBarrier(state);

  state.waveEnemyQueue = buildWaveEnemyQueue(state.wave);
  const towerBudget = getWaveTowerBudget(state.wave);
  state.waveTargetsTotal = state.waveEnemyQueue.length + towerBudget;
  state.waveTargetsDestroyed = 0;
  state.waveTowerSpawnsRemaining = towerBudget;

  const now = Date.now();
  state.nextBombSpawn = now + Math.max(1500, 5000 - state.wave * 350);
  state.nextFoodSpawn = now + 2600;
  state.nextBarrierSpawn = now + 2200;
  state.nextTowerSpawn = now + 5200;
  state.nextConvoyScroll = now + CONVOY_SCROLL_MS;

  // Start readable, then keep feeding pressure through the finite wave queue.
  const openingPack = Math.min(3, 1 + Math.floor(state.wave / 2));
  for (let i = 0; i < openingPack && state.waveEnemyQueue.length > 0; i++) {
    const t = state.waveEnemyQueue.shift()!;
    if (!spawnEnemy(state, t)) state.waveTargetsDestroyed++;
  }
  state.nextEnemySpawn = now + 1800;
}

function isWaveCleared(state: GameState) {
  // Kill-quota path (original): every queued enemy + tower spawned + dead.
  const killQuota =
    state.waveEnemyQueue.length === 0 &&
    state.waveTowerSpawnsRemaining === 0 &&
    state.enemies.length === 0 &&
    state.enemyTowers.length === 0;
  if (killQuota) return true;
  // Escort path: convoy advanced enough cells past wave-start. Restores the
  // "we made it through this stretch" feel even when enemies linger.
  const routeCovered = state.routeDistance - state.waveRouteStart;
  if (routeCovered >= WAVE_ROUTE_LENGTH) return true;
  return false;
}

function recordWaveProgress(state: GameState, reachedWave: number) {
  const safeWave = Math.min(MAX_WAVES, Math.max(1, reachedWave));
  if (safeWave <= state.waveRecord) return;
  state.waveRecord = safeWave;
  state.newWaveRecord = true;
  localStorage.setItem("coopWaveRecord", String(state.waveRecord));
}

// ============================================================
// CREATE INITIAL STATE
// ============================================================

export function createInitialState(playerCount = 3): GameState {
  const mid = Math.floor(ROWS / 2);
  const nestSize = 2;
  const activePlayerCount = Math.min(3, Math.max(1, Math.floor(playerCount)));
  const players = [
    createPlayer(
      10,
      mid - 1,
      1,
      0,
      { body: [255, 170, 0], glow: "#ffaa00", name: "Orange" },
      0,
    ),
    createPlayer(
      10,
      mid + 2,
      1,
      0,
      { body: [0, 170, 255], glow: "#00aaff", name: "Blau" },
      1,
    ),
    createPlayer(
      8,
      mid + 5,
      1,
      0,
      { body: [68, 255, 136], glow: "#44ff88", name: "Gruen" },
      2,
    ),
  ].slice(0, activePlayerCount);

  const nest = {
    x: 5,
    y: Math.floor(ROWS / 2) - Math.floor(nestSize / 2),
    size: nestSize,
    hp: NEST_MAX_HEALTH + (activePlayerCount - 1) * 6,
    maxHp: NEST_MAX_HEALTH + (activePlayerCount - 1) * 6,
    flashTimer: 0,
  };
  const terrainSeed = (Math.random() * 0xffffffff) >>> 0;
  const { terrain } = initTerrain(terrainSeed, nest);

  const state: GameState = {
    players,
    nest,
    foods: [],
    bombs: [],
    barriers: [],
    enemyTowers: [],
    weaponPickups: [],
    powerPickups: [],
    enemies: [],
    projectiles: [],
    particles: [],
    teamScore: 0,
    wave: 1,
    running: true,
    speed: BASE_SPEED,
    highscore: parseInt(localStorage.getItem("coopHighscore") || "0"),
    waveRecord: parseInt(localStorage.getItem("coopWaveRecord") || "1"),
    newWaveRecord: false,
    snakeAccum: 0,
    waveEnemyQueue: [],
    nextFoodSpawn: 0,
    nextBombSpawn: 0,
    nextEnemySpawn: 0,
    nextBarrierSpawn: 0,
    nextTowerSpawn: 0,
    nextConvoyScroll: 0,
    routeDistance: 0,
    routeGoal: ROUTE_GOAL_CELLS,
    waveTargetsTotal: 0,
    waveTargetsDestroyed: 0,
    waveTowerSpawnsRemaining: 0,
    terrain,
    flowField: [],
    coreBlocked: false,
    terrainSeed,
    deathWallX: DEATH_WALL_START_X,
    nextDeathWallTick: 0,
    hitstopMs: 0,
    waveRouteStart: 0,
  };
  rebuildFlowField(state);

  // startWave will rebuild terrain + place guards for wave 1.
  startWave(state);
  return state;
}

// Normal movement removes the physical tail cell only after weapon cells are
// packed next to the head. This preserves towers without letting them drift.
function popTailPreservingWeapons(p: Player) {
  if (p.snake.length <= 1) return;
  compactWeaponsFromHead(p);
  p.snake.pop();
}

// ============================================================
// CHEW (multi-tier hardness)
// ============================================================

function chewRequiredFor(kind: string): number {
  switch (kind) {
    case "soft":
      return CHEW_TICKS_SOFT;
    case "medium":
      return CHEW_TICKS_MEDIUM;
    case "hard":
      return CHEW_TICKS_HARD;
    case "crystal":
      return CHEW_TICKS_CRYSTAL;
    case "bedrock":
      return Number.POSITIVE_INFINITY;
    default:
      return 0;
  }
}

function chewDustColor(kind: string, fruitVariant: boolean): string {
  if (kind === "crystal")
    return fruitVariant ? CRYSTAL_FRUIT_COLOR : CRYSTAL_WEAPON_COLOR;
  if (kind === "medium") return "#7a6f8a";
  if (kind === "hard") return "#5a5a6a";
  if (kind === "bedrock") return "#5566aa";
  return "#7a4a2a";
}

type ChewOutcome = "pass" | "chewing" | "broke";

/**
 * Process a snake-head bite at (x,y). Returns:
 *   - 'pass'    cell is walkable, snake moves normally
 *   - 'chewing' cell is filled and not yet broken; snake STAYS in place
 *   - 'broke'   cell just broke open; loot dropped; snake moves into the now-walkable cell
 *
 * Bedrock returns 'chewing' forever (snake bumps but never breaks through).
 * Sets dirtyRef.v = true if terrain was mutated (caller must rebuild flow field).
 */
function tickChew(
  state: GameState,
  x: number,
  y: number,
  dirtyRef: { v: boolean },
): ChewOutcome {
  const cell = state.terrain[y]?.[x];
  if (!isFilled(cell) || !cell) return "pass";

  // Unbreakable bedrock — snake just bumps and stays. Tiny spark for feedback.
  if (cell.kind === "bedrock") {
    spawnParticles(
      state,
      x * CELL + CELL / 2,
      y * CELL + CELL / 2,
      "#5566aa",
      1,
    );
    return "chewing";
  }

  const required = chewRequiredFor(cell.kind);
  cell.chewProgress = (cell.chewProgress ?? 0) + 1;

  const fruitVariant = cell.kind === "crystal" && cell.buried?.type === "fruit";
  const dust = chewDustColor(cell.kind, fruitVariant);
  spawnParticles(state, x * CELL + CELL / 2, y * CELL + CELL / 2, dust, 2);
  audio.eatSound();

  if (cell.chewProgress < required) return "chewing";

  // Break-through.
  const wasCrystal = cell.kind === "crystal";
  const buried = digCell(state, x, y);
  dirtyRef.v = true;
  spawnParticles(
    state,
    x * CELL + CELL / 2,
    y * CELL + CELL / 2,
    dust,
    wasCrystal ? 14 : cell.kind === "hard" ? 12 : 7,
  );
  if (buried) {
    if (buried.type === "fruit") {
      state.foods.push({
        x,
        y,
        fruit: buried.payload as ReturnType<typeof pickFruit>,
        age: 0,
        maxAge: 999,
      });
    } else {
      state.weaponPickups.push({
        x,
        y,
        weapon: buried.payload as WeaponType,
        age: 0,
        maxAge: 450,
      });
    }
  }
  return "broke";
}

// ============================================================
// SNAKE TICK (grid-based)
// ============================================================

export function snakeTick(state: GameState): "gameover" | "victory" | null {
  if (!state.running) return null;
  const now = Date.now();

  // Expire buffs
  state.players.forEach((p) => {
    if (p.respawnTimer > 0) p.respawnTimer--;
    for (const key in p.buffs) {
      if (now >= p.buffs[key].expires) delete p.buffs[key];
    }
  });

  // Apply directions
  state.players.forEach((p) => {
    if (!p.alive) return;
    const nd = { ...p.nextDir };
    p.dir = nd;
  });

  // Compute next heads
  const nextHeads = state.players.map((p) => {
    if (!p.alive) return null;
    if (p.buffs.slowDown) {
      p._slowTick++;
      if (p._slowTick % 2 === 0)
        return { x: p.snake[0].x, y: p.snake[0].y, _skip: true };
    }
    const rawX = p.snake[0].x + p.dir.x;
    const rawY = p.snake[0].y + p.dir.y;
    if (rawX < 0 || rawX >= COLS || rawY < 0 || rawY >= ROWS) {
      return { x: p.snake[0].x, y: p.snake[0].y, _skip: true };
    }
    const next = clampToArena(rawX, rawY);
    const hx = next.x;
    const hy = next.y;
    return { x: hx, y: hy, _skip: false };
  });

  // Check deaths
  const dying = new Set<number>();
  state.players.forEach((p, i) => {
    if (!p.alive || p.respawnTimer > 0) return;
    const head = nextHeads[i];
    if (!head || head._skip) return;
    if (p.snake.some((s) => s.x === head.x && s.y === head.y)) {
      dying.add(i);
      return;
    }
    if (state.bombs.some((b) => b.x === head.x && b.y === head.y)) dying.add(i);
  });

  if (dying.size > 0) audio.dieSound();
  dying.forEach((i) => {
    state.players[i].alive = false;
  });

  // Move survivors
  let terrainDirty = false;
  state.players.forEach((p, i) => {
    if (!p.alive) return;
    const head = nextHeads[i];
    if (!head || head._skip) return;
    if (isNestCell(state, head.x, head.y)) {
      spawnDmgNumber(
        state,
        head.x * CELL + CELL / 2,
        head.y * CELL - 5,
        "Nest",
        "#ffcc66",
      );
      return;
    }
    const barrier = state.barriers.find(
      (b) => b.x === head.x && b.y === head.y,
    );
    if (barrier) {
      damageSnake(state, p, 1);
      damageBarrier(state, barrier, 1, p.color.glow);
      return;
    }
    const tower = state.enemyTowers.find(
      (t) => t.x === head.x && t.y === head.y,
    );
    if (tower) {
      damageSnake(state, p, 2);
      damageEnemyTower(state, tower, 1, p.color.glow);
      return;
    }

    // Worm bites the cell ahead. Soft/medium/hard take multiple ticks; bedrock
    // is unbreakable. While chewing, the snake stays in place — convoy still
    // scrolls, enemies still attack, death wall still marches.
    {
      const dirtyRef = { v: terrainDirty };
      const outcome = tickChew(state, head.x, head.y, dirtyRef);
      terrainDirty = dirtyRef.v;
      if (outcome === "chewing") return;
      // 'pass' or 'broke' — fall through to actual movement.
    }

    p.snake.unshift({ x: head.x, y: head.y, weapon: null });

    const fi = state.foods.findIndex((f) => f.x === head.x && f.y === head.y);
    if (fi !== -1) {
      const fruit = state.foods[fi].fruit;
      state.teamScore += fruit.points;
      state.foods.splice(fi, 1);

      const eff = fruit.effect;
      if (!eff) {
        audio.eatSound();
      } else if (eff === "bonus") {
        audio.bonusSound();
        state.players.forEach((other, j) => {
          if (j !== i && other.alive && other.snake.length > 0) {
            const tail = other.snake[other.snake.length - 1];
            other.snake.push({ x: tail.x, y: tail.y, weapon: null });
          }
        });
      } else if (eff === "speedUp") {
        audio.buffSound();
        p.buffs.speedUp = { expires: now + BUFF_DURATION, desc: "Schnell!" };
      } else if (eff === "slowDown") {
        audio.debuffSound();
        p.buffs.slowDown = { expires: now + BUFF_DURATION, desc: "Langsam!" };
      } else if (eff === "shrink") {
        audio.debuffSound();
        if (p.snake.length > 3) {
          p.snake.splice(-2);
          compactWeaponsFromHead(p);
        }
      } else if (eff === "growOne") {
        audio.buffSound();
        growTail(p, 1);
      } else if (eff === "grow") {
        audio.buffSound();
        growTail(p, 3);
      } else if (eff === "heal") {
        audio.healSound();
        p.health = p.maxHealth;
        growTail(p, 3);
        state.players.forEach((other, j) => {
          if (j !== i && other.alive) {
            other.health = Math.min(other.maxHealth, other.health + 1);
            growTail(other, 1);
          }
        });
      }
    } else {
      tryCollectWeaponPickup(state, p, head.x, head.y);
      collectPowerPickup(state, p, head.x, head.y);
      if ((p.pendingGrowth || 0) > 0) {
        p.pendingGrowth--;
      } else {
        popTailPreservingWeapons(p);
      }
    }
  });

  // Speed-up extra move
  state.players.forEach((p) => {
    if (!p.alive || !p.buffs.speedUp) return;
    p._fastTick++;
    if (p._fastTick % 2 !== 0) return;
    const rawX = p.snake[0].x + p.dir.x;
    const rawY = p.snake[0].y + p.dir.y;
    if (rawX < 0 || rawX >= COLS || rawY < 0 || rawY >= ROWS) return;
    const next = clampToArena(rawX, rawY);
    const hx = next.x;
    const hy = next.y;
    if (p.snake.some((s) => s.x === hx && s.y === hy)) return;
    if (state.bombs.some((b) => b.x === hx && b.y === hy)) {
      p.alive = false;
      audio.dieSound();
      return;
    }
    if (isNestCell(state, hx, hy)) {
      spawnDmgNumber(
        state,
        hx * CELL + CELL / 2,
        hy * CELL - 5,
        "Nest",
        "#ffcc66",
      );
      return;
    }
    const barrier = state.barriers.find((b) => b.x === hx && b.y === hy);
    if (barrier) {
      damageSnake(state, p, 1);
      damageBarrier(state, barrier, 1, p.color.glow);
      return;
    }
    const tower = state.enemyTowers.find((t) => t.x === hx && t.y === hy);
    if (tower) {
      damageSnake(state, p, 2);
      damageEnemyTower(state, tower, 1, p.color.glow);
      return;
    }
    // Speed-buff bonus tick: chews 2x effectively (extra bite per main tick).
    {
      const dirtyRef = { v: terrainDirty };
      const outcome = tickChew(state, hx, hy, dirtyRef);
      terrainDirty = dirtyRef.v;
      if (outcome === "chewing") return;
    }
    p.snake.unshift({ x: hx, y: hy, weapon: null });
    const fi = state.foods.findIndex((f) => f.x === hx && f.y === hy);
    if (fi !== -1) {
      const fruit = state.foods[fi].fruit;
      state.teamScore += fruit.points;
      audio.eatSound();
      if (fruit.effect === "growOne") growTail(p, 1);
      else if (fruit.effect === "grow") growTail(p, 3);
      else if (fruit.effect === "heal") p.health = p.maxHealth;
      state.foods.splice(fi, 1);
    } else {
      tryCollectWeaponPickup(state, p, hx, hy);
      collectPowerPickup(state, p, hx, hy);
      if ((p.pendingGrowth || 0) > 0) {
        p.pendingGrowth--;
      } else {
        popTailPreservingWeapons(p);
      }
    }
  });

  state.players.forEach((p) => {
    if (p.alive) compactWeaponsFromHead(p);
  });

  // Refresh walker pathing every tick — snake body cells block the flow field
  // (body-as-wall pillar), so any movement invalidates the prior field.
  // 26×26 BFS is cheap (~1ms).
  rebuildFlowField(state);
  if (terrainDirty) {
    state.coreBlocked = isCoreBlocked(state);
  }

  // Age food/bombs
  state.foods.forEach((f) => f.age++);
  state.foods = state.foods.filter((f) => f.age < f.maxAge);
  state.weaponPickups.forEach((w) => w.age++);
  state.weaponPickups = state.weaponPickups.filter((w) => w.age < w.maxAge);
  state.powerPickups.forEach((p) => p.age++);
  state.powerPickups = state.powerPickups.filter((p) => p.age < p.maxAge);
  state.nest.flashTimer = Math.max(0, state.nest.flashTimer - state.speed);
  state.barriers.forEach((b) => {
    b.flashTimer = Math.max(0, b.flashTimer - state.speed);
  });
  state.enemyTowers.forEach((t) => {
    t.flashTimer = Math.max(0, t.flashTimer - state.speed);
  });
  state.bombs.forEach((b) => {
    b.age++;
    if (b.age % 15 === 0) audio.bombTickSound();
  });
  state.bombs = state.bombs.filter((b) => b.age < b.maxAge);

  if (state.routeDistance >= state.routeGoal) {
    state.running = false;
    recordWaveProgress(state, MAX_WAVES);
    audio.winSound();
    return "victory";
  }

  // Wave completion: kill quota OR route covered (whichever first).
  if (isWaveCleared(state)) {
    // If route-cleared with surviving threats, despawn them with a celebratory
    // particle pop — feels like "we made it through, the survivors retreat."
    if (state.enemies.length > 0 || state.enemyTowers.length > 0) {
      state.enemies.forEach((e) => {
        spawnParticles(state, e.x, e.y, e.type.color, 6);
      });
      state.enemyTowers.forEach((t) => {
        const { px, py } = cellCenter(t.x, t.y);
        spawnParticles(state, px, py, "#ff4466", 6);
      });
      state.enemies = [];
      state.enemyTowers = [];
      state.waveEnemyQueue = [];
      state.waveTowerSpawnsRemaining = 0;
    }
    state.wave++;
    if (state.wave > MAX_WAVES) {
      state.running = false;
      recordWaveProgress(state, MAX_WAVES);
      audio.winSound();
      return "victory";
    }
    state.players.forEach((p) => {
      if (p.alive) compressPlayerForNextWave(p);
    });
    state.players.forEach((p) => {
      if (!p.alive) respawnPlayer(state, p);
    });
    startWave(state);
  }

  // The nest is the defended objective; dead players still matter, but a fallen
  // nest is the clearest loss condition for the prototype.
  if (state.nest.hp <= 0 || state.players.every((p) => !p.alive)) {
    state.running = false;
    recordWaveProgress(state, state.wave);
    if (state.teamScore > state.highscore) {
      state.highscore = state.teamScore;
      localStorage.setItem("coopHighscore", String(state.highscore));
    }
    return "gameover";
  }

  return null;
}

// ============================================================
// SMOOTH UPDATE (called every frame)
// ============================================================

type WeaponTarget =
  | { kind: "enemy"; entity: Enemy; x: number; y: number }
  | { kind: "tower"; entity: EnemyTower; x: number; y: number }
  | { kind: "barrier"; entity: Barrier; x: number; y: number };

function findWeaponTarget(
  state: GameState,
  weapon: WeaponType,
  sx: number,
  sy: number,
): WeaponTarget | null {
  const range = weapon.range * CELL;
  const preferred = weapon.targetPriority || "enemy";

  const nearestHostile = (): WeaponTarget | null => {
    let target: WeaponTarget | null = null;
    let best = Infinity;
    for (const e of state.enemies) {
      if (e.phased) continue;
      const d = dist(sx, sy, e.x, e.y);
      if (d < range && d < best) {
        best = d;
        target = { kind: "enemy", entity: e, x: e.x, y: e.y };
      }
    }
    for (const t of state.enemyTowers) {
      const { px, py } = cellCenter(t.x, t.y);
      const d = dist(sx, sy, px, py);
      if (d < range && d < best) {
        best = d;
        target = { kind: "tower", entity: t, x: px, y: py };
      }
    }
    return target;
  };

  const nearestBarrier = (): WeaponTarget | null => {
    let target: WeaponTarget | null = null;
    let best = Infinity;
    for (const b of state.barriers) {
      const { px, py } = cellCenter(b.x, b.y);
      const d = dist(sx, sy, px, py);
      if (d < range && d < best) {
        best = d;
        target = { kind: "barrier", entity: b, x: px, y: py };
      }
    }
    return target;
  };

  return preferred === "barrier"
    ? nearestBarrier() || nearestHostile()
    : nearestHostile() || nearestBarrier();
}

function homingTargetPosition(
  state: GameState,
  target: Enemy | Barrier | EnemyTower,
): { x: number; y: number } | null {
  if ("type" in target) {
    return state.enemies.includes(target) ? { x: target.x, y: target.y } : null;
  }
  if ("fireCooldown" in target) {
    if (!state.enemyTowers.includes(target)) return null;
    const { px, py } = cellCenter(target.x, target.y);
    return { x: px, y: py };
  }
  if (!state.barriers.includes(target)) return null;
  const { px, py } = cellCenter(target.x, target.y);
  return { x: px, y: py };
}

export function smoothUpdate(state: GameState, dt: number) {
  if (!state.running) return;
  // Hitstop: pause everything (enemies, projectiles, particles, spawns) for
  // a few frames after impacts. Decrement and bail; the hit reads.
  if (state.hitstopMs > 0) {
    state.hitstopMs = Math.max(0, state.hitstopMs - dt);
    return;
  }
  const now = Date.now();
  const W = CANVAS_SIZE,
    H = CANVAS_SIZE;
  const maxFood = getFoodCap(state);

  // Timed spawning
  if (now >= state.nextConvoyScroll) {
    advanceConvoy(state);
    state.nextConvoyScroll =
      now + Math.max(520, CONVOY_SCROLL_MS - state.wave * 25);
  }
  if (now >= state.nextFoodSpawn && state.foods.length < maxFood) {
    spawnFood(state);
    state.nextFoodSpawn =
      now + Math.max(2200, 4200 - state.players.length * 500);
  }
  if (
    state.wave > 1 &&
    now >= state.nextBombSpawn &&
    state.bombs.length < state.wave + 1
  ) {
    spawnBomb(state);
    state.nextBombSpawn = now + Math.max(1500, 5000 - state.wave * 350);
  }
  if (
    now >= state.nextBarrierSpawn &&
    state.barriers.length < Math.min(4 + state.wave, 12)
  ) {
    spawnBarrier(state);
    state.nextBarrierSpawn = now + Math.max(1800, 3600 - state.wave * 180);
  }
  if (
    now >= state.nextTowerSpawn &&
    state.waveTowerSpawnsRemaining > 0 &&
    state.enemyTowers.length <
      Math.min(1 + Math.floor(state.wave / 2), ENEMY_TOWER_LIMIT)
  ) {
    spawnEnemyTower(state);
    state.waveTowerSpawnsRemaining--;
    state.nextTowerSpawn = now + Math.max(3800, 9000 - state.wave * 350);
  }
  if (now >= state.nextEnemySpawn && state.waveEnemyQueue.length > 0) {
    const t = state.waveEnemyQueue.shift()!;
    if (!spawnEnemy(state, t)) state.waveTargetsDestroyed++;
    state.nextEnemySpawn = now + Math.max(600, 2200 - state.wave * 140);
  }

  // Death wall: only kicks in from wave 4+. Early waves are pure tower-defense
  // gameplay — combat focus, no constant rear pressure. The wall is reserved
  // for later waves as a "things get serious" escalation.
  const deathWallActive = state.wave >= 4;
  if (deathWallActive) {
    if (state.nextDeathWallTick === 0) {
      state.nextDeathWallTick = now + DEATH_WALL_ADVANCE_MS * 1.5;
    }
    if (now >= state.nextDeathWallTick) {
      state.deathWallX += 1;
      // Wall scales speed slightly with wave for late-game pressure.
      state.nextDeathWallTick =
        now + Math.max(900, DEATH_WALL_ADVANCE_MS - state.wave * 90);
    }
  } else {
    // Keep the wall pinned off-screen during early waves.
    state.deathWallX = DEATH_WALL_MIN_X;
    state.nextDeathWallTick = now + DEATH_WALL_ADVANCE_MS * 1.5;
  }

  // Damage anything at or behind the wall column (in viewport coords).
  // The wall consumes everything to its left, including snake tails, but
  // we only ping segments AT the wall column to avoid spamming damage.
  if (deathWallActive && state.deathWallX >= 0) {
    const wallCol = state.deathWallX;
    state.players.forEach((p) => {
      if (!p.alive || p.respawnTimer > 0) return;
      // Burn from tail forward — segments that get caught die first.
      let segmentBurned = false;
      for (let s = p.snake.length - 1; s >= 0 && !segmentBurned; s--) {
        if (p.snake[s].x <= wallCol) {
          damageSnake(state, p, DEATH_WALL_SNAKE_DMG);
          segmentBurned = true;
        }
      }
    });
    // If the wall has reached the core column, drain core HP fast.
    if (wallCol >= state.nest.x) {
      // Apply only once per ~600ms via flashTimer-style throttle on the nest.
      if (state.nest.flashTimer <= 0) {
        damageNest(
          state,
          DEATH_WALL_CORE_DMG,
          state.nest.x * CELL + CELL / 2,
          state.nest.y * CELL + CELL / 2,
        );
      }
    }
  }

  // Update enemies
  const dtSec = dt / 1000;
  for (let ei = state.enemies.length - 1; ei >= 0; ei--) {
    const e = state.enemies[ei];
    e.flashTimer = Math.max(0, e.flashTimer - dt);
    if (e.slowTimer > 0) {
      e.slowTimer -= dt;
      if (e.slowTimer <= 0) e.slowed = false;
    }
    e.contactCooldown = Math.max(0, e.contactCooldown - dt);

    const nestTarget = nestCenter(state);
    const targetX = nestTarget.x;
    const targetY = nestTarget.y;

    // Layer-aware movement:
    //  - Flyer: lerp straight to core, ignore terrain (legacy behavior).
    //  - Walker: drift left while off-screen, then follow flow-field cell-by-cell.
    //            If stuck on a filled cell with no flow, idle until the convoy
    //            scrolls (or a snake digs) opens a path.
    let mvX = targetX;
    let mvY = targetY;
    if (e.type.layer === "walker") {
      const cellX = Math.floor(e.x / CELL);
      const cellY = Math.floor(e.y / CELL);
      if (cellX >= COLS) {
        // Off-screen right: drift left into the arena.
        mvX = (COLS - 1) * CELL + CELL / 2;
        mvY = e.y;
      } else if (
        cellX >= state.nest.x &&
        cellX < state.nest.x + state.nest.size &&
        cellY >= state.nest.y &&
        cellY < state.nest.y + state.nest.size
      ) {
        // On a nest cell — head straight at core for the contact hit.
        mvX = targetX;
        mvY = targetY;
      } else {
        const flow = flowAt(state, cellX, cellY);
        if (flow) {
          mvX = (cellX + flow.dx) * CELL + CELL / 2;
          mvY = (cellY + flow.dy) * CELL + CELL / 2;
        } else if (!isWalkable(state.terrain[cellY]?.[cellX])) {
          // Stuck inside dirt (e.g. spawned-into-wall edge case): hold position.
          mvX = e.x;
          mvY = e.y;
        }
        // else: walkable cell but no flow path = unreachable nest; idle.
      }
    }

    const angle = Math.atan2(mvY - e.y, mvX - e.x);
    const spd = e.type.speed * (e.slowed ? 0.4 : 1) * CELL * dtSec;
    e.x += Math.cos(angle) * spd;
    e.y += Math.sin(angle) * spd;

    if (e.type.shoots) {
      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0) {
        const a = Math.atan2(targetY - e.y, targetX - e.x);
        const shotBack = e.type.name === "Nacht-Einhorn" ? 0.95 : 0;
        const shotX = e.x - Math.cos(a) * (CELL * shotBack);
        const shotY = e.y - Math.sin(a) * (CELL * shotBack);
        state.projectiles.push({
          x: shotX,
          y: shotY,
          dx: Math.cos(a) * 3,
          dy: Math.sin(a) * 3,
          damage: e.type.projDmg!,
          size: 4,
          color: "#ff4466",
          friendly: false,
          life: 2500,
        });
        e.fireCooldown = e.type.fireRateMs!;
        audio.enemyShootSound();
      }
    }

    // Contact damage
    if (e.contactCooldown <= 0) {
      let hit = false;
      for (let pi2 = 0; pi2 < state.players.length; pi2++) {
        const p = state.players[pi2];
        if (!p.alive || p.respawnTimer > 0) continue;
        for (const seg of p.snake) {
          const { px, py } = cellCenter(seg.x, seg.y);
          if (dist(e.x, e.y, px, py) < CELL * 0.65) {
            damageSnake(state, p, 1);
            e.hp -= 1;
            e.flashTimer = 100;
            e.contactCooldown = 500;
            hit = true;
            break;
          }
        }
        if (hit) break;
      }
      if (!hit && dist(e.x, e.y, nestTarget.x, nestTarget.y) < CELL * 0.95) {
        const nestDamage =
          e.type.name === "Nacht-Einhorn" ? 3 : e.type.score >= 3 ? 2 : 1;
        damageNest(state, nestDamage, e.x, e.y);
        e.hp -= 1;
        e.flashTimer = 100;
        e.contactCooldown = 700;
      }
    }

    // DOT
    if (e.dotTimer && e.dotTimer > 0) {
      e.dotTimer -= dt;
      e._dotTick = (e._dotTick || 0) - dt;
      if (e._dotTick <= 0) {
        e.hp -= e.dotDmg || 1;
        e.flashTimer = 50;
        e._dotTick = 500;
        spawnParticles(state, e.x, e.y, "#ff6622", 2);
      }
      if (e.dotTimer <= 0) {
        e.dotTimer = 0;
        delete e._dotTick;
      }
    }

    // Ghost phasing
    if (e.type.phases) {
      e._phaseTimer = (e._phaseTimer || 0) + dt;
      e.phased = e._phaseTimer % 3000 > 2000;
    }

    if (e.hp <= 0) {
      killEnemy(state, e);
    }
  }

  // Static enemy towers
  state.enemyTowers.forEach((tower) => {
    tower.fireCooldown -= dt;
    tower.flashTimer = Math.max(0, tower.flashTimer - dt);
    if (tower.fireCooldown > 0) return;

    const { px: tx, py: ty } = cellCenter(tower.x, tower.y);
    const core = nestCenter(state);
    const targetX = core.x;
    const targetY = core.y;
    const a = Math.atan2(targetY - ty, targetX - tx);
    state.projectiles.push({
      x: tx,
      y: ty,
      dx: Math.cos(a) * 3.2,
      dy: Math.sin(a) * 3.2,
      damage: 1,
      size: 5,
      color: "#ff2255",
      friendly: false,
      life: 2600,
    });
    tower.fireCooldown = Math.max(650, ENEMY_TOWER_FIRE_RATE - state.wave * 65);
    audio.enemyShootSound();
  });

  // Auto-fire weapons
  state.players.forEach((p, pIdx) => {
    if (!p.alive) return;
    p.snake.forEach((seg) => {
      if (!seg.weapon || !seg.weapon.main) return;
      const w = seg.weapon;
      const fireBoost = getFireSpeedMultiplier(p);
      w.cooldown -= dt * fireBoost;
      if (w.cooldown > 0) return;

      const { px: sx, py: sy } = cellCenter(seg.x, seg.y);
      const target = findWeaponTarget(state, w.type, sx, sy);

      if (target) {
        const a = Math.atan2(target.y - sy, target.x - sx);
        w.angle = a;
        w.cooldown = w.type.rateMs / fireBoost;

        const makeProj = (angle: number): Projectile => ({
          x: sx,
          y: sy,
          dx: Math.cos(angle) * w.type.projSpeed,
          dy: Math.sin(angle) * w.type.projSpeed,
          damage: w.type.damage,
          size: w.type.projSize,
          color: w.type.color,
          friendly: true,
          life: 1500,
          owner: pIdx,
          pierce: w.type.pierce || false,
          splash: w.type.splash || 0,
          slow: w.type.slow || false,
          homing: w.type.homing ? target.entity : null,
          chain: w.type.chain || 0,
          dot: w.type.dot || false,
          targetPriority: w.type.targetPriority || "enemy",
        });

        if (w.type.double) {
          state.projectiles.push(makeProj(a - 0.15));
          state.projectiles.push(makeProj(a + 0.15));
        } else {
          state.projectiles.push(makeProj(a));
        }
        audio.shootSound();
      }
    });
  });

  // Update projectiles
  for (let pi = state.projectiles.length - 1; pi >= 0; pi--) {
    const p = state.projectiles[pi];

    if (p.homing && p.friendly) {
      const target = homingTargetPosition(state, p.homing);
      if (target) {
        const desired = Math.atan2(target.y - p.y, target.x - p.x);
        const current = Math.atan2(p.dy, p.dx);
        let diff = desired - current;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turn = Math.min(Math.abs(diff), 0.06) * Math.sign(diff);
        const newA = current + turn;
        const spd = Math.hypot(p.dx, p.dy);
        p.dx = Math.cos(newA) * spd;
        p.dy = Math.sin(newA) * spd;
      }
    }

    p.x += p.dx * dtSec * 60;
    p.y += p.dy * dtSec * 60;
    p.life -= dt;

    if (p.life <= 0 || p.x < -30 || p.x > W + 30 || p.y < -30 || p.y > H + 30) {
      state.projectiles.splice(pi, 1);
      continue;
    }

    if (p.friendly) {
      const hitEnemy = () => {
        for (let ei = state.enemies.length - 1; ei >= 0; ei--) {
          const e = state.enemies[ei];
          if (e.phased) continue;
          if (dist(p.x, p.y, e.x, e.y) < p.size + e.type.size * CELL * 0.4) {
            e.hp -= p.damage;
            e.flashTimer = 80;
            if (p.slow) {
              e.slowed = true;
              e.slowTimer = 2000;
            }
            if (p.dot) {
              e.dotTimer = (e.dotTimer || 0) + 1500;
              e.dotDmg = p.damage;
            }
            spawnDmgNumber(state, e.x, e.y - 15, `-${p.damage}`, p.color);

            if (p.splash && p.splash > 0) {
              state.enemies.forEach((e2) => {
                if (e2 === e || e2.phased) return;
                if (dist(p.x, p.y, e2.x, e2.y) < p.splash! * CELL) {
                  e2.hp -= Math.ceil(p.damage / 2);
                  e2.flashTimer = 80;
                }
              });
              state.barriers.forEach((b) => {
                const { px, py } = cellCenter(b.x, b.y);
                if (dist(p.x, p.y, px, py) < p.splash! * CELL) {
                  damageBarrier(state, b, Math.ceil(p.damage / 2), p.color);
                }
              });
              state.enemyTowers.forEach((t) => {
                const { px, py } = cellCenter(t.x, t.y);
                if (dist(p.x, p.y, px, py) < p.splash! * CELL) {
                  damageEnemyTower(state, t, Math.ceil(p.damage / 2), p.color);
                }
              });
              spawnParticles(state, p.x, p.y, p.color, 6);
            }

            if (p.chain && p.chain > 0) {
              let chainFrom = e;
              let chainLeft = p.chain;
              const chained = new Set([e]);
              while (chainLeft > 0) {
                let best: Enemy | null = null;
                let bestD = CELL * 4;
                for (const e2 of state.enemies) {
                  if (chained.has(e2) || e2.phased) continue;
                  const d = dist(chainFrom.x, chainFrom.y, e2.x, e2.y);
                  if (d < bestD) {
                    best = e2;
                    bestD = d;
                  }
                }
                if (!best) break;
                best.hp -= Math.ceil(p.damage * 0.6);
                best.flashTimer = 80;
                chained.add(best);
                spawnParticles(state, best.x, best.y, "#ffff00", 3);
                chainFrom = best;
                chainLeft--;
              }
            }

            if (e.hp <= 0) killEnemy(state, e);
            if (!p.pierce) state.projectiles.splice(pi, 1);
            return !p.pierce;
          }
        }
        for (let ti = state.enemyTowers.length - 1; ti >= 0; ti--) {
          const t = state.enemyTowers[ti];
          const { px, py } = cellCenter(t.x, t.y);
          if (dist(p.x, p.y, px, py) < p.size + CELL * 0.45) {
            damageEnemyTower(state, t, p.damage, p.color);
            if (!p.pierce) state.projectiles.splice(pi, 1);
            return !p.pierce;
          }
        }
        return false;
      };

      const hitBarrier = () => {
        for (let bi = state.barriers.length - 1; bi >= 0; bi--) {
          const b = state.barriers[bi];
          const { px, py } = cellCenter(b.x, b.y);
          if (dist(p.x, p.y, px, py) < p.size + CELL * 0.45) {
            damageBarrier(state, b, p.damage, p.color);

            if (p.splash && p.splash > 0) {
              state.enemies.forEach((e) => {
                if (e.phased) return;
                if (dist(p.x, p.y, e.x, e.y) < p.splash! * CELL) {
                  e.hp -= Math.ceil(p.damage / 2);
                  e.flashTimer = 80;
                }
              });
              state.enemyTowers.forEach((t) => {
                const c = cellCenter(t.x, t.y);
                if (dist(p.x, p.y, c.px, c.py) < p.splash! * CELL) {
                  damageEnemyTower(state, t, Math.ceil(p.damage / 2), p.color);
                }
              });
              state.barriers.forEach((b2) => {
                if (b2 === b) return;
                const c = cellCenter(b2.x, b2.y);
                if (dist(p.x, p.y, c.px, c.py) < p.splash! * CELL) {
                  damageBarrier(state, b2, Math.ceil(p.damage / 2), p.color);
                }
              });
              spawnParticles(state, p.x, p.y, p.color, 6);
            }

            if (!p.pierce) state.projectiles.splice(pi, 1);
            return !p.pierce;
          }
        }
        return false;
      };

      const removed =
        p.targetPriority === "barrier"
          ? hitBarrier() || hitEnemy()
          : hitEnemy() || hitBarrier();
      if (removed) continue;
    } else {
      let removed = false;
      for (const pl of state.players) {
        if (!pl.alive || pl.respawnTimer > 0) continue;
        for (const seg of pl.snake) {
          const { px, py } = cellCenter(seg.x, seg.y);
          if (dist(p.x, p.y, px, py) < CELL * 0.5 + p.size) {
            damageSnake(state, pl, p.damage);
            state.projectiles.splice(pi, 1);
            removed = true;
            break;
          }
        }
        if (removed) break;
      }
      if (removed) continue;
      const nc = nestCenter(state);
      if (dist(p.x, p.y, nc.x, nc.y) < CELL * 1.1 + p.size) {
        damageNest(state, p.damage, p.x, p.y);
        state.projectiles.splice(pi, 1);
        removed = true;
      }
      if (removed) continue;
    }
  }

  // Update particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.dx;
    p.y += p.dy;
    p.dy += 0.05;
    p.life--;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
}

// ============================================================
// INPUT
// ============================================================

export function handleKeyDown(state: GameState, key: string, code = "") {
  if (!state.running) return;
  const [p1, p2, p3] = state.players;
  const solo = state.players.length === 1;
  const input = code.startsWith("Numpad") ? code : key;

  switch (input) {
    case "ArrowUp":
      if (solo) {
        if (p1.alive && p1.dir.y !== 1) p1.nextDir = { x: 0, y: -1 };
      } else if (p1.alive && p1.dir.y !== 1) p1.nextDir = { x: 0, y: -1 };
      break;
    case "ArrowDown":
      if (solo) {
        if (p1.alive && p1.dir.y !== -1) p1.nextDir = { x: 0, y: 1 };
      } else if (p1.alive && p1.dir.y !== -1) p1.nextDir = { x: 0, y: 1 };
      break;
    case "ArrowLeft":
      if (solo) {
        if (p1.alive && p1.dir.x !== 1) p1.nextDir = { x: -1, y: 0 };
      } else if (p1.alive && p1.dir.x !== 1) p1.nextDir = { x: -1, y: 0 };
      break;
    case "ArrowRight":
      if (solo) {
        if (p1.alive && p1.dir.x !== -1) p1.nextDir = { x: 1, y: 0 };
      } else if (p1.alive && p1.dir.x !== -1) p1.nextDir = { x: 1, y: 0 };
      break;
    case "w":
    case "W":
      if (solo) {
        if (p1.alive && p1.dir.y !== 1) p1.nextDir = { x: 0, y: -1 };
      } else if (p2?.alive && p2.dir.y !== 1) p2.nextDir = { x: 0, y: -1 };
      break;
    case "s":
    case "S":
      if (solo) {
        if (p1.alive && p1.dir.y !== -1) p1.nextDir = { x: 0, y: 1 };
      } else if (p2?.alive && p2.dir.y !== -1) p2.nextDir = { x: 0, y: 1 };
      break;
    case "a":
    case "A":
      if (solo) {
        if (p1.alive && p1.dir.x !== 1) p1.nextDir = { x: -1, y: 0 };
      } else if (p2?.alive && p2.dir.x !== 1) p2.nextDir = { x: -1, y: 0 };
      break;
    case "d":
    case "D":
      if (solo) {
        if (p1.alive && p1.dir.x !== -1) p1.nextDir = { x: 1, y: 0 };
      } else if (p2?.alive && p2.dir.x !== -1) p2.nextDir = { x: 1, y: 0 };
      break;
    case "Numpad8":
    case "8":
      if (p3?.alive && p3.dir.y !== 1) p3.nextDir = { x: 0, y: -1 };
      break;
    case "Numpad5":
    case "5":
      if (p3?.alive && p3.dir.y !== -1) p3.nextDir = { x: 0, y: 1 };
      break;
    case "Numpad4":
    case "4":
      if (p3?.alive && p3.dir.x !== 1) p3.nextDir = { x: -1, y: 0 };
      break;
    case "Numpad6":
    case "6":
      if (p3?.alive && p3.dir.x !== -1) p3.nextDir = { x: 1, y: 0 };
      break;
  }
}
