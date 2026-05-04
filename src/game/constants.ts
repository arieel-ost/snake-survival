import type { FruitType, WeaponType, EnemyType } from './types';

export const CELL = 25;
export const CANVAS_SIZE = 650;
export const COLS = CANVAS_SIZE / CELL;
export const ROWS = CANVAS_SIZE / CELL;
export const BASE_SPEED = 150;
export const MAX_WAVES = 10;
export const BUFF_DURATION = 5000;
export const PLAYER_MAX_HEALTH = 4;
export const NEST_MAX_HEALTH = 24;
export const CONVOY_SCROLL_MS = 850;
export const ROUTE_GOAL_CELLS = 160;
export const WEAPON_DROP_CHANCE = 0.14;
export const POWER_DROP_CHANCE = 0.14;
export const BARRIER_HP = 7;
export const ENEMY_TOWER_HP = 9;
export const ENEMY_TOWER_FIRE_RATE = 1400;
export const ENEMY_TOWER_LIMIT = 5;

export const FRUITS: FruitType[] = [
  { name: 'Apfel',        points: 1, color: '#ff3344', effect: null,       chance: 0.28 },
  { name: 'Banane',       points: 1, color: '#ffe033', effect: 'speedUp',  chance: 0.08, desc: 'Schnell!' },
  { name: 'Traube',       points: 3, color: '#aa44ff', effect: 'bonus',    chance: 0.05, desc: '+3!' },
  { name: 'Orange',       points: 2, color: '#ff8800', effect: null,       chance: 0.18 },
  { name: 'Kirsche',      points: 1, color: '#cc0033', effect: 'growOne',  chance: 0.06, desc: '+1 Block' },
  { name: 'Zitrone',      points: 1, color: '#eedd00', effect: 'slowDown', chance: 0.13, desc: 'Langsam!' },
  { name: 'Blaubeere',    points: 1, color: '#3366ff', effect: 'shrink',   chance: 0.10, desc: 'Schrumpf!' },
  { name: 'Wassermelone', points: 2, color: '#33cc44', effect: 'grow',     chance: 0.05, desc: 'Wachstum!' },
  { name: 'Herz',         points: 0, color: '#ff4488', effect: 'heal',     chance: 0.03, desc: '+3 Heal' },
];

// Normalize chances
const totalChance = FRUITS.reduce((s, f) => s + f.chance, 0);
FRUITS.forEach(f => f.chance /= totalChance);

export const WEAPONS: WeaponType[] = [
  { name: 'Erbse',   color: '#66ff66', glow: '#22cc22', range: 4, damage: 1, rateMs: 350,  projSpeed: 7,  projSize: 3, segSize: 1, targetPriority: 'enemy' },
  { name: 'Doppel',  color: '#88ff44', glow: '#55cc22', range: 4, damage: 1, rateMs: 250,  projSpeed: 7,  projSize: 3, segSize: 1, double: true, targetPriority: 'enemy' },
  { name: 'Laser',   color: '#ff4444', glow: '#ff0000', range: 8, damage: 2, rateMs: 600,  projSpeed: 12, projSize: 2, segSize: 2, pierce: true, targetPriority: 'barrier' },
  { name: 'Kanone',  color: '#ff8800', glow: '#ff6600', range: 5, damage: 5, rateMs: 1100, projSpeed: 5,  projSize: 6, segSize: 3, splash: 1.5, targetPriority: 'barrier' },
  { name: 'Frost',   color: '#44ddff', glow: '#00aaff', range: 5, damage: 1, rateMs: 450,  projSpeed: 6,  projSize: 4, segSize: 1, slow: true, targetPriority: 'enemy' },
  { name: 'Rakete',  color: '#ff44ff', glow: '#cc00cc', range: 9, damage: 6, rateMs: 1800, projSpeed: 4,  projSize: 7, segSize: 4, splash: 2.0, homing: true, targetPriority: 'barrier' },
  { name: 'Blitz',   color: '#ffff00', glow: '#cccc00', range: 4, damage: 2, rateMs: 300,  projSpeed: 14, projSize: 2, segSize: 2, chain: 2, targetPriority: 'enemy' },
  { name: 'Flamme',  color: '#ff6622', glow: '#ff4400', range: 3, damage: 1, rateMs: 80,   projSpeed: 5,  projSize: 3, segSize: 2, dot: true, targetPriority: 'enemy' },
];

export const EVIL_UNICORN_BOSS: EnemyType = {
  name: 'Nacht-Einhorn',
  hp: 60,
  speed: 0.22,
  color: '#4b157d',
  size: 3.1,
  score: 16,
  shoots: true,
  fireRateMs: 900,
  projDmg: 2,
};

export const ENEMY_TYPES: EnemyType[] = [
  { name: 'Kriecher', hp: 2,  speed: 1.0,  color: '#ff2266', size: 0.7,  score: 1 },
  { name: 'Schuetze', hp: 3,  speed: 0.5,  color: '#ff8822', size: 0.8,  score: 2, shoots: true, fireRateMs: 1800, projDmg: 1 },
  { name: 'Panzer',   hp: 8,  speed: 0.3,  color: '#aa22ff', size: 1.1,  score: 3 },
  { name: 'Schwarm',  hp: 1,  speed: 1.6,  color: '#ff44aa', size: 0.45, score: 1 },
  { name: 'Riese',    hp: 20, speed: 0.2,  color: '#cc0044', size: 1.8,  score: 6, shoots: true, fireRateMs: 1200, projDmg: 2 },
  { name: 'Bomber',   hp: 4,  speed: 0.7,  color: '#ffaa00', size: 0.75, score: 2, explodes: true, explodeRadius: 2.5, explodeDmg: 2 },
  { name: 'Geist',    hp: 3,  speed: 0.9,  color: '#8866cc', size: 0.65, score: 2, phases: true },
  { name: 'Splitter', hp: 5,  speed: 0.45, color: '#22ccaa', size: 1.0,  score: 3, splits: true },
  EVIL_UNICORN_BOSS,
];
