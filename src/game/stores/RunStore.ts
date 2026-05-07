import { makeAutoObservable } from 'mobx';
import { cargoCapacityOnPlayer, cargoOnPlayer } from '../sim/cargo.ts';
import type { FormationMode, GameEvent, RunPhase, UpgradeChoice, World } from '../sim/types.ts';

export class RunStore {
  phase: 'ready' | 'playing' | 'upgrade' | 'gameover' | 'complete' = 'ready';
  score = 0;
  goldCredits = 0;
  coreHp = 10;
  coreMaxHp = 10;
  routeProgress = 0;
  routeDistance = 0;
  snakeLength = 0;
  enemies = 0;
  pickups = 0;
  weapons = 0;
  projectiles = 0;
  solidTerrain = 0;
  openTerrain = 0;
  cargoGold = 0;
  cargoCapacity = 0;
  upgradeChoices: UpgradeChoice[] = [];
  wagonCapacity = 3;
  digRadiusBonus = 0;
  depositRadiusBonus = 0;
  shieldStacks = 0;
  fireSpeedMs = 0;
  formationMode: FormationMode = 'follow';
  runPhase: RunPhase = 'crawl';
  survivalWave = 0;
  survivalRemaining = 0;
  latestEvent = 'Press movement to start';

  constructor() {
    makeAutoObservable(this);
  }

  start() {
    if (this.phase === 'ready') {
      this.phase = 'playing';
      this.latestEvent = 'Convoy online';
    }
  }

  syncFromWorld(world: World, events: GameEvent[]) {
    this.score = world.score;
    this.goldCredits = world.goldCredits;
    this.coreHp = world.core.hp;
    this.coreMaxHp = world.core.maxHp;
    this.routeProgress = world.routeProgress;
    this.routeDistance = world.routeDistance;
    this.snakeLength = world.players[0]?.body.length ?? 0;
    this.enemies = world.enemies.length;
    this.pickups = world.pickups.length;
    this.projectiles = world.projectiles.length;
    this.solidTerrain = world.terrain.filter(cell => cell.solid).length;
    this.openTerrain = world.terrain.length - this.solidTerrain;
    const player = world.players[0];
    this.weapons = player?.body.filter(segment => segment.weapon).length ?? 0;
    this.cargoGold = player ? cargoOnPlayer(player) : 0;
    this.cargoCapacity = player ? this.cargoGold + cargoCapacityOnPlayer(player, world.upgrades.wagonCapacity) : 0;
    this.upgradeChoices = [...world.upgradeChoices];
    this.wagonCapacity = world.upgrades.wagonCapacity;
    this.digRadiusBonus = world.upgrades.digRadiusBonus;
    this.depositRadiusBonus = world.upgrades.depositRadiusBonus;
    this.shieldStacks = player?.buffs.shieldStacks ?? 0;
    this.fireSpeedMs = player?.buffs.fireSpeedMs ?? 0;
    this.formationMode = player?.formationMode ?? 'follow';
    this.runPhase = world.runPhase;
    this.survivalWave = world.survivalWave;
    this.survivalRemaining = world.survivalSpawnRemaining;

    const lastEvent = events.at(-1);
    if (lastEvent?.type === 'pickup_collected') {
      this.latestEvent = 'Body length increased';
    } else if (lastEvent?.type === 'weapon_mounted') {
      this.latestEvent = `${lastEvent.weaponKind} mounted`;
    } else if (lastEvent?.type === 'buff_applied') {
      this.latestEvent = `${lastEvent.buff} buff`;
    } else if (lastEvent?.type === 'weapon_fired') {
      this.latestEvent = `${lastEvent.weaponKind} fired`;
    } else if (lastEvent?.type === 'enemy_destroyed') {
      this.latestEvent = 'Threat destroyed';
    } else if (lastEvent?.type === 'body_intercepted_projectile') {
      this.latestEvent = 'Body blocked shot';
    } else if (lastEvent?.type === 'core_damaged') {
      this.latestEvent = 'Core impact';
    } else if (lastEvent?.type === 'enemy_blocked') {
      this.latestEvent = 'Body intercepted threat';
    } else if (lastEvent?.type === 'body_segment_destroyed') {
      this.latestEvent = lastEvent.hadWeapon ? 'Segment lost (weapon destroyed!)' : 'Segment destroyed';
    } else if (lastEvent?.type === 'weapon_lost') {
      this.latestEvent = `${lastEvent.weaponKind} lost!`;
    } else if (lastEvent?.type === 'terrain_dug') {
      this.latestEvent = `Dug ${lastEvent.cells} mud`;
    } else if (lastEvent?.type === 'gold_loaded') {
      this.latestEvent = `Loaded ${lastEvent.amount} gold`;
    } else if (lastEvent?.type === 'gold_deposited') {
      this.latestEvent = `Gold delivered +${lastEvent.credits} credits`;
    } else if (lastEvent?.type === 'survival_start') {
      this.latestEvent = `Anchor pulse ${lastEvent.wave}`;
    } else if (lastEvent?.type === 'survival_clear') {
      this.latestEvent = `Anchor cleared ${lastEvent.wave}`;
    } else if (lastEvent?.type === 'upgrade_stop') {
      this.latestEvent = 'Upgrade chamber';
    } else if (lastEvent?.type === 'upgrade_skipped') {
      this.latestEvent = 'Core moving again';
    } else if (lastEvent?.type === 'upgrade_bought') {
      this.latestEvent = `${lastEvent.kind} upgraded`;
    }

    if (world.pausedForUpgrade) {
      this.phase = 'upgrade';
    } else if (world.core.hp <= 0) {
      this.phase = 'gameover';
      this.latestEvent = 'Core lost';
    } else if (world.routeProgress >= 1) {
      this.phase = 'complete';
      this.latestEvent = 'Route complete';
    }
  }

  reset() {
    this.phase = 'ready';
    this.score = 0;
    this.goldCredits = 0;
    this.coreHp = 10;
    this.coreMaxHp = 10;
    this.routeProgress = 0;
    this.routeDistance = 0;
    this.snakeLength = 0;
    this.enemies = 0;
    this.pickups = 0;
    this.weapons = 0;
    this.projectiles = 0;
    this.solidTerrain = 0;
    this.openTerrain = 0;
    this.cargoGold = 0;
    this.cargoCapacity = 0;
    this.upgradeChoices = [];
    this.wagonCapacity = 3;
    this.digRadiusBonus = 0;
    this.depositRadiusBonus = 0;
    this.shieldStacks = 0;
    this.fireSpeedMs = 0;
    this.formationMode = 'follow';
    this.runPhase = 'crawl';
    this.survivalWave = 0;
    this.survivalRemaining = 0;
    this.latestEvent = 'Press movement to start';
  }
}
