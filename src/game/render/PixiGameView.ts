import { Application, Container, Graphics, Sprite } from 'pixi.js';
import { createCamera, updateCamera, worldToScreen, type CameraState } from './camera.ts';
import { createTextureAtlas, type TextureAtlas } from './TextureAtlas.ts';
import { SpriteRegistry } from './SpriteRegistry.ts';
import { enemyMobility } from '../sim/director.ts';
import type { EnemyState, PickupState, ProjectileState, SnakePlayer, World } from '../sim/types.ts';

const VIEW_W = 960;
const VIEW_H = 540;

const WEAPON_COLORS: Record<string, number> = {
  pea: 0x7be66f,
  frost: 0x72d7ff,
  laser: 0xff4466,
  kanone: 0xffaa22,
  blitz: 0xddaaff,
  rakete: 0xff6644,
};

export class PixiGameView {
  private readonly app = new Application();
  private readonly camera: CameraState = createCamera();
  private readonly worldLayer = new Container();
  private readonly bgLayer = new Graphics();
  private readonly entityLayer = new Container();
  private readonly fxLayer = new Graphics();
  private atlas: TextureAtlas | null = null;
  private mounted = false;

  private readonly enemySprites = new SpriteRegistry<Sprite>();
  private readonly pickupSprites = new SpriteRegistry<Sprite>();
  private readonly projectileSprites = new SpriteRegistry<Sprite>();

  async mount(container: HTMLElement) {
    if (this.mounted) return;

    await this.app.init({
      width: VIEW_W,
      height: VIEW_H,
      backgroundColor: 0x0c1116,
      antialias: true,
      autoStart: false,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    });

    this.app.canvas.className = 'pixi-canvas';
    container.appendChild(this.app.canvas);
    this.app.stage.addChild(this.worldLayer);
    this.worldLayer.addChild(this.bgLayer);
    this.worldLayer.addChild(this.entityLayer);
    this.worldLayer.addChild(this.fxLayer);
    this.atlas = createTextureAtlas(this.app.renderer);
    this.mounted = true;
  }

  destroy() {
    if (!this.mounted) return;
    this.enemySprites.clear(s => s.destroy());
    this.pickupSprites.clear(s => s.destroy());
    this.projectileSprites.clear(s => s.destroy());
    this.app.destroy(true, { children: true });
    this.mounted = false;
  }

  render(world: World) {
    if (!this.mounted || !this.atlas) return;

    updateCamera(this.camera, world, VIEW_W, VIEW_H);
    this.bgLayer.clear();
    this.fxLayer.clear();
    this.drawBackground(world);
    this.drawTerrain(world);
    this.drawRoute(world);
    this.drawFormationGuide(world);
    this.renderPickups(world.pickups);
    this.renderProjectiles(world.projectiles);
    this.renderEnemies(world.enemies);
    for (const player of world.players) {
      this.drawSnake(player);
    }
    this.drawCore(world);
    this.app.render();
  }

  private drawBackground(world: World) {
    const g = this.bgLayer;
    g.rect(0, 0, VIEW_W, VIEW_H).fill(0x080d0f);

    const offset = -((this.camera.x * 0.08) % 120);
    for (let x = offset; x < VIEW_W + 120; x += 120) {
      g.rect(x, 0, 1, VIEW_H).fill({ color: 0x22313b, alpha: 0.16 });
    }

    const horizon = VIEW_H * 0.5 - (world.core.y - this.camera.y - VIEW_H * 0.5) * 0.05;
    g.rect(0, horizon - 94, VIEW_W, 188).fill({ color: 0x101a16, alpha: 0.86 });
  }

