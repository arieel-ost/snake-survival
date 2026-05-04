import { makeAutoObservable } from 'mobx';
import type { FormationMode, GameEvent, World } from '../sim/types.ts';

export class RunStore {
  phase: 'ready' | 'playing' | 'gameover' | 'complete' = 'ready';
  score = 0;
  coreHp = 10;
  coreMaxHp = 10;
  routeProgress = 0;
  routeDistance = 0;
  snakeLength = 0;
  enemies = 0;
  pickups = 0;
  weapons = 0;
  projectiles = 0;
  shieldStacks = 0;
  fireSpeedMs = 0;
  formationMode: FormationMode = 'follow';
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
    this.coreHp = world.core.hp;
    this.coreMaxHp = world.core.maxHp;
    this.routeProgress = world.routeProgress;
    this.routeDistance = world.routeDistance;
    this.snakeLength = world.players[0]?.body.length ?? 0;
    this.enemies = world.enemies.length;
    this.pickups = world.pickups.length;
    this.projectiles = world.projectiles.length;
    const player = world.players[0];
    this.weapons = player?.body.filter(segment => segment.weapon).length ?? 0;
    this.shieldStacks = player?.buffs.shieldStacks ?? 0;
    this.fireSpeedMs = player?.buffs.fireSpeedMs ?? 0;
    this.formationMode = player?.formationMode ?? 'follow';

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
    }

    if (world.core.hp <= 0) {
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
    this.coreHp = 10;
    this.coreMaxHp = 10;
    this.routeProgress = 0;
    this.routeDistance = 0;
    this.snakeLength = 0;
    this.enemies = 0;
    this.pickups = 0;
    this.weapons = 0;
    this.projectiles = 0;
    this.shieldStacks = 0;
    this.fireSpeedMs = 0;
    this.formationMode = 'follow';
    this.latestEvent = 'Press movement to start';
  }
}
