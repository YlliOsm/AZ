import './styles.css';

import {
  clamp,
  distanceSq,
  forEachNearbyTile,
  getTileCenter,
  isBlockingTile,
  isConveyorTile,
  isHazardTile,
  length,
  normalize,
  rectContainsCircle,
  resolveCircleAgainstTiles,
  sampleTile,
  tileIndex,
  worldToTile,
} from './Collision';
import { BotAI } from './BotAI';
import { InputManager } from './InputManager';
import { generateMap } from './MapGenerator';
import { PowerupPickup, getRandomPowerup } from './Powerup';
import { Projectile } from './Projectile';
import { Renderer } from './Renderer';
import { Tank } from './Tank';
import { UI } from './UI';
import {
  ControlScheme,
  DEFAULT_ROUND_TIME,
  FIXED_DT,
  GamePhase,
  MAP_COLS,
  MAP_ROWS,
  MOUSE_DEAD_ZONE,
  MapData,
  MapStyle,
  MenuSettings,
  Particle,
  PlayerConfig,
  PowerupType,
  RoundModifier,
  SCORE_TO_WIN,
  SUDDEN_DEATH_TIME,
  TANK_RADIUS,
  TILE_SIZE,
  TileType,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';

const STORAGE_KEY = 'grid-tanks-settings';

const PLAYER_CONFIGS: PlayerConfig[] = [
  { id: 1, name: 'P1', color: '#78d58d', scheme: ControlScheme.Keyboard1, isBot: false },
  { id: 2, name: 'P2', color: '#f6be67', scheme: ControlScheme.Keyboard2, isBot: false },
  { id: 3, name: 'P3', color: '#8cc4ff', scheme: ControlScheme.Mouse, isBot: false },
];

const MODIFIERS = [
  RoundModifier.None,
  RoundModifier.LowGravityShells,
  RoundModifier.ExtraRicochet,
  RoundModifier.PowerupFrenzy,
  RoundModifier.InvisibleWallsFlicker,
  RoundModifier.MinesEverywhere,
];

export class Game {
  private input: InputManager;
  private renderer: Renderer;
  private ui: UI;
  private botAi = new BotAI();

  private phase = GamePhase.Menu;
  private previousPhase = GamePhase.Menu;
  private settings: MenuSettings = this.loadSettings();

  private map: MapData | null = null;
  private tanks: Tank[] = [];
  private projectiles: Projectile[] = [];
  private mines: Projectile[] = [];
  private particles: Particle[] = [];
  private powerups: PowerupPickup[] = Array.from({ length: 5 }, () => new PowerupPickup());

  private rngState = (Date.now() ^ 0x9e3779b9) >>> 0;
  private accumulator = 0;
  private lastTime = 0;
  private running = true;

  private round = 0;
  private roundTimer = DEFAULT_ROUND_TIME;
  private introTimer = 0;
  private winnerText = '';
  private suddenDeathLevel = 0;
  private suddenDeathTick = 0;
  private modifier = RoundModifier.None;
  private screenShake = 0;

  private readonly scoreToWin = SCORE_TO_WIN;

  constructor(private canvas: HTMLCanvasElement) {
    this.input = new InputManager(canvas);
    this.renderer = new Renderer(canvas);
    this.ui = new UI(this.settings, (settings) => {
      this.settings = settings;
      this.saveSettings();
      this.beginMatch();
    });
    window.addEventListener('keydown', this.handleGlobalKeys);
  }

  start(): void {
    this.lastTime = performance.now();
    requestAnimationFrame(this.loop);
  }

  private loop = (time: number): void => {
    if (!this.running) return;

    const dt = Math.min(0.1, (time - this.lastTime) / 1000);
    this.lastTime = time;
    this.accumulator += dt;

    while (this.accumulator >= FIXED_DT) {
      this.update(FIXED_DT);
      this.accumulator -= FIXED_DT;
    }

    this.renderer.render({
      phase: this.phase,
      map: this.map,
      tanks: this.tanks,
      projectiles: this.projectiles,
      mines: this.mines,
      particles: this.particles,
      powerups: this.powerups,
      roundTimer: this.roundTimer,
      suddenDeathLevel: this.suddenDeathLevel,
      modifier: this.modifier,
      screenShake: this.screenShake,
      p3Mouse: this.isPlayerThreeActive() ? this.input.getMouseWorldPosition() : null,
    });

    this.ui.sync({
      phase: this.phase,
      round: this.round,
      scoreToWin: this.scoreToWin,
      tanks: this.tanks,
      timer: this.roundTimer,
      modifier: this.modifier,
      winnerText: this.winnerText,
      isPractice: this.isPracticeMode(),
    });

    requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.screenShake = Math.max(0, this.screenShake - dt * 20);

    if (this.phase === GamePhase.Menu || this.phase === GamePhase.Paused) {
      return;
    }

    if (this.phase === GamePhase.Intro) {
      this.introTimer -= dt;
      if (this.introTimer <= 0) {
        this.phase = GamePhase.Playing;
      }
      return;
    }

    if (this.phase === GamePhase.RoundOver || this.phase === GamePhase.MatchOver) {
      return;
    }

    if (!this.map) {
      return;
    }

    this.roundTimer -= dt;
    if (this.roundTimer <= SUDDEN_DEATH_TIME) {
      this.suddenDeathTick += dt;
      if (this.suddenDeathTick >= 4) {
        this.suddenDeathTick = 0;
        this.suddenDeathLevel = Math.min(8, this.suddenDeathLevel + 1);
      }
    }

    for (const gate of this.map.laserGates) {
      gate.timer += dt;
      const duration = gate.active ? gate.onDuration : gate.offDuration;
      if (gate.timer >= duration) {
        gate.timer = 0;
        gate.active = !gate.active;
      }
    }

    this.updatePowerups(dt);
    this.updateTanks(dt);
    this.resolveTankCollisions();
    this.updateProjectiles(dt);
    this.updateMines(dt);
    this.updateParticles(dt);
    this.checkRoundState();
  }

  private beginMatch(): void {
    this.createTanksForMatch();
    this.resetScores();
    this.beginRound(true);
  }

  private beginRound(resetScores = false): void {
    if (resetScores) {
      this.resetScores();
    }
    this.round += 1;
    this.roundTimer = DEFAULT_ROUND_TIME;
    this.introTimer = 1.1;
    this.suddenDeathLevel = 0;
    this.suddenDeathTick = 0;
    this.modifier = this.pickModifier();
    this.projectiles.length = 0;
    this.mines.length = 0;
    this.particles.length = 0;
    this.map = generateMap(this.settings.mapStyle, this.random);
    this.spawnTanks();
    this.resetPowerups();
    this.phase = GamePhase.Intro;
  }

  private createTanksForMatch(): void {
    const tanks: Tank[] = [];
    for (let i = 0; i < this.settings.playerCount; i += 1) {
      const config = PLAYER_CONFIGS[i];
      tanks.push(new Tank(config.id, config.name, config.color, config.scheme, false));
    }

    if (this.settings.playerCount === 1 && this.settings.soloBots) {
      tanks.push(new Tank(20, 'Bot A', '#ff8e74', ControlScheme.Bot, true));
      tanks.push(new Tank(21, 'Bot B', '#c598ff', ControlScheme.Bot, true));
    }

    this.tanks = tanks;
  }

  private spawnTanks(): void {
    if (!this.map) return;
    for (let i = 0; i < this.tanks.length; i += 1) {
      const point = this.map.spawnPoints[i % this.map.spawnPoints.length];
      const angle = (Math.PI * 2 * i) / Math.max(1, this.tanks.length);
      this.tanks[i].respawn(point.x, point.y, angle);
      if (this.modifier === RoundModifier.MinesEverywhere) {
        this.tanks[i].mineCharges += 2;
      }
    }
  }

  private updateTanks(dt: number): void {
    if (!this.map) return;

    for (const tank of this.tanks) {
      if (!tank.alive) continue;
      tank.updateTimers(dt);
      const intent = tank.isBot
        ? this.botAi.updateTank(tank, this.tanks, this.map, dt)
        : this.getHumanIntent(tank);

      if (tank.disabledTimer > 0) {
        tank.vx *= 0.92;
        tank.vy *= 0.92;
      } else {
        let moveX = intent.moveX;
        let moveY = intent.moveY;
        const mag = length(moveX, moveY);
        if (mag > 1) {
          moveX /= mag;
          moveY /= mag;
        }

        const speed = tank.getMoveSpeed();
        const accel = sampleTile(this.map.tiles, worldToTile(tank.x, tank.y).x, worldToTile(tank.x, tank.y).y) === TileType.Ice
          ? 7.8
          : 12.5;
        tank.vx = this.approach(tank.vx, moveX * speed, accel);
        tank.vy = this.approach(tank.vy, moveY * speed, accel);

        const currentTile = sampleTile(this.map.tiles, worldToTile(tank.x, tank.y).x, worldToTile(tank.x, tank.y).y);
        if (isConveyorTile(currentTile)) {
          const conveyorBoost = 68;
          if (currentTile === TileType.ConveyorUp) tank.vy -= conveyorBoost * dt;
          if (currentTile === TileType.ConveyorRight) tank.vx += conveyorBoost * dt;
          if (currentTile === TileType.ConveyorDown) tank.vy += conveyorBoost * dt;
          if (currentTile === TileType.ConveyorLeft) tank.vx -= conveyorBoost * dt;
        }

        if (intent.aimX !== 0 || intent.aimY !== 0) {
          tank.angle = Math.atan2(intent.aimY, intent.aimX);
        } else if (Math.abs(tank.vx) + Math.abs(tank.vy) > 8) {
          tank.angle = Math.atan2(tank.vy, tank.vx);
        }
      }

      tank.x += tank.vx * dt;
      if (!tank.isGhosting()) {
        const resolvedX = resolveCircleAgainstTiles(tank.x, tank.y, tank.radius, this.map.tiles);
        if (resolvedX.x !== tank.x) tank.vx *= -0.1;
        tank.x = resolvedX.x;
      } else {
        tank.x = clamp(tank.x, tank.radius, WORLD_WIDTH - tank.radius);
      }

      tank.y += tank.vy * dt;
      if (!tank.isGhosting()) {
        const resolvedY = resolveCircleAgainstTiles(tank.x, tank.y, tank.radius, this.map.tiles);
        if (resolvedY.y !== tank.y) tank.vy *= -0.1;
        tank.y = resolvedY.y;
      } else {
        tank.y = clamp(tank.y, tank.radius, WORLD_HEIGHT - tank.radius);
      }

      if (!tank.isGhosting() && intent.wantsShoot && tank.reloadTimer <= 0) {
        if (tank.mineCharges > 0 && Math.hypot(tank.vx, tank.vy) < 36) {
          this.placeMine(tank);
        } else {
          this.fireTank(tank);
        }
      }

      this.applyHazardsToTank(tank, dt);
      this.collectPowerups(tank);
    }
  }

  private updatePowerups(dt: number): void {
    if (!this.map) return;
    const desiredCount = this.modifier === RoundModifier.PowerupFrenzy ? 5 : 3;
    let activeCount = 0;
    for (const powerup of this.powerups) {
      if (powerup.active) {
        activeCount += 1;
        continue;
      }
      powerup.respawnTimer -= dt;
      if (powerup.respawnTimer <= 0 && activeCount < desiredCount) {
        const point = this.findPowerupSpawn();
        if (point) {
          powerup.spawn(point.x, point.y, getRandomPowerup(this.random));
          activeCount += 1;
        } else {
          powerup.respawnTimer = 1;
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    if (!this.map) return;

    for (const bullet of this.projectiles) {
      if (!bullet.active) continue;
      bullet.age += dt;
      bullet.life -= dt;
      if (bullet.life <= 0) {
        bullet.active = false;
        if (bullet.big) {
          this.triggerSplash(bullet.ownerId, bullet.x, bullet.y, bullet.splashRadius);
        }
        continue;
      }

      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;

      let bounced = false;
      forEachNearbyTile(bullet.x, bullet.y, bullet.radius + 2, (tx, ty, index) => {
        if (!bullet.active) return;
        const tile = this.map!.tiles[index];
        if (!isBlockingTile(tile)) return;

        const px = tx * TILE_SIZE;
        const py = ty * TILE_SIZE;
        if (!rectContainsCircle(px, py, TILE_SIZE, TILE_SIZE, bullet.x, bullet.y, bullet.radius)) return;

        if (tile === TileType.Breakable) {
          this.map!.breakableHealth[index] = 0;
          this.map!.tiles[index] = TileType.Floor;
          this.spawnImpactParticles(bullet.x, bullet.y, '#b98c72');
          bullet.active = false;
          if (bullet.big) {
            this.triggerSplash(bullet.ownerId, bullet.x, bullet.y, bullet.splashRadius);
          }
          return;
        }

        const tileCenterX = px + TILE_SIZE * 0.5;
        const tileCenterY = py + TILE_SIZE * 0.5;
        const dx = bullet.x - tileCenterX;
        const dy = bullet.y - tileCenterY;
        if (Math.abs(dx) > Math.abs(dy)) {
          bullet.vx *= -1;
        } else {
          bullet.vy *= -1;
        }
        bounced = true;
      });

      if (bounced) {
        bullet.bouncesLeft -= 1;
        this.spawnImpactParticles(bullet.x, bullet.y, '#fff0b2');
        if (bullet.bouncesLeft < 0) {
          bullet.active = false;
          if (bullet.big) {
            this.triggerSplash(bullet.ownerId, bullet.x, bullet.y, bullet.splashRadius);
          }
          continue;
        }
      }

      for (const tank of this.tanks) {
        if (!tank.alive) continue;
        if (tank.id === bullet.ownerId && bullet.age < 0.25) continue;
        if (tank.spawnInvulnerability > 0) continue;
        if (distanceSq(bullet.x, bullet.y, tank.x, tank.y) > (tank.radius + bullet.radius) ** 2) continue;
        bullet.active = false;
        this.hitTank(tank, bullet.ownerId, bullet.big ? bullet.splashRadius : 0, bullet.x, bullet.y);
        if (bullet.big) {
          this.triggerSplash(bullet.ownerId, bullet.x, bullet.y, bullet.splashRadius);
        }
        break;
      }
    }

    this.projectiles = this.projectiles.filter((bullet) => bullet.active);
  }

  private updateMines(dt: number): void {
    for (const mine of this.mines) {
      if (!mine.active) continue;
      mine.age += dt;
      mine.life -= dt;
      if (mine.life <= 0) {
        mine.active = false;
        continue;
      }
      if (mine.age < 0.65) continue;

      for (const tank of this.tanks) {
        if (!tank.alive || tank.id === mine.ownerId || tank.spawnInvulnerability > 0) continue;
        if (distanceSq(tank.x, tank.y, mine.x, mine.y) > 24 * 24) continue;
        mine.active = false;
        this.triggerSplash(mine.ownerId, mine.x, mine.y, 52);
        break;
      }
    }
    this.mines = this.mines.filter((mine) => mine.active);
  }

  private updateParticles(dt: number): void {
    for (const particle of this.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.98;
      particle.vy *= 0.98;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);
  }

  private resolveTankCollisions(): void {
    for (let i = 0; i < this.tanks.length; i += 1) {
      const a = this.tanks[i];
      if (!a.alive || a.isGhosting()) continue;
      for (let j = i + 1; j < this.tanks.length; j += 1) {
        const b = this.tanks[j];
        if (!b.alive || b.isGhosting()) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minimum = a.radius + b.radius;
        if (dist === 0 || dist >= minimum) continue;
        const overlap = (minimum - dist) * 0.5;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;
      }
    }
  }

  private checkRoundState(): void {
    if (this.isPracticeMode()) {
      const player = this.tanks[0];
      if (player && !player.alive) {
        this.winnerText = 'Try again';
        this.phase = GamePhase.RoundOver;
      }
      return;
    }

    const living = this.tanks.filter((tank) => tank.alive);
    if (living.length <= 1 || this.roundTimer <= 0) {
      const winner = living[0] ?? null;
      if (winner) {
        winner.wins += 1;
        this.winnerText = `${winner.name} wins the round`;
        if (winner.wins >= this.scoreToWin) {
          this.phase = GamePhase.MatchOver;
          this.winnerText = `${winner.name} wins the match`;
          return;
        }
      } else {
        this.winnerText = 'Round draw';
      }
      this.phase = GamePhase.RoundOver;
    }
  }

  private getHumanIntent(tank: Tank) {
    if (tank.scheme === ControlScheme.Keyboard1) {
      const moveX = (this.input.isDown('KeyF') ? 1 : 0) - (this.input.isDown('KeyS') ? 1 : 0);
      const moveY = (this.input.isDown('KeyD') ? 1 : 0) - (this.input.isDown('KeyE') ? 1 : 0);
      const aim = normalize(moveX, moveY);
      return {
        moveX,
        moveY,
        aimX: aim.x || Math.cos(tank.angle),
        aimY: aim.y || Math.sin(tank.angle),
        wantsShoot: this.input.isDown('KeyQ'),
      };
    }

    if (tank.scheme === ControlScheme.Keyboard2) {
      const moveX = (this.input.isDown('ArrowRight') ? 1 : 0) - (this.input.isDown('ArrowLeft') ? 1 : 0);
      const moveY = (this.input.isDown('ArrowDown') ? 1 : 0) - (this.input.isDown('ArrowUp') ? 1 : 0);
      const aim = normalize(moveX, moveY);
      return {
        moveX,
        moveY,
        aimX: aim.x || Math.cos(tank.angle),
        aimY: aim.y || Math.sin(tank.angle),
        wantsShoot: this.input.isDown('KeyM'),
      };
    }

    const mouse = this.input.getMouseWorldPosition();
    const dx = mouse.x - tank.x;
    const dy = mouse.y - tank.y;
    const dist = Math.hypot(dx, dy);
    const aim = normalize(dx, dy);
    const deadZoneRatio = dist <= MOUSE_DEAD_ZONE ? dist / MOUSE_DEAD_ZONE : 1;
    return {
      moveX: aim.x * deadZoneRatio,
      moveY: aim.y * deadZoneRatio,
      aimX: aim.x || Math.cos(tank.angle),
      aimY: aim.y || Math.sin(tank.angle),
      wantsShoot: this.input.isMouseDown(),
    };
  }

  private fireTank(tank: Tank): void {
    const baseSpeed = this.modifier === RoundModifier.LowGravityShells ? 260 : 360;
    const speed = tank.bigShellTimer > 0 ? baseSpeed * 0.72 : baseSpeed;
    const ricochetBonus = (tank.ricochetTimer > 0 ? 2 : 0) + (this.modifier === RoundModifier.ExtraRicochet ? 2 : 0);
    const angles = tank.tripleShotTimer > 0 ? [-0.16, 0, 0.16] : [0];

    for (const offset of angles) {
      const angle = tank.angle + offset;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const bullet = new Projectile(
        tank.x + Math.cos(angle) * (tank.radius + 8),
        tank.y + Math.sin(angle) * (tank.radius + 8),
        vx,
        vy,
        tank.id,
        2 + ricochetBonus,
        tank.bigShellTimer > 0,
      );
      bullet.life = this.modifier === RoundModifier.LowGravityShells ? 5.8 : bullet.life;
      this.projectiles.push(bullet);
    }

    tank.reloadTimer = tank.getReloadTime();
    tank.shotsFired += angles.length;
  }

  private placeMine(tank: Tank): void {
    const mine = new Projectile(tank.x, tank.y, 0, 0, tank.id, 0, false);
    mine.radius = 8;
    mine.life = 16;
    this.mines.push(mine);
    tank.mineCharges -= 1;
    tank.reloadTimer = 0.24;
  }

  private hitTank(target: Tank, attackerId: number, splashRadius: number, x: number, y: number): void {
    if (target.shieldCharges > 0) {
      target.shieldCharges -= 1;
      this.spawnImpactParticles(target.x, target.y, '#83ffe2');
      return;
    }
    this.killTank(target, attackerId, x, y);
  }

  private triggerSplash(ownerId: number, x: number, y: number, radius: number): void {
    for (const tank of this.tanks) {
      if (!tank.alive || tank.spawnInvulnerability > 0) continue;
      if (distanceSq(tank.x, tank.y, x, y) > radius * radius) continue;
      if (tank.shieldCharges > 0) {
        tank.shieldCharges -= 1;
        continue;
      }
      this.killTank(tank, ownerId, x, y);
    }
    this.spawnExplosion(x, y, '#ffaf9b');
  }

  private killTank(target: Tank, attackerId: number, x: number, y: number): void {
    if (!target.alive) return;
    target.alive = false;
    target.vx = 0;
    target.vy = 0;
    this.screenShake = Math.max(this.screenShake, 9);
    this.spawnExplosion(x, y, target.color);

    const attacker = this.tanks.find((tank) => tank.id === attackerId);
    if (attacker) {
      attacker.shotsHit += 1;
      if (attacker.id === target.id) {
        attacker.selfKos += 1;
      } else {
        attacker.kos += 1;
      }
    }
  }

  private applyHazardsToTank(tank: Tank, dt: number): void {
    if (!this.map || !tank.alive) return;

    const tile = sampleTile(this.map.tiles, worldToTile(tank.x, tank.y).x, worldToTile(tank.x, tank.y).y);
    if (isHazardTile(tile)) {
      tank.hazardExposure += dt;
      if (tank.hazardExposure >= 0.6) {
        this.killTank(tank, tank.id, tank.x, tank.y);
        return;
      }
    } else {
      tank.hazardExposure = Math.max(0, tank.hazardExposure - dt * 1.8);
    }

    if (this.suddenDeathLevel > 0) {
      const inset = this.suddenDeathLevel * TILE_SIZE;
      if (
        tank.x < inset ||
        tank.y < inset ||
        tank.x > WORLD_WIDTH - inset ||
        tank.y > WORLD_HEIGHT - inset
      ) {
        this.killTank(tank, tank.id, tank.x, tank.y);
        return;
      }
    }

    for (const gate of this.map.laserGates) {
      if (!gate.active) continue;
      const thickness = 8;
      if (gate.horizontal) {
        const withinX = tank.x >= gate.x && tank.x <= gate.x + gate.length;
        if (withinX && Math.abs(tank.y - gate.y) <= tank.radius + thickness) {
          this.killTank(tank, tank.id, tank.x, tank.y);
          return;
        }
      } else {
        const withinY = tank.y >= gate.y && tank.y <= gate.y + gate.length;
        if (withinY && Math.abs(tank.x - gate.x) <= tank.radius + thickness) {
          this.killTank(tank, tank.id, tank.x, tank.y);
          return;
        }
      }
    }
  }

  private collectPowerups(tank: Tank): void {
    for (const powerup of this.powerups) {
      if (!powerup.active) continue;
      if (distanceSq(powerup.x, powerup.y, tank.x, tank.y) > (powerup.radius + tank.radius) ** 2) continue;
      tank.applyPowerup(powerup.type);
      powerup.despawn(this.modifier === RoundModifier.PowerupFrenzy ? 3.5 : 7);
      this.spawnImpactParticles(powerup.x, powerup.y, '#dffff2');
    }
  }

  private findPowerupSpawn() {
    if (!this.map || this.map.reachableFloorTiles.length === 0) return null;
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const idx = this.map.reachableFloorTiles[Math.floor(this.random() * this.map.reachableFloorTiles.length)];
      const tx = idx % MAP_COLS;
      const ty = Math.floor(idx / MAP_COLS);
      const center = getTileCenter(tx, ty);
      const tile = sampleTile(this.map.tiles, tx, ty);
      if (tile === TileType.Lava) continue;
      let tooClose = false;
      for (const tank of this.tanks) {
        if (distanceSq(center.x, center.y, tank.x, tank.y) < 110 * 110) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        return center;
      }
    }
    return null;
  }

  private resetPowerups(): void {
    for (const powerup of this.powerups) {
      powerup.active = false;
      powerup.respawnTimer = 0.5 + this.random() * 2.4;
    }
  }

  private spawnExplosion(x: number, y: number, color: string): void {
    for (let i = 0; i < 14; i += 1) {
      const angle = this.random() * Math.PI * 2;
      const speed = 40 + this.random() * 160;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.24 + this.random() * 0.42,
        maxLife: 0.66,
        size: 2 + this.random() * 4,
        color: color.includes('rgba') ? color : `rgba(${this.hexToRgb(color)},ALPHA)`,
      });
    }
  }

  private spawnImpactParticles(x: number, y: number, color: string): void {
    for (let i = 0; i < 6; i += 1) {
      const angle = this.random() * Math.PI * 2;
      const speed = 20 + this.random() * 80;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.18 + this.random() * 0.2,
        maxLife: 0.4,
        size: 2 + this.random() * 2,
        color: `rgba(${this.hexToRgb(color)},ALPHA)`,
      });
    }
  }

  private handleGlobalKeys = (event: KeyboardEvent): void => {
    if (event.code === 'Escape') {
      if (this.phase === GamePhase.Menu) return;
      if (this.phase === GamePhase.Paused) {
        this.phase = this.previousPhase;
      } else if (this.phase === GamePhase.Playing) {
        this.previousPhase = this.phase;
        this.phase = GamePhase.Paused;
      }
      event.preventDefault();
      return;
    }

    if (event.code === 'Enter' || event.code === 'Space') {
      if (this.phase === GamePhase.RoundOver) {
        this.beginRound(false);
        event.preventDefault();
      } else if (this.phase === GamePhase.MatchOver) {
        this.beginMatch();
        event.preventDefault();
      }
    }
  };

  private pickModifier(): RoundModifier {
    return MODIFIERS[Math.floor(this.random() * MODIFIERS.length)];
  }

  private resetScores(): void {
    this.round = 0;
    for (const tank of this.tanks) {
      tank.wins = 0;
      tank.kos = 0;
      tank.shotsFired = 0;
      tank.shotsHit = 0;
      tank.selfKos = 0;
      tank.powerupsCollected = 0;
    }
  }

  private isPracticeMode(): boolean {
    return this.settings.playerCount === 1 && !this.settings.soloBots;
  }

  private isPlayerThreeActive(): boolean {
    return this.tanks.some((tank) => tank.scheme === ControlScheme.Mouse);
  }

  private loadSettings(): MenuSettings {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return { playerCount: 2, soloBots: true, mapStyle: MapStyle.Random };
      }
      const parsed = JSON.parse(raw);
      return {
        playerCount: parsed.playerCount ?? 2,
        soloBots: parsed.soloBots ?? true,
        mapStyle: parsed.mapStyle ?? MapStyle.Random,
      };
    } catch {
      return { playerCount: 2, soloBots: true, mapStyle: MapStyle.Random };
    }
  }

  private saveSettings(): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
  }

  private random = (): number => {
    this.rngState = (1664525 * this.rngState + 1013904223) >>> 0;
    return this.rngState / 0x100000000;
  };

  private approach(current: number, target: number, accel: number): number {
    if (current < target) {
      return Math.min(target, current + accel);
    }
    return Math.max(target, current - accel);
  }

  private hexToRgb(hex: string): string {
    const clean = hex.replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map((char) => char + char).join('')
      : clean;
    const int = parseInt(full, 16);
    const r = (int >> 16) & 255;
    const g = (int >> 8) & 255;
    const b = int & 255;
    return `${r},${g},${b}`;
  }
}