  private drawTerrain(world: World) {
    const g = this.bgLayer;
    const size = world.config.terrainCellSize;
    const cameraLeft = this.camera.x - 80;
    const cameraRight = this.camera.x + VIEW_W + 80;

    for (const cell of world.terrain) {
      const wx = cell.x * size;
      if (wx + size < cameraLeft || wx > cameraRight) continue;
      const wy = cell.y * size;
      const screen = worldToScreen(this.camera, wx, wy);
      if (screen.y + size < -40 || screen.y > VIEW_H + 40) continue;

      if (!cell.solid) {
        if (cell.freshMs <= 0) continue;
        const alpha = 0.08 + 0.18 * (cell.freshMs / 520);
        g.rect(screen.x + 2, screen.y + 2, size - 4, size - 4)
          .fill({ color: 0xb06f3a, alpha });
        continue;
      }

      const shade = (cell.x * 19 + cell.y * 31) % 5;
      const fill = [0x312014, 0x3b2516, 0x442a18, 0x362318, 0x2b2018][shade];
      g.rect(screen.x, screen.y, size + 1, size + 1).fill(fill);
      g.rect(screen.x + 3, screen.y + 3, size - 6, size - 6)
        .stroke({ color: 0x6b4327, width: 1, alpha: 0.26 });
      if ((cell.gold ?? 0) > 0) {
        g.circle(screen.x + size * 0.5, screen.y + size * 0.5, Math.min(8, 3 + (cell.gold ?? 0) * 0.7))
          .fill({ color: 0xffc94a, alpha: 0.78 });
        g.circle(screen.x + size * 0.5, screen.y + size * 0.5, Math.min(11, 5 + (cell.gold ?? 0) * 0.75))
          .stroke({ color: 0xfff0a4, width: 1.5, alpha: 0.5 });
      }
      if (cell.freshMs > 0) {
        const crackAlpha = 0.22 + Math.min(0.35, cell.freshMs / 900);
        g.moveTo(screen.x + size * 0.25, screen.y + size * 0.34)
          .lineTo(screen.x + size * 0.48, screen.y + size * 0.52)
          .lineTo(screen.x + size * 0.42, screen.y + size * 0.74)
          .stroke({ color: 0xe0a86b, width: 2, alpha: crackAlpha });
      }
      if ((cell.x + cell.y) % 7 === 0) {
        g.moveTo(screen.x + size * 0.22, screen.y + size * 0.25)
          .lineTo(screen.x + size * 0.68, screen.y + size * 0.62)
          .stroke({ color: 0x91603a, width: 1.5, alpha: 0.24 });
      }
    }
  }

  private drawRoute(world: World) {
    const g = this.bgLayer;
    const center = worldToScreen(this.camera, world.core.x, world.core.y);
    if (world.runPhase === 'survival') {
      g.circle(center.x, center.y, 172)
        .stroke({ color: 0xf3d66b, width: 3, alpha: 0.32 });
      g.circle(center.x, center.y, 208)
        .stroke({ color: 0xf3a35b, width: 2, alpha: 0.18 });
    }

    g.moveTo(0, center.y - 74)
      .lineTo(VIEW_W, center.y - 94)
      .stroke({ color: 0x6a8a96, width: 2, alpha: 0.26 });
    g.moveTo(0, center.y + 74)
      .lineTo(VIEW_W, center.y + 94)
      .stroke({ color: 0x6a8a96, width: 2, alpha: 0.26 });

    const routeEnd = worldToScreen(
      this.camera,
      world.config.width * 0.32 + world.config.routeLength,
      world.core.y,
    );
    if (routeEnd.x > -40 && routeEnd.x < VIEW_W + 40) {
      g.moveTo(routeEnd.x, center.y - 112)
        .lineTo(routeEnd.x, center.y + 112)
        .stroke({ color: 0xe8f2c7, width: 3, alpha: 0.5 });
    }
  }

