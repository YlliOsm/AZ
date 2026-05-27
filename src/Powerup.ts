import { PowerupMeta, PowerupType } from './types';

export const POWERUP_META: Record<PowerupType, PowerupMeta> = {
  [PowerupType.RapidFire]: { name: 'Rapid Fire', color: '#ffe38a', icon: 'RF' },
  [PowerupType.TripleShot]: { name: 'Triple Shot', color: '#87d1ff', icon: 'TS' },
  [PowerupType.Shield]: { name: 'Shield', color: '#83ffe2', icon: 'SH' },
  [PowerupType.SpeedBoost]: { name: 'Speed Boost', color: '#ffc583', icon: 'SP' },
  [PowerupType.MineDrop]: { name: 'Mine Drop', color: '#f89c8f', icon: 'MN' },
  [PowerupType.Ghost]: { name: 'Ghost', color: '#d1b7ff', icon: 'GH' },
  [PowerupType.RicochetPlus]: { name: 'Ricochet+', color: '#afffb2', icon: 'RC' },
  [PowerupType.BigShell]: { name: 'Big Shell', color: '#ffa2d1', icon: 'BS' },
  [PowerupType.Repair]: { name: 'Repair', color: '#b8ff8e', icon: 'RP' },
};

const POWERUP_SEQUENCE = [
  PowerupType.RapidFire,
  PowerupType.TripleShot,
  PowerupType.Shield,
  PowerupType.SpeedBoost,
  PowerupType.MineDrop,
  PowerupType.Ghost,
  PowerupType.RicochetPlus,
  PowerupType.BigShell,
  PowerupType.Repair,
];

export class PowerupPickup {
  x = 0;
  y = 0;
  radius = 12;
  type: PowerupType = PowerupType.RapidFire;
  active = false;
  respawnTimer = 1;

  spawn(x: number, y: number, type: PowerupType): void {
    this.x = x;
    this.y = y;
    this.type = type;
    this.active = true;
    this.respawnTimer = 0;
  }

  despawn(delay: number): void {
    this.active = false;
    this.respawnTimer = delay;
  }
}

export function getRandomPowerup(rng: () => number): PowerupType {
  const index = Math.floor(rng() * POWERUP_SEQUENCE.length);
  return POWERUP_SEQUENCE[index];
}

