import { ControlScheme, PowerupType, TANK_RADIUS } from './types';

export class Tank {
  id: number;
  name: string;
  color: string;
  scheme: ControlScheme;
  isBot: boolean;

  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  angle = 0;
  alive = true;
  radius = TANK_RADIUS;
  reloadTimer = 0;
  spawnInvulnerability = 0;
  disabledTimer = 0;
  shieldCharges = 0;
  mineCharges = 0;
  rapidFireTimer = 0;
  tripleShotTimer = 0;
  speedBoostTimer = 0;
  ghostTimer = 0;
  ricochetTimer = 0;
  bigShellTimer = 0;
  hazardExposure = 0;
  shotsFired = 0;
  shotsHit = 0;
  selfKos = 0;
  wins = 0;
  kos = 0;
  powerupsCollected = 0;

  constructor(id: number, name: string, color: string, scheme: ControlScheme, isBot: boolean) {
    this.id = id;
    this.name = name;
    this.color = color;
    this.scheme = scheme;
    this.isBot = isBot;
  }

  respawn(x: number, y: number, angle = 0): void {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = angle;
    this.alive = true;
    this.reloadTimer = 0.35;
    this.spawnInvulnerability = 1.4;
    this.disabledTimer = 0;
    this.shieldCharges = 0;
    this.mineCharges = 0;
    this.rapidFireTimer = 0;
    this.tripleShotTimer = 0;
    this.speedBoostTimer = 0;
    this.ghostTimer = 0;
    this.ricochetTimer = 0;
    this.bigShellTimer = 0;
    this.hazardExposure = 0;
  }

  updateTimers(dt: number): void {
    this.reloadTimer = Math.max(0, this.reloadTimer - dt);
    this.spawnInvulnerability = Math.max(0, this.spawnInvulnerability - dt);
    this.disabledTimer = Math.max(0, this.disabledTimer - dt);
    this.rapidFireTimer = Math.max(0, this.rapidFireTimer - dt);
    this.tripleShotTimer = Math.max(0, this.tripleShotTimer - dt);
    this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);
    this.ghostTimer = Math.max(0, this.ghostTimer - dt);
    this.ricochetTimer = Math.max(0, this.ricochetTimer - dt);
    this.bigShellTimer = Math.max(0, this.bigShellTimer - dt);
  }

  getMoveSpeed(): number {
    return this.speedBoostTimer > 0 ? 222 : 176;
  }

  getReloadTime(): number {
    return this.rapidFireTimer > 0 ? 0.18 : 0.42;
  }

  isGhosting(): boolean {
    return this.ghostTimer > 0;
  }

  applyPowerup(type: PowerupType): void {
    this.powerupsCollected += 1;
    switch (type) {
      case PowerupType.RapidFire:
        this.rapidFireTimer = 8;
        break;
      case PowerupType.TripleShot:
        this.tripleShotTimer = 8;
        break;
      case PowerupType.Shield:
        this.shieldCharges = Math.max(this.shieldCharges, 1);
        break;
      case PowerupType.SpeedBoost:
        this.speedBoostTimer = 8;
        break;
      case PowerupType.MineDrop:
        this.mineCharges += 2;
        break;
      case PowerupType.Ghost:
        this.ghostTimer = 4.8;
        break;
      case PowerupType.RicochetPlus:
        this.ricochetTimer = 8;
        break;
      case PowerupType.BigShell:
        this.bigShellTimer = 8;
        break;
      case PowerupType.Repair:
        this.shieldCharges = Math.min(2, this.shieldCharges + 1);
        break;
    }
  }

  getActivePowerups(): PowerupType[] {
    const active: PowerupType[] = [];
    if (this.rapidFireTimer > 0) active.push(PowerupType.RapidFire);
    if (this.tripleShotTimer > 0) active.push(PowerupType.TripleShot);
    if (this.shieldCharges > 0) active.push(PowerupType.Shield);
    if (this.speedBoostTimer > 0) active.push(PowerupType.SpeedBoost);
    if (this.mineCharges > 0) active.push(PowerupType.MineDrop);
    if (this.ghostTimer > 0) active.push(PowerupType.Ghost);
    if (this.ricochetTimer > 0) active.push(PowerupType.RicochetPlus);
    if (this.bigShellTimer > 0) active.push(PowerupType.BigShell);
    return active;
  }

  getPowerupStatus(type: PowerupType): string {
    switch (type) {
      case PowerupType.RapidFire:
        return `${Math.ceil(this.rapidFireTimer)}`;
      case PowerupType.TripleShot:
        return `${Math.ceil(this.tripleShotTimer)}`;
      case PowerupType.Shield:
        return `${this.shieldCharges}`;
      case PowerupType.SpeedBoost:
        return `${Math.ceil(this.speedBoostTimer)}`;
      case PowerupType.MineDrop:
        return `${this.mineCharges}`;
      case PowerupType.Ghost:
        return `${Math.ceil(this.ghostTimer)}`;
      case PowerupType.RicochetPlus:
        return `${Math.ceil(this.ricochetTimer)}`;
      case PowerupType.BigShell:
        return `${Math.ceil(this.bigShellTimer)}`;
      case PowerupType.Repair:
        return `${this.shieldCharges}`;
      default:
        return '';
    }
  }
}
