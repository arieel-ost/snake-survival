import { Graphics, Texture, type Renderer } from 'pixi.js';
import type { EnemyState, WeaponKind } from '../sim/types.ts';

export type TextureAtlas = {
  head: Texture;
  segment: Texture;
  segmentDamaged: Texture;
  core: Texture;
  enemies: Record<EnemyState['kind'], Texture>;
  weapons: Record<WeaponKind, Texture>;
  pickups: Record<string, Texture>;
  projectileFriendly: Texture;
  projectileHostile: Texture;
  shieldRing: Texture;
};

const ENEMY_FILL: Record<EnemyState['kind'], number> = {
  chaser: 0xd74f65,
  shooter: 0xd98a3d,
  brute: 0x9a55d6,
  schwarm: 0xe85577,
  bomber: 0xff6622,
  geist: 0x5588aa,
  splitter: 0x44bb66,
};

const WEAPON_FILL: Record<WeaponKind, number> = {
  pea: 0x7be66f,
  frost: 0x72d7ff,
  laser: 0xff4466,
  kanone: 0xffaa22,
  blitz: 0xddaaff,
  rakete: 0xff6644,
};

function drawHead(g: Graphics) {
  g.circle(0, 0, 12).fill(0xd99145);
  g.circle(0, 0, 12).stroke({ color: 0xffd7a0, width: 2 });
  g.moveTo(4, -2).lineTo(12, 0).lineTo(4, 2).fill(0x27190e);
}

function drawSegment(g: Graphics, damaged: boolean) {
  const fill = damaged ? 0x994433 : 0xcf8244;
  const ring = damaged ? 0xff6655 : 0xe6b47e;
  g.circle(0, 0, 10).fill(fill);
  g.circle(0, 0, 10).stroke({ color: ring, width: 2 });
}

function drawCore(g: Graphics) {
  g.circle(0, 0, 32).fill(0x1f3435);
  g.circle(0, 0, 24).fill(0xa6d8d1);
  g.circle(0, 0, 24).stroke({ color: 0xe8fff8, width: 2 });
  g.circle(0, 0, 8).fill(0xe8fff8);
  // cross detail
  g.moveTo(-12, 0).lineTo(12, 0).stroke({ color: 0x6ab8b0, width: 2, alpha: 0.6 });
  g.moveTo(0, -12).lineTo(0, 12).stroke({ color: 0x6ab8b0, width: 2, alpha: 0.6 });
}

