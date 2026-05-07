import type {
  GameState,
  Player,
  Enemy,
  Food,
  WeaponPickup,
  PowerPickup,
  Barrier,
  EnemyTower,
} from "./types";
import {
  CELL,
  COLS,
  ROWS,
  CANVAS_SIZE,
  SOFT_COLOR,
  MEDIUM_COLOR,
  MEDIUM_HIGHLIGHT,
  HARD_COLOR,
  HARD_HIGHLIGHT,
  BEDROCK_COLOR,
  BEDROCK_HIGHLIGHT,
  BEDROCK_SPARK,
  CHEW_TICKS_MEDIUM,
  CHEW_TICKS_HARD,
  SOFT_HIGHLIGHT,
  CRYSTAL_COLOR,
  CRYSTAL_WEAPON_COLOR,
  CRYSTAL_FRUIT_COLOR,
  CHEW_TICKS_SOFT,
  CHEW_TICKS_CRYSTAL,
  DEATH_WALL_COLOR,
  DEATH_WALL_GLOW,
} from "./constants";
import { cellCenter, dist } from "./helpers";

const W = CANVAS_SIZE,
  H = CANVAS_SIZE;

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
}

function drawFruit(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fruit: Food["fruit"],
) {
  const name = fruit.name;
  const isBad = fruit.effect === "slowDown" || fruit.effect === "shrink";

  if (name === "Apfel") {
    ctx.fillStyle = fruit.color;
    ctx.beginPath();
    ctx.arc(cx, cy + 1, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    ctx.beginPath();
    ctx.arc(cx - r * 0.25, cy - r * 0.15, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#5a3";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.7);
    ctx.lineTo(cx + 1, cy - r * 1.1);
    ctx.stroke();
    ctx.fillStyle = "#4c4";
    ctx.beginPath();
    ctx.ellipse(cx + 3, cy - r * 1.0, 4, 2, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (name === "Banane") {
    ctx.lineWidth = r * 0.65;
    ctx.lineCap = "round";
    ctx.strokeStyle = fruit.color;
    ctx.beginPath();
    ctx.arc(
      cx + r * 0.3,
      cy + r * 0.5,
      r * 0.9,
      -Math.PI * 0.85,
      -Math.PI * 0.15,
    );
    ctx.stroke();
    ctx.fillStyle = "#b8960a";
    ctx.beginPath();
    ctx.arc(cx - r * 0.35, cy - r * 0.25, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (name === "Traube") {
    const offsets: [number, number][] = [
      [0, -0.4],
      [-0.35, 0.05],
      [0.35, 0.05],
      [-0.18, 0.45],
      [0.18, 0.45],
      [0, 0.15],
    ];
    ctx.fillStyle = fruit.color;
    offsets.forEach(([ox, oy]) => {
      ctx.beginPath();
      ctx.arc(cx + ox * r, cy + oy * r, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.strokeStyle = "#6a4";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.6);
    ctx.lineTo(cx, cy - r * 1.0);
    ctx.stroke();
  } else if (name === "Orange") {
    ctx.fillStyle = fruit.color;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    for (let i = 0; i < 5; i++) {
      const a = i * 1.25;
      ctx.beginPath();
      ctx.arc(
        cx + Math.cos(a) * r * 0.4,
        cy + Math.sin(a) * r * 0.4,
        1.5,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    ctx.beginPath();
    ctx.arc(cx - r * 0.2, cy - r * 0.2, r * 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (name === "Kirsche") {
    ctx.fillStyle = fruit.color;
    ctx.beginPath();
    ctx.arc(cx - 3, cy + 2, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 4, cy + 3, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#4a2";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 3, cy - 1);
    ctx.quadraticCurveTo(cx, cy - r, cx + 1, cy - r * 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 4, cy);
    ctx.quadraticCurveTo(cx + 3, cy - r * 0.7, cx + 1, cy - r * 0.9);
    ctx.stroke();
  } else if (name === "Zitrone") {
    ctx.fillStyle = fruit.color;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.95, r * 0.6, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ccb800";
    ctx.beginPath();
    ctx.arc(cx - r * 0.7, cy - r * 0.3, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + r * 0.7, cy + r * 0.3, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (name === "Blaubeere") {
    ctx.fillStyle = fruit.color;
    ctx.beginPath();
    ctx.arc(cx, cy + 1, r * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2244aa";
    const cr = r * 0.25;
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(
        cx + Math.cos(a) * cr,
        cy - r * 0.45 + Math.sin(a) * cr * 0.5,
        1.5,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  } else if (name === "Wassermelone") {
    ctx.fillStyle = "#33cc44";
    ctx.beginPath();
    ctx.arc(cx, cy + 2, r * 0.85, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ff3355";
    ctx.beginPath();
    ctx.arc(cx, cy + 2, r * 0.65, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#220";
    (
      [
        [-0.3, -0.1],
        [0, -0.2],
        [0.3, -0.1],
      ] as [number, number][]
    ).forEach(([sx, sy]) => {
      ctx.beginPath();
      ctx.ellipse(cx + sx * r, cy + sy * r + 2, 1.5, 1, 0.3, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (name === "Herz") {
    ctx.fillStyle = fruit.color;
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.5);
    ctx.bezierCurveTo(
      cx - r,
      cy - r * 0.1,
      cx - r * 0.5,
      cy - r * 0.8,
      cx,
      cy - r * 0.35,
    );
    ctx.bezierCurveTo(
      cx + r * 0.5,
      cy - r * 0.8,
      cx + r,
      cy - r * 0.1,
      cx,
      cy + r * 0.5,
    );
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    const hr = r * 0.42;
    ctx.beginPath();
    ctx.arc(cx - hr, cy - hr * 0.5, hr * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isBad) {
    ctx.strokeStyle = "rgba(255,50,50,0.7)";
    ctx.lineWidth = 1.5;
    const s = r * 0.3;
    ctx.beginPath();
    ctx.moveTo(cx - s, cy - s);
    ctx.lineTo(cx + s, cy + s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + s, cy - s);
    ctx.lineTo(cx - s, cy + s);
    ctx.stroke();
  }
}

function drawWeaponPickup(ctx: CanvasRenderingContext2D, pickup: WeaponPickup) {
  const { px: cx, py: cy } = cellCenter(pickup.x, pickup.y);
  const pulse = 0.85 + 0.15 * Math.sin(Date.now() / 140 + pickup.x);
  const r = CELL * 0.38 * pulse;
  const weapon = pickup.weapon;

  ctx.save();
  ctx.shadowColor = weapon.glow;
  ctx.shadowBlur = 14;
  ctx.fillStyle = "rgba(12, 12, 42, 0.92)";
  ctx.strokeStyle = weapon.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = weapon.color;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(3, r * 0.28), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = weapon.color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + r * 0.55, cy - r * 0.25);
  ctx.stroke();

  if (weapon.segSize > 1) {
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillText(String(weapon.segSize), cx, cy + r + 8);
  }
  ctx.restore();
}

function drawPowerPickup(ctx: CanvasRenderingContext2D, pickup: PowerPickup) {
  const { px: cx, py: cy } = cellCenter(pickup.x, pickup.y);
  const pulse = 0.9 + 0.1 * Math.sin(Date.now() / 120 + pickup.y);
  const r = CELL * 0.34 * pulse;

  ctx.save();
  ctx.shadowColor = pickup.type === "shield" ? "#66ccff" : "#ffcc44";
  ctx.shadowBlur = 14;
  ctx.fillStyle = "rgba(12, 12, 42, 0.9)";
  ctx.strokeStyle = pickup.type === "shield" ? "#66ccff" : "#ffcc44";
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (pickup.type === "shield") {
    ctx.moveTo(cx, cy - r * 1.1);
    ctx.lineTo(cx + r * 0.95, cy - r * 0.4);
    ctx.lineTo(cx + r * 0.65, cy + r * 0.95);
    ctx.lineTo(cx, cy + r * 1.2);
    ctx.lineTo(cx - r * 0.65, cy + r * 0.95);
    ctx.lineTo(cx - r * 0.95, cy - r * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#66ccff";
    ctx.beginPath();
    ctx.arc(cx, cy + 1, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.moveTo(cx, cy - r * 1.1);
    ctx.lineTo(cx + r * 0.25, cy - r * 0.25);
    ctx.lineTo(cx - r * 0.05, cy - r * 0.25);
    ctx.lineTo(cx + r * 0.35, cy + r * 1.0);
    ctx.lineTo(cx - r * 0.45, cy + r * 0.05);
    ctx.lineTo(cx - r * 0.1, cy + r * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawBarrier(ctx: CanvasRenderingContext2D, barrier: Barrier) {
  const x = barrier.x * CELL;
  const y = barrier.y * CELL;
  const flash = barrier.flashTimer > 0;
  const hpRatio = Math.max(0, barrier.hp / barrier.maxHp);

  ctx.save();
  ctx.shadowColor = flash ? "#ffffff" : "#6b6b88";
  ctx.shadowBlur = flash ? 18 : 8;
  ctx.fillStyle = flash ? "#eeeeff" : "#56566f";
  roundRect(ctx, x + 3, y + 3, CELL - 6, CELL - 6, 4);

  ctx.fillStyle = "rgba(20,20,36,0.35)";
  roundRect(ctx, x + 7, y + 7, CELL - 14, CELL - 14, 3);

  ctx.strokeStyle = "#9a9ab8";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 7, y + CELL - 8);
  ctx.lineTo(x + CELL - 8, y + 7);
  ctx.stroke();

  ctx.strokeStyle = "#ff224f";
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x + 7, y + 7);
  ctx.lineTo(x + CELL - 7, y + CELL - 7);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + CELL - 7, y + 7);
  ctx.lineTo(x + 7, y + CELL - 7);
  ctx.stroke();

  ctx.fillStyle = "rgba(255,40,70,0.45)";
  ctx.fillRect(x + 4, y - 4, CELL - 8, 3);
  ctx.fillStyle = "#ffaa00";
  ctx.fillRect(x + 4, y - 4, (CELL - 8) * hpRatio, 3);
  ctx.restore();
}

function drawEnemyTower(
  ctx: CanvasRenderingContext2D,
  tower: EnemyTower,
  state: GameState,
) {
  const { px: cx, py: cy } = cellCenter(tower.x, tower.y);
  const flash = tower.flashTimer > 0;
  const hpRatio = Math.max(0, tower.hp / tower.maxHp);
  const r = CELL * 0.38;
  const targetX = (state.nest.x + state.nest.size / 2) * CELL;
  const targetY = (state.nest.y + state.nest.size / 2) * CELL;
  const a = Math.atan2(targetY - cy, targetX - cx);

  ctx.save();
  ctx.shadowColor = flash ? "#ffffff" : "#ff2255";
  ctx.shadowBlur = flash ? 18 : 12;
  ctx.fillStyle = flash ? "#ffffff" : "#6d1733";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#ff6688";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * CELL * 0.55, cy + Math.sin(a) * CELL * 0.55);
  ctx.stroke();

  ctx.fillStyle = "#ff2255";
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#ff99aa";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(255,40,70,0.45)";
  ctx.fillRect(tower.x * CELL + 4, tower.y * CELL - 4, CELL - 8, 3);
  ctx.fillStyle = "#44ff44";
  ctx.fillRect(tower.x * CELL + 4, tower.y * CELL - 4, (CELL - 8) * hpRatio, 3);
  ctx.restore();
}

function drawSnake(ctx: CanvasRenderingContext2D, player: Player) {
  const { snake, dir, alive, color, respawnTimer } = player;
  const invincible = respawnTimer > 0;
  const alpha = !alive
    ? 0.2
    : invincible
      ? Math.sin(Date.now() / 50) > 0
        ? 0.9
        : 0.4
      : 1;

  snake.forEach((seg, i) => {
    const t = i / snake.length;
    const [br, bg, bb] = color.body;
    const r = Math.max(0, Math.round(br - t * 40));
    const g = Math.max(0, Math.round(bg - t * 80));
    const b = Math.max(0, Math.round(bb - t * 60));

    ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
    const pad = i === 0 ? 1 : 2;
    const radius = i === 0 ? 8 : 5;
    roundRect(
      ctx,
      seg.x * CELL + pad,
      seg.y * CELL + pad,
      CELL - pad * 2,
      CELL - pad * 2,
      radius,
    );
    if ((seg.armor || 1) > 1) {
      ctx.strokeStyle = "rgba(210, 108, 255, 0.8)";
      ctx.lineWidth = 2;
      ctx.strokeRect(
        seg.x * CELL + pad + 1,
        seg.y * CELL + pad + 1,
        CELL - (pad + 1) * 2,
        CELL - (pad + 1) * 2,
      );
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.beginPath();
      ctx.arc(
        seg.x * CELL + CELL / 2,
        seg.y * CELL + CELL / 2,
        3 + (seg.armor || 1),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    if (seg.weapon && alive) {
      const w = seg.weapon;
      const cx = seg.x * CELL + CELL / 2;
      const cy = seg.y * CELL + CELL / 2;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.shadowColor = w.type.glow;
      ctx.shadowBlur = 6;

      if (w.main) {
        const baseR = Math.min(5.5, 3.5 + w.type.segSize * 0.7);
        ctx.fillStyle = w.type.color;
        ctx.beginPath();
        ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
        ctx.fill();
        const barrelLen = 7 + w.type.segSize * 2;
        ctx.strokeStyle = w.type.color;
        ctx.lineWidth = 1.5 + w.type.segSize * 0.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(
          cx + Math.cos(w.angle) * barrelLen,
          cy + Math.sin(w.angle) * barrelLen,
        );
        ctx.stroke();
      } else {
        ctx.strokeStyle = w.type.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, CELL / 2.8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = w.type.color;
        ctx.beginPath();
        ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.restore();
    }

    if (i === 0 && alive) {
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      const cx = seg.x * CELL + CELL / 2;
      const cy = seg.y * CELL + CELL / 2;
      let ex1: number, ey1: number, ex2: number, ey2: number;
      if (dir.x === 1) {
        ex1 = cx + 4;
        ey1 = cy - 5;
        ex2 = cx + 4;
        ey2 = cy + 5;
      } else if (dir.x === -1) {
        ex1 = cx - 4;
        ey1 = cy - 5;
        ex2 = cx - 4;
        ey2 = cy + 5;
      } else if (dir.y === -1) {
        ex1 = cx - 5;
        ey1 = cy - 4;
        ex2 = cx + 5;
        ey2 = cy - 4;
      } else {
        ex1 = cx - 5;
        ey1 = cy + 4;
        ex2 = cx + 5;
        ey2 = cy + 4;
      }
      ctx.beginPath();
      ctx.arc(ex1, ey1, 3, 0, Math.PI * 2);
      ctx.arc(ex2, ey2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(10,10,46,${alpha})`;
      ctx.beginPath();
      ctx.arc(ex1 + dir.x, ey1 + dir.y, 1.5, 0, Math.PI * 2);
      ctx.arc(ex2 + dir.x, ey2 + dir.y, 1.5, 0, Math.PI * 2);
      ctx.fill();
      if (invincible) {
        ctx.strokeStyle = `rgba(${color.body.join(",")}, 0.6)`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, CELL / 1.8, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    if (i === 0 && !alive) {
      ctx.strokeStyle = "rgba(255,255,255,0.3)";
      ctx.lineWidth = 2;
      const cx = seg.x * CELL + CELL / 2,
        cy = seg.y * CELL + CELL / 2;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy - 7);
      ctx.lineTo(cx - 2, cy - 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 2, cy - 7);
      ctx.lineTo(cx - 7, cy - 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 2, cy - 7);
      ctx.lineTo(cx + 7, cy - 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 7, cy - 7);
      ctx.lineTo(cx + 2, cy - 2);
      ctx.stroke();
    }
  });

  if (alive && snake.length > 0) {
    ctx.shadowColor = color.glow;
    ctx.shadowBlur = 12;
    ctx.fillStyle = `rgba(${color.body.join(",")}, 0.08)`;
    ctx.fillRect(snake[0].x * CELL, snake[0].y * CELL, CELL, CELL);
    ctx.shadowBlur = 0;

    const hpRatio = Math.max(0, player.health / player.maxHealth);
    const hx = snake[0].x * CELL + 3;
    const hy = snake[0].y * CELL - 5;
    ctx.fillStyle = "rgba(255,40,70,0.35)";
    ctx.fillRect(hx, hy, CELL - 6, 3);
    ctx.fillStyle =
      hpRatio > 0.5 ? "#44ff88" : hpRatio > 0.25 ? "#ffaa00" : "#ff4466";
    ctx.fillRect(hx, hy, (CELL - 6) * hpRatio, 3);
  }
}

function drawEnemyEyes(
  ctx: CanvasRenderingContext2D,
  ex: number,
  ey: number,
  spacing: number,
  eyeR: number,
  pupilR: number,
) {
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(ex - spacing, ey - spacing * 0.3, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ex + spacing, ey - spacing * 0.3, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#200";
  ctx.beginPath();
  ctx.arc(ex - spacing, ey - spacing * 0.1, pupilR, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ex + spacing, ey - spacing * 0.1, pupilR, 0, Math.PI * 2);
  ctx.fill();
}

function aimAngle(e: Enemy, state: GameState): number {
  const nest = {
    x: (state.nest.x + state.nest.size / 2) * CELL,
    y: (state.nest.y + state.nest.size / 2) * CELL,
  };
  let a = Math.atan2(nest.y - e.y, nest.x - e.x),
    minD = Infinity;
  const lureRange = CELL * 4;
  state.players.forEach((p) => {
    if (!p.alive) return;
    const { px, py } = cellCenter(p.snake[0].x, p.snake[0].y);
    const d = dist(e.x, e.y, px, py);
    if (d < lureRange && d < minD) {
      minD = d;
      a = Math.atan2(py - e.y, px - e.x);
    }
  });
  return a;
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, state: GameState) {
  const t = e.type;
  const r = (t.size * CELL) / 2;
  const flash = e.flashTimer > 0;
  const col = flash ? "#fff" : t.color;

  ctx.save();
  if (e.phased) ctx.globalAlpha = 0.25;
  ctx.shadowColor = t.color;
  ctx.shadowBlur = flash ? 20 : 8;

  if (t.name === "Nacht-Einhorn") {
    const a = aimAngle(e, state);
    const pulse = 0.85 + Math.sin(Date.now() / 130) * 0.15;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(a);

    ctx.shadowColor = "#a237ff";
    ctx.shadowBlur = flash ? 36 : 20;
    ctx.fillStyle = flash ? "#fff" : "#120716";
    ctx.strokeStyle = "#7b2cff";
    ctx.lineWidth = 2;

    // Ground aura makes the boss read as a large set-piece, not a small bug.
    const aura = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.45);
    aura.addColorStop(0, "rgba(160, 55, 255, 0.34)");
    aura.addColorStop(0.55, "rgba(120, 20, 180, 0.12)");
    aura.addColorStop(1, "rgba(120, 20, 180, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.34, r * 1.35, r * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = flash ? "#fff" : "#130817";
    ctx.strokeStyle = "#7b2cff";

    // Long horse body.
    ctx.beginPath();
    ctx.moveTo(-r * 1.08, r * 0.18);
    ctx.bezierCurveTo(
      -r * 0.94,
      -r * 0.38,
      -r * 0.28,
      -r * 0.58,
      r * 0.34,
      -r * 0.36,
    );
    ctx.bezierCurveTo(
      r * 0.78,
      -r * 0.2,
      r * 0.82,
      r * 0.28,
      r * 0.4,
      r * 0.48,
    );
    ctx.bezierCurveTo(
      -r * 0.2,
      r * 0.68,
      -r * 0.88,
      r * 0.58,
      -r * 1.08,
      r * 0.18,
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Arched neck.
    ctx.beginPath();
    ctx.moveTo(r * 0.3, -r * 0.28);
    ctx.bezierCurveTo(
      r * 0.54,
      -r * 0.88,
      r * 0.96,
      -r * 1.02,
      r * 1.16,
      -r * 0.7,
    );
    ctx.bezierCurveTo(
      r * 0.98,
      -r * 0.32,
      r * 0.74,
      -r * 0.1,
      r * 0.46,
      r * 0.08,
    );
    ctx.bezierCurveTo(
      r * 0.36,
      -r * 0.04,
      r * 0.3,
      -r * 0.16,
      r * 0.3,
      -r * 0.28,
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Head with pointed muzzle and angry brow.
    ctx.beginPath();
    ctx.moveTo(r * 1.02, -r * 0.78);
    ctx.bezierCurveTo(
      r * 1.35,
      -r * 0.92,
      r * 1.68,
      -r * 0.78,
      r * 1.76,
      -r * 0.54,
    );
    ctx.bezierCurveTo(
      r * 1.62,
      -r * 0.28,
      r * 1.28,
      -r * 0.22,
      r * 1.04,
      -r * 0.38,
    );
    ctx.bezierCurveTo(
      r * 0.92,
      -r * 0.5,
      r * 0.9,
      -r * 0.66,
      r * 1.02,
      -r * 0.78,
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ears.
    ctx.fillStyle = flash ? "#fff" : "#19091f";
    ctx.beginPath();
    ctx.moveTo(r * 1.08, -r * 0.86);
    ctx.lineTo(r * 1.02, -r * 1.18);
    ctx.lineTo(r * 1.28, -r * 0.92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(r * 1.28, -r * 0.78);
    ctx.lineTo(r * 1.42, -r * 1.06);
    ctx.lineTo(r * 1.48, -r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Flowing purple mane down the neck.
    ctx.fillStyle = "#4d106c";
    ctx.beginPath();
    ctx.moveTo(r * 0.56, -r * 0.9);
    ctx.bezierCurveTo(
      r * 0.16,
      -r * 0.84,
      r * 0.1,
      -r * 0.2,
      r * 0.22,
      r * 0.08,
    );
    ctx.bezierCurveTo(
      r * 0.36,
      -r * 0.08,
      r * 0.54,
      -r * 0.22,
      r * 0.72,
      -r * 0.34,
    );
    ctx.bezierCurveTo(
      r * 0.48,
      -r * 0.44,
      r * 0.68,
      -r * 0.68,
      r * 0.56,
      -r * 0.9,
    );
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#d06bff";
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(r * (0.5 - i * 0.1), -r * (0.82 - i * 0.16));
      ctx.quadraticCurveTo(
        r * (0.25 - i * 0.07),
        -r * (0.58 - i * 0.04),
        r * (0.34 - i * 0.02),
        -r * (0.22 - i * 0.02),
      );
      ctx.stroke();
    }

    // Long spiraled horn.
    const horn = ctx.createLinearGradient(
      r * 1.28,
      -r * 0.9,
      r * 2.1,
      -r * 1.3,
    );
    horn.addColorStop(0, "#f4d7ff");
    horn.addColorStop(0.45, "#b04cff");
    horn.addColorStop(1, "#ff2452");
    ctx.fillStyle = horn;
    ctx.beginPath();
    ctx.moveTo(r * 1.28, -r * 0.9);
    ctx.lineTo(r * 2.14, -r * 1.3);
    ctx.lineTo(r * 1.42, -r * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#7b2cff";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      const hx = r * (1.43 + i * 0.15);
      const hy = -r * (0.83 + i * 0.08);
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + r * 0.16, hy - r * 0.18);
      ctx.stroke();
    }

    // Four readable legs with bright hooves.
    const legs = [
      [-0.64, 0.42, -0.86, 1.08],
      [-0.26, 0.5, -0.12, 1.12],
      [0.2, 0.46, 0.0, 1.06],
      [0.5, 0.34, 0.7, 0.96],
    ];
    ctx.strokeStyle = "#07020a";
    ctx.lineWidth = Math.max(5, r * 0.14);
    ctx.lineCap = "round";
    legs.forEach(([x1, y1, x2, y2]) => {
      ctx.beginPath();
      ctx.moveTo(r * x1, r * y1);
      ctx.lineTo(r * x2, r * y2);
      ctx.stroke();
      ctx.strokeStyle = "#b54cff";
      ctx.lineWidth = Math.max(3, r * 0.08);
      ctx.beginPath();
      ctx.moveTo(r * (x2 - 0.08), r * y2);
      ctx.lineTo(r * (x2 + 0.12), r * y2);
      ctx.stroke();
      ctx.strokeStyle = "#07020a";
      ctx.lineWidth = Math.max(5, r * 0.14);
    });

    // Lion-like tail with purple flame tuft.
    ctx.strokeStyle = "#100514";
    ctx.lineWidth = Math.max(5, r * 0.12);
    ctx.beginPath();
    ctx.moveTo(-r * 1.0, r * 0.02);
    ctx.bezierCurveTo(
      -r * 1.42,
      -r * 0.12,
      -r * 1.52,
      -r * 0.72,
      -r * 1.16,
      -r * 0.92,
    );
    ctx.stroke();
    ctx.fillStyle = "#7b2cff";
    ctx.beginPath();
    ctx.ellipse(-r * 1.18, -r * 0.94, r * 0.22, r * 0.38, -0.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ff163f";
    ctx.shadowColor = "#ff0033";
    ctx.shadowBlur = 10 * pulse;
    ctx.beginPath();
    ctx.arc(r * 1.38, -r * 0.6, r * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(r * 1.56, -r * 0.52, r * 0.055, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  } else if (t.name === "Kriecher") {
    ctx.fillStyle = col;
    ctx.beginPath();
    const spikes = 8;
    for (let i = 0; i < spikes * 2; i++) {
      const a = ((Math.PI * 2) / (spikes * 2)) * i - Math.PI / 2;
      const sr = i % 2 === 0 ? r * 1.2 : r * 0.7;
      if (i === 0) ctx.moveTo(e.x + Math.cos(a) * sr, e.y + Math.sin(a) * sr);
      else ctx.lineTo(e.x + Math.cos(a) * sr, e.y + Math.sin(a) * sr);
    }
    ctx.closePath();
    ctx.fill();
    drawEnemyEyes(ctx, e.x, e.y, 3, 2.5, 1.2);
  } else if (t.name === "Schuetze") {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y - r);
    ctx.lineTo(e.x + r * 0.8, e.y);
    ctx.lineTo(e.x, e.y + r);
    ctx.lineTo(e.x - r * 0.8, e.y);
    ctx.closePath();
    ctx.fill();
    const a = aimAngle(e, state);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + Math.cos(a) * r * 1.2, e.y + Math.sin(a) * r * 1.2);
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(e.x, e.y, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (t.name === "Panzer") {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = ((Math.PI * 2) / 6) * i - Math.PI / 6;
      if (i === 0) ctx.moveTo(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
      else ctx.lineTo(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = ((Math.PI * 2) / 6) * i - Math.PI / 6;
      if (i === 0)
        ctx.moveTo(e.x + Math.cos(a) * r * 0.6, e.y + Math.sin(a) * r * 0.6);
      else ctx.lineTo(e.x + Math.cos(a) * r * 0.6, e.y + Math.sin(a) * r * 0.6);
    }
    ctx.closePath();
    ctx.fill();
    drawEnemyEyes(ctx, e.x, e.y, r * 0.25, r * 0.18, r * 0.09);
  } else if (t.name === "Schwarm") {
    ctx.fillStyle = col;
    ctx.beginPath();
    const a = aimAngle(e, state);
    ctx.moveTo(e.x + Math.cos(a) * r * 1.3, e.y + Math.sin(a) * r * 1.3);
    ctx.lineTo(e.x + Math.cos(a + 2.3) * r, e.y + Math.sin(a + 2.3) * r);
    ctx.lineTo(e.x + Math.cos(a - 2.3) * r, e.y + Math.sin(a - 2.3) * r);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(e.x, e.y, 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (t.name === "Riese") {
    ctx.fillStyle = col;
    ctx.beginPath();
    const spikes = 12;
    for (let i = 0; i < spikes * 2; i++) {
      const a = ((Math.PI * 2) / (spikes * 2)) * i;
      const sr = i % 2 === 0 ? r * 1.15 : r * 0.85;
      if (i === 0) ctx.moveTo(e.x + Math.cos(a) * sr, e.y + Math.sin(a) * sr);
      else ctx.lineTo(e.x + Math.cos(a) * sr, e.y + Math.sin(a) * sr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.arc(e.x, e.y, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
    const eyeS = r * 0.15;
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(e.x + i * r * 0.3, e.y - r * 0.15, eyeS, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f00";
      ctx.beginPath();
      ctx.arc(e.x + i * r * 0.3, e.y - r * 0.1, eyeS * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    const ta = aimAngle(e, state);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + Math.cos(ta) * r * 1.3, e.y + Math.sin(ta) * r * 1.3);
    ctx.stroke();
  } else if (t.name === "Bomber") {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 2;
    const s = r * 0.5;
    ctx.beginPath();
    ctx.moveTo(e.x - s, e.y - s);
    ctx.lineTo(e.x + s, e.y + s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(e.x + s, e.y - s);
    ctx.lineTo(e.x - s, e.y + s);
    ctx.stroke();
    if (Math.sin(Date.now() / 80) > 0) {
      ctx.fillStyle = "#ffff44";
      ctx.beginPath();
      ctx.arc(e.x, e.y - r * 0.9, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    drawEnemyEyes(ctx, e.x, e.y, 3, 2, 1);
  } else if (t.name === "Geist") {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(e.x, e.y - r * 0.2, r * 0.8, Math.PI, 0);
    const segs = 5;
    for (let i = segs; i >= 0; i--) {
      const sx = e.x - r * 0.8 + ((r * 1.6) / segs) * i;
      const sy = e.y + r * 0.6 + Math.sin(Date.now() / 200 + i) * r * 0.2;
      ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(e.x - r * 0.25, e.y - r * 0.3, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(e.x + r * 0.25, e.y - r * 0.3, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (t.name === "Splitter") {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = ((Math.PI * 2) / 5) * i - Math.PI / 2;
      if (i === 0) ctx.moveTo(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
      else ctx.lineTo(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y - r * 0.7);
    ctx.lineTo(e.x - 2, e.y);
    ctx.lineTo(e.x + 2, e.y + r * 0.5);
    ctx.stroke();
    drawEnemyEyes(ctx, e.x, e.y, r * 0.22, r * 0.15, r * 0.07);
  } else if (t.name === "Waechter") {
    // Stationary POI guard — squat shield-like silhouette, no barrel.
    // Reads as "I sit here, do not approach lightly."
    const breathe = 0.94 + 0.06 * Math.sin(Date.now() / 700 + e.x);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y - r * 0.95 * breathe);
    ctx.lineTo(e.x + r * 0.85 * breathe, e.y - r * 0.2);
    ctx.lineTo(e.x + r * 0.65, e.y + r * 0.95);
    ctx.lineTo(e.x - r * 0.65, e.y + r * 0.95);
    ctx.lineTo(e.x - r * 0.85 * breathe, e.y - r * 0.2);
    ctx.closePath();
    ctx.fill();
    // Inner darker plate
    ctx.fillStyle = "rgba(0,0,0,0.32)";
    ctx.beginPath();
    ctx.arc(e.x, e.y, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
    // Single dim red eye scanning
    ctx.fillStyle = "#ff3344";
    ctx.beginPath();
    ctx.arc(e.x, e.y, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    // Spike studs around top
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(e.x + i * r * 0.45, e.y - r * 0.55, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (e.slowed) {
    ctx.strokeStyle = "rgba(68, 221, 255, 0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, r + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (e.dotTimer && e.dotTimer > 0) {
    ctx.fillStyle = "rgba(255, 100, 30, 0.4)";
    ctx.beginPath();
    ctx.arc(e.x, e.y, r + 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (e.hp < e.maxHp) {
    const bw = Math.max(CELL * 0.9, r * 2),
      bh = Math.max(3, r * 0.15);
    const bx = e.x - bw / 2,
      by = e.y - r - 8;
    ctx.fillStyle = "rgba(255,0,0,0.4)";
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = "#44ff44";
    ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
  }
  ctx.restore();
}

function drawTerrain(ctx: CanvasRenderingContext2D, state: GameState) {
  if (!state.terrain || state.terrain.length === 0) return;
  const now = Date.now();
  for (let y = 0; y < ROWS; y++) {
    const row = state.terrain[y];
    if (!row) continue;
    for (let x = 0; x < COLS; x++) {
      const cell = row[x];
      if (!cell || cell.kind === "walkable") continue;
      const px = x * CELL;
      const py = y * CELL;
      // Stable per-cell pseudo-randomness for varied tile look.
      const noise = ((x * 31 + y * 17) % 9) / 9;

      if (cell.kind === "soft") {
        ctx.fillStyle = SOFT_COLOR;
        ctx.fillRect(px, py, CELL, CELL);
        ctx.fillStyle = SOFT_HIGHLIGHT;
        ctx.fillRect(
          px + 3 + noise * 4,
          py + 4 + noise * 3,
          CELL - 8 - noise * 4,
          3,
        );
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        ctx.fillRect(px + 1, py + CELL - 4, CELL - 2, 2);
        ctx.strokeStyle = "rgba(0,0,0,0.35)";
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
      } else if (cell.kind === "medium") {
        // Compacted earth — purplish grey, layered look.
        ctx.fillStyle = MEDIUM_COLOR;
        ctx.fillRect(px, py, CELL, CELL);
        ctx.fillStyle = MEDIUM_HIGHLIGHT;
        ctx.fillRect(px + 2, py + 4, CELL - 4, 2);
        ctx.fillRect(px + 4, py + CELL - 8, CELL - 8, 2);
        ctx.strokeStyle = "rgba(255,255,255,0.08)";
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 1.5, py + 1.5, CELL - 3, CELL - 3);
        ctx.strokeStyle = "rgba(0,0,0,0.45)";
        ctx.strokeRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
      } else if (cell.kind === "hard") {
        // Stone — dark grey with chunky angular highlights.
        ctx.fillStyle = HARD_COLOR;
        ctx.fillRect(px, py, CELL, CELL);
        ctx.fillStyle = HARD_HIGHLIGHT;
        // Diagonal facet
        ctx.beginPath();
        ctx.moveTo(px + 3, py + 3);
        ctx.lineTo(px + CELL - 6, py + 3);
        ctx.lineTo(px + 3, py + CELL - 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "rgba(0,0,0,0.4)";
        ctx.beginPath();
        ctx.moveTo(px + CELL - 4, py + 4);
        ctx.lineTo(px + CELL - 4, py + CELL - 4);
        ctx.lineTo(px + 4, py + CELL - 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.15)";
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
      } else if (cell.kind === "bedrock") {
        // Unbreakable — near-black with metallic spark highlights so the player
        // immediately reads "do not bother."
        ctx.fillStyle = BEDROCK_COLOR;
        ctx.fillRect(px, py, CELL, CELL);
        ctx.fillStyle = BEDROCK_HIGHLIGHT;
        ctx.fillRect(px + 2, py + 2, CELL - 4, CELL - 4);
        ctx.fillStyle = BEDROCK_COLOR;
        ctx.fillRect(px + 5, py + 5, CELL - 10, CELL - 10);
        // Tiny spark
        const sparkPulse = 0.5 + 0.5 * Math.sin(now / 380 + x * 0.7 + y * 0.9);
        ctx.fillStyle = `rgba(85, 102, 170, ${0.3 + sparkPulse * 0.4})`;
        ctx.fillRect(px + CELL / 2 - 1, py + CELL / 2 - 1, 2, 2);
        ctx.strokeStyle = BEDROCK_SPARK;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
      } else if (cell.kind === "crystal") {
        // Soft dirt base
        ctx.fillStyle = SOFT_COLOR;
        ctx.fillRect(px, py, CELL, CELL);
        // Color depends on what's inside — players know what they're going for.
        const isFruit = cell.buried?.type === "fruit";
        const glowColor = isFruit ? CRYSTAL_FRUIT_COLOR : CRYSTAL_WEAPON_COLOR;
        const pulse = 0.65 + 0.35 * Math.sin(now / 260 + x * 1.7 + y * 1.1);
        const cx = px + CELL / 2;
        const cy = py + CELL / 2;

        ctx.save();

        // Wide outer halo — POI must read from across the map.
        const halo = ctx.createRadialGradient(
          cx,
          cy,
          CELL * 0.2,
          cx,
          cy,
          CELL * 1.7,
        );
        halo.addColorStop(0, glowColor + "cc");
        halo.addColorStop(0.5, glowColor + "33");
        halo.addColorStop(1, glowColor + "00");
        ctx.fillStyle = halo;
        ctx.fillRect(px - CELL, py - CELL, CELL * 3, CELL * 3);

        // Inner crystal shape
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 22 + pulse * 12;
        ctx.fillStyle = glowColor;
        ctx.beginPath();
        ctx.moveTo(cx, py + 3);
        ctx.lineTo(px + CELL - 4, cy);
        ctx.lineTo(cx, py + CELL - 3);
        ctx.lineTo(px + 4, cy);
        ctx.closePath();
        ctx.fill();

        // Thin bright outline on the crystal facets
        ctx.strokeStyle = "rgba(255,255,255,0.7)";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Mini icon overlay — sword-tick for weapon, leaf-blob for fruit
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(255,255,255,0.95)";
        if (isFruit) {
          // Berry: small white circle
          ctx.beginPath();
          ctx.arc(cx, cy, 2.4, 0, Math.PI * 2);
          ctx.fill();
          // Stem
          ctx.strokeStyle = "rgba(255,255,255,0.85)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 2);
          ctx.lineTo(cx + 1, cy - 5);
          ctx.stroke();
        } else {
          // Weapon: small "+" cross
          ctx.fillRect(cx - 0.8, cy - 4, 1.6, 8);
          ctx.fillRect(cx - 4, cy - 0.8, 8, 1.6);
        }

        // Sparkle highlight
        ctx.fillStyle = "rgba(255,255,255,0.8)";
        ctx.beginPath();
        ctx.arc(cx - 3, cy - 3, 1.4 + pulse * 0.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // Chew progress: bright cracks + radial fill grow as the worm bites.
      // Bedrock never shows chew progress (it's unbreakable).
      if (
        cell.chewProgress &&
        cell.chewProgress > 0 &&
        cell.kind !== "bedrock"
      ) {
        const required =
          cell.kind === "crystal"
            ? CHEW_TICKS_CRYSTAL
            : cell.kind === "hard"
              ? CHEW_TICKS_HARD
              : cell.kind === "medium"
                ? CHEW_TICKS_MEDIUM
                : CHEW_TICKS_SOFT;
        const t = Math.min(1, cell.chewProgress / required);
        ctx.save();
        // Radial damage glow
        ctx.fillStyle = `rgba(255, 220, 90, ${0.18 + t * 0.45})`;
        ctx.beginPath();
        ctx.arc(
          px + CELL / 2,
          py + CELL / 2,
          (CELL / 2) * t * 1.05,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        // Cracking lines
        ctx.strokeStyle = `rgba(40, 18, 8, ${0.35 + t * 0.55})`;
        ctx.lineWidth = 1 + t * 1.5;
        ctx.beginPath();
        ctx.moveTo(px + 4, py + 4);
        ctx.lineTo(px + CELL / 2 - 2, py + CELL / 2);
        ctx.lineTo(px + CELL - 6, py + 6);
        ctx.moveTo(px + CELL / 2, py + CELL / 2);
        ctx.lineTo(px + 5, py + CELL - 5);
        ctx.moveTo(px + CELL / 2, py + CELL / 2);
        ctx.lineTo(px + CELL - 5, py + CELL - 5);
        ctx.stroke();
        // Progress bar above the cell
        const barW = CELL - 6;
        ctx.fillStyle = "rgba(0,0,0,0.5)";
        ctx.fillRect(px + 3, py - 5, barW, 3);
        ctx.fillStyle = `rgb(255, ${Math.round(150 + t * 80)}, 60)`;
        ctx.fillRect(px + 3, py - 5, barW * t, 3);
        ctx.restore();
      }
    }
  }

  // PATH BLOCKED indicator: pulsing red on filled cells in the column the
  // convoy is about to enter. Strong visual cue that digging is needed.
  if (state.coreBlocked) {
    const blockedCol = state.nest.x + state.nest.size;
    if (blockedCol < COLS) {
      const pulse = 0.45 + 0.45 * Math.sin(now / 140);
      for (let y = state.nest.y; y < state.nest.y + state.nest.size; y++) {
        const cell = state.terrain[y]?.[blockedCol];
        if (!cell || cell.kind === "walkable") continue;
        ctx.save();
        ctx.fillStyle = `rgba(255, 60, 90, ${0.18 + pulse * 0.32})`;
        ctx.fillRect(blockedCol * CELL, y * CELL, CELL, CELL);
        ctx.strokeStyle = `rgba(255, 70, 100, ${0.6 + pulse * 0.4})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(
          blockedCol * CELL + 1.5,
          y * CELL + 1.5,
          CELL - 3,
          CELL - 3,
        );
        ctx.restore();
      }
    }
  }
}

function drawDeathWall(ctx: CanvasRenderingContext2D, state: GameState) {
  // Death wall only appears from wave 4 onward — early waves stay pure
  // tower-defense without rear pressure.
  if (state.wave < 4) return;
  const now = Date.now();
  const wallX = state.deathWallX;

  // OFF-SCREEN warning when wall is approaching but not yet visible.
  if (wallX < 0) {
    const proximity = Math.max(0, Math.min(1, (wallX + 4) / 4));
    const pulse = 0.5 + 0.5 * Math.sin(now / 180);
    const stripe = 12 + proximity * 18;
    ctx.save();
    ctx.fillStyle = `rgba(255, 30, 60, ${0.18 * proximity + 0.18 * pulse * proximity})`;
    ctx.fillRect(0, 0, stripe, H);
    // Vertical hatch lines for "incoming death" look
    ctx.strokeStyle = `rgba(255, 80, 110, ${0.4 * proximity})`;
    ctx.lineWidth = 1.5;
    for (let y = -20 + ((now / 25) % 32); y < H + 20; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(stripe + 4, y - 18);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // ON-SCREEN wall: vertical column of doom at deathWallX.
  const x = wallX * CELL;
  const pulse = 0.7 + 0.3 * Math.sin(now / 130);
  const flash = 0.5 + 0.5 * Math.sin(now / 60);

  ctx.save();
  // Wide outer glow
  ctx.shadowColor = DEATH_WALL_GLOW;
  ctx.shadowBlur = 30 + 12 * pulse;

  // Behind-wall consumed-zone overlay (dark red mist eating everything left of wall)
  const eaten = ctx.createLinearGradient(0, 0, x + CELL, 0);
  eaten.addColorStop(0, "rgba(60, 0, 12, 0.85)");
  eaten.addColorStop(0.85, "rgba(120, 0, 30, 0.55)");
  eaten.addColorStop(1, "rgba(255, 30, 60, 0.4)");
  ctx.fillStyle = eaten;
  ctx.fillRect(0, 0, x + CELL, H);

  // The wall column itself — bright, pulsing, jagged
  const wallGrad = ctx.createLinearGradient(x, 0, x + CELL, 0);
  wallGrad.addColorStop(0, `rgba(255, 0, 30, ${0.7 + flash * 0.3})`);
  wallGrad.addColorStop(0.5, DEATH_WALL_COLOR);
  wallGrad.addColorStop(1, `rgba(255, 80, 100, ${0.7 + flash * 0.3})`);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(x, 0, CELL, H);

  // Lightning crackle: jagged white lines flickering across the wall
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.6 * flash + 0.2})`;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    const yStart = Math.random() * H;
    ctx.beginPath();
    ctx.moveTo(x + 2, yStart);
    let cy = yStart;
    for (let step = 0; step < 5; step++) {
      cy += 8 + Math.random() * 14;
      ctx.lineTo(x + 2 + Math.random() * (CELL - 4), cy);
    }
    ctx.stroke();
  }

  // Top + bottom border emphasis
  ctx.fillStyle = `rgba(255, 230, 230, ${0.4 + 0.3 * flash})`;
  ctx.fillRect(x, 0, CELL, 3);
  ctx.fillRect(x, H - 3, CELL, 3);

  ctx.restore();
}

function drawNest(ctx: CanvasRenderingContext2D, state: GameState) {
  const nest = state.nest;
  const x = nest.x * CELL;
  const y = nest.y * CELL;
  const size = nest.size * CELL;
  const cx = x + size / 2;
  const cy = y + size / 2;
  const flash = nest.flashTimer > 0;
  const hpRatio = Math.max(0, nest.hp / nest.maxHp);
  const pulse = 0.9 + 0.1 * Math.sin(Date.now() / 220);

  ctx.save();
  ctx.shadowColor = flash ? "#ffffff" : "#ffaa44";
  ctx.shadowBlur = flash ? 28 : 16;

  const aura = ctx.createRadialGradient(cx, cy, 6, cx, cy, size * 1.45);
  aura.addColorStop(0, "rgba(255, 190, 80, 0.28)");
  aura.addColorStop(0.65, "rgba(255, 120, 80, 0.08)");
  aura.addColorStop(1, "rgba(255, 120, 80, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 1.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = flash ? "#fff3c4" : "#2a1936";
  ctx.strokeStyle = "#ffaa44";
  ctx.lineWidth = 3;
  roundRect(ctx, x + 4, y + 4, size - 8, size - 8, 8);
  ctx.strokeRect(x + 7, y + 7, size - 14, size - 14);

  ctx.fillStyle = "#ffcc66";
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.22 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ff6644";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.34 * pulse, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(255,40,70,0.5)";
  ctx.fillRect(x + 2, y - 8, size - 4, 5);
  ctx.fillStyle =
    hpRatio > 0.5 ? "#44ff88" : hpRatio > 0.25 ? "#ffaa00" : "#ff4466";
  ctx.fillRect(x + 2, y - 8, (size - 4) * hpRatio, 5);
  ctx.font = "bold 10px monospace";
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffcc66";
  ctx.fillText("CORE", cx, y + size + 13);
  ctx.restore();
}

export function draw(ctx: CanvasRenderingContext2D, state: GameState) {
  ctx.fillStyle = "#0f0f35";
  ctx.fillRect(0, 0, W, H);

  const routeOffset = (state.routeDistance % 4) * 4;
  ctx.fillStyle = "rgba(80, 210, 255, 0.06)";
  for (let x = W - routeOffset; x > -40; x -= 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x - 28, H);
    ctx.lineTo(x - 36, H);
    ctx.lineTo(x - 8, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Grid
  ctx.strokeStyle = "#151550";
  ctx.lineWidth = 0.5;
  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath();
    ctx.moveTo(x * CELL, 0);
    ctx.lineTo(x * CELL, H);
    ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * CELL);
    ctx.lineTo(W, y * CELL);
    ctx.stroke();
  }

  // Underground terrain: dirt + crystals, plus PATH BLOCKED indicator.
  drawTerrain(ctx, state);

  drawNest(ctx, state);

  // Bombs
  state.bombs.forEach((b) => {
    const danger = b.age / b.maxAge;
    const pulse = 0.7 + 0.3 * Math.sin(Date.now() / (150 - danger * 100));
    const size = (CELL / 2.5) * pulse;
    const cx = b.x * CELL + CELL / 2,
      cy = b.y * CELL + CELL / 2;
    ctx.strokeStyle = `rgba(255, 0, 68, ${0.2 + danger * 0.5})`;
    ctx.lineWidth = 2;
    ctx.shadowColor = "#ff0044";
    ctx.shadowBlur = 10 + danger * 15;
    ctx.beginPath();
    ctx.arc(cx, cy, CELL / 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, ${Math.round(30 - danger * 30)}, ${Math.round(68 - danger * 68)}, ${0.7 + danger * 0.3})`;
    ctx.beginPath();
    ctx.arc(cx, cy, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    const s = 4;
    ctx.beginPath();
    ctx.moveTo(cx - s, cy - s);
    ctx.lineTo(cx + s, cy + s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + s, cy - s);
    ctx.lineTo(cx - s, cy + s);
    ctx.stroke();
    ctx.shadowBlur = 0;
  });

  // Fruits
  state.foods.forEach((f) => {
    const pulse = 0.85 + 0.15 * Math.sin(Date.now() / 200 + f.x * 3);
    const dying = f.age > f.maxAge * 0.7;
    const flicker = dying ? (Math.sin(Date.now() / 50) > 0 ? 1 : 0.3) : 1;
    const cx = f.x * CELL + CELL / 2,
      cy = f.y * CELL + CELL / 2;
    const r = (CELL / 2.3) * pulse;
    ctx.save();
    ctx.globalAlpha = flicker;
    ctx.shadowColor = f.fruit.color;
    ctx.shadowBlur = 12 * pulse;
    drawFruit(ctx, cx, cy, r, f.fruit);
    ctx.restore();
  });

  // Attackable barriers
  state.barriers.forEach((b) => drawBarrier(ctx, b));

  // Static enemy towers
  state.enemyTowers.forEach((t) => drawEnemyTower(ctx, t, state));

  // Weapon pickups
  state.weaponPickups.forEach((w) => drawWeaponPickup(ctx, w));

  // Power pickups
  state.powerPickups.forEach((p) => drawPowerPickup(ctx, p));

  // Enemies
  state.enemies.forEach((e) => drawEnemy(ctx, e, state));

  // Projectiles
  state.projectiles.forEach((p) => {
    ctx.save();
    ctx.shadowColor = p.color;
    ctx.shadowBlur = p.friendly ? 8 : 6;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    if (p.pierce) {
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.arc(p.x - p.dx * 0.3, p.y - p.dy * 0.3, p.size * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });

  // Particles
  state.particles.forEach((p) => {
    const alpha = p.life / 35;
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    if (p.text) {
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });

  // Snakes
  state.players.forEach((p) => drawSnake(ctx, p));

  // Death wall — drawn on top of entities so consumed bodies show through.
  drawDeathWall(ctx, state);

  // Buff indicators
  const drawNow = Date.now();
  state.players.forEach((p) => {
    if (!p.alive) return;
    const head = p.snake[0];
    const bx = head.x * CELL + CELL / 2;
    const by = head.y * CELL - 6;
    const buffKeys = Object.keys(p.buffs);
    if (buffKeys.length > 0) {
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      buffKeys.forEach((key, idx) => {
        const buff = p.buffs[key];
        const isBad = key === "slowDown";
        const secs = Math.ceil((buff.expires - drawNow) / 1000);
        ctx.fillStyle = isBad ? "#ff4466" : "#44ff88";
        ctx.fillText(`${buff.desc} ${secs}s`, bx, by - idx * 10);
      });
    }
  });

  // Wave target
  const remainingTargets =
    state.waveEnemyQueue.length +
    state.waveTowerSpawnsRemaining +
    state.enemies.length +
    state.enemyTowers.length;
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.font = "12px monospace";
  ctx.textAlign = "right";
  ctx.fillText(`Gegner: ${remainingTargets}`, W - 10, 18);
  ctx.fillText(`Core: ${state.nest.hp}/${state.nest.maxHp}`, W - 10, 34);
  ctx.fillText(
    `Route: ${Math.min(100, Math.floor((state.routeDistance / state.routeGoal) * 100))}%`,
    W - 10,
    50,
  );

  // Weapon list
  ctx.font = "10px monospace";
  ctx.textAlign = "left";
  state.players.forEach((p, i) => {
    if (!p.alive) return;
    const mainWeapons = p.snake.filter((s) => s.weapon?.main);
    if (mainWeapons.length > 0) {
      const names = mainWeapons.map((s) => s.weapon!.type.name).join(", ");
      ctx.fillStyle = p.color.glow;
      ctx.fillText(`P${i + 1}: ${names}`, 8, H - 8 - i * 14);
    }
  });
}
