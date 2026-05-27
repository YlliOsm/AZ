import { clamp } from './Collision';
import { POWERUP_META, PowerupPickup } from './Powerup';
import { Projectile } from './Projectile';
import { Tank } from './Tank';
import {
  BIG_PROJECTILE_RADIUS,
  GamePhase,
  MAP_COLS,
  MAP_ROWS,
  MapData,
  MOUSE_DEAD_ZONE,
  Particle,
  RoundModifier,
  TILE_SIZE,
  TileType,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';

const MODIFIER_LABELS: Record<RoundModifier, string> = {
  [RoundModifier.None]: 'Standard',
  [RoundModifier.LowGravityShells]: 'Low Gravity Shells',
  [RoundModifier.ExtraRicochet]: 'Extra Ricochet',
  [RoundModifier.PowerupFrenzy]: 'Powerup Frenzy',
  [RoundModifier.InvisibleWallsFlicker]: 'Invisible Walls Flicker',
  [RoundModifier.MinesEverywhere]: 'Mines Everywhere',
};

export class Renderer {
  private ctx: CanvasRenderingContext2D;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is required');
    }
    this.ctx = ctx;
  }

  render(snapshot: {
    phase: GamePhase;
    map: MapData | null;
    tanks: Tank[];
    projectiles: Projectile[];
    mines: Projectile[];
    particles: Particle[];
    powerups: PowerupPickup[];
    roundTimer: number;
    suddenDeathLevel: number;
    modifier: RoundModifier;
    screenShake: number;
    p3Mouse: { x: number; y: number } | null;
  }): void {
    const { ctx } = this;
    ctx.save();
    ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.fillStyle = '#111814';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    const shakeX = (Math.random() - 0.5) * snapshot.screenShake;
    const shakeY = (Math.random() - 0.5) * snapshot.screenShake;
    ctx.translate(shakeX, shakeY);

    if (snapshot.map) {
      this.drawArena(snapshot.map, snapshot.modifier, snapshot.roundTimer, snapshot.suddenDeathLevel);
      this.drawPowerups(snapshot.powerups);
      this.drawProjectiles(snapshot.projectiles);
      this.drawMines(snapshot.mines);
      this.drawTanks(snapshot.tanks, snapshot.p3Mouse);
      this.drawParticles(snapshot.particles);
    }

    if (snapshot.phase === GamePhase.Menu) {
      this.drawIdleBackdrop();
    }

    ctx.restore();
  }

  private drawIdleBackdrop(): void {
    const { ctx } = this;
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    for (let x = 0; x <= WORLD_WIDTH; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= WORLD_HEIGHT; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
      ctx.stroke();
    }
  }

  private drawArena(map: MapData, modifier: RoundModifier, roundTimer: number, suddenDeathLevel: number): void {
    const { ctx } = this;
    ctx.fillStyle = '#16221c';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    for (let y = 0; y < MAP_ROWS; y += 1) {
      for (let x = 0; x < MAP_COLS; x += 1) {
        const tile = map.tiles[y * MAP_COLS + x];
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;

        if (tile === TileType.Floor) {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#1a241e' : '#18221c';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          continue;
        }

        if (tile === TileType.Wall) {
          const alpha = modifier === RoundModifier.InvisibleWallsFlicker
            ? 0.2 + Math.abs(Math.sin((x + y + roundTimer) * 3)) * 0.45
            : 1;
          ctx.fillStyle = `rgba(87, 109, 97, ${alpha})`;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = `rgba(210, 229, 218, ${alpha * 0.16})`;
          ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, 6);
          continue;
        }

        if (tile === TileType.Breakable) {
          ctx.fillStyle = '#7d5748';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = 'rgba(255,255,255,0.14)';
          ctx.strokeRect(px + 6, py + 6, TILE_SIZE - 12, TILE_SIZE - 12);
          continue;
        }

        if (tile === TileType.Ice) {
          ctx.fillStyle = '#244454';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = 'rgba(199,240,255,0.16)';
          ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
          continue;
        }

        if (tile === TileType.Lava) {
          ctx.fillStyle = '#59221b';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = '#ff875f';
          ctx.beginPath();
          ctx.arc(px + TILE_SIZE * 0.5, py + TILE_SIZE * 0.5, 8 + Math.sin((px + py + roundTimer) * 0.03) * 2, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        ctx.fillStyle = '#243028';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = 'rgba(144, 214, 165, 0.26)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        if (tile === TileType.ConveyorUp) {
          ctx.moveTo(px + 16, py + 7);
          ctx.lineTo(px + 16, py + 25);
          ctx.lineTo(px + 10, py + 13);
          ctx.moveTo(px + 16, py + 7);
          ctx.lineTo(px + 22, py + 13);
        } else if (tile === TileType.ConveyorRight) {
          ctx.moveTo(px + 7, py + 16);
          ctx.lineTo(px + 25, py + 16);
          ctx.lineTo(px + 13, py + 10);
          ctx.moveTo(px + 25, py + 16);
          ctx.lineTo(px + 13, py + 22);
        } else if (tile === TileType.ConveyorDown) {
          ctx.moveTo(px + 16, py + 7);
          ctx.lineTo(px + 16, py + 25);
          ctx.lineTo(px + 10, py + 19);
          ctx.moveTo(px + 16, py + 25);
          ctx.lineTo(px + 22, py + 19);
        } else if (tile === TileType.ConveyorLeft) {
          ctx.moveTo(px + 7, py + 16);
          ctx.lineTo(px + 25, py + 16);
          ctx.lineTo(px + 19, py + 10);
          ctx.moveTo(px + 7, py + 16);
          ctx.lineTo(px + 19, py + 22);
        }
        ctx.stroke();
      }
    }

    for (const gate of map.laserGates) {
      ctx.strokeStyle = gate.active ? 'rgba(255, 108, 84, 0.9)' : 'rgba(255, 108, 84, 0.18)';
      ctx.lineWidth = gate.active ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(gate.x, gate.y);
      ctx.lineTo(gate.horizontal ? gate.x + gate.length : gate.x, gate.horizontal ? gate.y : gate.y + gate.length);
      ctx.stroke();
    }

    if (suddenDeathLevel > 0) {
      const inset = suddenDeathLevel * TILE_SIZE;
      ctx.strokeStyle = 'rgba(255, 102, 90, 0.78)';
      ctx.lineWidth = 8;
      ctx.strokeRect(inset, inset, WORLD_WIDTH - inset * 2, WORLD_HEIGHT - inset * 2);
      ctx.fillStyle = 'rgba(255, 102, 90, 0.08)';
      ctx.fillRect(0, 0, WORLD_WIDTH, inset);
      ctx.fillRect(0, WORLD_HEIGHT - inset, WORLD_WIDTH, inset);
      ctx.fillRect(0, inset, inset, WORLD_HEIGHT - inset * 2);
      ctx.fillRect(WORLD_WIDTH - inset, inset, inset, WORLD_HEIGHT - inset * 2);
    }
  }

  private drawPowerups(powerups: PowerupPickup[]): void {
    const { ctx } = this;
    for (const powerup of powerups) {
      if (!powerup.active) continue;
      const meta = POWERUP_META[powerup.type];
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.arc(powerup.x, powerup.y, powerup.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#102117';
      ctx.font = '10px Trebuchet MS';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(meta.icon, powerup.x, powerup.y + 0.5);
    }
  }

  private drawProjectiles(projectiles: Projectile[]): void {
    const { ctx } = this;
    for (const bullet of projectiles) {
      if (!bullet.active) continue;
      ctx.fillStyle = bullet.big ? '#ffb6de' : '#ffe7a0';
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
      ctx.fill();
      if (bullet.radius >= BIG_PROJECTILE_RADIUS) {
        ctx.strokeStyle = 'rgba(255,182,222,0.38)';
        ctx.stroke();
      }
    }
  }

  private drawMines(mines: Projectile[]): void {
    const { ctx } = this;
    for (const mine of mines) {
      if (!mine.active) continue;
      ctx.fillStyle = mine.age < 0.65 ? '#a95c50' : '#ff8f78';
      ctx.beginPath();
      ctx.moveTo(mine.x, mine.y - 8);
      ctx.lineTo(mine.x + 8, mine.y);
      ctx.lineTo(mine.x, mine.y + 8);
      ctx.lineTo(mine.x - 8, mine.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawTanks(tanks: Tank[], p3Mouse: { x: number; y: number } | null): void {
    const { ctx } = this;
    for (const tank of tanks) {
      if (!tank.alive) continue;
      ctx.save();
      ctx.translate(tank.x, tank.y);
      ctx.rotate(tank.angle);

      if (tank.spawnInvulnerability > 0) {
        ctx.globalAlpha = 0.55 + Math.sin(performance.now() * 0.02) * 0.18;
      } else if (tank.ghostTimer > 0) {
        ctx.globalAlpha = 0.42;
      }

      ctx.fillStyle = tank.color;
      ctx.fillRect(-12, -15, 24, 30);
      ctx.fillStyle = 'rgba(14,18,17,0.7)';
      ctx.fillRect(-15, -16, 4, 32);
      ctx.fillRect(11, -16, 4, 32);
      ctx.fillStyle = '#edf5f0';
      ctx.fillRect(-4, -12, 8, 12);
      ctx.fillStyle = '#0e1713';
      ctx.fillRect(0, -3, 18, 6);

      if (tank.shieldCharges > 0) {
        ctx.strokeStyle = 'rgba(131,255,226,0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 19, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();

      if (tank.id === 3 && p3Mouse) {
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.arc(tank.x, tank.y, MOUSE_DEAD_ZONE, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.arc(p3Mouse.x, p3Mouse.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawParticles(particles: Particle[]): void {
    const { ctx } = this;
    for (const particle of particles) {
      const alpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.fillStyle = particle.color.replace('ALPHA', alpha.toFixed(3));
      ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    }
  }

  static getModifierLabel(modifier: RoundModifier): string {
    return MODIFIER_LABELS[modifier];
  }
}
