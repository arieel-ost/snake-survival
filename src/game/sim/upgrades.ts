import type { GameEvent, UpgradeChoice, UpgradeKind, World } from './types.ts';

const UPGRADE_DEFS: Record<UpgradeKind, Omit<UpgradeChoice, 'id'>> = {
  wagonCapacity: {
    kind: 'wagonCapacity',
    title: 'Bigger Wagons',
    desc: '+1 gold capacity on every empty body wagon.',
    cost: 75,
  },
  digRadius: {
    kind: 'digRadius',
    title: 'Grinding Jaw',
    desc: 'Wider digging bite for faster tunnels and veins.',
    cost: 90,
  },
  depositRange: {
    kind: 'depositRange',
    title: 'Core Magnet',
    desc: 'Loaded wagons can deposit from farther away.',
    cost: 65,
  },
  coreRepair: {
    kind: 'coreRepair',
    title: 'Core Repair',
    desc: 'Restore 3 core health immediately.',
    cost: 70,
  },
  coreFortify: {
    kind: 'coreFortify',
    title: 'Core Plating',
    desc: '+2 max core health and repair 2 health.',
    cost: 110,
  },
};

const UPGRADE_ORDER: UpgradeKind[] = ['wagonCapacity', 'digRadius', 'depositRange', 'coreRepair', 'coreFortify'];

export function makeUpgradeChoices(world: World): UpgradeChoice[] {
  const stopIndex = Math.max(0, Math.floor(world.nextUpgradeDistance / Math.max(1, world.config.upgradeStopInterval)) - 1);
  const offset = stopIndex % UPGRADE_ORDER.length;
  return [0, 1, 2].map(index => {
    const kind = UPGRADE_ORDER[(offset + index) % UPGRADE_ORDER.length];
    const def = UPGRADE_DEFS[kind];
    return {
      ...def,
      id: `${kind}-${world.nextUpgradeDistance}`,
    };
  });
}

export function maybeTriggerUpgradeStop(world: World, events: GameEvent[]) {
  if (!world.config.upgradeStopsEnabled || world.pausedForUpgrade) return;
  if (world.runPhase !== 'crawl') return;
  if (world.routeDistance < world.nextUpgradeDistance) return;

  world.pausedForUpgrade = true;
  world.upgradeChoices = makeUpgradeChoices(world);
  world.nextUpgradeDistance += world.config.upgradeStopInterval;
  events.push({ type: 'upgrade_stop' });
}

export function applyUpgradeChoice(world: World, choiceId: string, events: GameEvent[] = []) {
  const choice = world.upgradeChoices.find(candidate => candidate.id === choiceId);
  if (!choice || world.goldCredits < choice.cost) return false;

  world.goldCredits -= choice.cost;
  if (choice.kind === 'wagonCapacity') {
    world.upgrades.wagonCapacity += 1;
  } else if (choice.kind === 'digRadius') {
    world.upgrades.digRadiusBonus += 8;
  } else if (choice.kind === 'depositRange') {
    world.upgrades.depositRadiusBonus += 18;
  } else if (choice.kind === 'coreRepair') {
    world.core.hp = Math.min(world.core.maxHp, world.core.hp + 3);
  } else if (choice.kind === 'coreFortify') {
    world.core.maxHp += 2;
    world.core.hp = Math.min(world.core.maxHp, world.core.hp + 2);
  }

  world.pausedForUpgrade = false;
  world.upgradeChoices = [];
  events.push({ type: 'upgrade_bought', kind: choice.kind, cost: choice.cost });
  return true;
}

export function skipUpgradeChoice(world: World, events: GameEvent[] = []) {
  if (!world.pausedForUpgrade) return false;

  world.pausedForUpgrade = false;
  world.upgradeChoices = [];
  world.nextUpgradeDistance = Math.max(
    world.nextUpgradeDistance,
    world.routeDistance + world.config.upgradeStopInterval,
  );
  events.push({ type: 'upgrade_skipped' });
  return true;
}
