import { MAP_COLS, MAP_ROWS, TILE_SIZE, TileType, Vec2 } from './types';

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function length(x: number, y: number): number {
  return Math.hypot(x, y);
}

export function normalize(x: number, y: number): Vec2 {
  const mag = Math.hypot(x, y);
  if (mag < 1e-6) {
    return { x: 0, y: 0 };
  }
  return { x: x / mag, y: y / mag };
}

export function distanceSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function rectContainsCircle(
  rectX: number,
  rectY: number,
  rectW: number,
  rectH: number,
  x: number,
  y: number,
  radius: number,
): boolean {
  const nearestX = clamp(x, rectX, rectX + rectW);
  const nearestY = clamp(y, rectY, rectY + rectH);
  const dx = x - nearestX;
  const dy = y - nearestY;
  return dx * dx + dy * dy <= radius * radius;
}

export function tileIndex(tx: number, ty: number): number {
  return ty * MAP_COLS + tx;
}

export function worldToTile(x: number, y: number): Vec2 {
  return {
    x: clamp(Math.floor(x / TILE_SIZE), 0, MAP_COLS - 1),
    y: clamp(Math.floor(y / TILE_SIZE), 0, MAP_ROWS - 1),
  };
}

export function isBlockingTile(tile: number): boolean {
  return tile === TileType.Wall || tile === TileType.Breakable;
}

export function isHazardTile(tile: number): boolean {
  return tile === TileType.Lava;
}

export function isWalkableTile(tile: number): boolean {
  return tile !== TileType.Wall && tile !== TileType.Breakable;
}

export function isConveyorTile(tile: number): boolean {
  return tile >= TileType.ConveyorUp && tile <= TileType.ConveyorLeft;
}

export function sampleTile(tiles: Uint8Array, tx: number, ty: number): number {
  if (tx < 0 || ty < 0 || tx >= MAP_COLS || ty >= MAP_ROWS) {
    return TileType.Wall;
  }
  return tiles[tileIndex(tx, ty)];
}

export function getTileCenter(tx: number, ty: number): Vec2 {
  return {
    x: tx * TILE_SIZE + TILE_SIZE * 0.5,
    y: ty * TILE_SIZE + TILE_SIZE * 0.5,
  };
}

export function forEachNearbyTile(
  x: number,
  y: number,
  radius: number,
  callback: (tx: number, ty: number, index: number) => void,
): void {
  const minTx = clamp(Math.floor((x - radius) / TILE_SIZE), 0, MAP_COLS - 1);
  const maxTx = clamp(Math.floor((x + radius) / TILE_SIZE), 0, MAP_COLS - 1);
  const minTy = clamp(Math.floor((y - radius) / TILE_SIZE), 0, MAP_ROWS - 1);
  const maxTy = clamp(Math.floor((y + radius) / TILE_SIZE), 0, MAP_ROWS - 1);
  for (let ty = minTy; ty <= maxTy; ty += 1) {
    for (let tx = minTx; tx <= maxTx; tx += 1) {
      callback(tx, ty, tileIndex(tx, ty));
    }
  }
}

export function resolveCircleAgainstTiles(
  x: number,
  y: number,
  radius: number,
  tiles: Uint8Array,
): Vec2 {
  let resolvedX = x;
  let resolvedY = y;

  forEachNearbyTile(x, y, radius, (tx, ty, index) => {
    if (!isBlockingTile(tiles[index])) {
      return;
    }
    const tileX = tx * TILE_SIZE;
    const tileY = ty * TILE_SIZE;
    if (!rectContainsCircle(tileX, tileY, TILE_SIZE, TILE_SIZE, resolvedX, resolvedY, radius)) {
      return;
    }

    const tileCenterX = tileX + TILE_SIZE * 0.5;
    const tileCenterY = tileY + TILE_SIZE * 0.5;
    const dx = resolvedX - tileCenterX;
    const dy = resolvedY - tileCenterY;
    const overlapX = radius + TILE_SIZE * 0.5 - Math.abs(dx);
    const overlapY = radius + TILE_SIZE * 0.5 - Math.abs(dy);
    if (overlapX < overlapY) {
      resolvedX += dx < 0 ? -overlapX : overlapX;
    } else {
      resolvedY += dy < 0 ? -overlapY : overlapY;
    }
  });

  resolvedX = clamp(resolvedX, radius, MAP_COLS * TILE_SIZE - radius);
  resolvedY = clamp(resolvedY, radius, MAP_ROWS * TILE_SIZE - radius);

  return { x: resolvedX, y: resolvedY };
}

