import { getTileCenter, tileIndex } from './Collision';
import {
  LaserGate,
  MAP_COLS,
  MAP_ROWS,
  MapData,
  MapStyle,
  TILE_SIZE,
  TileType,
  Vec2,
} from './types';

function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function carveRect(tiles: Uint8Array, x: number, y: number, w: number, h: number, tile: TileType): void {
  for (let yy = y; yy < y + h; yy += 1) {
    if (yy <= 0 || yy >= MAP_ROWS - 1) continue;
    for (let xx = x; xx < x + w; xx += 1) {
      if (xx <= 0 || xx >= MAP_COLS - 1) continue;
      tiles[tileIndex(xx, yy)] = tile;
    }
  }
}

function setBorderWalls(tiles: Uint8Array): void {
  for (let y = 0; y < MAP_ROWS; y += 1) {
    for (let x = 0; x < MAP_COLS; x += 1) {
      const atBorder = x === 0 || y === 0 || x === MAP_COLS - 1 || y === MAP_ROWS - 1;
      tiles[tileIndex(x, y)] = atBorder ? TileType.Wall : TileType.Floor;
    }
  }
}

function generateMaze(tiles: Uint8Array, rng: () => number): void {
  for (let y = 1; y < MAP_ROWS - 1; y += 1) {
    for (let x = 1; x < MAP_COLS - 1; x += 1) {
      tiles[tileIndex(x, y)] = TileType.Wall;
    }
  }

  const stack: Vec2[] = [{ x: 1, y: 1 }];
  tiles[tileIndex(1, 1)] = TileType.Floor;
  const directions = [
    { x: 2, y: 0 },
    { x: -2, y: 0 },
    { x: 0, y: 2 },
    { x: 0, y: -2 },
  ];

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    for (let i = directions.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [directions[i], directions[j]] = [directions[j], directions[i]];
    }

    let carved = false;
    for (const dir of directions) {
      const nx = current.x + dir.x;
      const ny = current.y + dir.y;
      if (nx <= 0 || ny <= 0 || nx >= MAP_COLS - 1 || ny >= MAP_ROWS - 1) continue;
      if (tiles[tileIndex(nx, ny)] !== TileType.Wall) continue;
      tiles[tileIndex(nx, ny)] = TileType.Floor;
      tiles[tileIndex(current.x + dir.x * 0.5, current.y + dir.y * 0.5)] = TileType.Floor;
      stack.push({ x: nx, y: ny });
      carved = true;
      break;
    }

    if (!carved) {
      stack.pop();
    }
  }

  for (let i = 0; i < 26; i += 1) {
    const x = randInt(rng, 2, MAP_COLS - 3);
    const y = randInt(rng, 2, MAP_ROWS - 3);
    tiles[tileIndex(x, y)] = TileType.Floor;
  }
}

function generateOpen(tiles: Uint8Array, rng: () => number): void {
  setBorderWalls(tiles);
  for (let i = 0; i < 28; i += 1) {
    const x = randInt(rng, 2, MAP_COLS - 5);
    const y = randInt(rng, 2, MAP_ROWS - 5);
    const w = randInt(rng, 1, 3);
    const h = randInt(rng, 1, 3);
    carveRect(tiles, x, y, w, h, rng() > 0.35 ? TileType.Wall : TileType.Breakable);
  }
}

function generateFortress(tiles: Uint8Array, rng: () => number): void {
  setBorderWalls(tiles);
  carveRect(tiles, 10, 6, 10, 1, TileType.Wall);
  carveRect(tiles, 10, 13, 10, 1, TileType.Wall);
  carveRect(tiles, 10, 7, 1, 6, TileType.Wall);
  carveRect(tiles, 19, 7, 1, 6, TileType.Wall);
  carveRect(tiles, 13, 9, 4, 2, TileType.Breakable);

  for (let x = 4; x < MAP_COLS - 4; x += 4) {
    const topY = randInt(rng, 2, 4);
    const bottomY = randInt(rng, MAP_ROWS - 5, MAP_ROWS - 3);
    carveRect(tiles, x, topY, 2, 1, rng() > 0.45 ? TileType.Wall : TileType.Breakable);
    carveRect(tiles, x, bottomY, 2, 1, rng() > 0.45 ? TileType.Wall : TileType.Breakable);
  }
}

function carveSpawnArea(tiles: Uint8Array, x: number, y: number): void {
  for (let yy = y - 1; yy <= y + 1; yy += 1) {
    for (let xx = x - 1; xx <= x + 1; xx += 1) {
      if (xx <= 0 || yy <= 0 || xx >= MAP_COLS - 1 || yy >= MAP_ROWS - 1) continue;
      tiles[tileIndex(xx, yy)] = TileType.Floor;
    }
  }
}

function carveCorridor(tiles: Uint8Array, a: Vec2, b: Vec2): void {
  let x = a.x;
  let y = a.y;
  while (x !== b.x) {
    tiles[tileIndex(x, y)] = TileType.Floor;
    x += x < b.x ? 1 : -1;
  }
  while (y !== b.y) {
    tiles[tileIndex(x, y)] = TileType.Floor;
    y += y < b.y ? 1 : -1;
  }
  tiles[tileIndex(x, y)] = TileType.Floor;
}

