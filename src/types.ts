export const WORLD_WIDTH = 960;
export const WORLD_HEIGHT = 640;
export const TILE_SIZE = 32;
export const MAP_COLS = WORLD_WIDTH / TILE_SIZE;
export const MAP_ROWS = WORLD_HEIGHT / TILE_SIZE;
export const FIXED_DT = 1 / 60;
export const SCORE_TO_WIN = 5;
export const DEFAULT_ROUND_TIME = 80;
export const SUDDEN_DEATH_TIME = 22;
export const MOUSE_DEAD_ZONE = 54;
export const TANK_RADIUS = 14;
export const PROJECTILE_RADIUS = 5;
export const BIG_PROJECTILE_RADIUS = 9;

export enum GamePhase {
  Menu = 'menu',
  Intro = 'intro',
  Playing = 'playing',
  RoundOver = 'roundOver',
  MatchOver = 'matchOver',
  Paused = 'paused',
}

export enum MapStyle {
  Random = 'random',
  Maze = 'maze',
  Open = 'open',
  Fortress = 'fortress',
}

export enum TileType {
  Floor = 0,
  Wall = 1,
  Breakable = 2,
  Ice = 3,
  Lava = 4,
  ConveyorUp = 5,
  ConveyorRight = 6,
  ConveyorDown = 7,
  ConveyorLeft = 8,
}

export enum ControlScheme {
  Keyboard1 = 'keyboard1',
  Keyboard2 = 'keyboard2',
  Mouse = 'mouse',
  Bot = 'bot',
}

export enum PowerupType {
  RapidFire = 'rapid',
  TripleShot = 'triple',
  Shield = 'shield',
  SpeedBoost = 'speed',
  MineDrop = 'mine',
  Ghost = 'ghost',
  RicochetPlus = 'ricochet',
  BigShell = 'big',
  Repair = 'repair',
}

export enum RoundModifier {
  None = 'none',
  LowGravityShells = 'lowGravity',
  ExtraRicochet = 'extraRicochet',
  PowerupFrenzy = 'powerupFrenzy',
  InvisibleWallsFlicker = 'invisibleWalls',
  MinesEverywhere = 'minesEverywhere',
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface PlayerConfig {
  id: number;
  name: string;
  color: string;
  scheme: ControlScheme;
  isBot: boolean;
}

export interface MenuSettings {
  playerCount: 1 | 2 | 3;
  soloBots: boolean;
  mapStyle: MapStyle;
}

export interface LaserGate {
  horizontal: boolean;
  x: number;
  y: number;
  length: number;
  timer: number;
  active: boolean;
  onDuration: number;
  offDuration: number;
}

export interface MapData {
  tiles: Uint8Array;
  breakableHealth: Uint8Array;
  spawnPoints: Vec2[];
  reachableFloorTiles: number[];
  laserGates: LaserGate[];
  style: MapStyle;
}

export interface TankIntent {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  wantsShoot: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface PowerupMeta {
  name: string;
  color: string;
  icon: string;
}