  private drawCore(world: World) {
    const core = worldToScreen(this.camera, world.core.x, world.core.y);
    const g = this.fxLayer;

    // Core sprite drawn via fxLayer for now (single instance, not worth pooling)
    g.circle(core.x, core.y, world.core.radius + 8).fill(0x1f3435);
    g.circle(core.x, core.y, world.core.radius).fill(0xa6d8d1);
    g.circle(core.x, core.y, world.core.radius).stroke({ color: 0xe8fff8, width: 2 });
    g.circle(core.x, core.y, 8).fill(0xe8fff8);
    g.moveTo(core.x - 12, core.y).lineTo(core.x + 12, core.y).stroke({ color: 0x6ab8b0, width: 2, alpha: 0.6 });
    g.moveTo(core.x, core.y - 12).lineTo(core.x, core.y + 12).stroke({ color: 0x6ab8b0, width: 2, alpha: 0.6 });

    // HP bar
    const hpRatio = world.core.hp / world.core.maxHp;
    g.rect(core.x - 28, core.y + world.core.radius + 14, 56, 5).fill(0x273239);
    g.rect(core.x - 28, core.y + world.core.radius + 14, 56 * hpRatio, 5).fill(hpRatio > 0.5 ? 0x86d993 : hpRatio > 0.25 ? 0xd9c93d : 0xd94040);
  }