function addSurfaceTiles(tiles: Uint8Array, rng: () => number): void {
  for (let i = 0; i < 10; i += 1) {
    const x = randInt(rng, 2, MAP_COLS - 4);
    const y = randInt(rng, 2, MAP_ROWS - 4);
    carveRect(tiles, x, y, randInt(rng, 1, 2), randInt(rng, 1, 2), TileType.Ice);
  }

  for (let i = 0; i < 7; i += 1) {
    const x = randInt(rng, 3, MAP_COLS - 4);
    const y = randInt(rng, 3, MAP_ROWS - 4);
    carveRect(tiles, x, y, 1, 1, TileType.Lava);
  }

  const conveyors = [
    TileType.ConveyorUp,
    TileType.ConveyorRight,
    TileType.ConveyorDown,
    TileType.ConveyorLeft,
  ];
  for (let i = 0; i < 8; i += 1) {
    const x = randInt(rng, 2, MAP_COLS - 4);
    const y = randInt(rng, 2, MAP_ROWS - 4);
    carveRect(tiles, x, y, randInt(rng, 1, 3), 1, conveyors[randInt(rng, 0, conveyors.length - 1)]);
  }
}

function addLaserGates(rng: () => number): LaserGate[] {
  const gates: LaserGate[] = [];
  const count = randInt(rng, 2, 3);
  for (let i = 0; i < count; i += 1) {
    const horizontal = rng() > 0.5;
    gates.push({
      horizontal,
      x: horizontal ? randInt(rng, 4, MAP_COLS - 8) * TILE_SIZE : randInt(rng, 4, MAP_COLS - 5) * TILE_SIZE,
      y: horizontal ? randInt(rng, 4, MAP_ROWS - 5) * TILE_SIZE : randInt(rng, 4, MAP_ROWS - 8) * TILE_SIZE,
      length: randInt(rng, 3, 5) * TILE_SIZE,
      timer: rng() * 3,
      active: rng() > 0.5,
      onDuration: 2.2 + rng() * 1.1,
      offDuration: 1.4 + rng() * 1.1,
    });
  }
  return gates;
}

function gatherReachable(tiles: Uint8Array, start: Vec2): number[] {
  const queue: Vec2[] = [start];
  const visited = new Uint8Array(MAP_COLS * MAP_ROWS);
  const reachable: number[] = [];
  visited[tileIndex(start.x, start.y)] = 1;

  while (queue.length > 0) {
    const current = queue.shift()!;
    const idx = tileIndex(current.x, current.y);
    reachable.push(idx);
    const next = [
      { x: current.x + 1, y: current.y },
      { x: current.x - 1, y: current.y },
      { x: current.x, y: current.y + 1 },
      { x: current.x, y: current.y - 1 },
    ];
    for (const cell of next) {
      if (cell.x <= 0 || cell.y <= 0 || cell.x >= MAP_COLS - 1 || cell.y >= MAP_ROWS - 1) continue;
      const nextIndex = tileIndex(cell.x, cell.y);
      if (visited[nextIndex] || tiles[nextIndex] === TileType.Wall || tiles[nextIndex] === TileType.Breakable) continue;
      visited[nextIndex] = 1;
      queue.push(cell);
    }
  }

  return reachable;
}

export function generateMap(style: MapStyle, rng: () => number): MapData {
  const actualStyle = style === MapStyle.Random
    ? [MapStyle.Maze, MapStyle.Open, MapStyle.Fortress][randInt(rng, 0, 2)]
    : style;

  const tiles = new Uint8Array(MAP_COLS * MAP_ROWS);
  const breakableHealth = new Uint8Array(MAP_COLS * MAP_ROWS);
  setBorderWalls(tiles);

  if (actualStyle === MapStyle.Maze) {
    generateMaze(tiles, rng);
  } else if (actualStyle === MapStyle.Open) {
    generateOpen(tiles, rng);
  } else {
    generateFortress(tiles, rng);
  }

  const spawnCells = [
    { x: 2, y: 2 },
    { x: MAP_COLS - 3, y: MAP_ROWS - 3 },
    { x: 2, y: MAP_ROWS - 3 },
  ];

  for (const spawn of spawnCells) {
    carveSpawnArea(tiles, spawn.x, spawn.y);
  }
  carveCorridor(tiles, spawnCells[0], spawnCells[1]);
  carveCorridor(tiles, spawnCells[1], spawnCells[2]);

  addSurfaceTiles(tiles, rng);

  for (const spawn of spawnCells) {
    carveSpawnArea(tiles, spawn.x, spawn.y);
  }
  carveCorridor(tiles, spawnCells[0], spawnCells[1]);
  carveCorridor(tiles, spawnCells[1], spawnCells[2]);

  for (let i = 0; i < tiles.length; i += 1) {
    if (tiles[i] === TileType.Breakable) {
      breakableHealth[i] = 1;
    }
  }

  const reachableFloorTiles = gatherReachable(tiles, spawnCells[0]);
  const spawnPoints = spawnCells.map((cell) => getTileCenter(cell.x, cell.y));

  return {
    tiles,
    breakableHealth,
    spawnPoints,
    reachableFloorTiles,
    laserGates: addLaserGates(rng),
    style: actualStyle,
  };
}
