import { clamp, normalize } from './Collision';
import { Tank } from './Tank';
import { MapData, TankIntent, TILE_SIZE, WORLD_HEIGHT, WORLD_WIDTH } from './types';

interface BotBrain {
  wanderTimer: number;
  targetX: number;
  targetY: number;
  strafeSign: number;
}

export class BotAI {
  private brains = new Map<number, BotBrain>();

  updateTank(
    tank: Tank,
    tanks: Tank[],
    map: MapData,
    dt: number,
  ): TankIntent {
    let brain = this.brains.get(tank.id);
    if (!brain) {
      brain = {
        wanderTimer: 0,
        targetX: tank.x,
        targetY: tank.y,
        strafeSign: Math.random() > 0.5 ? 1 : -1,
      };
      this.brains.set(tank.id, brain);
    }

    let nearestEnemy: Tank | null = null;
    let nearestDistanceSq = Infinity;
    for (const other of tanks) {
      if (other.id === tank.id || !other.alive) continue;
      const dx = other.x - tank.x;
      const dy = other.y - tank.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < nearestDistanceSq) {
        nearestDistanceSq = distSq;
        nearestEnemy = other;
      }
    }

    brain.wanderTimer -= dt;
    if (brain.wanderTimer <= 0 || !nearestEnemy) {
      const targetIndex = map.reachableFloorTiles[Math.floor(Math.random() * map.reachableFloorTiles.length)];
      const tx = targetIndex % (WORLD_WIDTH / TILE_SIZE);
      const ty = Math.floor(targetIndex / (WORLD_WIDTH / TILE_SIZE));
      brain.targetX = tx * TILE_SIZE + TILE_SIZE * 0.5;
      brain.targetY = ty * TILE_SIZE + TILE_SIZE * 0.5;
      brain.wanderTimer = 1.3 + Math.random() * 1.4;
      brain.strafeSign *= -1;
    }

    const focusX = nearestEnemy ? nearestEnemy.x : brain.targetX;
    const focusY = nearestEnemy ? nearestEnemy.y : brain.targetY;
    const aim = normalize(focusX - tank.x, focusY - tank.y);
    const chase = normalize(brain.targetX - tank.x, brain.targetY - tank.y);

    let moveX = chase.x;
    let moveY = chase.y;
    if (nearestEnemy) {
      const distance = Math.sqrt(nearestDistanceSq);
      const offset = brain.strafeSign * clamp((250 - distance) / 250, -1, 1);
      moveX = aim.x * 0.6 - aim.y * offset;
      moveY = aim.y * 0.6 + aim.x * offset;
    }

    moveX = clamp(moveX, -1, 1);
    moveY = clamp(moveY, -1, 1);

    const wantsShoot =
      !!nearestEnemy &&
      tank.reloadTimer <= 0 &&
      nearestDistanceSq < 230 * 230 &&
      Math.random() > 0.08;

    return {
      moveX,
      moveY,
      aimX: aim.x,
      aimY: aim.y,
      wantsShoot,
    };
  }
}

