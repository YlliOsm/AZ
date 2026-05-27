import { BIG_PROJECTILE_RADIUS, PROJECTILE_RADIUS } from './types';

export class Projectile {
  active = true;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ownerId: number;
  bouncesLeft: number;
  age = 0;
  life = 4.6;
  big: boolean;
  radius: number;
  splashRadius: number;

  constructor(
    x: number,
    y: number,
    vx: number,
    vy: number,
    ownerId: number,
    bouncesLeft: number,
    big = false,
  ) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.ownerId = ownerId;
    this.bouncesLeft = bouncesLeft;
    this.big = big;
    this.radius = big ? BIG_PROJECTILE_RADIUS : PROJECTILE_RADIUS;
    this.splashRadius = big ? 44 : 0;
  }
}

