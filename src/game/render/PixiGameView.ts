import { Application, Container, Graphics } from 'pixi.js';
import { createCamera, updateCamera, worldToScreen, type CameraState } from './camera.ts';
import type { BodySegment, EnemyState, PickupState, ProjectileState, SnakePlayer, World } from '../sim/types.ts';

const VIEW_W = 960;
const VIEW_H = 540;

function drawCircle(graphics: Graphics, x: number, y: number, radius: number, fill: number, stroke?: number) {
  graphics.circle(x, y, radius).fill(fill);
  if (stroke !== undefined) {
    graphics.circle(x, y, radius).stroke({ color: stroke, width: 2, alpha: 0.95 });
  }
}

export class PixiGameView {
  private readonly app = new Application();
  private readonly camera: CameraState = createCamera();
  private readonly worldLayer = new Container();
  private readonly fxLayer = new Graphics();
  private mounted = false;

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
    this.worldLayer.addChild(this.fxLayer);
    this.mounted = true;
  }

  destroy() {
    if (!this.mounted) return;
    this.app.destroy(true, { children: true });
    this.mounted = false;
  }

  render(world: World) {
    if (!this.mounted) return;

    updateCamera(this.camera, world, VIEW_W, VIEW_H);
    this.fxLayer.clear();
    this.drawBackground(world);
    this.drawRoute(world);
    this.drawFormationGuide(world);
    this.drawPickups(world.pickups);
    this.drawProjectiles(world.projectiles);
    this.drawEnemies(world.enemies);
    for (const player of world.players) {
      this.drawSnake(player);
    }
    this.drawCore(world);
    this.app.render();
  }

  private drawBackground(world: World) {
    const g = this.fxLayer;
    g.rect(0, 0, VIEW_W, VIEW_H).fill(0x0c1116);

    const offset = -((this.camera.x * 0.08) % 120);
    for (let x = offset; x < VIEW_W + 120; x += 120) {
      g.rect(x, 0, 1, VIEW_H).fill({ color: 0x22313b, alpha: 0.16 });
    }

    const horizon = VIEW_H * 0.5 - (world.core.y - this.camera.y - VIEW_H * 0.5) * 0.05;
    g.rect(0, horizon - 82, VIEW_W, 164).fill({ color: 0x111b23, alpha: 0.74 });
  }

  private drawRoute(world: World) {
    const g = this.fxLayer;
    const center = worldToScreen(this.camera, world.core.x, world.core.y);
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
    const hpRatio = world.core.hp / world.core.maxHp;
    const g = this.fxLayer;
    drawCircle(g, core.x, core.y, world.core.radius + 8, 0x1f3435);
    drawCircle(g, core.x, core.y, world.core.radius, 0xa6d8d1, 0xe8fff8);
    g.rect(core.x - 28, core.y + world.core.radius + 14, 56, 5).fill(0x273239);
    g.rect(core.x - 28, core.y + world.core.radius + 14, 56 * hpRatio, 5).fill(0x86d993);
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
      if (index === 0) {
        g.moveTo(x, y);
      } else {
        g.lineTo(x, y);
      }
    }
    g.stroke({ color: 0xffcf5e, width: 2, alpha: 0.3 });
  }

  private drawSnake(player: SnakePlayer) {
    const g = this.fxLayer;
    const body = [...player.body].reverse();
    for (let index = 0; index < body.length; index++) {
      this.drawSegment(body[index], index / Math.max(1, body.length - 1));
    }

    const head = worldToScreen(this.camera, player.head.x, player.head.y);
    if (player.buffs.shieldStacks > 0) {
      drawCircle(g, head.x, head.y, player.radius + 11, 0x1c4252, 0x72d7ff);
    }
    drawCircle(g, head.x, head.y, player.radius + 2, 0x3a2d20);
    drawCircle(g, head.x, head.y, player.radius, 0xd99145, 0xffd7a0);
    const noseX = head.x + Math.cos(player.angle) * (player.radius + 6);
    const noseY = head.y + Math.sin(player.angle) * (player.radius + 6);
    g.moveTo(head.x, head.y).lineTo(noseX, noseY).stroke({ color: 0x27190e, width: 3, alpha: 0.9 });
  }

  private drawSegment(segment: BodySegment, t: number) {
    const pos = worldToScreen(this.camera, segment.x, segment.y);
    const color = t > 0.65 ? 0xb86e35 : 0xcf8244;
    drawCircle(this.fxLayer, pos.x, pos.y, segment.radius, color, 0xe6b47e);
    if (segment.weapon) {
      const weaponColor = segment.weapon.kind === 'frost' ? 0x72d7ff : 0x7be66f;
      const barrelX = pos.x + Math.cos(segment.weapon.angle) * 13;
      const barrelY = pos.y + Math.sin(segment.weapon.angle) * 13;
      this.fxLayer.moveTo(pos.x, pos.y)
        .lineTo(barrelX, barrelY)
        .stroke({ color: weaponColor, width: 3, alpha: 0.95 });
      drawCircle(this.fxLayer, pos.x, pos.y, 4, weaponColor, 0xf3ffe0);
    }
  }

  private drawEnemies(enemies: EnemyState[]) {
    for (const enemy of enemies) {
      const pos = worldToScreen(this.camera, enemy.x, enemy.y);
      const fill = enemy.kind === 'brute' ? 0x9a55d6 : enemy.kind === 'shooter' ? 0xd98a3d : 0xd74f65;
      const ring = enemy.kind === 'brute' ? 0xd6b0ff : enemy.kind === 'shooter' ? 0xffd29c : 0xf3a2ae;
      drawCircle(this.fxLayer, pos.x, pos.y, enemy.radius + 3, 0x331821);
      drawCircle(this.fxLayer, pos.x, pos.y, enemy.radius, fill, ring);
      if (enemy.kind === 'shooter') {
        this.fxLayer.moveTo(pos.x - 7, pos.y)
          .lineTo(pos.x + 7, pos.y)
          .stroke({ color: 0x2b1c12, width: 3, alpha: 0.8 });
      } else if (enemy.kind === 'brute') {
        this.fxLayer.circle(pos.x, pos.y, enemy.radius * 0.45).stroke({ color: 0x2a1738, width: 3, alpha: 0.8 });
      }
    }
  }

  private drawPickups(pickups: PickupState[]) {
    for (const pickup of pickups) {
      const pos = worldToScreen(this.camera, pickup.x, pickup.y);
      const fill = pickup.kind === 'shield'
        ? 0x72d7ff
        : pickup.kind === 'fireSpeed'
          ? 0xffcf5e
          : pickup.kind === 'weapon'
            ? 0x9b7bff
            : 0x88d36d;
      drawCircle(this.fxLayer, pos.x, pos.y, pickup.radius + 6, 0x111a1f);
      drawCircle(this.fxLayer, pos.x, pos.y, pickup.radius + 2, fill, 0xf7fff0);
      if (pickup.kind === 'shield') {
        this.fxLayer.moveTo(pos.x, pos.y - 11)
          .lineTo(pos.x + 10, pos.y - 4)
          .lineTo(pos.x + 8, pos.y + 8)
          .lineTo(pos.x, pos.y + 13)
          .lineTo(pos.x - 8, pos.y + 8)
          .lineTo(pos.x - 10, pos.y - 4)
          .closePath()
          .stroke({ color: 0xf4fdff, width: 3, alpha: 0.95 });
      } else if (pickup.kind === 'weapon') {
        this.fxLayer.moveTo(pos.x - 10, pos.y + 5)
          .lineTo(pos.x + 9, pos.y - 5)
          .stroke({ color: 0xf4fdff, width: 4, alpha: 0.95 });
        this.fxLayer.circle(pos.x + 9, pos.y - 5, 3).fill(0xf4fdff);
      } else if (pickup.kind === 'fireSpeed') {
        this.fxLayer.moveTo(pos.x - 3, pos.y - 13)
          .lineTo(pos.x + 6, pos.y - 3)
          .lineTo(pos.x + 1, pos.y - 3)
          .lineTo(pos.x + 6, pos.y + 13)
          .lineTo(pos.x - 7, pos.y + 1)
          .lineTo(pos.x - 1, pos.y + 1)
          .closePath()
          .fill(0x2b210b);
      } else {
        this.fxLayer.moveTo(pos.x - 9, pos.y)
          .lineTo(pos.x + 9, pos.y)
          .stroke({ color: 0x173018, width: 4, alpha: 0.95 });
        this.fxLayer.moveTo(pos.x, pos.y - 9)
          .lineTo(pos.x, pos.y + 9)
          .stroke({ color: 0x173018, width: 4, alpha: 0.95 });
      }
    }
  }

  private drawProjectiles(projectiles: ProjectileState[]) {
    for (const projectile of projectiles) {
      const pos = worldToScreen(this.camera, projectile.x, projectile.y);
      const fill = Number.parseInt(projectile.color.slice(1), 16);
      drawCircle(this.fxLayer, pos.x, pos.y, projectile.radius + 2, projectile.friendly ? 0x18301c : 0x3a2015);
      drawCircle(this.fxLayer, pos.x, pos.y, projectile.radius, fill, projectile.friendly ? 0xeaffdf : 0xffd7b0);
    }
  }
}