function drawEnemy(g: Graphics, kind: EnemyState['kind']) {
  const fill = ENEMY_FILL[kind];
  const r = kind === 'brute' ? 18 : kind === 'bomber' || kind === 'splitter' ? 16 : kind === 'shooter' ? 14 : kind === 'schwarm' ? 9 : kind === 'geist' ? 12 : 13;

  // Shadow
  g.circle(0, 0, r + 3).fill(0x331821);

  if (kind === 'geist') {
    g.circle(0, 0, r).fill({ color: fill, alpha: 0.45 });
    g.circle(0, 0, r).stroke({ color: 0xaaddff, width: 2, alpha: 0.6 });
    // Wispy marks
    g.moveTo(-4, -4).bezierCurveTo(-2, -8, 2, -8, 4, -4).stroke({ color: 0xffffff, width: 1, alpha: 0.5 });
    g.moveTo(-3, 3).bezierCurveTo(-1, 7, 1, 7, 3, 3).stroke({ color: 0xffffff, width: 1, alpha: 0.4 });
  } else {
    g.circle(0, 0, r).fill(fill);
    g.circle(0, 0, r).stroke({ color: lighten(fill, 0.4), width: 2 });
  }

  // Distinct marks
  switch (kind) {
    case 'chaser':
      // Arrow pointing forward
      g.moveTo(r * 0.5, 0).lineTo(-r * 0.3, -r * 0.35).lineTo(-r * 0.3, r * 0.35).closePath().fill({ color: 0x000000, alpha: 0.3 });
      break;
    case 'shooter':
      // Crosshair
      g.moveTo(-7, 0).lineTo(7, 0).stroke({ color: 0x2b1c12, width: 3, alpha: 0.8 });
      g.moveTo(0, -7).lineTo(0, 7).stroke({ color: 0x2b1c12, width: 3, alpha: 0.8 });
      break;
    case 'brute':
      // Thick ring
      g.circle(0, 0, r * 0.45).stroke({ color: 0x2a1738, width: 4, alpha: 0.8 });
      // Spikes
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        g.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7)
          .lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95)
          .stroke({ color: 0x2a1738, width: 2, alpha: 0.6 });
      }
      break;
    case 'schwarm':
      // X mark
      g.moveTo(-4, -4).lineTo(4, 4).stroke({ color: 0x3b1520, width: 2, alpha: 0.9 });
      g.moveTo(4, -4).lineTo(-4, 4).stroke({ color: 0x3b1520, width: 2, alpha: 0.9 });
      break;
    case 'bomber':
      // Hazard triangle
      g.moveTo(0, -r * 0.6)
        .lineTo(r * 0.5, r * 0.4)
        .lineTo(-r * 0.5, r * 0.4)
        .closePath()
        .stroke({ color: 0x331100, width: 3, alpha: 0.85 });
      g.circle(0, r * 0.1, 3).fill(0xff0000);
      break;
    case 'splitter':
      // Two inner dots
      g.circle(-5, 0, 4).fill({ color: 0x115522, alpha: 0.7 });
      g.circle(5, 0, 4).fill({ color: 0x115522, alpha: 0.7 });
      // Split line
      g.moveTo(0, -r * 0.7).lineTo(0, r * 0.7).stroke({ color: 0x115522, width: 2, alpha: 0.5 });
      break;
  }
}

function drawWeaponPickup(g: Graphics, kind: WeaponKind) {
  const fill = WEAPON_FILL[kind];
  g.circle(0, 0, 18).fill(0x111a1f);
  g.circle(0, 0, 14).fill(0x9b7bff);
  g.circle(0, 0, 14).stroke({ color: 0xf7fff0, width: 2 });
  // Weapon icon (barrel)
  g.moveTo(-8, 4).lineTo(8, -4).stroke({ color: fill, width: 4, alpha: 0.95 });
  g.circle(8, -4, 3).fill(fill);
}

function drawPickup(g: Graphics, kind: string) {
  if (kind === 'shield') {
    g.circle(0, 0, 18).fill(0x111a1f);
    g.circle(0, 0, 14).fill(0x72d7ff);
    g.circle(0, 0, 14).stroke({ color: 0xf7fff0, width: 2 });
    // Shield shape
    g.moveTo(0, -11).lineTo(10, -4).lineTo(8, 8).lineTo(0, 13).lineTo(-8, 8).lineTo(-10, -4).closePath()
      .stroke({ color: 0xf4fdff, width: 3, alpha: 0.95 });
  } else if (kind === 'fireSpeed') {
    g.circle(0, 0, 18).fill(0x111a1f);
    g.circle(0, 0, 14).fill(0xffcf5e);
    g.circle(0, 0, 14).stroke({ color: 0xf7fff0, width: 2 });
    // Lightning bolt
    g.moveTo(-3, -13).lineTo(6, -3).lineTo(1, -3).lineTo(6, 13).lineTo(-7, 1).lineTo(-1, 1).closePath().fill(0x2b210b);
  } else {
    // food
    g.circle(0, 0, 18).fill(0x111a1f);
    g.circle(0, 0, 14).fill(0x88d36d);
    g.circle(0, 0, 14).stroke({ color: 0xf7fff0, width: 2 });
    // Plus sign
    g.moveTo(-9, 0).lineTo(9, 0).stroke({ color: 0x173018, width: 4, alpha: 0.95 });
    g.moveTo(0, -9).lineTo(0, 9).stroke({ color: 0x173018, width: 4, alpha: 0.95 });
  }
}