  private drawFormationGuide(world: World) {
    const player = world.players[0];
    if (!player || player.formationMode === 'follow') return;

    const g = this.fxLayer;
    const core = worldToScreen(this.camera, world.core.x, world.core.y);
    const radius = Math.max(
      world.core.radius + 64,
      (player.body.length * world.config.segmentSpacing) / Math.PI,
    );

    if (player.formationMode === 'circle') {
      g.circle(core.x, core.y, radius).stroke({ color: 0x72d7ff, width: 2, alpha: 0.28 });
      return;
    }

    const points = 18;
    for (let index = 0; index <= points; index++) {
      const t = index / points;
      const angle = -Math.PI * 0.42 + Math.PI * 0.84 * t;
      const x = core.x + Math.cos(angle) * radius;
      const y = core.y + Math.sin(angle) * radius;
      if (index === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke({ color: 0xffcf5e, width: 2, alpha: 0.3 });
  }

  private drawSnake(player: SnakePlayer) {
    const g = this.fxLayer;
    const body = [...player.body].reverse();
    for (let index = 0; index < body.length; index++) {
      const segment = body[index];
      const pos = worldToScreen(this.camera, segment.x, segment.y);
      const damaged = segment.hp < segment.maxHp;
      const t = index / Math.max(1, body.length - 1);
      const baseColor = damaged ? 0x994433 : (t > 0.65 ? 0xb86e35 : 0xcf8244);
      const ringColor = damaged ? 0xff6655 : 0xe6b47e;

      g.circle(pos.x, pos.y, segment.radius).fill(baseColor);
      g.circle(pos.x, pos.y, segment.radius).stroke({ color: ringColor, width: 2 });

      const cargo = segment.cargoGold ?? 0;
      if (cargo > 0) {
        const stackWidth = 5 * cargo + 3;
        const x = pos.x - stackWidth / 2;
        const y = pos.y - 4;
        g.rect(x - 2, y - 2, stackWidth + 4, 8).fill({ color: 0x4b3212, alpha: 0.88 });
        for (let cargoIndex = 0; cargoIndex < cargo; cargoIndex++) {
          g.rect(x + cargoIndex * 5, y, 4, 4).fill(0xffcf4a);
          g.rect(x + cargoIndex * 5, y, 4, 4).stroke({ color: 0xfff2a0, width: 1, alpha: 0.75 });
        }
      }

      if (segment.weapon) {
        const weaponColor = WEAPON_COLORS[segment.weapon.kind] ?? 0x7be66f;
        const barrelLen = segment.weapon.kind === 'rakete' ? 16 : segment.weapon.kind === 'kanone' ? 15 : 13;
        const barrelWidth = segment.weapon.kind === 'kanone' ? 5 : segment.weapon.kind === 'laser' ? 2 : 3;
        const barrelX = pos.x + Math.cos(segment.weapon.angle) * barrelLen;
        const barrelY = pos.y + Math.sin(segment.weapon.angle) * barrelLen;
        g.moveTo(pos.x, pos.y).lineTo(barrelX, barrelY)
          .stroke({ color: weaponColor, width: barrelWidth, alpha: 0.95 });
        g.circle(pos.x, pos.y, 4).fill(weaponColor);
        g.circle(pos.x, pos.y, 4).stroke({ color: 0xf3ffe0, width: 1 });
      }
    }

    const head = worldToScreen(this.camera, player.head.x, player.head.y);
    if (player.buffs.shieldStacks > 0) {
      const alpha = 0.25 + player.buffs.shieldStacks * 0.12;
      g.circle(head.x, head.y, player.radius + 11).stroke({ color: 0x72d7ff, width: 3, alpha });
      for (let i = 0; i < player.buffs.shieldStacks; i++) {
        const a = (Math.PI * 2 * i) / Math.max(1, player.buffs.shieldStacks) - Math.PI / 2;
        g.circle(head.x + Math.cos(a) * (player.radius + 11), head.y + Math.sin(a) * (player.radius + 11), 2)
          .fill({ color: 0xffffff, alpha: 0.6 });
      }
    }
    g.circle(head.x, head.y, player.radius + 2).fill(0x3a2d20);
    g.circle(head.x, head.y, player.radius).fill(0xd99145);
    g.circle(head.x, head.y, player.radius).stroke({ color: 0xffd7a0, width: 2 });
    // Eyes
    const eyeOffset = player.radius * 0.4;
    const eyeAngle1 = player.angle - 0.45;
    const eyeAngle2 = player.angle + 0.45;
    g.circle(head.x + Math.cos(eyeAngle1) * eyeOffset, head.y + Math.sin(eyeAngle1) * eyeOffset, 2.5).fill(0x27190e);
    g.circle(head.x + Math.cos(eyeAngle2) * eyeOffset, head.y + Math.sin(eyeAngle2) * eyeOffset, 2.5).fill(0x27190e);
    // Nose/direction
    const noseX = head.x + Math.cos(player.angle) * (player.radius + 5);
    const noseY = head.y + Math.sin(player.angle) * (player.radius + 5);
    g.moveTo(head.x + Math.cos(player.angle) * player.radius * 0.6, head.y + Math.sin(player.angle) * player.radius * 0.6)
      .lineTo(noseX, noseY)
      .stroke({ color: 0x27190e, width: 3, alpha: 0.9 });
  }

  private renderEnemies(enemies: EnemyState[]) {
    const g = this.fxLayer;
    const activeIds = new Set<string>();

    for (const enemy of enemies) {
      activeIds.add(enemy.id);
      const pos = worldToScreen(this.camera, enemy.x, enemy.y);

      // Off-screen cull
      if (pos.x < -40 || pos.x > VIEW_W + 40 || pos.y < -40 || pos.y > VIEW_H + 40) continue;

      let sprite = this.enemySprites.get(enemy.id);
      if (!sprite) {
        sprite = new Sprite(this.atlas!.enemies[enemy.kind]);
        sprite.anchor.set(0.5);
        this.entityLayer.addChild(sprite);
        this.enemySprites.set(enemy.id, sprite);
      }
      sprite.texture = this.atlas!.enemies[enemy.kind];
      sprite.position.set(pos.x, pos.y);
      sprite.visible = true;
      const mobility = enemyMobility(enemy);
      if (mobility === 'air') {
        g.circle(pos.x, pos.y + enemy.radius * 0.65, enemy.radius * 0.74)
          .fill({ color: 0x1a2428, alpha: 0.42 });
        g.circle(pos.x, pos.y - enemy.radius * 0.35, enemy.radius + 5)
          .stroke({ color: 0x98d8ff, width: 2, alpha: 0.42 });
      } else if (mobility === 'drill') {
        g.moveTo(pos.x, pos.y - enemy.radius - 7)
          .lineTo(pos.x + enemy.radius * 0.78, pos.y)
          .lineTo(pos.x, pos.y + enemy.radius + 7)
          .lineTo(pos.x - enemy.radius * 0.78, pos.y)
          .lineTo(pos.x, pos.y - enemy.radius - 7)
          .stroke({ color: 0xc88842, width: 2, alpha: 0.62 });
      }

      // Slow ring
      if (enemy.slowMs > 0) {
        g.circle(pos.x, pos.y, enemy.radius + 5).stroke({ color: 0x72d7ff, width: 2, alpha: 0.5 });
      }

      // HP bar for tough enemies
      if (enemy.maxHp > 2) {
        const hpRatio = enemy.hp / enemy.maxHp;
        const barW = enemy.radius * 1.8;
        g.rect(pos.x - barW / 2, pos.y - enemy.radius - 10, barW, 3).fill(0x273239);
        g.rect(pos.x - barW / 2, pos.y - enemy.radius - 10, barW * hpRatio, 3).fill(0xd74f65);
      }
    }

    this.enemySprites.sweep(activeIds, sprite => {
      this.entityLayer.removeChild(sprite);
      sprite.destroy();
    });
  }

  private renderPickups(pickups: PickupState[]) {
    const activeIds = new Set<string>();

    for (const pickup of pickups) {
      activeIds.add(pickup.id);
      const pos = worldToScreen(this.camera, pickup.x, pickup.y);
      if (pos.x < -30 || pos.x > VIEW_W + 30 || pos.y < -30 || pos.y > VIEW_H + 30) continue;

      let sprite = this.pickupSprites.get(pickup.id);
      if (!sprite) {
        const texture = pickup.kind === 'weapon'
          ? this.atlas!.weapons[pickup.weaponKind ?? 'pea']
          : this.atlas!.pickups[pickup.kind];
        sprite = new Sprite(texture);
        sprite.anchor.set(0.5);
        this.entityLayer.addChild(sprite);
        this.pickupSprites.set(pickup.id, sprite);
      }
      sprite.position.set(pos.x, pos.y);
      sprite.visible = true;

      // Gentle float animation
      sprite.position.y += Math.sin(Date.now() * 0.003 + pickup.x) * 2;
    }

    this.pickupSprites.sweep(activeIds, sprite => {
      this.entityLayer.removeChild(sprite);
      sprite.destroy();
    });
  }

  private renderProjectiles(projectiles: ProjectileState[]) {
    const g = this.fxLayer;
    const activeIds = new Set<string>();

    for (const projectile of projectiles) {
      activeIds.add(projectile.id);
      const pos = worldToScreen(this.camera, projectile.x, projectile.y);
      if (pos.x < -20 || pos.x > VIEW_W + 20 || pos.y < -20 || pos.y > VIEW_H + 20) continue;

      let sprite = this.projectileSprites.get(projectile.id);
      if (!sprite) {
        const texture = projectile.friendly ? this.atlas!.projectileFriendly : this.atlas!.projectileHostile;
        sprite = new Sprite(texture);
        sprite.anchor.set(0.5);
        this.entityLayer.addChild(sprite);
        this.projectileSprites.set(projectile.id, sprite);
      }
      sprite.position.set(pos.x, pos.y);
      sprite.visible = true;

      // Scale based on radius
      const baseScale = projectile.radius / 4;
      sprite.scale.set(baseScale);

      // Trail effect via Graphics
      const speed = Math.hypot(projectile.vx, projectile.vy);
      if (speed > 180) {
        const trailLen = Math.min(14, speed * 0.025);
        const angle = Math.atan2(-projectile.vy, -projectile.vx);
        const tx = pos.x + Math.cos(angle) * trailLen;
        const ty = pos.y + Math.sin(angle) * trailLen;
        const color = Number.parseInt(projectile.color.slice(1), 16);
        g.moveTo(pos.x, pos.y).lineTo(tx, ty)
          .stroke({ color, width: projectile.radius * 0.8, alpha: 0.3 });
      }

      // Glow for special projectiles
      if (projectile.splash || projectile.homing) {
        const color = Number.parseInt(projectile.color.slice(1), 16);
        g.circle(pos.x, pos.y, projectile.radius + 5).fill({ color, alpha: 0.15 });
      }
    }

    this.projectileSprites.sweep(activeIds, sprite => {
      this.entityLayer.removeChild(sprite);
      sprite.destroy();
    });
  }
}