function drawProjectile(g: Graphics, friendly: boolean) {
  const fill = friendly ? 0x7be66f : 0xff9b48;
  const ring = friendly ? 0xeaffdf : 0xffd7b0;
  g.circle(0, 0, 7).fill({ color: fill, alpha: 0.25 });
  g.circle(0, 0, 5).fill(friendly ? 0x18301c : 0x3a2015);
  g.circle(0, 0, 4).fill(fill);
  g.circle(0, 0, 4).stroke({ color: ring, width: 1 });
}

function drawShieldRing(g: Graphics) {
  g.circle(0, 0, 22).stroke({ color: 0x72d7ff, width: 3, alpha: 0.6 });
  // Sparkle dots
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * 2 * i) / 6;
    g.circle(Math.cos(a) * 20, Math.sin(a) * 20, 2).fill({ color: 0xffffff, alpha: 0.5 });
  }
}

function lighten(color: number, amount: number): number {
  const r = Math.min(255, ((color >> 16) & 0xff) + 255 * amount);
  const green = Math.min(255, ((color >> 8) & 0xff) + 255 * amount);
  const b = Math.min(255, (color & 0xff) + 255 * amount);
  return (Math.floor(r) << 16) | (Math.floor(green) << 8) | Math.floor(b);
}

export function createTextureAtlas(renderer: Renderer): TextureAtlas {
  const g = new Graphics();

  // Head
  drawHead(g);
  const head = renderer.generateTexture({ target: g, resolution: 2 });
  g.clear();

  // Segment
  drawSegment(g, false);
  const segment = renderer.generateTexture({ target: g, resolution: 2 });
  g.clear();

  // Segment damaged
  drawSegment(g, true);
  const segmentDamaged = renderer.generateTexture({ target: g, resolution: 2 });
  g.clear();

  // Core
  drawCore(g);
  const core = renderer.generateTexture({ target: g, resolution: 2 });
  g.clear();

  // Enemies
  const enemies = {} as Record<EnemyState['kind'], Texture>;
  const kinds: EnemyState['kind'][] = ['chaser', 'shooter', 'brute', 'schwarm', 'bomber', 'geist', 'splitter'];
  for (const kind of kinds) {
    drawEnemy(g, kind);
    enemies[kind] = renderer.generateTexture({ target: g, resolution: 2 });
    g.clear();
  }

  // Weapon pickups
  const weapons = {} as Record<WeaponKind, Texture>;
  const weaponKinds: WeaponKind[] = ['pea', 'frost', 'laser', 'kanone', 'blitz', 'rakete'];
  for (const kind of weaponKinds) {
    drawWeaponPickup(g, kind);
    weapons[kind] = renderer.generateTexture({ target: g, resolution: 2 });
    g.clear();
  }

  // Pickups
  const pickups: Record<string, Texture> = {};
  for (const kind of ['food', 'shield', 'fireSpeed']) {
    drawPickup(g, kind);
    pickups[kind] = renderer.generateTexture({ target: g, resolution: 2 });
    g.clear();
  }

  // Projectiles
  drawProjectile(g, true);
  const projectileFriendly = renderer.generateTexture({ target: g, resolution: 2 });
  g.clear();

  drawProjectile(g, false);
  const projectileHostile = renderer.generateTexture({ target: g, resolution: 2 });
  g.clear();

  // Shield ring
  drawShieldRing(g);
  const shieldRing = renderer.generateTexture({ target: g, resolution: 2 });
  g.clear();

  g.destroy();

  return {
    head,
    segment,
    segmentDamaged,
    core,
    enemies,
    weapons,
    pickups,
    projectileFriendly,
    projectileHostile,
    shieldRing,
  };
}
